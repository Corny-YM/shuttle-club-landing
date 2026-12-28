// Sân cầu và quả cầu 3D, dựng hoàn toàn bằng code (không tải model).
// Mỗi lớp một WebGLRenderer vẽ thẳng lên canvas của nó: lớp sân nằm sau chữ và điện thoại,
// lớp quả cầu nằm trước, nên quả cầu bay ngang qua mặt điện thoại được.
// Hai canvas được chuyển sang màn đang hiện, không chép điểm ảnh qua canvas 2D.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Color, Fog, Vector3, Quaternion,
  PlaneGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, ShapeGeometry, Shape,
  MeshBasicMaterial, MeshStandardMaterial, CanvasTexture, DoubleSide, SRGBColorSpace,
  DirectionalLight, HemisphereLight, RepeatWrapping, NeutralToneMapping, CatmullRomCurve3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const COURT = { w: 6.1, l: 13.4, net: 1.55 };
// Sân sáng đèn và sân đêm: đổi theo giao diện của trang
const LOOKS = {
  light: { hall: '#0a4a2d', edge: '10,74,45', floor: '#0e5a38', court: '#1f9560', line: '#ffffff', pool: 'rgba(226,255,214,.22)', lamp: 0.95, key: 2.8, sky: 1.3 },
  dark: { hall: '#060d09', edge: '6,13,9', floor: '#081a11', court: '#0c3a25', line: '#c4f3ab', pool: 'rgba(196,243,171,.13)', lamp: 0.6, key: 1.9, sky: 0.7 },
};
const look = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Máy cảm ứng: giảm số điểm ảnh phải vẽ và cỡ ảnh nền sân
const touch = matchMedia('(pointer: coarse)').matches;
const MAX_DPR = touch ? 1.5 : 2;
const GLIDE = 90; // ms, độ trễ khi quả cầu lướt theo cuộn
const FLOOR_PX = touch ? 75 : 150; // điểm ảnh cho mỗi mét
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = touch ? 4 : 8;
  return t;
}

function makeFloor(L0) {
  // 12 x 20 m, đúng tỉ lệ vạch sân cầu lông (vạch rộng 40 mm)
  const W = 12, L = 20, S = FLOOR_PX;
  const tex = paint(W * S, L * S, (g, w, h) => {
    g.fillStyle = L0.floor; g.fillRect(0, 0, w, h);
    const x = (m) => (m + W / 2) * S, z = (m) => (m + L / 2) * S;
    g.fillStyle = L0.court;
    g.fillRect(x(-COURT.w / 2 - 0.35), z(-COURT.l / 2 - 0.5), (COURT.w + 0.7) * S, (COURT.l + 1) * S);
    // Vân thảm
    const dot = S / 50;
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
      g.fillRect(Math.random() * w, Math.random() * h, dot, dot);
    }
    g.fillStyle = L0.line;
    const t = 0.05;
    const v = (m, a, b) => g.fillRect(x(m - t / 2), z(a), t * S, (b - a) * S);
    const u = (m, a, b) => g.fillRect(x(a), z(m - t / 2), (b - a) * S, t * S);
    const hw = COURT.w / 2, hl = COURT.l / 2;
    [-hw, hw, -hw + 0.46, hw - 0.46].forEach((m) => v(m, -hl, hl));
    [-hl, hl, -hl + 0.76, hl - 0.76, -1.98, 1.98].forEach((m) => u(m, -hw, hw));
    v(0, -hl, -1.98); v(0, 1.98, hl);
    // Quầng đèn trên thảm
    const pool = g.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, h * 0.5);
    pool.addColorStop(0, L0.pool); pool.addColorStop(0.5, `rgba(${L0.edge},.1)`);
    pool.addColorStop(1, `rgba(${L0.edge},.88)`);
    g.fillStyle = pool; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new PlaneGeometry(W, L), new MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function makeNet() {
  const g = new Group();
  const tex = paint(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(222,240,230,.75)'; c.lineWidth = 9;
    c.strokeRect(0, 0, 128, 128);
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(COURT.w / 0.06, 0.72 / 0.06);
  const mesh = new Mesh(new PlaneGeometry(COURT.w, 0.72),
    new MeshBasicMaterial({ map: tex, transparent: true, side: DoubleSide, opacity: 0.6, toneMapped: false }));
  mesh.position.y = COURT.net - 0.38;
  const tape = new Mesh(new PlaneGeometry(COURT.w, 0.075),
    new MeshBasicMaterial({ color: '#f3faf5', side: DoubleSide, toneMapped: false }));
  tape.position.set(0, COURT.net - 0.02, 0.004);
  g.add(mesh, tape);
  [-1, 1].forEach((s) => {
    const post = new Mesh(new CylinderGeometry(0.024, 0.03, COURT.net, 16), new MeshBasicMaterial({ color: '#c4f3ab', toneMapped: false }));
    post.position.set(s * (COURT.w / 2 + 0.03), COURT.net / 2, 0);
    g.add(post);
  });
  return g;
}

function makeLamps() {
  const g = new Group();
  const tex = paint(256, 64, (c) => {
    c.filter = 'blur(9px)'; c.fillStyle = '#e9ffe6'; c.fillRect(34, 24, 188, 16);
  });
  for (let r = 0; r < 4; r++) for (let s = -1; s <= 1; s += 2) {
    const m = new Mesh(new PlaneGeometry(2.6, 0.65),
      new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75 - r * 0.13, toneMapped: false, fog: false }));
    m.position.set(s * 3.5, 5.3, -3 - r * 4);
    g.add(m);
  }
  return g;
}

// Quả cầu: đế ở gốc toạ độ, lông vũ hướng +Y. 16 lông như cầu thật.
function makeShuttle() {
  const g = new Group();
  const cork = new MeshStandardMaterial({ color: '#f7f4ea', roughness: 0.55 });
  const dome = new Mesh(new SphereGeometry(0.155, 40, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cork);
  dome.position.y = 0.02;
  const drum = new Mesh(new CylinderGeometry(0.152, 0.155, 0.13, 40), cork);
  drum.position.y = 0.085;
  const band = new Mesh(new CylinderGeometry(0.1575, 0.1575, 0.055, 40, 1, true), new MeshStandardMaterial({ color: '#0b6b3e', roughness: 0.5 }));
  band.position.y = 0.12;
  const cap = new Mesh(new CylinderGeometry(0.15, 0.152, 0.01, 40),
    new MeshStandardMaterial({ color: '#f7f4ea', roughness: 0.6, emissive: '#efe9d6', emissiveIntensity: 0.35 }));
  cap.position.y = 0.152;
  g.add(dome, drum, band, cap);

  const barb = paint(256, 512, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.lineWidth = 1.5;
    for (let y = -140; y < h + 140; y += 5) {
      c.strokeStyle = `rgba(70,104,92,${0.09 + Math.random() * 0.13})`;
      c.beginPath(); c.moveTo(w / 2, y + 60); c.lineTo(0, y - 30); c.stroke();
      c.beginPath(); c.moveTo(w / 2, y + 60); c.lineTo(w, y - 30); c.stroke();
    }
    const s = c.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(60,100,86,.20)'); s.addColorStop(0.45, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(60,100,86,.10)');
    c.fillStyle = s; c.fillRect(0, 0, w, h);
  });
  const vane = new Shape();
  vane.moveTo(-0.012, 0.36);
  vane.bezierCurveTo(-0.075, 0.42, -0.088, 0.55, -0.098, 0.76);
  vane.bezierCurveTo(-0.1, 0.86, -0.05, 0.9, 0.008, 0.905);
  vane.bezierCurveTo(0.07, 0.9, 0.105, 0.85, 0.098, 0.74);
  vane.bezierCurveTo(0.086, 0.55, 0.07, 0.42, 0.012, 0.36);
  const vg = new ShapeGeometry(vane, 14);
  const pos = vg.attributes.position, uv = vg.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, (x + 0.105) / 0.21, (y - 0.36) / 0.55);
    pos.setZ(i, -x * x * 2.4 + x * 0.16); // hơi cong và chồng mép lên nhau
  }
  vg.computeVertexNormals();
  const vm = new MeshStandardMaterial({ map: barb, side: DoubleSide, roughness: 0.85, emissive: '#cfe6da', emissiveIntensity: 0.13 });
  const sm = new MeshStandardMaterial({ color: '#f2ead2', roughness: 0.6 });
  const shaft = new CylinderGeometry(0.0045, 0.0085, 0.78, 8);
  for (let i = 0; i < 16; i++) {
    const f = new Group();
    const v = new Mesh(vg, vm);
    const s = new Mesh(shaft, sm);
    s.position.set(0, 0.45, 0.006);
    f.add(v, s);
    const arm = new Group();
    f.position.set(0, 0.1, 0.118);
    f.rotation.x = 0.29; // góc xoè
    arm.add(f);
    arm.rotation.y = (i / 16) * Math.PI * 2;
    g.add(arm);
  }
  const thread = new MeshStandardMaterial({ color: '#eef6ef', roughness: 0.7 });
  [[0.3, 0.178], [0.41, 0.211]].forEach(([y, r]) => {
    const t = new Mesh(new TorusGeometry(r, 0.0075, 8, 64), thread);
    t.rotation.x = Math.PI / 2; t.position.y = y;
    g.add(t);
  });
  g.children.forEach((c) => { c.position.y -= 0.35; }); // xoay quanh giữa quả
  return weld(g);
}

// Gộp các mảnh cùng chất liệu thành một lưới: cả quả cầu chỉ còn vài lệnh vẽ
function weld(root) {
  root.updateMatrixWorld(true);
  const parts = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (!parts.has(o.material)) parts.set(o.material, []);
    parts.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrixWorld));
  });
  const g = new Group();
  parts.forEach((geos, mat) => g.add(new Mesh(mergeGeometries(geos), mat)));
  return g;
}

function makeShadow() {
  const tex = paint(128, 128, (c) => {
    const r = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(1,20,12,.85)'); r.addColorStop(1, 'rgba(1,20,12,0)');
    c.fillStyle = r; c.fillRect(0, 0, 128, 128);
  });
  const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function makeRenderer(alpha) {
  const r = new WebGLRenderer({ antialias: true, alpha, powerPreference: 'low-power' });
  r.toneMapping = NeutralToneMapping;
  r.toneMappingExposure = 1.05;
  r.domElement.setAttribute('aria-hidden', 'true');
  return r;
}

let court, bird;
try {
  court = makeRenderer(false);
  bird = makeRenderer(true);
} catch { court?.dispose(); /* Không có WebGL: CSS giữ nền sân tĩnh */ }

if (court && bird) {

  const back = new Scene();
  back.background = new Color();
  back.fog = new Fog('#000', 9, 24);
  const net = makeNet(), lamps = makeLamps(), floors = {};
  const shadow = makeShadow();
  back.add(net, lamps, shadow);

  const front = new Scene();
  const shuttle = makeShuttle();
  const key = new DirectionalLight('#ffffff', 2.6); key.position.set(-3, 6, 4);
  const rim = new DirectionalLight('#c4f3ab', 1.5); rim.position.set(4, 2, -5);
  const sky = new HemisphereLight('#f4fff6', '#1c7a4b', 1.15);
  front.add(shuttle, key, rim, sky);

  function dress() {
    const name = look(), L = LOOKS[name];
    if (!floors[name]) { floors[name] = makeFloor(L); back.add(floors[name]); }
    Object.entries(floors).forEach(([k, f]) => { f.visible = k === name; });
    back.background.set(L.hall); back.fog.color.set(L.hall);
    lamps.children.forEach((m, i) => { m.material.opacity = L.lamp - (i >> 1) * 0.13; });
    key.intensity = L.key; sky.intensity = L.sky;
  }
  dress();

  const UP = new Vector3(0, -1, 0); // đế cầu trỏ về -Y
  const v = new Vector3(), fwd = new Vector3(), q = new Quaternion(), spin = new Quaternion();
  const GROUND = 0.26; // tâm quả cầu khi nằm trên sân

  // Mốc bay theo khung hình: [x, y trong -1..1, khoảng cách tới camera], và hướng đế cầu.
  // Sau mốc cuối, quả cầu bay tiếp xuống sân tại land: [x, khoảng cách tới camera]
  const HERO = {
    wide: { pts: [[0.17, 0.42, 2.9], [0.3, 0.6, 3.8], [0.1, 0.66, 6], [-0.14, 0.5, 9], [-0.22, 0.2, 12]], land: [-0.3, 11] },
    tall: { pts: [[0.66, -0.15, 4], [0.7, -0.04, 5], [0.3, 0.3, 7], [-0.1, 0.45, 9], [-0.3, 0.22, 12]], land: [-0.89, 10.5] },
  };
  // Quãng cuộn chia theo chặng: 4 chặng bay, 2 chặng xuống sân, 1 chặng nằm yên
  const LEGS = 7, FLY = 4 / LEGS, LAND = 6 / LEGS;
  const AXIS = new Vector3(0, 1, 0);
  const facing = (...d) => new Quaternion().setFromUnitVectors(UP, new Vector3(...d).normalize());
  const DIRS = [
    [0, facing(-0.62, -0.72, 0.32)], [0.1, facing(-0.62, -0.72, 0.32)], [0.3, facing(0.25, 0.75, -0.6)],
    [0.6, facing(-0.2, 0.1, -1)], [1, facing(-0.15, -0.85, -0.5)], [1.4, facing(-0.3, -1, 0)],
  ];
  // Màn dọc chỉ còn dải sân hẹp cạnh điện thoại: cho quả cầu nằm dọc để khỏi đè lên
  const REST = { wide: facing(-0.72, -0.24, 0.62), tall: facing(0.12, -0.3, 0.95) };

  const dirAt = (t) => {
    for (let i = 1; i < DIRS.length; i++) if (t <= DIRS[i][0]) {
      const [a, qa] = DIRS[i - 1], [b, qb] = DIRS[i];
      return q.copy(qa).slerp(qb, ease((t - a) / (b - a)));
    }
    return q.copy(DIRS[DIRS.length - 1][1]);
  };

  // Điểm trong không gian ứng với [x, y] trên màn hình, cách camera một khoảng cho trước
  const toWorld = (cam, x, y, depth, out) => {
    out.set(x, y, 0.5).unproject(cam).sub(cam.position).normalize();
    const k = depth / out.dot(cam.getWorldDirection(fwd));
    return out.multiplyScalar(k).add(cam.position);
  };

  function heroCam(cam, t) {
    cam.fov = cam.aspect < 0.9 ? 52 : 38;
    cam.position.set(-1.1, 1.75 + t * 0.35, 9.4 - t * 0.9);
    cam.lookAt(0.2, 1.45, 0);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  // Nối mốc bay với chỗ chạm sân thành một đường cong liền, không khựng ở giữa
  function heroCurve(cam) {
    const cfg = cam.aspect < 0.9 ? HERO.tall : HERO.wide;
    if (cfg.curve) return cfg.curve;
    heroCam(cam, 1);
    const [x, depth] = cfg.land, last = cfg.pts[cfg.pts.length - 1];
    const y0 = toWorld(cam, x, 0, depth, v).y, y1 = toWorld(cam, x, -1, depth, v).y;
    const y = (GROUND - y0) / (y0 - y1); // độ cao trên màn hình của điểm nằm sát sân
    const mid = [(last[0] + x) / 2, last[1] + (y - last[1]) * 0.42, (last[2] + depth) / 2];
    return cfg.curve = new CatmullRomCurve3([...cfg.pts, mid, [x, y, depth]].map((a) => new Vector3(...a)));
  }

  function heroPose(cam, p, intro) {
    const curve = heroCurve(cam);
    heroCam(cam, Math.min(p / FLY, 1));
    const c = curve.getPoint(clamp01(p / LAND));
    toWorld(cam, c.x, c.y + (1 - intro) * 1.6, c.z, shuttle.position);
    const settle = ease((p - LAND + 0.02) / 0.1);
    shuttle.position.y += Math.sin(clamp01((p - LAND) / 0.09) * Math.PI) * 0.16;
    shuttle.scale.setScalar(0.9);
    spin.setFromAxisAngle(AXIS, Math.min(p, LAND) / FLY * 9 + (1 - intro) * 3);
    shuttle.quaternion.copy(dirAt(p / FLY)).slerp(cam.aspect < 0.9 ? REST.tall : REST.wide, settle).multiply(spin);
    const h = Math.max(shuttle.position.y - GROUND, 0);
    shadow.position.set(shuttle.position.x, 0.01, shuttle.position.z);
    shadow.scale.setScalar(0.8 + h * 0.25);
    shadow.material.opacity = 0.85 / (1 + h * 0.8);
  }

  // Cú rơi cuối trang: chạm đúng vạch biên
  function closePose(cam, p) {
    const tall = cam.aspect < 0.9;
    cam.fov = tall ? 50 : 36;
    const line = new Vector3(COURT.w / 2, 0, COURT.l / 2 - 2.2);
    cam.position.set(line.x - (tall ? 0.1 : 1.15), 2.7, line.z + 2.5);
    cam.lookAt(line.x - (tall ? 0 : 1.15), tall ? 0 : 0.1, line.z + (tall ? 0.72 : -0.1));
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const t = clamp01(p / 0.62), drop = 1 - Math.pow(t, 1.5);
    const settle = ease((p - 0.6) / 0.22);
    const bounce = Math.sin(clamp01((p - 0.62) / 0.2) * Math.PI) * 0.16;
    shuttle.scale.setScalar(0.85);
    shuttle.position.set(line.x - 0.05 + drop * 0.5, 0.33 - settle * 0.08 + drop * (tall ? 0.95 : 1.25) + bounce, line.z - drop * 1.2);
    const down = new Quaternion().setFromUnitVectors(UP, new Vector3(-0.1, -1, 0.15).normalize());
    const lie = new Quaternion().setFromUnitVectors(UP, new Vector3(-0.72, -0.24, 0.62).normalize());
    spin.setFromAxisAngle(new Vector3(0, 1, 0), t * 5);
    shuttle.quaternion.copy(down).slerp(lie, settle).multiply(spin);
    shadow.position.set(shuttle.position.x + 0.05, 0.01, line.z - drop * 1.2 + 0.05);
    shadow.scale.setScalar(0.75 + drop * 1.1);
    shadow.material.opacity = 0.9 - drop * 0.6;
  }

  const stages = [...document.querySelectorAll('[data-court]')].map((el) => ({
    el,
    act: el.closest('[data-sc-act]'),
    phone: el.parentElement.querySelector('.hero__phone'),
    pose: el.dataset.court === 'close' ? closePose : heroPose,
    back: el.querySelector('[data-layer="court"]'),
    front: el.querySelector('[data-layer="shuttle"]'),
    cam: new PerspectiveCamera(38, 1, 0.1, 60),
    last: null, visible: false, p: null, intro: reduce ? 1 : 0, start: 0,
  }));

  function size(s) {
    const r = s.el.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
    s.w = Math.round(r.width * dpr); s.h = Math.round(r.height * dpr);
    s.cam.aspect = s.w / s.h;
    s.dpr = dpr;
    // Lớp quả cầu chỉ cần một ô vừa quả lúc to nhất, không cần kín màn hình
    let d = 0;
    for (let i = 0; i <= 24; i++) { s.pose(s.cam, i / 24, 1); d = Math.max(d, reach(s)); }
    s.box = Math.ceil(d * 2);
    s.last = null;
  }

  // Bán kính quả cầu trên màn hình, tính bằng điểm ảnh canvas (dư 20% cho méo phối cảnh)
  function reach(s) {
    const depth = v.copy(shuttle.position).applyMatrix4(s.cam.matrixWorldInverse).z;
    return shuttle.scale.x * 0.66 * 1.2 * (s.h / 2) / (Math.max(-depth, 0.5) * Math.tan(s.cam.fov * Math.PI / 360));
  }

  // Dời ô theo quả cầu và chỉ vẽ phần khung hình nằm trong ô
  function drawBird(s) {
    v.copy(shuttle.position).project(s.cam);
    const x = Math.round((v.x + 1) / 2 * s.w - s.box / 2), y = Math.round((1 - v.y) / 2 * s.h - s.box / 2);
    s.cam.setViewOffset(s.w, s.h, x, y, s.box, s.box);
    bird.domElement.style.transform = `translate3d(${x / s.dpr}px,${y / s.dpr}px,0)`;
    bird.render(front, s.cam);
    s.cam.clearViewOffset();
  }

  // Đưa hai canvas vào màn sắp vẽ; chỉ đổi kích thước khi thật sự khác
  let host = null;
  const fit = (r, w, h) => {
    const c = r.domElement;
    if (c.width === w && c.height === h) return false;
    r.setSize(w, h, false);
    return true;
  };
  function mount(s) {
    if (host !== s) {
      if (host) host.last = null;
      s.back.after(court.domElement);
      s.front.after(bird.domElement);
      host = s;
    }
    fit(court, s.w, s.h);
    if (fit(bird, s.box, s.box)) bird.domElement.style.width = bird.domElement.style.height = `${s.box / s.dpr}px`;
  }

  function progress(s) {
    const r = s.act.getBoundingClientRect();
    return clamp01(-r.top / Math.max(r.height - innerHeight, 1));
  }

  function draw(s, now) {
    let p = progress(s);
    if (reduce) p = s.pose === closePose ? 1 : 0;
    // Lướt theo vị trí cuộn thay vì bám cứng: ngón tay cuộn không đều, quả cầu vẫn bay đều
    else if (s.p !== null) {
      const next = s.p + (p - s.p) * (1 - Math.exp(-Math.min(now - s.at, 100) / GLIDE));
      p = Math.abs(p - next) < 0.0005 ? p : next;
    }
    s.p = p; s.at = now;
    // Hình điện thoại lướt cùng nhịp với quả cầu
    if (s.phone && !reduce) s.phone.style.setProperty('--sc-p', p.toFixed(4));
    if (s.pose === heroPose && s.intro < 1) {
      s.start ||= now;
      const t = clamp01((now - s.start) / 1100);
      s.intro = 1 - Math.pow(1 - t, 4);
    }
    const id = p.toFixed(4) + s.intro.toFixed(3);
    if (id === s.last) return;
    s.last = id;
    mount(s);
    s.pose(s.cam, p, s.intro);
    net.visible = s.pose === heroPose;
    court.render(back, s.cam);
    drawBird(s);
    s.el.classList.add('is-live');
  }

  let raf = 0;
  const loop = (now) => {
    raf = 0;
    const live = stages.filter((s) => s.visible);
    live.forEach((s) => draw(s, now));
    if (live.length) raf = requestAnimationFrame(loop);
  };
  const wake = () => { raf ||= requestAnimationFrame(loop); };

  stages.forEach(size);
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => {
      const s = stages.find((x) => x.el === e.target);
      s.visible = e.isIntersecting;
      if (!s.visible) s.p = null; // vào lại màn thì đặt đúng chỗ ngay
    });
    wake();
  }, { rootMargin: '10%' });
  stages.forEach((s) => io.observe(s.el));

  // iOS có thể thu hồi WebGL khi trang nằm nền: vẽ lại khi được trả
  [court, bird].forEach((r) => r.domElement.addEventListener('webglcontextrestored', () => {
    stages.forEach((s) => { s.last = null; }); wake();
  }));

  addEventListener('themechange', () => {
    dress();
    stages.forEach((s) => { s.last = null; if (s.visible) draw(s, performance.now()); });
  });

  let lastW = innerWidth, t = 0;
  addEventListener('resize', () => {
    // Thanh địa chỉ di động co giãn chỉ đổi chiều cao: bỏ qua để không giật
    if (innerWidth === lastW && matchMedia('(pointer: coarse)').matches) return;
    lastW = innerWidth;
    clearTimeout(t); t = setTimeout(() => { stages.forEach(size); wake(); }, 120);
  });
}
