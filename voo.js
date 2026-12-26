/* Rebird — o voo. Uma ave de papel acompanha a leitura da página.
   A tela fica presa atrás do conteúdo; cada seção reserva um «ar» (data-fly) e a ave vai de um ao outro.
   Cenas: abertura (voa) · panfleto (a folha aberta, parada) · conversa (dobra-se e volta a voar)
   · metodo (atravessa cinco molduras, uma por elemento) · prova (três no ar) · fecho (pousa atrás do vidro e vira o balão de conversa).
   As cores e as luzes vêm do tema da página (variáveis CSS), claro ou escuro.
   Sem WebGL, a página fica com o desenho estático da abertura. Movimento reduzido: um quadro por rolagem. */
import * as THREE from 'three';
import { pose, abrir, VERTICES, TRIANGULOS } from './ave.js';

const raiz = document.documentElement;
const tela = document.getElementById('voo');
const ares = Array.from(document.querySelectorAll('[data-fly]'));
const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
const botoes = Array.from(document.querySelectorAll('[data-motion]'));

const CENAS = {
  abertura: { rumo: 0.85, dobra: 0, bando: 0, molduras: 0, pouso: 0 },
  panfleto: { rumo: 0.4,  dobra: 1, bando: 0, molduras: 0, pouso: 0 },
  conversa: { rumo: 0.6,  dobra: 0, bando: 0, molduras: 0, pouso: 0 },
  metodo:   { rumo: Math.PI, dobra: 0, bando: 0, molduras: 1, pouso: 0 },
  prova:    { rumo: 1.25, dobra: 0, bando: 1, molduras: 0, pouso: 0 },
  fecho:    { rumo: 0.85, dobra: 0, bando: 0, molduras: 0, pouso: 1 },
};

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { renderer = null; }
if (!renderer || !ares.length) raiz.classList.add('sem-voo'); else iniciar();

function iniciar() {
  raiz.classList.add('com-voo');
  const estreito = matchMedia('(max-width: 759px)');
  const DIST = 12, FOV = 35, META = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DIST; /* meia altura do quadro, no plano da ave */
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60); camera.position.set(0, 0, DIST);
  cena.fog = new THREE.Fog(0x12161b, DIST - 1, DIST + 17);
  const ambiente = new THREE.AmbientLight(0xffffff, 1.5); cena.add(ambiente);
  const sol = new THREE.DirectionalLight(0xffffff, 1.9); sol.position.set(-2.5, 4.5, 3); cena.add(sol);

  /* ---------- as aves: a principal e duas companheiras ---------- */
  const papel = new THREE.MeshLambertMaterial({ color: 0xf1e4cc, side: THREE.DoubleSide, flatShading: true, transparent: true });
  const vertices = new Float32Array(VERTICES * 3);
  function novaAve() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRIANGULOS * 9), 3));
    const m = new THREE.Mesh(g, papel.clone()); m.rotation.order = 'YXZ'; m.frustumCulled = false; cena.add(m);
    /* a sombra: a mesma forma, chapada, um pouco atrás e abaixo, como papel diante de uma parede */
    const sombra = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1b1a1e, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    sombra.rotation.order = 'YXZ'; sombra.frustumCulled = false; sombra.renderOrder = -1; cena.add(sombra); m.userData.sombra = sombra;
    return m;
  }
  function sombrear(a, forca) {
    const sb = a.userData.sombra; sb.visible = a.visible && forca > 0.004; if (!sb.visible) return;
    const e = a.scale.x; sb.position.set(a.position.x + 0.3 * e, a.position.y - 0.42 * e, a.position.z - 0.9);
    sb.rotation.copy(a.rotation); sb.scale.setScalar(e * 1.04); sb.material.opacity = forca;
  }
  function vestir(ave, dobra, fase, amplitude, emBalao = 0) {
    const a = ave.geometry.attributes.position; abrir(a.array, pose(vertices, dobra, fase, amplitude, emBalao)); a.needsUpdate = true; ave.geometry.computeVertexNormals();
  }
  const ave = novaAve();
  const bando = [novaAve(), novaAve()];
  const LUGAR = [[-2.3, 0.75, -2.6, 0.62, 1.7], [-1.15, -0.95, -4.6, 0.5, 3.4]]; /* x, y, z, escala, fase */

  /* ---------- as molduras do método: cinco, uma por elemento ---------- */
  const molduras = [];
  const forma = new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3(x * 2.25, y * 1.6, 0)));
  for (let i = 0; i < 5; i++) {
    const l = new THREE.LineLoop(forma, new THREE.LineBasicMaterial({ color: 0xe9e5dc, transparent: true, opacity: 0 }));
    l.frustumCulled = false; cena.add(l); molduras.push(l);
  }

  /* ---------- o ar: riscos de vento e poeira, que passam no sentido contrário ao voo ---------- */
  const CAIXA = new THREE.Vector3(15, 7.5, 11), FUNDO = -9; /* meia largura, meia altura, meia profundidade; centro em z */
  const NR = estreito.matches ? 70 : 130, NP = estreito.matches ? 120 : 260;
  let s = 20261226; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const riscoBase = new Float32Array(NR * 4), poeiraBase = new Float32Array(NP * 3);
  for (let i = 0; i < NR; i++) { riscoBase[i * 4] = (R() * 2 - 1) * CAIXA.x; riscoBase[i * 4 + 1] = (R() * 2 - 1) * CAIXA.y; riscoBase[i * 4 + 2] = (R() * 2 - 1) * CAIXA.z; riscoBase[i * 4 + 3] = 0.35 + R() * 1.5; }
  for (let i = 0; i < NP * 3; i += 3) { poeiraBase[i] = (R() * 2 - 1) * CAIXA.x; poeiraBase[i + 1] = (R() * 2 - 1) * CAIXA.y; poeiraBase[i + 2] = (R() * 2 - 1) * CAIXA.z; }
  const riscoGeo = new THREE.BufferGeometry(); riscoGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NR * 6), 3));
  const riscos = new THREE.LineSegments(riscoGeo, new THREE.LineBasicMaterial({ color: 0xe9e5dc, transparent: true, opacity: 0.2 })); riscos.frustumCulled = false; cena.add(riscos);
  const poeiraGeo = new THREE.BufferGeometry(); poeiraGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const poeira = new THREE.Points(poeiraGeo, new THREE.PointsMaterial({ color: 0xe9e5dc, size: 0.05, transparent: true, opacity: 0.5, sizeAttenuation: true })); poeira.frustumCulled = false; cena.add(poeira);
  const deriva = new THREE.Vector3();
  const volta = (v, meia) => ((((v + meia) % (2 * meia)) + 2 * meia) % (2 * meia)) - meia;

  /* ---------- cores: seguem a paleta escolhida na página ---------- */
  const cor = new THREE.Color(), corPapel = new THREE.Color(0xf1e4cc), corAgua = new THREE.Color(0x0b6e73);
  const tema = { sombra: 0, ar: 1 };
  function lerCor(nome, reserva) { const v = getComputedStyle(raiz).getPropertyValue(nome).trim(); try { cor.set(v || reserva); } catch (e) { cor.set(reserva); } return cor; }
  function lerNumero(nome, reserva) { const v = parseFloat(getComputedStyle(raiz).getPropertyValue(nome)); return Number.isFinite(v) ? v : reserva; }
  function pintar() {
    cena.fog.color.copy(lerCor('--bg', '#131211'));
    corPapel.copy(lerCor('--paper', '#F1E4CC')); corAgua.copy(lerCor('--agua', '#0B6E73'));
    bando.forEach(a => a.material.color.copy(corPapel));
    const t = lerCor('--ink', '#E6EAEE'); riscos.material.color.copy(t); poeira.material.color.copy(t); molduras.forEach(m => m.material.color.copy(lerCor('--moldura', '#3ABAC2')));
    ambiente.intensity = lerNumero('--luz-ambiente', 1.5); sol.intensity = lerNumero('--luz-sol', 1.9);
    tema.sombra = lerNumero('--sombra', 0); tema.ar = lerNumero('--ar', 1);
    sujo = true;
  }

  /* ---------- medidas ---------- */
  let L = 1, A = 1, sujo = true;
  function medir() {
    /* a tela tem a altura maior do aparelho (100lvh): mede-se por ela, não pela janela */
    const l = tela.clientWidth || window.innerWidth, a = tela.clientHeight || window.innerHeight; if (!l || !a) return;
    /* no celular a barra do navegador muda a altura a cada rolagem: só refaz quando a largura muda ou a altura muda muito */
    if (l === L && Math.abs(a - A) < 130 && A > 1) return;
    L = l; A = a;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(l, a, false);
    camera.aspect = l / a; camera.updateProjectionMatrix(); sujo = true;
  }

  /* ---------- estado ---------- */
  const alvo = { x: 0, y: 0, e: 1, vis: 0, cena: CENAS.abertura, nome: 'abertura', avanco: 0 };
  const st = { x: 3, y: 0.5, e: 1, vis: 0, rumo: 0.85, dobra: 0, bando: 0, molduras: 0, pouso: 0, rolo: 0, vx: 0, passo: 0, pronto: false };
  let pousoNaPagina = -1;
  const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let tempo = 0, fase = 0, antes = 0, quadroPedido = 0, pausado = false, rolagem = window.scrollY, impulso = 0;
  const parado = () => reduzido.matches || pausado;

  function mirar() {
    /* o ar mais presente na tela manda */
    let melhor = null, area = 0, caixa = null;
    for (const el of ares) {
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const v = Math.max(0, Math.min(r.bottom, A) - Math.max(r.top, 0)) * Math.max(0, Math.min(r.right, L) - Math.max(r.left, 0));
      if (v > area) { area = v; melhor = el; caixa = r; }
    }
    if (!melhor) { alvo.vis = 0; return; }
    const cx = caixa.left + caixa.width / 2, cy = caixa.top + caixa.height / 2;
    const visivel = Math.max(0, Math.min(caixa.bottom, A) - Math.max(caixa.top, 0)) / Math.min(caixa.height, A);
    /* na tela estreita o ar fica acima do texto: a ave só aparece com o ar bem à vista, para não ficar sobre a leitura */
    alvo.vis = Math.min(1, Math.max(0, (visivel - (estreito.matches ? 0.45 : 0.18)) / 0.4));
    alvo.x = ((cx / L) * 2 - 1) * META * camera.aspect;
    alvo.y = -((Math.min(A * 0.86, Math.max(A * 0.14, cy)) / A) * 2 - 1) * META;
    /* a envergadura (3,5) ocupa até 70% da largura do ar e nunca passa da altura dele */
    const larguraMundo = (caixa.width / L) * 2 * META * camera.aspect, alturaMundo = (Math.min(caixa.height, A) / A) * 2 * META;
    alvo.nome = melhor.dataset.fly; alvo.cena = CENAS[alvo.nome] || CENAS.abertura;
    if (alvo.nome === 'fecho') {
      /* o ar do fecho é o lugar do ícone no cartão de vidro. A ave chega maior, por cima, e pousa do tamanho dele.
         O pouso completa-se quando o lugar chega ao meio da tela, ou quando a página acaba. */
      const resto = Math.max(0, document.documentElement.scrollHeight - (window.scrollY + window.innerHeight));
      alvo.avanco = Math.max(Math.min(1, Math.max(0, (A * 0.92 - cy) / (A * 0.42))), 1 - Math.min(1, resto / (A * 0.22)));
      const m = suave(0.35, 0.9, alvo.avanco);
      const fino = estreito.matches;
      const eLugar = larguraMundo * 0.8 / 1.9, eVoo = fino ? eLugar * 1.6 : Math.min(1.1, Math.max(0.5, eLugar * 3.2));
      alvo.e = eVoo + (eLugar - eVoo) * m;
      /* na tela estreita a ave chega pelo lado vazio do cartão, à direita, e não por cima do texto */
      if (fino) { alvo.x += (1 - m) * 2 * eVoo; alvo.y += (1 - m) * 0.3 * eVoo; }
      else { alvo.x += -(1 - m) * 1.1 * eVoo; alvo.y += (1 - m) * 1.5 * eVoo; }
    } else {
      alvo.avanco = 0;
      alvo.e = Math.min(1.6, Math.max(0.42, Math.min(larguraMundo * (alvo.nome === 'abertura' ? 0.95 : 0.9), alturaMundo * 1.15) / 3.5));
    }
  }

  function rumoCurto(de, para) { let d = (para - de) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return de + d; }

  function passo(dt) {
    const c = alvo.cena, k = (v) => 1 - Math.exp(-dt * v);
    if (!st.pronto || parado()) {
      st.x = alvo.x; st.y = alvo.y; st.e = alvo.e; st.vis = alvo.vis; st.rumo = c.rumo; st.dobra = c.dobra; st.bando = c.bando; st.molduras = c.molduras; st.pouso = c.pouso * suave(0.35, 0.9, alvo.avanco); st.rolo = 0; st.pronto = true;
    } else {
      const x0 = st.x;
      st.x += (alvo.x - st.x) * k(2.6); st.y += (alvo.y - st.y) * k(3.4); st.e += (alvo.e - st.e) * k(2.6);
      st.vis += (alvo.vis - st.vis) * k(4);
      st.rumo += (rumoCurto(st.rumo, c.rumo) - st.rumo) * k(2.2);
      st.dobra += (c.dobra - st.dobra) * k(c.dobra > st.dobra ? 2.4 : 3.2);
      st.bando += (c.bando - st.bando) * k(1.5);
      st.molduras += (c.molduras - st.molduras) * k(3);
      st.pouso += (c.pouso * suave(0.35, 0.9, alvo.avanco) - st.pouso) * k(3);
      /* inclina-se para o lado para onde vai */
      st.vx += ((st.x - x0) / Math.max(dt, 0.001) - st.vx) * k(6);
      st.rolo += (Math.max(-0.6, Math.min(0.6, -st.vx * 0.09)) - st.rolo) * k(4);
    }
    st.passo += ((window.rebirdPasso || 0) - st.passo) * (parado() ? 1 : k(5));
  }

  function desenhar() {
    const voa = 1 - st.dobra; /* 1 em voo, 0 folha */
    /* em trânsito entre dois ares a ave cruza o texto: esmaece até chegar perto do destino */
    const vis = st.vis * (1 - 0.8 * suave(0.5, 2, Math.hypot(st.x - alvo.x, st.y - alvo.y)));
    /* a ave; q é o quanto ela já é balão */
    const q = st.pouso, voaLivre = voa * (1 - q);
    const plana = 0.55 + 0.45 * Math.sin(tempo * 0.41);            /* alterna bater e planar */
    vestir(ave, st.dobra, fase, voaLivre * (0.55 + 0.45 * plana), q);
    const balanco = Math.sin(tempo * 0.9) * 0.12;
    ave.position.set(st.x, st.y + balanco * voaLivre + Math.sin(tempo * 0.55) * 0.18 * st.dobra, 0);
    ave.scale.setScalar(st.e * (1 + (estreito.matches ? 0.3 : 0.55) * st.dobra)); /* a folha aberta é pequena: mostra-se maior */
    const ry = st.rumo * voa + (0.4 + Math.sin(tempo * 0.37) * 0.55) * st.dobra;
    const rx = 0.3 * voa + (1.05 + Math.sin(tempo * 0.52) * 0.22) * st.dobra;
    const rz = st.rolo * voa + Math.sin(tempo * 0.43) * 0.16 * st.dobra;
    ave.rotation.y = ry * (1 - q); ave.rotation.x = rx + (Math.PI / 2 - rx) * q; ave.rotation.z = rz * (1 - q);
    ave.material.color.copy(corPapel).lerp(corAgua, q);
    /* pousada, a ave dá lugar ao ícone nítido que está na página, sobre o vidro */
    const troca = suave(0.82, 1, q);
    ave.material.opacity = vis * (1 - troca); ave.visible = ave.material.opacity > 0.01;
    sombrear(ave, tema.sombra * vis * (1 - q));
    if (Math.abs(troca - pousoNaPagina) > 0.01) { pousoNaPagina = troca; raiz.style.setProperty('--pouso', troca.toFixed(3)); }
    /* as companheiras entram pela esquerda quando a prova chega */
    bando.forEach((b, i) => {
      const g = LUGAR[i], w = st.bando * st.bando * (3 - 2 * st.bando);
      b.visible = w > 0.01 && vis > 0.01; if (!b.visible) { b.userData.sombra.visible = false; return; }
      vestir(b, 0, fase * (0.92 + i * 0.11) + g[4], 0.9);
      b.position.set(st.x + (g[0] - (1 - w) * 9) * st.e, st.y + (g[1] + Math.sin(tempo * 0.8 + g[4]) * 0.14) * st.e, g[2]);
      b.scale.setScalar(st.e * g[3]); b.rotation.set(0.3, st.rumo, st.rolo * 0.6);
      b.material.opacity = vis * w; sombrear(b, tema.sombra * vis * w * 0.8);
    });
    /* as molduras: a de número i passa pela ave quando o elemento i está no centro da leitura */
    molduras.forEach((m, i) => {
      const z = (st.passo - (i + 1)) * 5.2;
      m.visible = st.molduras > 0.01 && st.vis > 0.01 && z > -17 && z < DIST - 0.4; if (!m.visible) return;
      m.position.set(st.x, st.y + 0.1, z); m.scale.setScalar(st.e * 1.05);
      const perto = Math.max(0, 1 - Math.abs(z) / 6);
      m.material.opacity = st.molduras * st.vis * (0.34 + 0.6 * perto) * (0.5 + 0.5 * tema.ar);
    });
    /* o ar corre ao contrário do rumo; com a folha parada, quase não corre */
    const posR = riscoGeo.attributes.position.array, posP = poeiraGeo.attributes.position.array;
    const dx = -Math.sin(st.rumo), dz = -Math.cos(st.rumo);
    for (let i = 0; i < NR; i++) {
      const x = volta(riscoBase[i * 4] + deriva.x, CAIXA.x), y = riscoBase[i * 4 + 1], z = volta(riscoBase[i * 4 + 2] + deriva.z, CAIXA.z) + FUNDO;
      const c = riscoBase[i * 4 + 3] * (0.25 + 0.75 * voa) * (1 + impulso * 0.5);
      posR[i * 6] = x; posR[i * 6 + 1] = y; posR[i * 6 + 2] = z; posR[i * 6 + 3] = x - dx * c; posR[i * 6 + 4] = y; posR[i * 6 + 5] = z - dz * c;
    }
    for (let i = 0; i < NP * 3; i += 3) { posP[i] = volta(poeiraBase[i] + deriva.x * 0.6, CAIXA.x); posP[i + 1] = poeiraBase[i + 1] + Math.sin(tempo * 0.3 + i) * 0.1; posP[i + 2] = volta(poeiraBase[i + 2] + deriva.z * 0.6, CAIXA.z) + FUNDO; }
    riscoGeo.attributes.position.needsUpdate = true; poeiraGeo.attributes.position.needsUpdate = true;
    riscos.material.opacity = (0.07 + 0.15 * st.vis * (0.3 + 0.7 * voa)) * tema.ar;
    poeira.material.opacity = (0.18 + 0.3 * st.vis) * tema.ar;
    renderer.render(cena, camera);
  }

  function quadro(agora) {
    quadroPedido = 0; if (document.hidden) return;
    const dt = antes ? Math.min(0.05, (agora - antes) / 1000) : 0.016; antes = agora;
    mirar(); passo(dt);
    if (!parado()) {
      const voa = 1 - st.dobra;
      tempo += dt; fase += dt * (3.6 + impulso * 1.6) * (0.35 + 0.65 * voa);
      const v = (0.4 + 3.4 * voa) * (1 + impulso);
      deriva.x += -Math.sin(st.rumo) * v * dt; deriva.z += -Math.cos(st.rumo) * v * dt;
      impulso *= Math.exp(-dt * 2.2);
      sujo = true;
    }
    if (sujo) { desenhar(); sujo = false; }
    if (!parado()) pedir();
  }
  function pedir() { if (!quadroPedido) quadroPedido = requestAnimationFrame(quadro); }

  addEventListener('scroll', () => {
    const y = window.scrollY; if (!parado()) impulso = Math.min(2.2, impulso + Math.abs(y - rolagem) / 260); rolagem = y; sujo = true; pedir();
  }, { passive: true });
  let espera; addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { medir(); sujo = true; pedir(); }, 140); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { antes = 0; sujo = true; pedir(); } });
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); raiz.classList.remove('com-voo'); raiz.classList.add('sem-voo'); raiz.style.removeProperty('--pouso'); });
  new MutationObserver(pintar).observe(raiz, { attributes: true, attributeFilter: ['data-tema'] });

  function rotulos() {
    botoes.forEach(b => { b.setAttribute('aria-pressed', String(parado())); b.textContent = reduzido.matches ? 'movimento reduzido' : pausado ? 'retomar movimento' : 'pausar movimento'; b.disabled = reduzido.matches; });
    antes = 0; sujo = true; pedir();
  }
  botoes.forEach(b => b.addEventListener('click', () => { pausado = !pausado; rotulos(); }));
  reduzido.addEventListener('change', rotulos);

  medir(); pintar(); rotulos();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { sujo = true; pedir(); });
}
