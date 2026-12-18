#!/usr/bin/env node
/**
 * tools/batch-videos.mjs — sinh 28 video thuật toán từ shared/curriculum.ts.
 *
 * Quy trình cho mỗi thuật toán:
 *  1. Sinh thư mục composition riêng: videos-src/rubik-batch/<algo-id>/
 *     từ videos-src/rubik-batch/_template/ (pose-model.js + cube3d.js generic,
 *     index.template.html tham số hoá) + algo-config.js (notation, caption, tip).
 *  2. Verify facelet: chuỗi 54 ký tự cuối của pose-model PHẢI bằng CubeEngine
 *     (shared/cubeEngine.ts) — đối chiếu cả từng mốc sau mỗi nước. Chỉ render khi PASS.
 *  3. `hyperframes check` (ghi exit code), rồi `hyperframes render --quality looks`.
 *  4. ffprobe + sha256, ghi manifest ngay sau mỗi video.
 *
 * Không sửa src/, shared/, curriculum.ts. Chỉ ghi trong videos-src/rubik-batch/,
 * videos/ và logs/.
 *
 * Cách dùng:
 *   node tools/batch-videos.mjs --prepare          # sinh + verify 28, chưa render
 *   node tools/batch-videos.mjs --test3            # 3 video chứng minh generic
 *   node tools/batch-videos.mjs --rest             # 25 video còn lại
 *   node tools/batch-videos.mjs --only id1,id2     # chỉ định
 *   node tools/batch-videos.mjs --prepare --force  # sinh lại file dù đã có
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SHARED = path.join(ROOT, 'shared');
const BATCH_DIR = path.join(ROOT, 'videos-src', 'rubik-batch');
const TEMPLATE_DIR = path.join(BATCH_DIR, '_template');
const ENGINE_DIR = path.join(BATCH_DIR, '.engine-build');
const REF_DIR = path.join(ROOT, 'videos-src', 'rubik-algo'); // facelet-data.js + cube-model.js gốc
const VIDEOS_DIR = path.join(ROOT, 'videos');
const LOGS_DIR = path.join(ROOT, 'logs');
const CHECK_LOG_DIR = path.join(LOGS_DIR, 'batch-check');
const RENDER_LOG_DIR = path.join(LOGS_DIR, 'batch-render');
const MANIFEST_PATH = path.join(LOGS_DIR, 'batch-manifest.json');
const PROGRESS_PATH = path.join(LOGS_DIR, 'batch-progress.log');

const HF_BIN = process.env.HF_BIN || 'hyperframes';
const TEST_IDS = ['algo-right-hand', 'algo-f2l-pair-1', 'algo-h-perm'];

/* -------------------------------------------------------------------------- */
/* Tiện ích                                                                   */
/* -------------------------------------------------------------------------- */

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  fs.appendFileSync(PROGRESS_PATH, `${line}\n`);
}

function fmt(n) {
  return String(Number(n.toFixed(3)));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
  fs.writeFileSync(file, content);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Build engine TypeScript (shared/) -> ESM JS để node import trực tiếp       */
/* -------------------------------------------------------------------------- */

function buildEngine() {
  ensureDir(ENGINE_DIR);
  for (const name of ['types', 'notation', 'cubeEngine', 'curriculum']) {
    const source = fs.readFileSync(path.join(SHARED, `${name}.ts`), 'utf8');
    const output = ts
      .transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
        fileName: `${name}.ts`,
      })
      .outputText.replace(/(['"]\.\/[^'"]+)\.ts(['"])/g, '$1.js$2');
    fs.writeFileSync(path.join(ENGINE_DIR, `${name}.js`), output);
  }
  return {
    curriculum: pathToFileURL(path.join(ENGINE_DIR, 'curriculum.js')).href,
    cubeEngine: pathToFileURL(path.join(ENGINE_DIR, 'cubeEngine.js')).href,
    notation: pathToFileURL(path.join(ENGINE_DIR, 'notation.js')).href,
  };
}

/* -------------------------------------------------------------------------- */
/* Caption / tip / finale — rút gọn từ dữ liệu curriculum + AXIS_CONVENTION   */
/* -------------------------------------------------------------------------- */

const FACE_VI = { U: 'trên', D: 'dưới', L: 'trái', R: 'phải', F: 'trước', B: 'sau' };

/** Nhãn mặt rút gọn từ AXIS_CONVENTION.moves[base].description (không tự chế). */
function faceLabel(base, description) {
  let m = /^Xoay mặt (\S+) theo chiều kim đồng hồ/.exec(description);
  if (m) return `Mặt ${m[1]}`;

  m = /^Xoay lát giữa theo hướng mặt (\S+)/.exec(description);
  if (m) return 'Lát giữa';

  m = /^Xoay rộng 2 lớp bên (\S+)/.exec(description);
  if (m) return `2 lớp ${FACE_VI[m[1]] ?? m[1]}`;

  m = /^Xoay rộng 2 lớp (phía trước|phía sau)/.exec(description);
  if (m) return `2 lớp ${m[1] === 'phía trước' ? 'trước' : 'sau'}`;

  m = /^Xoay rộng 2 lớp (trên|dưới)/.exec(description);
  if (m) return `2 lớp ${m[1]}`;

  m = /^Xoay cả khối theo hướng (\S+)/.exec(description);
  if (m) return 'Cả khối';

  return `Mặt ${base.toUpperCase()}`;
}

/** Hướng nhìn thấy của mặt tham chiếu, tính từ chính axis + góc của move. */
function directionHint(move, rotateVecAroundAxis) {
  // Trục quay không làm mặt vuông góc với nó di chuyển -> chọn mặt tham chiếu khác trục.
  const reference = move.axis === 'z' ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
  const label = move.axis === 'z' ? 'hàng trên' : move.axis === 'y' ? 'hàng trước' : 'cột trước';
  if (move.amount === 2) return `${label} lật nửa vòng`;

  const v = rotateVecAroundAxis(reference, move.axis, move.angleRad * move.amount);
  if (v.y > 0.5) return `${label} đi lên`;
  if (v.y < -0.5) return `${label} đi xuống`;
  if (v.x > 0.5) return `${label} sang phải`;
  if (v.x < -0.5) return `${label} sang trái`;
  return `${label} giữ nguyên`;
}

const FINALE_BY_KIND = {
  order: (value) => `Lặp ${value} lần sẽ trở lại như ban đầu`,
  solved: () => 'Xong! Khối đã được giải hoàn chỉnh',
  whiteCross: () => 'Xong! Chữ thập trắng đã đủ 4 cánh',
  firstLayer: () => 'Xong! Tầng 1 đã hoàn chỉnh',
  firstTwoLayers: () => 'Xong! Hai tầng dưới đã khớp màu',
  yellowCross: () => 'Xong! Chữ thập vàng đã đủ 4 cạnh',
  yellowFace: () => 'Xong! Cả mặt vàng đã hướng lên',
  preservesFirstTwoLayers: () => 'Xong! Hai tầng dưới vẫn nguyên vẹn',
  preservesOll: () => 'Xong! Mặt vàng giữ nguyên, chỉ đổi vị trí',
  notSolved: () => 'Thế bài luyện tập — kiểm tra đạt',
};

function finaleText(check) {
  const maker = FINALE_BY_KIND[check.kind];
  return maker ? maker(check.value) : 'Xong! Kiểm tra đạt';
}

/** Rút gọn fingerTrick cho trẻ: bỏ ngoặc dài, cắt ở ranh giới từ nếu quá 78 ký tự. */
function shortenTip(fingerTrick) {
  let tip = String(fingerTrick).trim().replace(/\s+/g, ' ');
  if (tip.length > 78) {
    const cut = tip.slice(0, 78);
    const space = cut.lastIndexOf(' ');
    tip = `${cut.slice(0, space > 40 ? space : 78).replace(/[,;:]$/, '')}…`;
  }
  return tip;
}

const TOKEN_COLOR = {
  U: '#fde047', D: '#f8fafc', F: '#4ade80', B: '#60a5fa', R: '#f87171', L: '#fb923c',
  M: '#cbd5e1', E: '#cbd5e1', S: '#cbd5e1',
  r: '#fca5a5', l: '#fdba74', u: '#fef08a', d: '#e2e8f0', f: '#86efac', b: '#93c5fd',
  x: '#cbd5e1', y: '#cbd5e1', z: '#cbd5e1',
};

/** Cỡ chữ công thức intro vừa 1180px (ước lượng độ rộng ký tự NotoSans). */
function formulaFontSize(tokens) {
  const chars = tokens.reduce((sum, t) => sum + t.length, 0);
  const gaps = tokens.length;
  for (let size = 42; size > 18; size -= 2) {
    const width = size * (0.62 * chars + 0.32 * gaps) + 2 * (gaps - 1);
    if (width <= 1180) return size;
  }
  return 18;
}

/* -------------------------------------------------------------------------- */
/* Sinh file cho một composition                                              */
/* -------------------------------------------------------------------------- */

function renderIntroFormula(tokens) {
  return tokens
    .map((token) => {
      const color = TOKEN_COLOR[token[0]] ?? '#e2e8f0';
      return `<span style="color: ${color}">${token}</span>`;
    })
    .join('\n            ');
}

function renderBeats(beats) {
  return beats
    .map((beat) => {
      const tipHtml =
        beat.index === 0
          ? `<div class="tip" id="tip-0"><span><b>Mẹo:</b> ${beat.tipEsc}</span></div>`
          : `<div class="tip"><span><b>Mẹo:</b> ${beat.tipEsc}</span></div>`;
      return `      <!-- beat ${beat.index + 1}: ${beat.token}  (${beat.start} - ${beat.end}) -->
      <section id="beat-${beat.index}" class="clip" data-start="${beat.start}" data-duration="${beat.duration}" data-track-index="1">
        <div class="beat-inner">
          <div class="token" id="token-${beat.index}" style="color: ${beat.color}">${beat.tokenEsc}</div>
          <div class="caption" id="cap-${beat.index}">
            <span>${beat.captionEsc}</span>
          </div>
          ${tipHtml}
        </div>
      </section>`;
    })
    .join('\n\n');
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateComposition(algo, engine, tpl) {
  const tokens = algo.notation.trim().split(/\s+/);
  const n = tokens.length;
  const introDur = 1.0;
  const beatDur = 1.4;
  const finaleDur = 1.4;
  const tEnd = Number((introDur + n * beatDur + finaleDur).toFixed(3));
  const finaleStart = tEnd - finaleDur;

  const dir = path.join(BATCH_DIR, algo.id);
  ensureDir(dir);

  // Caption từng nước: nhãn mặt (từ description AXIS_CONVENTION) + chiều + hướng nhìn thấy.
  const captions = tokens.map((token) => {
    const parsed = engine.parseMoves(token)[0];
    const spec = engine.AXIS_CONVENTION.moves[parsed.base];
    const label = faceLabel(parsed.base, spec.description);
    const action = parsed.amount === -1 ? 'xoay ngược' : parsed.amount === 2 ? 'xoay 180°' : 'xoay thuận';
    const hint = directionHint(
      { axis: spec.axis, angleRad: spec.angleRad, amount: parsed.amount },
      engine.rotateVecAroundAxis,
    );
    return `${label} ${action} — ${hint}`;
  });

  const tip = shortenTip(algo.fingerTrick);

  const config = `/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = ${JSON.stringify(
    {
      id: algo.id,
      name: algo.name,
      englishName: algo.englishName,
      notation: algo.notation,
      setupMoves: algo.setupMoves ?? '',
      check: algo.expectedCheck,
      order: algo.order ?? null,
      moves: n,
      tEnd,
      tip,
      captions,
    },
    null,
    2,
  )};
`;

  const beatStart = (i) => introDur + i * beatDur;
  const beats = tokens.map((token, index) => ({
    index,
    token,
    tokenEsc: escapeHtml(token),
    color: TOKEN_COLOR[token[0]] ?? '#e2e8f0',
    start: fmt(beatStart(index)),
    end: fmt(beatStart(index) + beatDur),
    duration: fmt(beatDur),
    caption: captions[index],
    captionEsc: escapeHtml(captions[index]),
    tip,
    tipEsc: escapeHtml(tip),
  }));

  const formulaSize = formulaFontSize(tokens);
  const titleSize = algo.name.length <= 20 ? 68 : algo.name.length <= 30 ? 56 : 46;
  const html = tpl.html
    .replaceAll('{{ID}}', algo.id)
    .replaceAll('{{TITLE}}', escapeHtml(algo.name))
    .replaceAll('{{TITLE_SIZE}}', String(titleSize))
    .replaceAll('{{NAME}}', escapeHtml(algo.name))
    .replaceAll('{{NOTATION}}', escapeHtml(algo.notation))
    .replaceAll('{{DURATION}}', fmt(tEnd))
    .replaceAll('{{BODY_DURATION}}', fmt(tEnd - introDur))
    .replaceAll('{{FINALE_START}}', fmt(finaleStart))
    .replaceAll('{{FINALE_TEXT}}', escapeHtml(finaleText(algo.expectedCheck)))
    .replaceAll('{{FORMULA}}', renderIntroFormula(tokens))
    .replaceAll('{{FORMULA_SIZE}}', String(formulaSize))
    .replaceAll('{{FORMULA_SPACING}}', formulaSize >= 36 ? '6' : '3')
    .replaceAll('{{BEATS}}', renderBeats(beats));

  writeIfChanged(path.join(dir, 'index.html'), html);
  writeIfChanged(path.join(dir, 'algo-config.js'), config);
  writeIfChanged(path.join(dir, 'pose-model.js'), tpl.poseModel);
  writeIfChanged(path.join(dir, 'cube3d.js'), tpl.cube3d);
  writeIfChanged(path.join(dir, 'hyperframes.json'), tpl.hyperframesJson);
  writeIfChanged(path.join(dir, 'package.json'), tpl.packageJson);
  writeIfChanged(
    path.join(dir, 'meta.json'),
    `${JSON.stringify({ id: algo.id, name: algo.id, createdAt: '2026-12-16T00:00:00.000Z' }, null, 2)}\n`,
  );

  // Assets + fonts dùng chung: copy nguyên từ template (không sửa rubik-algo).
  for (const name of ['assets', 'fonts']) {
    const target = path.join(dir, name);
    if (!fs.existsSync(target)) {
      fs.cpSync(path.join(TEMPLATE_DIR, name), target, { recursive: true });
    }
  }

  return { dir, tokens, captions, tip, tEnd, finaleStart };
}

/* -------------------------------------------------------------------------- */
/* Verify facelet: pose-model vs CubeEngine                                   */
/* -------------------------------------------------------------------------- */

async function verifyComposition(algo, dir, engine, tEnd, moveCount) {
  const poseUrl = `${pathToFileURL(path.join(dir, 'pose-model.js')).href}?t=${Date.now()}`;
  const pose = await import(poseUrl);

  const errors = [];
  if (pose.MOVES.length !== moveCount) {
    errors.push(`MOVES=${pose.MOVES.length} nhưng notation có ${moveCount} token`);
  }
  if (Math.abs(pose.T_END - tEnd) > 1e-9) {
    errors.push(`T_END=${pose.T_END} khác công thức ${tEnd}`);
  }

  // 1) Từng move phải khớp NGUYÊN VĂN AXIS_CONVENTION (axis/layer/min/max/angle).
  const expectedMoves = engine.parseMoves(algo.notation);
  expectedMoves.forEach((parsed, index) => {
    const spec = engine.AXIS_CONVENTION.moves[parsed.base];
    const move = pose.MOVES[index];
    if (!move) {
      errors.push(`thiếu move ${index}`);
      return;
    }
    const expectedAngle = spec.angleRad * parsed.amount;
    if (
      move.token !== parsed.token ||
      move.axis !== spec.axis ||
      move.layerAxis !== spec.layerAxis ||
      move.min !== spec.min ||
      move.max !== spec.max ||
      Math.abs(move.angle - expectedAngle) > 1e-9
    ) {
      errors.push(
        `move ${index} lệch AXIS_CONVENTION: ${JSON.stringify({
          got: { token: move.token, axis: move.axis, min: move.min, max: move.max, angle: move.angle },
          want: { token: parsed.token, axis: spec.axis, min: spec.min, max: spec.max, angle: expectedAngle },
        })}`,
      );
    }
  });

  // 2) Trạng thái 54 facelet tại MỌI mốc kết thúc nước phải bằng CubeEngine (bắt đầu từ setupMoves nếu có).
  const stateString = (cubies) => engine.modelStateString(cubies, engine.FACELET_GEOMETRY);
  const setup = algo.setupMoves ? String(algo.setupMoves).trim() : '';
  const marks = [];
  for (let i = 0; i < expectedMoves.length; i += 1) {
    const t = 1.0 + (i + 1) * 1.4;
    const expectedEngine = new engine.CubeEngine();
    if (setup) expectedEngine.applyMoves(setup);
    expectedEngine.applyMoves(expectedMoves.slice(0, i + 1).map((m) => m.token).join(' '));
    const expected = expectedEngine.getStateString();
    const actual = stateString(pose.poseAt(t).cubies);
    marks.push({ i, t, expected, actual, ok: expected === actual });
    if (expected !== actual) {
      errors.push(`facelet lệch sau move ${i + 1} (t=${t}): model=${actual} engine=${expected}`);
    }
  }

  // 3) Trạng thái cuối (đã áp setup + hết notation) — mốc chính của manifest.
  const finalEngine = new engine.CubeEngine();
  if (setup) finalEngine.applyMoves(setup);
  finalEngine.applyMoves(algo.notation);
  const engineFinal = finalEngine.getStateString();
  const modelFinal = stateString(pose.poseAt(pose.T_END).cubies);
  const finalOk = engineFinal === modelFinal;
  if (!finalOk) errors.push(`facelet cuối lệch: model=${modelFinal} engine=${engineFinal}`);

  return {
    ok: errors.length === 0,
    finalOk,
    errors,
    modelFinal,
    engineFinal,
    marks,
    tEnd: pose.T_END,
    moves: pose.MOVES.map((m) => ({
      token: m.token,
      axis: m.axis,
      min: m.min,
      max: m.max,
      angle: m.angle,
      start: m.start,
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* Check / render / probe                                                     */
/* -------------------------------------------------------------------------- */

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  return {
    status: result.status,
    signal: result.signal,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error ? String(result.error.message ?? result.error) : null,
  };
}

function runCheck(id, dir) {
  const result = run(HF_BIN, ['check'], { cwd: dir });
  ensureDir(CHECK_LOG_DIR);
  fs.writeFileSync(
    path.join(CHECK_LOG_DIR, `${id}.log`),
    `$ ${HF_BIN} check\n[exit ${result.status}]\n\n${result.stdout}\n${result.stderr}\n`,
  );
  return result;
}

function runRender(id, dir) {
  ensureDir(VIDEOS_DIR);
  const output = path.join(VIDEOS_DIR, `${id}.mp4`);
  if (fs.existsSync(output)) fs.rmSync(output);
  const result = run(HF_BIN, ['render', '--quality', 'looks', '-o', output], { cwd: dir });
  ensureDir(RENDER_LOG_DIR);
  fs.writeFileSync(
    path.join(RENDER_LOG_DIR, `${id}.log`),
    `$ ${HF_BIN} render --quality looks -o ${output}\n[exit ${result.status}]\n\n${result.stdout}\n${result.stderr}\n`,
  );
  return { output, result };
}

function probeVideo(file) {
  const result = run('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,duration,pix_fmt',
    '-show_entries', 'format=duration,size,format_name',
    '-of', 'json',
    file,
  ]);
  if (result.status !== 0) {
    return { ok: false, error: result.stderr || result.error || 'ffprobe failed' };
  }
  const data = JSON.parse(result.stdout);
  const stream = (data.streams ?? [])[0] ?? {};
  const format = data.format ?? {};
  return {
    ok: true,
    codec: stream.codec_name,
    width: stream.width,
    height: stream.height,
    r_frame_rate: stream.r_frame_rate,
    avg_frame_rate: stream.avg_frame_rate,
    nb_frames: Number(stream.nb_frames),
    duration_s: Number(format.duration ?? stream.duration),
    size_bytes: Number(format.size),
    pix_fmt: stream.pix_fmt,
  };
}

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/* -------------------------------------------------------------------------- */
/* Manifest                                                                   */
/* -------------------------------------------------------------------------- */

function readManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    return { generated_at: new Date().toISOString(), entries: [] };
  }
  try {
    const data = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    if (!Array.isArray(data.entries)) data.entries = [];
    return data;
  } catch {
    return { generated_at: new Date().toISOString(), entries: [] };
  }
}

function writeManifest(manifest) {
  const pass = manifest.entries.filter((e) => e.verify_final_pass && e.render_exit === 0).length;
  const fail = manifest.entries.length - pass;
  const data = {
    generated_at: manifest.generated_at,
    updated_at: new Date().toISOString(),
    total: manifest.entries.length,
    pass,
    fail,
    entries: manifest.entries,
  };
  ensureDir(LOGS_DIR);
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(data, null, 2)}\n`);
}

function upsertEntry(manifest, entry) {
  const index = manifest.entries.findIndex((e) => e.id === entry.id);
  if (index >= 0) manifest.entries[index] = entry;
  else manifest.entries.push(entry);
  writeManifest(manifest);
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

async function main() {
  const argv = process.argv.slice(2);
  const has = (flag) => argv.includes(flag);
  const onlyArg = argv.find((a) => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean) : null;

  ensureDir(LOGS_DIR);
  ensureDir(VIDEOS_DIR);

  const engineUrls = buildEngine();
  const { ALGORITHMS } = await import(engineUrls.curriculum);
  const cubeEngine = await import(engineUrls.cubeEngine);
  const notation = await import(engineUrls.notation);
  const faceletData = await import(pathToFileURL(path.join(REF_DIR, 'facelet-data.js')).href);
  const cubeModel = await import(pathToFileURL(path.join(REF_DIR, 'cube-model.js')).href);

  const engine = {
    ...cubeEngine,
    ...notation,
    FACELET_GEOMETRY: faceletData.FACELET_GEOMETRY,
    modelStateString: cubeModel.modelStateString,
  };

  const template = {
    poseModel: fs.readFileSync(path.join(TEMPLATE_DIR, 'pose-model.js'), 'utf8'),
    cube3d: fs.readFileSync(path.join(TEMPLATE_DIR, 'cube3d.js'), 'utf8'),
    html: fs.readFileSync(path.join(TEMPLATE_DIR, 'index.template.html'), 'utf8'),
    hyperframesJson: fs.readFileSync(path.join(TEMPLATE_DIR, 'hyperframes.json'), 'utf8'),
    packageJson: fs.readFileSync(path.join(TEMPLATE_DIR, 'package.json'), 'utf8'),
  };

  if (ALGORITHMS.length !== 28) {
    throw new Error(`curriculum.ts phải có 28 thuật toán, nhận ${ALGORITHMS.length}`);
  }

  // Thứ tự: 3 video chứng minh trước, rồi phần còn lại theo curriculum.
  const testSet = ALGORITHMS.filter((a) => TEST_IDS.includes(a.id));
  const restSet = ALGORITHMS.filter((a) => !TEST_IDS.includes(a.id));
  if (testSet.length !== TEST_IDS.length) {
    throw new Error(`Không tìm thấy đủ 3 algo mẫu trong curriculum: ${TEST_IDS.join(', ')}`);
  }

  let selected;
  if (only) selected = ALGORITHMS.filter((a) => only.includes(a.id));
  else if (has('--test3')) selected = testSet;
  else if (has('--rest')) selected = restSet;
  else selected = [...testSet, ...restSet];

  const doRender = has('--test3') || has('--rest') || Boolean(only) || has('--render');
  const doPrepare = has('--prepare') || doRender;
  if (!doPrepare) {
    throw new Error('Cần một trong: --prepare, --test3, --rest, --only=<ids>');
  }

  const manifest = readManifest();
  log(
    `BẮT ĐẦU: ${selected.length} video, render=${doRender}, thứ tự=${selected
      .slice(0, 3)
      .map((a) => a.id)
      .join(' → ')}...`,
  );

  const summary = [];

  for (const algo of selected) {
    const _label = `${algo.id} (${algo.notation})`;
    const started = Date.now();
    try {
      const generated = generateComposition(algo, engine, template);
      const verify = await verifyComposition(algo, generated.dir, engine, generated.tEnd, generated.tokens.length);

      const verifyLine = verify.ok
        ? `VERIFY PASS ${generated.tokens.length} nước, ${verify.marks.length}/${verify.marks.length} mốc khớp CubeEngine, cuối=${verify.modelFinal}`
        : `VERIFY FAIL: ${verify.errors.join(' | ')}`;
      log(`${algo.id}: ${verifyLine}`);

      if (!verify.ok) {
        const entry = {
          id: algo.id,
          name: algo.name,
          notation: algo.notation,
          moves_count: generated.tokens.length,
          duration_s: Number(generated.tEnd.toFixed(3)),
          path: null,
          size_bytes: null,
          sha256: null,
          verify_final_pass: false,
          render_exit: -1,
          status: 'verify-failed',
          errors: verify.errors,
        };
        upsertEntry(manifest, entry);
        summary.push({ id: algo.id, ok: false, reason: 'verify' });
        continue;
      }

      if (!doRender) {
        summary.push({ id: algo.id, ok: true, reason: 'prepared' });
        continue;
      }

      const check = runCheck(algo.id, generated.dir);
      log(`${algo.id}: check exit=${check.status}`);

      const { output, result } = runRender(algo.id, generated.dir);
      const probe = result.status === 0 && fs.existsSync(output) ? probeVideo(output) : { ok: false };
      const sha = fs.existsSync(output) ? sha256File(output) : null;
      const expectedFrames = Math.round(generated.tEnd * 30);
      const frameOk = probe.ok && Math.abs((probe.nb_frames ?? 0) - expectedFrames) <= 2;
      const specOk =
        probe.ok &&
        probe.codec === 'h264' &&
        probe.width === 1280 &&
        probe.height === 720 &&
        probe.r_frame_rate === '30/1';

      const entry = {
        id: algo.id,
        name: algo.name,
        notation: algo.notation,
        moves_count: generated.tokens.length,
        duration_s: Number(generated.tEnd.toFixed(3)),
        path: fs.existsSync(output) ? path.relative(ROOT, output) : null,
        size_bytes: probe.ok ? probe.size_bytes : null,
        sha256: sha,
        verify_final_pass: true,
        render_exit: result.status,
        check_exit: check.status,
        expected_frames: expectedFrames,
        ffprobe: probe.ok
          ? {
              codec: probe.codec,
              width: probe.width,
              height: probe.height,
              r_frame_rate: probe.r_frame_rate,
              nb_frames: probe.nb_frames,
              duration_s: probe.duration_s,
              pix_fmt: probe.pix_fmt,
              frames_ok: frameOk,
              spec_ok: specOk,
            }
          : { error: probe.error ?? 'probe failed' },
        elapsed_s: Math.round((Date.now() - started) / 1000),
      };
      upsertEntry(manifest, entry);

      const ok = result.status === 0 && probe.ok && frameOk && specOk;
      log(
        `${algo.id}: render exit=${result.status} ${ok ? 'PASS' : 'FAIL'} ` +
          `frames=${probe.nb_frames ?? '?'}/${expectedFrames} ${probe.width ?? '?'}x${probe.height ?? '?'} ` +
          `${probe.r_frame_rate ?? '?'} size=${probe.size_bytes ?? '?'}B sha=${sha ? sha.slice(0, 12) : '?'} ` +
          `(${entry.elapsed_s}s)`,
      );
      summary.push({ id: algo.id, ok, reason: ok ? 'rendered' : 'render' });
    } catch (error) {
      const message = String(error?.stack ?? error?.message ?? error);
      log(`${algo.id}: LỖI ${message}`);
      upsertEntry(manifest, {
        id: algo.id,
        name: algo.name,
        notation: algo.notation,
        moves_count: algo.notation.trim().split(/\s+/).length,
        duration_s: null,
        path: null,
        size_bytes: null,
        sha256: null,
        verify_final_pass: false,
        render_exit: -1,
        status: 'error',
        errors: [message],
      });
      summary.push({ id: algo.id, ok: false, reason: 'error' });
    }
  }

  const pass = summary.filter((s) => s.ok).length;
  const fail = summary.length - pass;
  log(`KẾT THÚC: ${pass} PASS / ${fail} FAIL trên ${summary.length} video. Manifest: ${MANIFEST_PATH}`);
  for (const item of summary) {
    if (!item.ok) log(`  FAIL ${item.id} (${item.reason})`);
  }
  process.exitCode = fail === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
