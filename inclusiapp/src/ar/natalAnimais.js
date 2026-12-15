/**
 * Natal no AR: enfeites 3D nos animais da câmera (livro e zoológico).
 *
 * Só roda com a classe `natal` no <html> (src/natal.js: só no período de NATAL
 * ou com ?campanha=previa). Fora disso, createAnimal nem chama este arquivo e os
 * modelos .glb ficam exatamente como o ilustrador entregou (nada é gravado neles).
 *
 * Cada enfeite é feito de formas simples, sem luz (como os animais) e com um
 * contorno escuro. Ele é pendurado num osso do esqueleto, então acompanha a
 * cabeça, o corpo e o rabo em todas as animações. As posições (`pos`, `rot`
 * em graus, `tam`) estão no espaço do modelo em repouso: olhando para +Z, Y
 * para cima, o animal inteiro mede 1; o lado direito do animal é o −X.
 */
import * as THREE from '../lib/three.js';

const COR = {
  vermelho: 0xd6232a, vinho: 0x8c0f16, branco: 0xffffff, marrom: 0xa8703a,
  verde: 0x2f9e44, verdeEscuro: 0x1d6b30, ouro: 0xf5b52a, azul: 0x2c6fd6, fio: 0x0f3d1a, traco: 0x2a1812,
};
/** Lâmpadas do pisca-pisca (a cor de cada uma segue a ordem; o ritmo, três grupos). */
const LAMPADAS = [0xff4a4a, 0xffd34d, 0x5be08a, 0x59d4ff];

/** Formas repetidas entre os animais são criadas uma vez só. */
const formas = new Map();
function forma(chave, criar) {
  if (!formas.has(chave)) formas.set(chave, criar());
  return formas.get(chave);
}

/**
 * Uma peça de cor lisa com contorno. Ela ainda não é desenhada: todos os enfeites
 * de um mesmo osso viram UMA malha só (`fundir`), porque o zoológico põe 10
 * animais na tela e cada malha a mais é uma chamada de desenho a mais no celular.
 * `tag` marca as peças que se mexem (pisca, floco, estrela); `dado` guarda os
 * números de cada uma.
 */
function peca(geo, cor, { contorno = 0.006, pos, rot, esc, tag, dado } = {}) {
  const mesh = new THREE.Mesh(geo);
  mesh.userData = { cor, contorno, tag, dado };
  if (pos) mesh.position.set(...pos);
  if (rot) mesh.rotation.set(...rot.map(THREE.MathUtils.degToRad));
  if (esc) mesh.scale.set(...esc);
  return mesh;
}

/** Quem pediu "menos movimento" no aparelho vê tudo parado (as luzes acesas, a neve parada). */
const semMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Junta as peças de um enfeite numa malha só (cor por vértice; o contorno é a
 * mesma forma, maior e virada do avesso). Se houver peças com `tag`, a malha
 * ganha `userData.animar(t, quadro)`, chamada a cada quadro pelo animal.
 */
function fundir(raiz, mats) {
  raiz.updateMatrixWorld(true);
  const posicoes = [];
  const cores = [];
  const partes = [];
  let vertices = 0;
  const juntar = (geo, matriz, cor, avesso) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matriz);
    const p = g.attributes.position.array.slice();
    if (avesso) {
      // inverte cada triângulo: de frente, só se vê o lado de dentro (o "contorno")
      for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
    }
    posicoes.push(p);
    for (let i = 0; i < p.length; i += 3) cores.push(cor.r, cor.g, cor.b);
    vertices += p.length / 3;
  };
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    const { cor, contorno, tag, dado } = o.userData;
    const ini = vertices;
    if (contorno) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const k = 1 + contorno / o.geometry.boundingSphere.radius;
      const maior = new THREE.Matrix4().multiplyMatrices(o.matrixWorld, new THREE.Matrix4().makeScale(k, k, k));
      juntar(o.geometry, maior, new THREE.Color(COR.traco), true);
    }
    juntar(o.geometry, o.matrixWorld, new THREE.Color(cor), false);
    if (tag) partes.push({ tag, ini, fim: vertices, dado });
  });
  const todas = new Float32Array(vertices * 3);
  let ate = 0;
  for (const a of posicoes) { todas.set(a, ate); ate += a.length; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(todas, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(cores), 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  mats.push(mat);
  const malha = new THREE.Mesh(geo, mat);
  if (partes.length) malha.userData.animar = animacao(geo, partes);
  return malha;
}

/** O que se mexe numa malha: lâmpadas piscando, flocos caindo, estrela balançando e brilhando. */
function animacao(geo, partes) {
  const pos = geo.attributes.position;
  const cor = geo.attributes.color;
  const posBase = pos.array.slice();
  const corBase = cor.array.slice();
  const brilho = (p, nivel) => {
    for (let i = p.ini * 3; i < p.fim * 3; i++) cor.array[i] = corBase[i] * nivel;
    cor.needsUpdate = true;
  };
  return (t, quadro) => {
    for (const p of partes) {
      if (p.tag === 'pisca') {
        if (quadro % 2 === 0) brilho(p, 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.6 + p.dado.grupo * 2.1)));
      } else if (p.tag === 'estrela') {
        brilho(p, 0.72 + 0.28 * Math.sin(t * 3.2));
        const dy = 0.014 * Math.sin(t * 1.7);
        for (let v = p.ini; v < p.fim; v++) pos.array[v * 3 + 1] = posBase[v * 3 + 1] + dy;
        pos.needsUpdate = true;
      } else if (p.tag === 'floco') {
        const { y0, v, fase, altura } = p.dado;
        const y = (((y0 - t * v) % altura) + altura) % altura;
        const dx = 0.02 * Math.sin(t * 1.3 + fase);
        for (let k = p.ini; k < p.fim; k++) {
          pos.array[k * 3] = posBase[k * 3] + dx;
          pos.array[k * 3 + 1] = posBase[k * 3 + 1] + (y - y0);
        }
        pos.needsUpdate = true;
      }
    }
  };
}

const esfera = (r, w = 14, h = 10) => forma(`esfera${r}-${w}-${h}`, () => new THREE.SphereGeometry(r, w, h));
const cilindro = (r1, r2, h, seg = 12) => forma(`cil${r1}-${r2}-${h}-${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg));
const caixa = (x, y, z) => forma(`cx${x}-${y}-${z}`, () => new THREE.BoxGeometry(x, y, z));
const cone = (r, h, seg = 10) => forma(`cone${r}-${h}-${seg}`, () => new THREE.ConeGeometry(r, h, seg));
const anel = (R, t, arco = Math.PI * 2) => forma(`an${R}-${t}-${arco}`, () => new THREE.TorusGeometry(R, t, 6, Math.max(6, Math.round(24 * arco / (Math.PI * 2))), arco));

/* ----------------------------------------------------------------- gorro */
function gorro() {
  const g = new THREE.Group();
  const h = 0.22;
  const corpo = forma('gorro-cone', () => {
    const geo = new THREE.ConeGeometry(0.1, h, 16, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + h / 2) / h; // 0 na base, 1 na ponta
      p.setX(i, p.getX(i) + 0.075 * t * t); // a ponta pende para o lado
      p.setY(i, p.getY(i) - 0.035 * t * t);
    }
    return geo;
  });
  g.add(peca(corpo, COR.vermelho, { pos: [0, h / 2, 0] }));
  g.add(peca(cilindro(0.108, 0.108, 0.045), COR.branco, { pos: [0, 0.012, 0] }));
  g.add(peca(esfera(0.034), COR.branco, { pos: [0.075, h - 0.035, 0] }));
  g.add(sino(0.9, [0.1, h - 0.09, 0.03])); // um guizo pendurado na ponta
  return g;
}

/* ------------------------------------------------------ tiara de rena */
function galho() {
  const g = new THREE.Group();
  const marrom = COR.marrom;
  g.add(peca(cilindro(0.009, 0.013, 0.15), marrom, { pos: [0, 0.075, 0], contorno: 0.004 }));
  g.add(peca(cilindro(0.006, 0.009, 0.075), marrom, { pos: [0.032, 0.083, 0], rot: [0, 0, -50], contorno: 0.004 }));
  g.add(peca(cilindro(0.006, 0.009, 0.06), marrom, { pos: [-0.025, 0.124, 0], rot: [0, 0, 45], contorno: 0.004 }));
  return g;
}
function chifres() {
  const g = new THREE.Group();
  const R = 0.2; // um arco um pouco maior que o topo da cabeça, entre as orelhas
  const arco = Math.PI / 3;
  const faixa = peca(anel(R, 0.016, arco), COR.vermelho, { contorno: 0.004 });
  faixa.rotation.z = Math.PI / 2 - arco / 2; // o arco fica por cima da cabeça
  g.add(faixa);
  for (const lado of [-1, 1]) {
    const grau = 24 * lado;
    const a = galho();
    const rad = THREE.MathUtils.degToRad(grau);
    a.position.set(Math.sin(rad) * R, Math.cos(rad) * R, 0);
    a.rotation.z = -rad * 1.1; // aponta para fora, seguindo o arco
    g.add(a);
  }
  g.add(peca(esfera(0.022), COR.verde, { pos: [0, R + 0.004, 0.012], contorno: 0.004 }));
  g.add(peca(esfera(0.012), COR.vermelho, { pos: [0.012, R + 0.016, 0.028], contorno: 0.003 }));
  g.add(sino(1, [0, R - 0.045, 0.05])); // um guizo pendurado na testa
  return g;
}

/* ------------------------------------------------------------------ laço */
function laco() {
  const g = new THREE.Group();
  for (const lado of [-1, 1]) {
    g.add(peca(esfera(0.04), COR.vermelho, { pos: [lado * 0.05, 0, 0], rot: [0, 0, lado * 12], esc: [1.1, 0.8, 0.55], contorno: 0.005 }));
    g.add(peca(caixa(0.022, 0.075, 0.012), COR.vermelho, { pos: [lado * 0.018, -0.055, -0.004], rot: [0, 0, lado * 14], contorno: 0.004 }));
  }
  g.add(peca(esfera(0.024), COR.vinho, { esc: [1, 1, 0.9], contorno: 0.004 }));
  g.add(sino(0.9, [0, -0.1, 0.012]));
  return g;
}

/* --------------------------------------------------------------- cachecol */
function cachecol() {
  const g = new THREE.Group();
  // o urso não tem pescoço de verdade: a cabeça nasce direto do corpo (z ≈ 0,19).
  // O cachecol é um aro em pé, em volta dessa junção, um pouco maior que ela.
  const R = 0.19;
  const t = 0.048;
  const volta = new THREE.Group();
  volta.add(peca(anel(R, t), COR.vermelho, { contorno: 0.005 }));
  for (let i = 0; i < 8; i++) {
    const listra = peca(anel(R, t * 1.04, 0.32), COR.branco, { contorno: 0 });
    listra.rotation.z = i * (Math.PI / 4);
    volta.add(listra);
  }
  volta.rotation.x = -0.2; // inclinado como o pescoço (para cima e para a frente)
  volta.scale.set(1.05, 1.05, 1);
  g.add(volta);
  const ponta = new THREE.Group();
  ponta.position.set(0.1, -0.235, 0.06);
  ponta.rotation.z = THREE.MathUtils.degToRad(5);
  ponta.add(peca(caixa(0.07, 0.16, 0.035), COR.vermelho, { contorno: 0.005 }));
  for (const y of [0.035, -0.03]) ponta.add(peca(caixa(0.072, 0.02, 0.037), COR.branco, { pos: [0, y, 0], contorno: 0 }));
  ponta.add(sino(1, [0, -0.1, 0.02]));
  g.add(ponta);
  return g;
}

/* ----------------------------------------------------------------- bolinha */
function bolinha() {
  const g = new THREE.Group();
  g.add(peca(esfera(0.05), COR.vermelho));
  g.add(peca(anel(0.049, 0.006), COR.branco, { contorno: 0, rot: [90, 0, 0], pos: [0, 0.004, 0] }));
  g.add(peca(cilindro(0.016, 0.016, 0.02), COR.ouro, { pos: [0, 0.056, 0], contorno: 0.004 }));
  g.add(peca(anel(0.012, 0.003), COR.ouro, { pos: [0, 0.076, 0], contorno: 0 }));
  g.add(sino(1, [0.085, -0.005, 0.01]));
  return g;
}

/* ------------------------------------------------------------------ sino */
function sino(tam = 1, pos = [0, 0, 0]) {
  const g = new THREE.Group();
  g.add(peca(cilindro(0.012, 0.03, 0.04, 10), COR.ouro, { contorno: 0.004 }));
  g.add(peca(esfera(0.011, 8, 6), COR.marrom, { pos: [0, -0.024, 0], contorno: 0 }));
  g.add(peca(esfera(0.009, 8, 6), COR.ouro, { pos: [0, 0.026, 0], contorno: 0.003 }));
  g.position.set(...pos);
  g.scale.setScalar(tam);
  return g;
}

/* ---------------------------------------------------------------- estrela */
function estrela() {
  const g = new THREE.Group();
  const geo = forma('estrela', () => {
    const forma5 = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const raio = i % 2 === 0 ? 0.065 : 0.03;
      const ang = Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) forma5.moveTo(Math.cos(ang) * raio, Math.sin(ang) * raio);
      else forma5.lineTo(Math.cos(ang) * raio, Math.sin(ang) * raio);
    }
    const geo5 = new THREE.ExtrudeGeometry(forma5, { depth: 0.025, bevelEnabled: false });
    geo5.translate(0, 0, -0.0125);
    return geo5;
  });
  // duas estrelas cruzadas: de qualquer lado o animal vê uma estrela (e não um risquinho)
  g.add(peca(geo, COR.ouro, { contorno: 0.005, tag: 'estrela' }));
  g.add(peca(geo, COR.ouro, { contorno: 0.005, rot: [0, 90, 0], tag: 'estrela' }));
  return g;
}

/* -------------------------------------------------- presente, árvore, bota */
function presente(caixaCor, fitaCor, tam = 1) {
  const g = new THREE.Group();
  g.add(peca(caixa(0.12, 0.1, 0.12), caixaCor, { pos: [0, 0.05, 0], contorno: 0.004 }));
  g.add(peca(caixa(0.126, 0.104, 0.026), fitaCor, { pos: [0, 0.05, 0], contorno: 0 }));
  g.add(peca(caixa(0.026, 0.104, 0.126), fitaCor, { pos: [0, 0.05, 0], contorno: 0 }));
  for (const lado of [-1, 1]) g.add(peca(esfera(0.024, 8, 6), fitaCor, { pos: [lado * 0.022, 0.115, 0], esc: [1, 0.7, 0.7], contorno: 0.003 }));
  g.scale.setScalar(tam);
  return g;
}
function arvore(tam = 1) {
  const g = new THREE.Group();
  g.add(peca(cilindro(0.015, 0.015, 0.04, 6), COR.marrom, { pos: [0, 0.02, 0], contorno: 0.003 }));
  g.add(peca(cone(0.11, 0.13), COR.verdeEscuro, { pos: [0, 0.105, 0], contorno: 0.004 }));
  g.add(peca(cone(0.085, 0.12), COR.verde, { pos: [0, 0.17, 0], contorno: 0.004 }));
  g.add(peca(cone(0.06, 0.11), COR.verdeEscuro, { pos: [0, 0.23, 0], contorno: 0.004 }));
  g.add(peca(esfera(0.02, 8, 6), COR.ouro, { pos: [0, 0.295, 0], contorno: 0.003 }));
  const enfeites = [[0.07, 0.085, 0.05, COR.vermelho], [-0.06, 0.09, 0.07, COR.ouro], [0.03, 0.16, 0.06, COR.vermelho], [-0.04, 0.17, -0.05, COR.branco], [0, 0.225, 0.045, COR.ouro]];
  for (const [x, y, z, cor] of enfeites) g.add(peca(esfera(0.014, 6, 4), cor, { pos: [x, y, z], contorno: 0 }));
  g.scale.setScalar(tam);
  return g;
}
function bota(tam = 1) {
  const g = new THREE.Group();
  g.add(peca(caixa(0.05, 0.12, 0.05), COR.vermelho, { pos: [0, 0.07, 0], contorno: 0.004 }));
  g.add(peca(caixa(0.05, 0.04, 0.1), COR.vermelho, { pos: [0, 0.02, 0.03], contorno: 0.004 }));
  g.add(peca(caixa(0.06, 0.026, 0.06), COR.branco, { pos: [0, 0.135, 0], contorno: 0.004 }));
  g.scale.setScalar(tam);
  return g;
}

/* ------------------------------------------- pisca-pisca e neve caindo */
/** Um fio de luzinhas em volta do corpo: o aro é um círculo no plano X–Y, esticado para rx × ry. */
function luzes(rx, ry, n = 14) {
  const g = new THREE.Group();
  g.add(peca(anel(1, 0.028), COR.fio, { esc: [rx, ry, 1], contorno: 0 }));
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    g.add(peca(esfera(0.024, 8, 5), LAMPADAS[i % 4], {
      pos: [Math.cos(ang) * rx, Math.sin(ang) * ry, 0], contorno: 0, tag: 'pisca', dado: { grupo: i % 3 },
    }));
  }
  return g;
}
/** Flocos de neve: caem sem parar numa coluna em volta do animal (posições fixas, para dar sempre o mesmo desenho). */
function flocos(n = 14, raio = 0.75, altura = 1.3) {
  const g = new THREE.Group();
  let semente = 7;
  const sorteio = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  for (let i = 0; i < n; i++) {
    const ang = sorteio() * Math.PI * 2;
    const r = Math.sqrt(sorteio()) * raio;
    const y0 = sorteio() * altura;
    g.add(peca(forma('floco', () => new THREE.OctahedronGeometry(0.014, 0)), COR.branco, {
      pos: [Math.cos(ang) * r, y0, Math.sin(ang) * r], contorno: 0, tag: 'floco',
      dado: { y0, altura, v: 0.1 + sorteio() * 0.1, fase: sorteio() * 6 },
    }));
  }
  return g;
}

/**
 * Quem leva o quê. `osso` é o osso do esqueleto onde o enfeite é pendurado
 * (ou 'chao', para o que fica no chão ao lado do animal e não pula com ele);
 * `pos`, `rot` (graus) e `tam` valem para o animal em repouso (ver o topo).
 * Tudo do mesmo osso vira uma malha só.
 */
const V = COR.vermelho;
const D = COR.ouro;
export const ENFEITES = {
  abelha: [
    { osso: 'corpo', forma: gorro, pos: [0.02, 0.8, 0.1], rot: [14, 0, -8], tam: 0.95 },
    { osso: 'corpo', forma: luzes, args: [0.43, 0.53], pos: [0, 0.27, 0.02], rot: [90, 0, 0] },
    { osso: 'chao', forma: estrela, pos: [0, 1.17, 0] },
    { osso: 'chao', forma: flocos, pos: [0, 0, 0] },
  ],
  elefante: [
    { osso: 'cabeca', forma: chifres, pos: [0, 0.6, 0.15], rot: [-10, 0, 0] },
    { osso: 'quadril', forma: luzes, args: [0.31, 0.3], pos: [0, 0.47, -0.12] },
    { osso: 'chao', forma: presente, args: [V, D], pos: [-0.42, 0, 0.32], rot: [0, 20, 0] },
    { osso: 'chao', forma: presente, args: [COR.verde, V, 0.8], pos: [-0.34, 0, 0.52], rot: [0, -15, 0] },
    { osso: 'chao', forma: arvore, pos: [0.46, 0, 0.36] },
    { osso: 'chao', forma: bota, pos: [-0.56, 0, 0.1], rot: [0, 40, 0] },
    { osso: 'chao', forma: estrela, pos: [0, 1.12, 0] },
    { osso: 'chao', forma: flocos, pos: [0, 0, 0] },
  ],
  iguana: [
    { osso: 'cabeca', forma: laco, pos: [0.125, 0.552, 0.3], rot: [-25, 0, -12], tam: 0.9 },
    { osso: 'tronco', forma: luzes, args: [0.115, 0.12, 12], pos: [0.099, 0.28, 0.0], rot: [-28, 0, 0] },
    { osso: 'chao', forma: presente, args: [V, D, 0.8], pos: [-0.3, 0, 0.3], rot: [0, 20, 0] },
    { osso: 'chao', forma: presente, args: [COR.azul, D, 0.65], pos: [-0.22, 0, 0.45], rot: [0, -20, 0] },
    { osso: 'chao', forma: arvore, args: [0.85], pos: [0.5, 0, 0.25] },
    { osso: 'chao', forma: bota, args: [0.8], pos: [-0.38, 0, 0.05], rot: [0, 40, 0] },
    { osso: 'chao', forma: estrela, pos: [0.1, 0.78, 0] },
    { osso: 'chao', forma: flocos, pos: [0, 0, 0] },
  ],
  onca: [
    { osso: 'rabo_6', forma: bolinha, pos: [-0.4, 0.06, -0.27], tam: 0.9 },
    { osso: 'tronco', forma: luzes, args: [0.11, 0.12, 12], pos: [0, 0.34, -0.03], rot: [90, 0, 0] },
    { osso: 'chao', forma: presente, args: [V, D, 0.9], pos: [0.34, 0, 0.16], rot: [0, 20, 0] },
    { osso: 'chao', forma: presente, args: [COR.verde, V, 0.75], pos: [0.44, 0, 0.34], rot: [0, -20, 0] },
    { osso: 'chao', forma: arvore, args: [0.9], pos: [-0.36, 0, 0.42] },
    { osso: 'chao', forma: bota, pos: [0.46, 0, -0.05], rot: [0, -40, 0] },
    { osso: 'chao', forma: estrela, pos: [0, 1.0, 0] },
    { osso: 'chao', forma: flocos, pos: [0, 0, 0] },
  ],
  urso: [
    { osso: 'cabeca', forma: cachecol, pos: [0, 0.4, 0.18] },
    { osso: 'tronco', forma: luzes, args: [0.25, 0.2], pos: [0, 0.4, -0.14] },
    { osso: 'chao', forma: presente, args: [V, D], pos: [-0.38, 0, 0.3], rot: [0, 20, 0] },
    { osso: 'chao', forma: presente, args: [COR.azul, D, 0.75], pos: [-0.3, 0, 0.5], rot: [0, -20, 0] },
    { osso: 'chao', forma: arvore, pos: [0.42, 0, 0.32] },
    { osso: 'chao', forma: bota, pos: [-0.46, 0, 0.06], rot: [0, 40, 0] },
    { osso: 'chao', forma: estrela, pos: [0, 0.9, 0] },
    { osso: 'chao', forma: flocos, pos: [0, 0, 0] },
  ],
};

/** Põe os enfeites do animal (um AnimalModel recém-criado, ainda em repouso). */
export function enfeitarAnimal(modelo) {
  const lista = ENFEITES[modelo.animal.id];
  if (!lista) return;
  // as posições valem para o animal parado (a pose do clipe `parado`, não a do arquivo cru)
  modelo.mixer.update(0.001);
  modelo.scene.updateMatrixWorld(true);
  const porOsso = new Map();
  for (const e of lista) porOsso.set(e.osso, [...(porOsso.get(e.osso) || []), e]);
  const malhas = [];
  for (const [nome, itens] of porOsso) {
    const grupo = new THREE.Group();
    for (const { forma: criar, args = [], pos, rot = [0, 0, 0], tam = 1 } of itens) {
      const objeto = criar(...args);
      objeto.position.set(...pos);
      objeto.rotation.set(...rot.map(THREE.MathUtils.degToRad));
      objeto.scale.multiplyScalar(tam);
      grupo.add(objeto);
    }
    const malha = fundir(grupo, modelo.materials); // as peças já vêm nas medidas do modelo
    malha.frustumCulled = false;
    if (nome === 'chao') {
      modelo.root.add(malha);
    } else {
      const osso = modelo.scene.getObjectByName(nome);
      if (!osso) continue;
      // a posição vale para o modelo; no osso, ela é recalculada em relação a ele
      const local = new THREE.Matrix4().multiplyMatrices(osso.matrixWorld.clone().invert(), modelo.scene.matrixWorld);
      local.decompose(malha.position, malha.quaternion, malha.scale);
      osso.add(malha);
    }
    malhas.push(malha);
  }
  // o que se mexe (pisca-pisca, neve, estrela) anda junto com o animal, quadro a quadro
  const animadas = malhas.filter((m) => m.userData.animar);
  if (animadas.length && !semMovimento()) {
    const atualizar = modelo.update.bind(modelo);
    let t = 0;
    let quadro = 0;
    modelo.update = (dt) => {
      atualizar(dt);
      t += dt;
      quadro++;
      for (const m of animadas) m.userData.animar(t, quadro);
    };
  }
  const descartar = modelo.dispose.bind(modelo);
  modelo.dispose = () => {
    descartar();
    for (const m of malhas) m.geometry.dispose();
  };
}
