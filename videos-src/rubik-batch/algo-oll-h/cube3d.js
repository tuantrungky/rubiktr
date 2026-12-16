/**
 * cube3d.js — renderer Three.js (WebGL depth buffer thật) cho MỌI thuật toán.
 * Bản generic của videos-src/rubik-algo/cube3d.js.
 *
 * - 26 cubie (bỏ tâm) + lõi cầu đen che khe; sticker WCA là PlaneGeometry
 *   unlit (màu đúng tuyệt đối) + viền vàng khi lớp đang quay.
 * - Camera ORTHOGRAPHIC cố định: 86 px/world-unit, tâm (640, 396), nhìn U/F/R.
 * - poseAt(t) trong pose-model.js là hàm thuần của t; mỗi frame dựng lại
 *   từ cubie gốc + các move đã xong + lớp đang quay gắn vào pivot.
 * - MŨI TÊN TỰ SINH: mỗi move có một cung tròn quanh trục quay của nó
 *   (axis + độ rộng lớp + dấu góc), không còn bảng ARROW_CFG thủ công.
 * - GSAP root timeline paused; beat + caption + tip sinh từ MOVES.
 * - Không Date.now / Math.random / RAF / đồng hồ nội bộ.
 */

import * as THREE from './assets/three.module.js';
import {
  ALGO,
  BEAT_DUR,
  CORE_RADIUS,
  CUBIE_SIZE,
  FINALE_START,
  INTRO_DUR,
  MOVES,
  STICKER_OFFSET,
  STICKER_SIZE,
  T_END,
  WCA_COLORS,
  poseAt,
} from './pose-model.js';

const W = 1280;
const H = 720;
// Khớp đúng bản SVG cũ: 86 px/world-unit, tâm (640, 396).
const PX_PER_UNIT = 86;
const CENTER_X = 640;
const CENTER_Y = 396;

/* -------------------------------------------------------------------------- */
/* Renderer / scene / camera                                                  */
/* -------------------------------------------------------------------------- */

const canvas = document.getElementById('cube-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();

// Trục nhìn: đúng phép chiếu SVG cũ (yaw -45°, pitch +30°).
const UP = new THREE.Vector3(-0.353553, 0.866025, -0.353553).normalize();
const EYE = new THREE.Vector3(0.612372, 0.5, 0.612372).normalize();
const camOffset = (CENTER_Y - H / 2) / PX_PER_UNIT; // đẩy khối xuống 36px như bản cũ
const camera = new THREE.OrthographicCamera(
  -CENTER_X / PX_PER_UNIT,
  CENTER_X / PX_PER_UNIT,
  H / 2 / PX_PER_UNIT,
  -H / 2 / PX_PER_UNIT,
  0.1,
  100,
);
camera.up.copy(UP);
camera.position.copy(EYE.clone().multiplyScalar(20)).add(UP.clone().multiplyScalar(camOffset));
camera.lookAt(UP.clone().multiplyScalar(camOffset));
camera.updateMatrixWorld(true);

/* -------------------------------------------------------------------------- */
/* Ánh sáng                                                                   */
/* -------------------------------------------------------------------------- */

scene.add(new THREE.AmbientLight(0xffffff, 1.6));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
keyLight.position.set(6, 9, 7);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
fillLight.position.set(-7, -5, -6);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
rimLight.position.set(-5, 8, -9);
scene.add(rimLight);

/* -------------------------------------------------------------------------- */
/* Khối Rubik                                                                 */
/* -------------------------------------------------------------------------- */

const cubeRoot = new THREE.Group();
cubeRoot.name = 'cubeRoot';
scene.add(cubeRoot);

const pivotGroup = new THREE.Group();
pivotGroup.name = 'pivotGroup';
cubeRoot.add(pivotGroup);

const boxGeometry = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE);
const edgeGeometry = new THREE.EdgesGeometry(boxGeometry);
const stickerGeometry = new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE);
const rimGeometry = new THREE.PlaneGeometry(STICKER_SIZE + 0.09, STICKER_SIZE + 0.09);
const coreGeometry = new THREE.SphereGeometry(CORE_RADIUS, 32, 24);

const plasticMaterial = new THREE.MeshStandardMaterial({
  color: 0x2b303b,
  roughness: 0.62,
  metalness: 0.08,
});
const coreMaterial = new THREE.MeshStandardMaterial({
  color: 0x14161c,
  roughness: 0.92,
  metalness: 0.02,
});
const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x5a6373 });
const rimMaterial = new THREE.MeshBasicMaterial({
  color: 0xfde68a,
  toneMapped: false,
  side: THREE.DoubleSide,
});

/** Hướng đặt sticker cục bộ trên từng mặt cubie (khớp constants.ts). */
const FACE_PLACEMENTS = [
  { face: 'R', axis: 'x', sign: 1, local: [STICKER_OFFSET, 0, 0], rotation: [0, Math.PI / 2, 0] },
  { face: 'L', axis: 'x', sign: -1, local: [-STICKER_OFFSET, 0, 0], rotation: [0, -Math.PI / 2, 0] },
  { face: 'U', axis: 'y', sign: 1, local: [0, STICKER_OFFSET, 0], rotation: [-Math.PI / 2, 0, 0] },
  { face: 'D', axis: 'y', sign: -1, local: [0, -STICKER_OFFSET, 0], rotation: [Math.PI / 2, 0, 0] },
  { face: 'F', axis: 'z', sign: 1, local: [0, 0, STICKER_OFFSET], rotation: [0, 0, 0] },
  { face: 'B', axis: 'z', sign: -1, local: [0, 0, -STICKER_OFFSET], rotation: [0, Math.PI, 0] },
];

const cubieMeshes = [];
const cubieByKey = new Map();
const rimMeshes = [];

for (let x = -1; x <= 1; x += 1) {
  for (let y = -1; y <= 1; y += 1) {
    for (let z = -1; z <= 1; z += 1) {
      if (x === 0 && y === 0 && z === 0) continue;
      const key = `${x},${y},${z}`;
      const cubie = new THREE.Mesh(boxGeometry, plasticMaterial);
      cubie.name = `cubie-${key}`;
      cubie.userData.key = key;

      const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
      cubie.add(edges);

      for (const placement of FACE_PLACEMENTS) {
        const coord = { x, y, z }[placement.axis];
        if (coord !== placement.sign) continue;
        const face = placement.face;

        // Viền vàng phía sau sticker: chỉ hiện khi cubie thuộc lớp đang quay.
        const rim = new THREE.Mesh(rimGeometry, rimMaterial);
        rim.position.set(...placement.local);
        rim.position[placement.axis] -= placement.sign * 0.003;
        rim.rotation.set(...placement.rotation);
        rim.visible = false;
        rim.userData.isRim = true;
        cubie.add(rim);
        rimMeshes.push(rim);

        const sticker = new THREE.Mesh(
          stickerGeometry,
          new THREE.MeshBasicMaterial({
            color: WCA_COLORS[face],
            toneMapped: false,
            side: THREE.DoubleSide,
          }),
        );
        sticker.position.set(...placement.local);
        sticker.rotation.set(...placement.rotation);
        sticker.userData.isSticker = true;
        cubie.add(sticker);
      }

      cubieMeshes.push(cubie);
      cubieByKey.set(key, cubie);
      cubeRoot.add(cubie);
    }
  }
}

const core = new THREE.Mesh(coreGeometry, coreMaterial);
core.name = 'core';
cubeRoot.add(core);

/* -------------------------------------------------------------------------- */
/* Mũi tên 3D TỰ SINH từ move (TubeGeometry cung tròn + cone)                  */
/* -------------------------------------------------------------------------- */

/**
 * Cơ sở trực giao phải (u, v) của mặt phẳng quay: u × v = +axis.
 * Tăng góc a = quay DƯƠNG quanh axis, nên dấu của move.angle quyết định chiều mũi tên.
 */
const ARROW_BASIS = {
  x: { u: [0, 1, 0], v: [0, 0, 1] },
  y: { u: [0, 0, 1], v: [1, 0, 0] },
  z: { u: [1, 0, 0], v: [0, 1, 0] },
};
const AXIS_INDEX = { x: 0, y: 1, z: 2 };

/**
 * Điểm cung mũi tên cho một move: nằm trên mặt phẳng vuông góc với trục quay,
 * ở phía camera nhìn thấy (+x / +y / +z), bán kính + khoảng đẩy ra ngoài
 * lớn dần theo độ rộng lớp (lớp đơn < wide 2 lớp < cả khối).
 */
function arrowPoints(move) {
  const { u, v } = ARROW_BASIS[move.axis];
  const axisIndex = AXIS_INDEX[move.axis];
  const span = move.max - move.min; // 0 lớp đơn, 1 wide, 2 cả khối
  const radius = 1.15 + 0.1 * span;
  const coord = 1.62 + 0.03 * span;
  const dir = move.angle >= 0 ? 1 : -1;
  const sweep = Math.abs(move.amount) >= 2 ? 120 : 55;
  const headDeg = 90; // đầu mũi tên ở mép trước/trên/phải của mặt phẳng
  const tailDeg = headDeg - dir * sweep;
  const N = 40;
  const points = [];
  for (let i = 0; i <= N; i += 1) {
    const a = ((tailDeg + ((headDeg - tailDeg) * i) / N) * Math.PI) / 180;
    const p = [0, 0, 0];
    p[axisIndex] = coord;
    for (let k = 0; k < 3; k += 1) {
      p[k] += u[k] * radius * Math.cos(a) + v[k] * radius * Math.sin(a);
    }
    points.push(new THREE.Vector3(p[0], p[1], p[2]));
  }
  return points;
}

function createArrow(points) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');

  // Quầng tối phía sau nét trắng để mũi tên đọc được trên mọi màu sticker.
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: 0x0b0e14,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false,
  });
  const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.082, 8, false), haloMaterial);
  halo.renderOrder = 0;
  group.add(halo);

  const tubeMaterial = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    toneMapped: false,
  });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.05, 8, false), tubeMaterial);
  tube.renderOrder = 1;
  group.add(tube);

  // Cone đầu mũi tên, hướng theo tangent cuối cung.
  const head = points[points.length - 1];
  const tangent = points[points.length - 1].clone().sub(points[points.length - 2]).normalize();
  const coneHaloMaterial = new THREE.MeshBasicMaterial({
    color: 0x0b0e14,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    toneMapped: false,
  });
  const coneHalo = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.38, 18), coneHaloMaterial);
  coneHalo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  coneHalo.position.copy(head).add(tangent.clone().multiplyScalar(0.16));
  coneHalo.renderOrder = 0;
  group.add(coneHalo);

  const coneMaterial = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    toneMapped: false,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.32, 18), coneMaterial);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  cone.position.copy(head).add(tangent.clone().multiplyScalar(0.13));
  cone.renderOrder = 1;
  group.add(cone);

  group.visible = false;
  group.userData.tubeMaterial = tubeMaterial;
  group.userData.coneMaterial = coneMaterial;
  group.userData.haloMaterial = haloMaterial;
  group.userData.coneHaloMaterial = coneHaloMaterial;
  return group;
}

const arrowGroups = MOVES.map((move) => {
  const group = createArrow(arrowPoints(move));
  scene.add(group);
  return group;
});

/* -------------------------------------------------------------------------- */
/* Render theo t                                                              */
/* -------------------------------------------------------------------------- */

const m4 = new THREE.Matrix4();

function setCubieTransform(mesh, d) {
  mesh.position.set(d.p[0], d.p[1], d.p[2]);
  const M = d.M;
  m4.set(
    M[0][0], M[0][1], M[0][2], 0,
    M[1][0], M[1][1], M[1][2], 0,
    M[2][0], M[2][1], M[2][2], 0,
    0, 0, 0, 1,
  );
  mesh.quaternion.setFromRotationMatrix(m4);
}

function renderThree(t) {
  const clampT = Math.min(T_END, Math.max(0, t));
  const { cubies, active } = poseAt(clampT);

  pivotGroup.rotation.set(0, 0, 0);

  // Trả mọi cubie về cubeRoot rồi đặt pose đã tính (move xong trọn góc).
  for (const d of cubies) {
    const mesh = cubieByKey.get(`${d.home[0]},${d.home[1]},${d.home[2]}`);
    if (!mesh) continue;
    if (mesh.parent !== cubeRoot) cubeRoot.add(mesh);
    setCubieTransform(mesh, d);
  }

  // Viền vàng chỉ cho sticker thuộc lớp đang quay.
  const spinningKeys = new Set();
  if (active) {
    for (const d of cubies) {
      if (d.spinning) spinningKeys.add(`${d.home[0]},${d.home[1]},${d.home[2]}`);
    }
  }
  for (const rim of rimMeshes) {
    const key = rim.parent ? rim.parent.userData.key : '';
    rim.visible = spinningKeys.has(key);
  }

  cubeRoot.updateMatrixWorld(true);

  // Lớp đang quay: gắn vào pivot (pivot đang identity) rồi quay góc * eased.
  if (active) {
    for (const d of cubies) {
      if (!d.spinning) continue;
      const mesh = cubieByKey.get(`${d.home[0]},${d.home[1]},${d.home[2]}`);
      if (mesh) pivotGroup.add(mesh);
    }
    pivotGroup.rotation[active.move.axis] = active.move.angle * active.eased;
    pivotGroup.updateMatrixWorld(true);
  }

  // Mũi tên: chỉ hiện trong beat của nó, mờ dần đầu/cuối beat.
  for (let i = 0; i < arrowGroups.length; i += 1) {
    const group = arrowGroups[i];
    if (!active || active.index !== i) {
      group.visible = false;
      continue;
    }
    const p = active.progress;
    const opacity = Math.max(0, Math.min(1, Math.min(p / 0.12, (1 - p) / 0.12)));
    group.visible = opacity > 0.01;
    group.userData.tubeMaterial.opacity = opacity;
    group.userData.coneMaterial.opacity = opacity;
    group.userData.haloMaterial.opacity = opacity * 0.55;
    group.userData.coneHaloMaterial.opacity = opacity * 0.6;
  }

  renderer.render(scene, camera);
}

// Vẽ frame đầu ngay lập tức — không để màn hình trắng.
renderThree(0);

/* -------------------------------------------------------------------------- */
/* GSAP timeline paused (seekable, không đồng hồ nội bộ)                      */
/* -------------------------------------------------------------------------- */

const tl = gsap.timeline({ paused: true });

// Đồng hồ ảo duy nhất: mỗi seek cập nhật clock.t -> dựng lại khối theo t.
const clock = { t: 0 };
tl.to(
  clock,
  { t: T_END, duration: T_END, ease: 'none', onUpdate: () => renderThree(clock.t) },
  0,
);

// Mở đầu: tên tiếng Việt + chuỗi ký hiệu (0.0 - INTRO_DUR).
tl.fromTo(
  '#intro-title',
  { y: 34, opacity: 0 },
  { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' },
  0.06,
);
tl.fromTo(
  '#intro-formula',
  { y: 24, opacity: 0 },
  { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' },
  0.28,
);
tl.to('#intro-inner', { opacity: 0, duration: 0.28, ease: 'power1.in' }, INTRO_DUR - 0.26);

// Tên thuật toán ở góc trên trái, hiện suốt phần thân.
tl.fromTo('#algo-name', { opacity: 0 }, { opacity: 0.72, duration: 0.3, ease: 'power2.out' }, INTRO_DUR - 0.1);

// Mỗi beat: token pop + caption trượt vào (+ tip của beat đầu).
for (const move of MOVES) {
  tl.fromTo(
    `#token-${move.index}`,
    { scale: 0.55, opacity: 0 },
    { scale: 1, opacity: 1, duration: 0.34, ease: 'back.out(2.2)' },
    move.start + 0.04,
  );
  tl.fromTo(
    `#cap-${move.index}`,
    { y: 18, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' },
    move.start + 0.16,
  );
}
if (MOVES.length > 0) {
  tl.fromTo(
    '#tip-0',
    { y: 12, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' },
    MOVES[0].start + 0.3,
  );
}

// Kết: badge ✓ + dòng kiểm tra tiếng Việt.
tl.fromTo(
  '#check-badge',
  { scale: 2.0, opacity: 0 },
  { scale: 1, opacity: 1, duration: 0.42, ease: 'back.out(1.8)' },
  FINALE_START + 0.12,
);
tl.fromTo(
  '#finale-text',
  { y: 16, opacity: 0 },
  { y: 0, opacity: 1, duration: 0.36, ease: 'power2.out' },
  FINALE_START + 0.28,
);

window.__timelines = window.__timelines || {};
window.__timelines[ALGO.id] = tl;

// Tiện cho kiểm tra tự động: đọc trạng thái 54 facelet ở thời điểm t bất kỳ.
window.__algoPose = { renderAt: renderThree, poseAt, moves: MOVES, tEnd: T_END, beatDur: BEAT_DUR };
