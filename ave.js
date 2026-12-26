/* Rebird — a ave de papel. Geometria pura, sem tela: quinze vértices e dezoito faces.
   dobra = 0 é o pássaro em voo; dobra = 1 é a folha aberta (o panfleto); emBalao = 1 é o balão de conversa do fecho.
   A fase move as asas.
   Eixos do modelo: x para a asa direita, y para cima, z para o bico. */

/* índices dos vértices */
const N = 0, K = 1, T = 2, TL = 3, TR = 4, WFL = 5, WFR = 6, WBL = 7, WBR = 8, ML = 9, MR = 10, BL = 11, BR = 12, PL = 13, PR = 14;
export const VERTICES = 15;

export const FACES = [
  /* cabeça e dorso */
  N, WFL, K,   N, K, WFR,   N, WFR, WFL,
  WFL, WBL, K, WFR, K, WBR,
  WFL, WFR, WBR, WFL, WBR, WBL,
  WBL, T, K,   WBR, K, T,   WBL, WBR, T,
  /* cauda */
  WBL, TL, T,  WBR, T, TR,
  /* asa esquerda e asa direita */
  WFL, ML, WBL, WBL, ML, BL, ML, PL, BL,
  WFR, WBR, MR, WBR, BR, MR, MR, BR, PR,
];
export const TRIANGULOS = FACES.length / 3;

/* a folha aberta: um retângulo de 1,9 por 1,36 no plano xz */
const FOLHA = new Float32Array(VERTICES * 3);
function folha(i, x, z) { FOLHA[i * 3] = x; FOLHA[i * 3 + 1] = 0; FOLHA[i * 3 + 2] = z; }
folha(N, 0, .68); folha(K, 0, .1); folha(T, 0, -.68);
folha(TL, -.3, -.68); folha(TR, .3, -.68);
folha(WFL, -.3, .68); folha(WFR, .3, .68); folha(WBL, -.3, -.68); folha(WBR, .3, -.68);
folha(ML, -.95, .68); folha(MR, .95, .68); folha(BL, -.95, -.68); folha(BR, .95, -.68);
folha(PL, -.95, 0); folha(PR, .95, 0);

/* o balão de conversa do fecho: corpo de cantos cortados e a ponta embaixo, à esquerda.
   (u, v) são as coordenadas na tela com a peça de frente: x = u, z = -v. */
const BALAO = new Float32Array(VERTICES * 3);
function balao(i, u, v) { BALAO[i * 3] = u; BALAO[i * 3 + 1] = 0; BALAO[i * 3 + 2] = -v; }
balao(K, 0, .1);
balao(WBL, -.67, .65); balao(TL, -.67, .65); balao(T, 0, .65); balao(WBR, .67, .65); balao(TR, .67, .65);
balao(BL, -.95, .37); balao(PL, -.95, -.17); balao(ML, -.67, -.45);
balao(BR, .95, .37); balao(PR, .95, -.17); balao(MR, .67, -.45);
balao(WFL, -.6, -.95); balao(N, -.2, -.45); balao(WFR, -.2, -.45);

const RAIZ = .13, COTOVELO = .82, PONTA = 1.62;
const ave = new Float32Array(VERTICES * 3);
function p(i, x, y, z) { ave[i * 3] = x; ave[i * 3 + 1] = y; ave[i * 3 + 2] = z; }

/* preenche `saida` (VERTICES * 3) com a pose pedida */
export function pose(saida, dobra, fase, amplitude = 1, emBalao = 0) {
  const a = .12 + .55 * amplitude * Math.sin(fase);              /* ângulo da asa junto ao corpo */
  const b = a + .62 * amplitude * Math.sin(fase - .95);          /* a ponta chega atrasada */
  const sobe = -.05 * amplitude * Math.sin(fase);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  p(N, 0, .06 + sobe, 1.15); p(K, 0, -.2 + sobe, .2); p(T, 0, .02 + sobe, -.95);
  p(TL, -.3, .03 + sobe, -1.2); p(TR, .3, .03 + sobe, -1.2);
  p(WFL, -RAIZ, .1 + sobe, .5); p(WFR, RAIZ, .1 + sobe, .5);
  p(WBL, -RAIZ, .08 + sobe, -.3); p(WBR, RAIZ, .08 + sobe, -.3);
  const mx = RAIZ + COTOVELO * ca, my = .09 + sobe + COTOVELO * sa;
  const bx = RAIZ + (COTOVELO - .15) * ca, by = .09 + sobe + (COTOVELO - .15) * sa;
  const px = RAIZ + COTOVELO * ca + (PONTA - COTOVELO) * cb, py = .09 + sobe + COTOVELO * sa + (PONTA - COTOVELO) * sb;
  p(ML, -mx, my, .5); p(MR, mx, my, .5);
  p(BL, -bx, by, -.42); p(BR, bx, by, -.42);
  p(PL, -px, py, -.2); p(PR, px, py, -.2);
  /* dobrar e desdobrar: suave nas pontas, para a folha «assentar» */
  const k = dobra * dobra * (3 - 2 * dobra);
  const q = emBalao * emBalao * (3 - 2 * emBalao);
  for (let i = 0; i < VERTICES * 3; i++) { const v = ave[i] + (FOLHA[i] - ave[i]) * k; saida[i] = v + (BALAO[i] - v) * q; }
  return saida;
}

/* espalha os vértices pelas faces: `faces` tem TRIANGULOS * 9 valores */
export function abrir(faces, vertices) {
  for (let f = 0; f < FACES.length; f++) {
    const v = FACES[f] * 3;
    faces[f * 3] = vertices[v]; faces[f * 3 + 1] = vertices[v + 1]; faces[f * 3 + 2] = vertices[v + 2];
  }
  return faces;
}
