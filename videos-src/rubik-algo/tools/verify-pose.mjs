/**
 * verify-pose.mjs — đối chứng poseAt(t) với facelet-states.txt (engine ground truth).
 *
 * Chạy: node tools/verify-pose.mjs
 * Dùng đúng pose-model.js mà composition Three.js dùng để đặt cubie.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { poseAt, createCubies, applyLayerRotation, MOVES } from '../pose-model.js';
import { FACELET_GEOMETRY } from '../facelet-data.js';
import { modelStateString } from '../cube-model.js';

const here = dirname(fileURLToPath(import.meta.url));
const txt = readFileSync(join(here, '..', 'facelet-states.txt'), 'utf8');

// Lấy 5 chuỗi 54 ký tự đã PASS trong facelet-states.txt.
const expected = [...txt.matchAll(/54-ky tu : ([URFDLB]{54})/g)].map((m) => m[1]);
if (expected.length !== 5) {
  throw new Error(`Không đọc đủ 5 trạng thái từ facelet-states.txt (nhận ${expected.length})`);
}

// Các mốc: solved, sau R, sau U, sau R', sau U' (t = ranh giới beat).
const times = [0, 2.4, 3.8, 5.2, 8.0];
let allOk = true;

for (let i = 0; i < times.length; i += 1) {
  const { cubies } = poseAt(times[i]);
  const model = modelStateString(cubies, FACELET_GEOMETRY);
  const ok = model === expected[i];
  allOk = allOk && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  t=${times[i]}s`);
  console.log(`  engine: ${expected[i]}`);
  console.log(`  model : ${model}`);
}

// Kiểm tra thêm: lặp 6 lần "R U R' U'" từ solved phải về solved (bậc 6).
const solved = modelStateString(createCubies(), FACELET_GEOMETRY);
let orderFound = null;
const cycled = createCubies();
for (let n = 1; n <= 6; n += 1) {
  for (const m of MOVES) applyLayerRotation(cycled, m, m.angle);
  if (modelStateString(cycled, FACELET_GEOMETRY) === solved && orderFound === null) orderFound = n;
}
const orderOk = orderFound === 6;
console.log(`${orderOk ? 'PASS' : 'FAIL'}  lặp "R U R' U'" trở về solved ở lần thứ ${orderFound} (kỳ vọng 6)`);
console.log(allOk ? 'KET LUAN: PASS — pose 3D khớp 100% facelet-states.txt' : 'KET LUAN: FAIL');
process.exit(allOk && orderOk ? 0 : 1);
