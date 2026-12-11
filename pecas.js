// Rebird — as peças. Dez sólidos de tamanho fixo que se reencaixam a cada forma.
// Lê window.VS = { state, anchor, visible, paused } definido em app.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const VS = (window.VS = window.VS || { state: 0, anchor: 'hero', visible: true, paused: false });
const canvas = document.getElementById('pecas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const H = Math.PI / 2;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-webgl');
}

if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  camera.position.set(0, 0, 12);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const key = new THREE.DirectionalLight(0xfff6e6, 2.2); key.position.set(-4, 6, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc3fd6a, 1.6); rim.position.set(5, -2, -4); scene.add(rim);
  const glow = new THREE.PointLight(0xc3fd6a, 6, 7, 1.6); scene.add(glow);

  // ---------- materiais ----------
  // vidro por mistura alfa: deixa ver as peças de trás e o clarão da página (sem passe extra de transmissão)
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fb096, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false });
  const graphite = () => new THREE.MeshPhysicalMaterial({ color: 0x232824, metalness: 0.82, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: 0xc3fd6a, emissiveIntensity: 0 });
  const bone = new THREE.MeshPhysicalMaterial({ color: 0xe4e1d6, roughness: 0.52, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const lime = new THREE.MeshStandardMaterial({ color: 0x9fd94e, emissive: 0xb6f25c, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.1 });
  const limeK = new THREE.MeshStandardMaterial({ color: 0x9fd94e, emissive: 0xb6f25c, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2 });

  // ---------- peças (tamanho fixo) ----------
  const rig = new THREE.Group(); scene.add(rig);
  const box = (w, h, d, r, mat) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat); rig.add(m); return m; };
  const P = box(3.4, 1.9, 0.1, 0.045, glass);                       // painel
  const C = [0, 1, 2].map(() => box(0.7, 1.6, 0.22, 0.05, graphite())); // colunas
  C[0].material.emissive.set(0xe4e1d6); // a coluna que vira a haste do R acende em marfim, não em lima
  const T = [0, 1, 2, 3].map(() => box(0.4, 0.4, 0.14, 0.04, bone));   // ladrilhos
  const B = box(1.7, 0.16, 0.16, 0.05, lime);                        // barra (a alavanca)
  const K = box(0.46, 0.46, 0.46, 0.07, limeK);                      // cubo
  P.renderOrder = 2;
  // contorno do painel, como traço de desenho técnico
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 1.9, 0.1)), new THREE.LineBasicMaterial({ color: 0xc3fd6a, transparent: true, opacity: 0.42 }));
  outline.renderOrder = 3; P.add(outline);
  const pieces = [P, ...C, ...T, B, K]; // índices: 0 P · 1-3 C · 4-7 T · 8 B · 9 K

  // ---------- formas ----------
  // cada forma: rig [rx, ry], float (amplitude do repouso), e por peça [x,y,z, rx,ry,rz]
  const a = 0.40; // abertura do V
  const R1 = 1.2, R2 = 2.25, d45 = Math.SQRT1_2;
  const spoke = (ang, r) => [Math.cos(ang) * r, Math.sin(ang) * r];
  const S = [
    { // 0 · peças soltas
      name: 'Peças soltas', rig: [0.05, -0.35], float: 1,
      p: [
        [0.15, 0.0, -0.9, 0.12, -0.5, 0.06],
        [-1.45, 0.45, 0.3, 0.3, 0.45, -0.32], [0.25, -0.35, 0.6, -0.2, 0.65, 0.16], [1.6, 0.55, -0.1, 0.2, -0.3, 0.5],
        [-0.75, -1.25, 0.8, 0.5, 0.4, 0.3], [1.15, -1.2, 0.9, -0.4, 0.3, -0.5], [-0.3, 1.35, 0.4, 0.3, -0.6, 0.2], [2.05, -0.45, 0.7, 0.6, 0.2, 0.9],
        [-0.45, 0.7, 1.15, 0.1, 0.25, -0.5],
        [0.95, 1.3, 0.7, 0.5, 0.6, 0.1],
      ],
    },
    { // 1 · CRM (quadro em colunas)
      name: 'CRM', rig: [-0.06, -0.48], float: 0.12,
      p: [
        [0, 0, 0, 0, 0, 0],
        [-1.1, -0.12, 0.2, 0, 0, 0], [0, -0.12, 0.2, 0, 0, 0], [1.1, -0.12, 0.2, 0, 0, 0],
        [-1.1, 0.38, 0.42, 0, 0, 0], [-1.1, -0.12, 0.42, 0, 0, 0], [0, 0.38, 0.42, 0, 0, 0], [1.1, 0.38, 0.42, 0, 0, 0],
        [-0.6, 0.83, 0.2, 0, 0, 0],
        [2.0, -0.7, 0.45, 0.6, 0.7, 0.2],
      ],
    },
    { // 2 · sistema de gestão (maquete com barras)
      name: 'Sistema de gestão', rig: [0.52, -0.62], float: 0.1,
      p: [
        [0, -0.6, 0, -H, 0, 0],
        [-0.95, -0.9, -0.35, 0, 0, 0], [-0.15, -0.4, -0.35, 0, 0, 0], [0.65, 0.1, -0.35, 0, 0, 0],
        [-1.25, -0.47, 0.5, -H, 0, 0], [-0.75, -0.47, 0.5, -H, 0, 0], [-0.25, -0.47, 0.5, -H, 0, 0], [0.25, -0.47, 0.5, -H, 0, 0],
        [-0.15, 0.68, -0.35, 0, 0, 0.56],
        [1.3, -0.32, 0.35, 0, 0.5, 0],
      ],
    },
    { // 3 · aplicativo (aparelho em pé)
      name: 'Aplicativo', rig: [-0.04, 0.32], float: 0.1,
      p: [
        [0, 0, 0, 0, 0, H],
        [0, 0.9, 0.2, 0, 0, H], [0, 0.1, 0.2, 0, 0, H], [0, -0.7, 0.2, 0, 0, H],
        [-0.66, -1.4, 0.18, 0, 0, 0], [-0.22, -1.4, 0.18, 0, 0, 0], [0.22, -1.4, 0.18, 0, 0, 0], [0.66, -1.4, 0.18, 0, 0, 0],
        [0, 1.5, 0.2, 0, 0, 0],
        [0.98, 1.72, 0.3, 0.3, 0.4, 0.2],
      ],
    },
    { // 4 · integrações (eixo e raios)
      name: 'Integrações', rig: [0.22, -0.3], float: 0.16, spinK: true,
      p: [
        [0, 0, -0.75, 0, 0, 0],
        [...spoke(3 * H / 2, R1), 0.1, 0, 0, 3 * H / 2 - H], [...spoke(5 * H / 2, R1), 0.1, 0, 0, 5 * H / 2 - H], [...spoke(7 * H / 2, R1), 0.1, 0, 0, 7 * H / 2 - H],
        [...spoke(3 * H / 2, R2), 0.1, 0, 0, 0.78], [...spoke(5 * H / 2, R2), 0.1, 0, 0, 0.78], [...spoke(7 * H / 2, R2), 0.1, 0, 0, 0.78], [R2 * d45, R2 * d45, 0.1, 0, 0, 0.78],
        [R1 * d45, R1 * d45, 0.1, 0, 0, H / 2],
        [0, 0, 0.15, 0, 0, 0],
      ],
    },
    { // 5 · IA aplicada (camadas compactas)
      name: 'IA aplicada', rig: [0.5, 0.7], float: 0.06, breath: true,
      p: [
        [0, -0.62, 0, -H, 0, 0],
        [-0.8, -0.34, 0, -H, 0, 0], [0, -0.34, 0, -H, 0, 0], [0.8, -0.34, 0, -H, 0, 0],
        [-0.26, -0.02, -0.26, -H, 0, 0], [0.26, -0.02, -0.26, -H, 0, 0], [-0.26, -0.02, 0.26, -H, 0, 0], [0.26, -0.02, 0.26, -H, 0, 0],
        [0, -0.45, 0.82, 0, 0, 0],
        [0, 0.42, 0, 0, 0, 0],
      ],
    },
    { // 6 · fecho (o R da marca: uma coluna é a haste, os quatro ladrilhos são o bojo, a barra de lima é a perna)
      name: 'Rebird', rig: [0.06, -0.34], float: 0.06, mark: true,
      p: [
        [0, 0, -0.3, 0, 0, 0],
        [-0.52, -0.16, 0.12, 0, 0, 0], [-0.72, -1.07, 0, -H, 0, H], [0.92, -1.07, 0, -H, 0, H],
        [0.13, 0.43, 0.16, 0, 0, 0], [0.55, 0.43, 0.16, 0, 0, 0], [0.13, 0.01, 0.16, 0, 0, 0], [0.55, 0.01, 0.16, 0, 0, 0],
        [0.07, -0.215, -0.1, 0, 0, -0.9],
        [0.68, -0.73, 0.0, 0, 0, 0],
      ],
    },
  ];
  window.VS_NAMES = S.map(s => s.name);

  // alvos pré-calculados
  const tgt = S.map(s => s.p.map(v => ({ pos: new THREE.Vector3(v[0], v[1], v[2]), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(v[3], v[4], v[5])) })));
  const s0 = tgt[VS.state] ? VS.state : 0;
  pieces.forEach((m, i) => { m.position.copy(tgt[s0][i].pos); m.quaternion.copy(tgt[s0][i].quat); m.userData = { ph: i * 1.7 + 0.3, k: 3.2 + ((i * 37) % 10) * 0.22 }; });

  // ---------- enquadramento ----------
  const anchor = { x: 0, y: 0, s: 1 };
  const cur = { x: 0, y: 0, s: 1, rx: 0.05, ry: -0.35, float: 1, mark: 0, init: false };
  function layout() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  // a peça segue o espaço reservado (.slot) da seção ativa; a troca de espaço é amortecida por um desvio que decai
  const slots = {}; document.querySelectorAll('[data-slot]').forEach(el => (slots[el.dataset.slot] = el));
  const off = { x: 0, y: 0, s: 0 }; let lastSlot = null;
  function frameFor(name) {
    const el = slots[name] || slots.hero, r = el.getBoundingClientRect();
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const u = visH / innerHeight; // unidades de mundo por pixel
    anchor.x = (r.left + r.width / 2 - innerWidth / 2) * u;
    anchor.y = (innerHeight / 2 - (r.top + r.height / 2)) * u;
    anchor.s = Math.min(1.05, (r.width * u) / 4.6, (r.height * u) / 3.9);
    if (lastSlot && lastSlot !== name) { off.x += cur.x - anchor.x; off.y += cur.y - anchor.y; off.s += cur.s - anchor.s; }
    lastSlot = name;
  }
  addEventListener('resize', () => { layout(); });
  layout();

  // ---------- ponteiro ----------
  const ptr = { x: 0, y: 0 };
  addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth - 0.5; ptr.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  // ---------- laço ----------
  const clock = new THREE.Timer();
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let t = 0, running = false, opacity = 1;
  const damp = (c, tg, k, dt) => c + (tg - c) * (1 - Math.exp(-k * dt));

  function tick() {
    if (!running) return;
    clock.update(); const dt = Math.min(clock.getDelta(), 0.1);
    const still = reduce || VS.paused;
    if (!still) t += dt;
    const st = S[VS.state] || S[0], tg = tgt[VS.state] || tgt[0];
    const snap = reduce ? 40 : 1;

    frameFor(VS.anchor);
    if (!cur.init) { cur.init = true; cur.rx = st.rig[0]; cur.ry = st.rig[1]; cur.float = st.float; cur.mark = st.mark ? 1 : 0; }
    off.x = damp(off.x, 0, 3.4 * snap, dt); off.y = damp(off.y, 0, 3.4 * snap, dt); off.s = damp(off.s, 0, 3.4 * snap, dt);
    cur.x = anchor.x + off.x; cur.y = anchor.y + off.y; cur.s = anchor.s + off.s;
    cur.rx = damp(cur.rx, st.rig[0] + (still ? 0 : ptr.y * 0.12), 3 * snap, dt);
    cur.ry = damp(cur.ry, st.rig[1] + (still ? 0 : ptr.x * 0.22 + Math.sin(t * 0.35) * 0.09), 3 * snap, dt);
    cur.float = damp(cur.float, st.float, 2.5 * snap, dt);
    cur.mark = damp(cur.mark, st.mark ? 1 : 0, 2.2 * snap, dt);
    rig.position.set(cur.x, cur.y, 0); rig.scale.setScalar(cur.s); rig.rotation.set(cur.rx, cur.ry, 0);

    for (let i = 0; i < pieces.length; i++) {
      const m = pieces[i], u = m.userData, g = tg[i];
      v.copy(g.pos);
      const f = still ? 0 : cur.float;
      v.x += Math.sin(t * 0.6 + u.ph) * 0.07 * f; v.y += Math.cos(t * 0.5 + u.ph * 1.3) * 0.11 * f; v.z += Math.sin(t * 0.4 + u.ph * 0.7) * 0.06 * f;
      if (st.breath && !still) v.y += (g.pos.y + 0.62) * 0.22 * (0.5 + 0.5 * Math.sin(t * 1.1));
      q.copy(g.quat);
      if (f > 0.01) { e.set(Math.sin(t * 0.3 + u.ph) * 0.12 * f, Math.cos(t * 0.27 + u.ph) * 0.16 * f, 0); q.multiply(new THREE.Quaternion().setFromEuler(e)); }
      if (st.spinK && i === 9 && !still) { e.set(t * 0.5, t * 0.7, 0); q.setFromEuler(e); }
      const k = u.k * snap;
      m.position.x = damp(m.position.x, v.x, k, dt); m.position.y = damp(m.position.y, v.y, k, dt); m.position.z = damp(m.position.z, v.z, k, dt);
      m.quaternion.slerp(q, 1 - Math.exp(-k * dt));
    }
    // no fecho, a haste do R acende em marfim; a perna é a barra de lima
    C[0].material.emissiveIntensity = cur.mark * 0.8;
    glow.position.copy(B.position).applyMatrix4(rig.matrixWorld); glow.position.z += 0.8;

    const want = VS.visible ? 1 : 0;
    opacity = damp(opacity, want, 6, dt);
    canvas.style.opacity = opacity.toFixed(3);
    if (opacity > 0.01) renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  function start() { if (!running) { running = true; clock.update(); requestAnimationFrame(tick); } }
  function stop() { running = false; }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); stop(); document.documentElement.classList.add('no-webgl'); });
  start();
  document.documentElement.classList.add('webgl');
}
