/**
 * Kiểm chứng trạng thái 54 facelet của chuỗi Sexy Move "R U R' U'".
 *
 * - Nguồn sự thật: shared/cubeEngine.ts (CubeEngine — permutation facelet).
 * - Đối chứng:     mô hình cubie trong ../cube-model.js (CHÍNH là mô hình mà
 *                  composition index.html dùng để vẽ). Nếu chuỗi 54 ký tự của
 *                  mô hình khớp engine ở cả 5 mốc => màu sticker video đúng.
 *
 * Chạy từ videos-src/rubik-algo/:
 *   node tools/gen-facelet-states.ts
 *
 * Sinh ra:
 *   - facelet-states.txt  (trạng thái 54 mặt sau từng nước + bảng trục + kết quả đối chứng)
 *   - facelet-data.js     (geometry facelet cho composition, sinh tự động)
 */
import { writeFileSync } from 'node:fs';
import {
  createSolvedCube,
  FACE_ORDER,
  FACELET_GEOMETRY,
  AXIS_CONVENTION,
  algorithmOrder,
} from '../../../shared/cubeEngine.ts';
import { createCubies, applyLayerRotation, modelStateString } from '../cube-model.js';

const HALF_PI = Math.PI / 2;

/** 4 nước của Sexy Move, suy ra trực tiếp từ AXIS_CONVENTION của engine. */
const MOVES = [
  { token: 'R', base: 'R' },
  { token: 'U', base: 'U' },
  { token: "R'", base: 'R' },
  { token: "U'", base: 'U' },
];

function specFor(base: string, prime: boolean) {
  const s = AXIS_CONVENTION.moves[base as keyof typeof AXIS_CONVENTION.moves];
  if (!s) throw new Error(`Không có move ${base} trong AXIS_CONVENTION`);
  return {
    axis: s.axis,
    layerAxis: s.layerAxis,
    min: s.min,
    max: s.max,
    angleRad: prime ? -s.angleRad : s.angleRad,
  };
}

/* -------------------------------------------------------------------------- */
/*                      1) Chạy engine + mô hình song song                     */
/* -------------------------------------------------------------------------- */

const engine = createSolvedCube();
const model = createCubies();

const geometryArrays = FACELET_GEOMETRY.map((g) => ({
  index: g.index,
  face: g.face,
  row: g.row,
  col: g.col,
  position: [g.position.x, g.position.y, g.position.z] as [number, number, number],
  normal: [g.normal.x, g.normal.y, g.normal.z] as [number, number, number],
}));

const states: { label: string; eng: string; model: string; ok: boolean }[] = [
  {
    label: '0) Ban dau — khoi da giai (solved)',
    eng: engine.getStateString(),
    model: modelStateString(model, geometryArrays),
    ok: false,
  },
];
states[0].ok = states[0].eng === states[0].model;

for (const m of MOVES) {
  const prime = m.token.endsWith("'");
  const spec = specFor(m.base, prime);
  engine.applyMove(m.token);
  applyLayerRotation(model, spec, spec.angleRad);
  const eng = engine.getStateString();
  const mod = modelStateString(model, geometryArrays);
  states.push({ label: `${states.length}) Sau ${m.token}`, eng, model: mod, ok: eng === mod });
}

const allOk = states.every((s) => s.ok);

/* -------------------------------------------------------------------------- */
/*                            2) Bac lap thuat toan                            */
/* -------------------------------------------------------------------------- */

const order = algorithmOrder('R U R\' U\'', 24);

/* -------------------------------------------------------------------------- */
/*                              3) Ghi file                                    */
/* -------------------------------------------------------------------------- */

function grid(str: string, faceIdx: number): string {
  const rows: string[] = [];
  for (let r = 0; r < 3; r += 1) {
    rows.push(`    ${str.slice(faceIdx * 9 + r * 3, faceIdx * 9 + r * 3 + 3).split('').join(' ')}`);
  }
  return rows.join('\n');
}

const lines: string[] = [];
lines.push('TRANG THAI 54 FACELET — SEXY MOVE "R U R\' U\'"');
lines.push('============================================================');
lines.push('');
lines.push('Sinh tu dong boi tools/gen-facelet-states.ts (NOT EDIT MANUALLY).');
lines.push('Nguon su that: shared/cubeEngine.ts (CubeEngine, FACELET_GEOMETRY, AXIS_CONVENTION).');
lines.push('Doi chung: mo hinh cubie cube-model.js — chinh la mo hinh composition ve.');
lines.push('');
lines.push(`Thu tu chuoi 54 ky tu (FACE_ORDER): ${FACE_ORDER.join(' ')}`);
lines.push('  U=0-8  R=9-17  F=18-26  D=27-35  L=36-44  B=45-53');
lines.push('');
lines.push('BANG QUY UOC TRUC (AXIS_CONVENTION, shared/cubeEngine.ts:166-199):');
lines.push('  he toa do TAY PHAI: x=phai(R), y=len(U), z=ve nguoi xem(F)');
for (const m of MOVES) {
  const prime = m.token.endsWith("'");
  const s = specFor(m.base, prime);
  const deg = (s.angleRad / Math.PI) * 180;
  lines.push(
    `  ${m.token.padEnd(2)} : truc ${s.axis}, lop ${s.layerAxis}=${s.min}..${s.max}, goc ${deg >= 0 ? '+' : ''}${deg}° (rad ${s.angleRad.toFixed(4)})`,
  );
}
lines.push('');
lines.push(`BAC LAP THUA SAT: ${order === null ? 'khong tim thay (<=24 lan)' : `${order} lan`} — "R U R' U'" lap lai se quay ve solved.`);
lines.push('');
lines.push('============================================================');
lines.push('TRANG THAI SAU TUNG NUOC (engine = ground truth):');
lines.push('============================================================');

for (const st of states) {
  lines.push('');
  lines.push(`${st.label}   [doi chung: ${st.ok ? 'PASS' : 'FAIL'}]`);
  lines.push(`  54-ky tu : ${st.eng}`);
  for (let f = 0; f < FACE_ORDER.length; f += 1) {
    lines.push(`  ${FACE_ORDER[f]}:`);
    lines.push(grid(st.eng, f));
  }
  if (!st.ok) {
    lines.push(`  [!] MOC HINH KHAC ENGINE: ${st.model}`);
  }
}

lines.push('');
lines.push('============================================================');
lines.push(`KET LUAN DOI CHUNG: ${allOk ? 'PASS — ca 5 moc deu khop 100% engine' : 'FAIL — xem chi tiet o tren'}`);
lines.push('============================================================');

writeFileSync('facelet-states.txt', `${lines.join('\n')}\n`, 'utf8');

// Geometry cho composition (cung nguồn FACELET_GEOMETRY).
writeFileSync(
  'facelet-data.js',
  `// Sinh tu dong boi tools/gen-facelet-states.ts tu shared/cubeEngine.ts — KHONG SUA TAY.\nexport const FACELET_GEOMETRY = ${JSON.stringify(geometryArrays)};\n`,
  'utf8',
);

console.log(lines.join('\n'));
console.log('\n>> da ghi: facelet-states.txt, facelet-data.js');
process.exit(allOk ? 0 : 1);