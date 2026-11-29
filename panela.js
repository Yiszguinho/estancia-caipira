/* Estância Caipira · 3D da virada
   De dia: panela de barro com caldo borbulhando e vapor subindo.
   À noite: ela gira e vira o forno a lenha da casa (cúpula de tijolo refratário claro, chaminé de inox,
   arco de ferro preto, como os fornos reais do salão) e a pizza sai na pá de madeira, soltando fumacinha.
   Um único canvas, pausado fora da tela e com a aba escondida. Texturas pintadas por código (sem download). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function iniciar({ canvas, palco, face, rm, mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // enquadramento com folga: o cabo da pá (saindo e no fim) e o cabo da concha cabem inteiros no palco
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  cam.position.set(0.1, 5.6, 13.9);
  cam.lookAt(-0.1, 0.55, 1.6);

  const key = new THREE.DirectionalLight(0xfff1dc, 2.1); key.position.set(4, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc48a, 1.0); rim.position.set(-6, 3, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff3df, 0x5e230a, 0.55));

  /* ================= ruído e texturas pintadas ================= */
  const TW = mobile ? 512 : 1024, TH = TW / 2;
  const semente = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rnd = semente(7);
  // grade de ruído que fecha a costura em x (u = 0 e u = 1 são o mesmo ponto na volta da peça)
  function grade(gw, gh) { const a = new Float32Array(gw * (gh + 2)); for (let i = 0; i < a.length; i++) a[i] = rnd(); return { gw, gh, a }; }
  function amostra(g, x, y) {
    const fx = x * g.gw, fy = y * g.gh, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const i0 = ((ix % g.gw) + g.gw) % g.gw, i1 = (i0 + 1) % g.gw, j0 = Math.min(Math.max(iy, 0), g.gh), j1 = j0 + 1;
    const a = g.a[j0 * g.gw + i0], b = g.a[j0 * g.gw + i1], c = g.a[j1 * g.gw + i0], d = g.a[j1 * g.gw + i1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  const OIT = [grade(6, 3), grade(14, 7), grade(30, 15), grade(64, 32), grade(140, 70)];
  const PES = [.42, .26, .16, .1, .06];
  const fbm = (x, y, o = 5) => { let s = 0; for (let i = 0; i < o; i++) s += amostra(OIT[i], x, y) * PES[i]; return s; };
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // pinta cor + altura + aspereza pixel a pixel e devolve as 3 texturas (cor, normal, aspereza)
  function pintar(w, h, fn, forcaNormal) {
    const cor = new Uint8ClampedArray(w * h * 4), alt = new Float32Array(w * h), asp = new Uint8ClampedArray(w * h * 4);
    const p = { r: 0, g: 0, b: 0, h: 0, a: .8 };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      fn((x + .5) / w, (y + .5) / h, p);
      const i = y * w + x, k = i * 4;
      cor[k] = p.r; cor[k + 1] = p.g; cor[k + 2] = p.b; cor[k + 3] = 255;
      alt[i] = p.h;
      asp[k] = asp[k + 1] = asp[k + 2] = p.a * 255; asp[k + 3] = 255;
    }
    const nor = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = alt[y * w + (x - 1 + w) % w], r = alt[y * w + (x + 1) % w];
      const t = alt[Math.max(0, y - 1) * w + x], b = alt[Math.min(h - 1, y + 1) * w + x];
      const nx = (l - r) * forcaNormal, ny = (b - t) * forcaNormal, nz = 1, m = Math.hypot(nx, ny, nz);
      const k = (y * w + x) * 4; nor[k] = (nx / m * .5 + .5) * 255; nor[k + 1] = (ny / m * .5 + .5) * 255; nor[k + 2] = (nz / m * .5 + .5) * 255; nor[k + 3] = 255;
    }
    const tex = (dados, srgb) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').putImageData(new ImageData(dados, w, h), 0, 0);
      const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
    };
    return { map: tex(cor, true), normalMap: tex(nor, false), roughnessMap: tex(asp, false) };
  }

  /* ---------- barro da panela ----------
     Na textura da LatheGeometry, a base do canvas é o começo do perfil (fundo de fora) e o topo é o fim (fundo de dentro).
     Pelo comprimento do perfil: fundo externo v<.17, parede externa .17–.50, beira .50–.54, parte de dentro >.54 */
  const barro = pintar(TW, TH, (u, yt, p) => {
    const v = 1 - yt, n = fbm(u * 1.5, v * 1.5), f = fbm(u * 5 + 3.1, v * 5, 5), grao = hash(Math.floor(u * TW), Math.floor(v * TH));
    if (v > .54) { // dentro: barro curado, escuro e brilhante
      const m = sstep(.3, .7, n);
      p.r = mix(58, 92, m) + grao * 8; p.g = mix(22, 38, m) + grao * 4; p.b = mix(8, 15, m);
      p.h = .5 + f * .05; p.a = .26 + f * .12; return;
    }
    // anéis do torno e manchas do fogo
    const anel = Math.sin(v * 260 + n * 9) * .5 + .5, anel2 = Math.sin(v * 71 + f * 4) * .5 + .5;
    const nn = sstep(.25, .75, n); let r = mix(146, 168, nn), g = mix(64, 80, nn), b = mix(28, 37, nn);
    const tom = .93 + anel * .04 + anel2 * .05 + (f - .5) * .12 + (grao - .5) * .08;
    r *= tom; g *= tom; b *= tom;
    if (v > .495) { const bb = sstep(.495, .53, v); r = mix(r, 186, bb * .55); g = mix(g, 104, bb * .55); b = mix(b, 58, bb * .55); }
    // fuligem que sobe do fogão, irregular
    const fu = sstep(.33, .15, v + (f - .5) * .12) * .9;
    r = mix(r, 38, fu); g = mix(g, 17, fu); b = mix(b, 8, fu);
    // marcas escuras de uso
    const mancha = sstep(.5, .78, fbm(u * 3 + 7, v * 3)) * .3 * (1 - fu);
    r = mix(r, 70, mancha); g = mix(g, 28, mancha); b = mix(b, 10, mancha);
    p.r = r; p.g = g; p.b = b;
    p.h = .5 + f * .25 + anel * .06 + grao * .04;
    p.a = .78 + f * .14 - mancha * .1;
  }, 2.2);

  /* ---------- tijolo refratário claro da cúpula ----------
     Perfil da cúpula: piso v<.40, rodapé .40–.42, cúpula .42–.98 (fiadas horizontais, menos tijolos por volta no alto).
     u = 0 é a frente (boca do forno): ali sobe uma língua de fuligem. */
  const FIADAS = 12;
  const tijolo = pintar(TW, TH, (u, yt, p) => {
    const v = 1 - yt, f = fbm(u * 6, v * 6, 5), g2 = hash(Math.floor(u * TW * .5), Math.floor(v * TH * .5));
    if (v < .40) { p.r = 64 + f * 20; p.g = 52 + f * 16; p.b = 42 + f * 12; p.h = .4; p.a = .95; return; }
    const s = Math.min(.999, (v - .40) / .58), fila = Math.floor(s * FIADAS), ty = s * FIADAS - fila;
    const qtd = Math.max(6, Math.round(38 * Math.cos(Math.min(s, .97) * Math.PI / 2)));
    const xs = u * qtd + (fila % 2 ? .5 : 0), col = Math.floor(xs), tx = xs - col;
    const id = hash(fila + 3, ((col % qtd) + qtd) % qtd);
    const mu = .045 + (1 - Math.cos(s * 1.4)) * .02, mv = .085;
    const borda = Math.min(tx - mu, 1 - mu - tx, (ty - mv) * .5, (1 - mv - ty) * .5);
    let r, g, b;
    if (borda < 0) { // rejunte cinza-areia
      r = 150 + f * 26; g = 140 + f * 24; b = 126 + f * 20; p.h = .18 + f * .1; p.a = .97;
    } else {
      const pal = [[226, 204, 168], [214, 186, 148], [200, 168, 132], [222, 200, 172], [192, 154, 118], [210, 178, 140]];
      const c = pal[Math.floor(id * pal.length)], k = .9 + hash(id * 9, fila) * .14 + (f - .5) * .18 + (g2 - .5) * .05;
      r = c[0] * k; g = c[1] * k; b = c[2] * k;
      const queima = sstep(.72, .9, hash(id * 3.7, col)) * .35; // alguns tijolos mais tostados
      r = mix(r, 150, queima); g = mix(g, 104, queima); b = mix(b, 70, queima);
      p.h = .55 + sstep(0, .07, borda) * .35 + f * .12 + (g2 - .5) * .04; p.a = .9 - f * .1;
    }
    // fuligem: língua acima da boca e o alto da cúpula
    const du = Math.min(u, 1 - u);
    const lingua = sstep(.11, .0, du + (f - .5) * .05) * sstep(.30, .5, s) * sstep(.98, .62, s) * .82;
    const topo = sstep(.72, 1, s + (f - .5) * .1) * .55;
    const fu = Math.min(.9, lingua + topo);
    p.r = mix(r, 52, fu); p.g = mix(g, 40, fu); p.b = mix(b, 32, fu);
  }, 3.0);

  /* ---------- madeira da pá ---------- */
  const madeira = pintar(mobile ? 256 : 512, mobile ? 256 : 512, (x, y, p) => {
    const f = fbm(x * 3, y * .6, 4), veio = Math.sin(x * 70 + f * 14) * .5 + .5, rr = Math.hypot(x - .5, y - .5) * 2;
    const t = .86 + veio * .12 + (f - .5) * .2;
    let r = 206 * t, g = 162 * t, b = 112 * t;
    const queima = sstep(.8, 1, rr) * .6 + sstep(.66, .76, fbm(x * 6 + 2, y * 6)) * .25;
    r = mix(r, 86, queima); g = mix(g, 52, queima); b = mix(b, 28, queima);
    p.r = r; p.g = g; p.b = b; p.h = .5 + veio * .08; p.a = .72;
  }, 1.4);

  /* ---------- pizza (muçarela, tomate, manjericão) e borda tostada ---------- */
  const pizzaTex = (() => {
    const S = mobile ? 512 : 1024, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, rr = Math.hypot(u - .5, v - .5) * 2, f = fbm(u * 3, v * 3, 5), q = fbm(u * 7 + 5, v * 7, 4);
      let r, gg, b;
      if (rr > .9) { // borda
        const tost = sstep(.62, .78, fbm(u * 10, v * 10, 5));
        r = mix(222, 92, tost); gg = mix(168, 52, tost); b = mix(96, 28, tost);
      } else {
        const molho = [184 + f * 30, 56 + f * 20, 26 + f * 10];
        const queijo = sstep(.42, .5, f + q * .3 - rr * .1);
        const dourado = sstep(.6, .75, q) * queijo;
        r = mix(molho[0], mix(248, 226, dourado), queijo); gg = mix(molho[1], mix(234, 176, dourado), queijo); b = mix(molho[2], mix(196, 96, dourado), queijo);
        const lim = sstep(.84, .9, rr); r = mix(r, 200, lim * .6); gg = mix(gg, 130, lim * .6); b = mix(b, 60, lim * .6);
      }
      const k = (y * S + x) * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const R = semente(31);
    for (let i = 0; i < 7; i++) { // rodelas de tomate
      const a = i / 7 * Math.PI * 2 + R() * .4, dist = .18 + R() * .2, x = S * (.5 + Math.cos(a) * dist), y = S * (.5 + Math.sin(a) * dist), rad = S * (.055 + R() * .015);
      g.fillStyle = '#b8261c'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
      g.fillStyle = '#e0503a'; g.beginPath(); g.arc(x, y, rad * .78, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,214,150,.55)';
      for (let s = 0; s < 5; s++) { const b = s / 5 * 7; g.beginPath(); g.ellipse(x + Math.cos(b) * rad * .4, y + Math.sin(b) * rad * .4, rad * .12, rad * .07, b, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 9; i++) { // manjericão
      const a = R() * Math.PI * 2, dist = .1 + R() * .3, x = S * (.5 + Math.cos(a) * dist), y = S * (.5 + Math.sin(a) * dist);
      g.save(); g.translate(x, y); g.rotate(R() * 7);
      g.fillStyle = R() > .5 ? '#2f7a2a' : '#3d8c32'; g.beginPath(); g.ellipse(0, 0, S * .03, S * .016, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(20,60,18,.6)'; g.lineWidth = S * .002; g.beginPath(); g.moveTo(-S * .028, 0); g.lineTo(S * .028, 0); g.stroke(); g.restore();
    }
    g.fillStyle = 'rgba(40,70,20,.7)';
    for (let i = 0; i < 600; i++) { const a = R() * 7, dd = Math.sqrt(R()) * .43; g.fillRect(S * (.5 + Math.cos(a) * dd), S * (.5 + Math.sin(a) * dd), S * .003, S * .003); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();

  /* ================= geometria ================= */
  const N = 72;
  function reamostrar(pts, n) {
    const seg = [], acc = [0];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); acc.push(acc[i - 1] + l); }
    const tot = acc[acc.length - 1], out = [];
    for (let k = 0; k < n; k++) {
      const s = (k / (n - 1)) * tot;
      let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
      const t = (s - acc[i - 1]) / (seg[i - 1] || 1);
      out.push(new THREE.Vector2(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t));
    }
    return out;
  }
  // panela de barro: fundo → bojo → beira grossa → parede interna → fundo interno
  const panelaPts = [[0.001, 0], [1.35, 0], [1.8, 0.1], [2.18, 0.48], [2.38, 1.05], [2.36, 1.6], [2.5, 1.86], [2.56, 2.02], [2.42, 2.12], [2.24, 2.04],
    [2.18, 1.6], [2.08, 1.05], [1.8, 0.55], [1.2, 0.34], [0.001, 0.3]];
  // cúpula do forno: piso → rodapé → arco baixo → topo
  const cupulaPts = [[0.001, 0], [2.9, 0], [3.0, 0.12]];
  for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; cupulaPts.push([3.0 * Math.cos(a) + 0.001, 0.12 + 2.05 * Math.sin(a)]); }
  cupulaPts.push([0.001, 2.0]);
  const geo = new THREE.LatheGeometry(reamostrar(panelaPts, N), 128);
  const geoC = new THREE.LatheGeometry(reamostrar(cupulaPts, N), 128);
  geo.morphAttributes.position = [geoC.attributes.position];
  geo.morphAttributes.normal = [geoC.attributes.normal];

  const mat = new THREE.MeshStandardMaterial({ map: barro.map, normalMap: barro.normalMap, roughnessMap: barro.roughnessMap, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  mat.normalScale.set(.9, .9);
  const corpo = new THREE.Mesh(geo, mat);
  corpo.morphTargetInfluences = [0];

  const grupo = new THREE.Group();
  grupo.add(corpo);
  scene.add(grupo);

  /* ---------- alças de orelha: as pontas entram na parede (raio da parede ≈ 2,36 em y = 1,5) e uma "massa" de barro
     arredonda a emenda, como alça modelada à mão; antes a alça da direita parecia solta ---------- */
  const matAlca = new THREE.MeshStandardMaterial({ map: barro.map, normalMap: barro.normalMap, roughness: .82 });
  const alcas = new THREE.Group();
  const emenda = new THREE.SphereGeometry(.17, 18, 12);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(.42, .12, 16, 32, Math.PI), matAlca);
    a.position.set(s * 2.2, 1.5, 0); a.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    alcas.add(a);
    for (const z of [-.42, .42]) {
      const b = new THREE.Mesh(emenda, matAlca);
      b.position.set(s * 2.3, 1.5, z); b.scale.set(.9, .85, 1.05);
      alcas.add(b);
    }
  }
  grupo.add(alcas);

  /* ---------- caldo com bolhas (Voronoi) ---------- */
  const caldoMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float t;
      vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
      void main(){
        vec2 uv=vUv*7.5; vec2 i=floor(uv), f=fract(uv); float best=9.; vec2 id=vec2(0.);
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=h2(i+g); o=.5+.35*sin(t*.4+6.28*o); float dd=length(g+o-f); if(dd<best){best=dd; id=i+g;} }
        vec2 r=h2(id+3.1); float ph=fract(t*(.18+.3*r.x)+r.y); float rad=.1+.34*ph;
        float anel=smoothstep(rad+.02,rad-.03,best)*smoothstep(rad-.13,rad-.05,best)*(1.-smoothstep(.8,1.,ph));
        float miolo=smoothstep(rad,rad-.12,best)*(1.-smoothstep(.75,.95,ph))*.25;
        vec3 base=mix(vec3(.24,.09,.03),vec3(.42,.17,.05),smoothstep(.05,.9,best));
        vec3 col=base+anel*vec3(.42,.27,.13)+miolo*vec3(.3,.18,.08);
        float borda=smoothstep(.5,.4,length(vUv-.5));
        col=mix(col*.55,col,borda);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const caldo = new THREE.Mesh(new THREE.CircleGeometry(2.17, 72), caldoMat);
  caldo.rotation.x = -Math.PI / 2; caldo.position.y = 1.72;
  grupo.add(caldo);

  /* ---------- concha como a do buffet da casa (foto do balcão): RETA, deitada na diagonal; o bojo fica afundado no caldo,
     a haste de inox sobe e apoia na beira da panela e o cabo de madeira avermelhada, com 2 rebites, fica para fora ---------- */
  const matConcha = new THREE.MeshStandardMaterial({ color: 0xd3d6d9, metalness: 1, roughness: .28, side: THREE.DoubleSide });
  const texCabo = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#6e1f14'; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 110; i++) {   // veios ao longo do cabo
      const y = rnd() * 128, h = .5 + rnd() * 2.4, claro = rnd() > .45;
      g.fillStyle = claro ? 'rgba(196,90,60,' + (.08 + rnd() * .22).toFixed(2) + ')' : 'rgba(48,10,5,' + (.1 + rnd() * .28).toFixed(2) + ')';
      g.fillRect(0, y, 512, h);
    }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(.9, 4); tx.anisotropy = 4; return tx;
  })();
  const matCabo = new THREE.MeshStandardMaterial({ map: texCabo, roughness: .4, metalness: 0 });
  const matRebite = new THREE.MeshStandardMaterial({ color: 0xf1ede6, metalness: .85, roughness: .3 });
  // eixo x da peça = a linha da concha (para fora da panela); origem = sobre a beira da panela
  // o cabo de madeira começa DENTRO da panela, logo acima do caldo, e é ele que apoia na beira (pedido do cliente)
  const C0 = -.85;                                                   // onde começa a madeira (x < 0 = dentro da panela)
  const concha = new THREE.Group();
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, 1.57, 12), matConcha);
  haste.rotation.z = Math.PI / 2; haste.position.x = -1.435;        // de x = -2,22 (no fundo do caldo) até dentro do cabo
  const RB = .4;
  const bojo = new THREE.Mesh(new THREE.SphereGeometry(RB, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), matConcha);
  bojo.position.x = -2.22 - RB + .04;                                // afundado: fica todo abaixo do caldo
  const anel = new THREE.Mesh(new THREE.CylinderGeometry(.058, .05, .1, 16), matConcha);
  anel.rotation.z = Math.PI / 2; anel.position.x = C0 - .04;         // virola de inox na entrada do cabo
  const CL = 1.75, CW = .27, CR = .1, CT = .1;                       // cabo: comprimento, largura, canto, espessura
  const forma = new THREE.Shape();
  forma.moveTo(0, -CW / 2); forma.lineTo(CL - CR, -CW / 2); forma.quadraticCurveTo(CL, -CW / 2, CL, -CW / 2 + CR);
  forma.lineTo(CL, CW / 2 - CR); forma.quadraticCurveTo(CL, CW / 2, CL - CR, CW / 2); forma.lineTo(0, CW / 2); forma.lineTo(0, -CW / 2);
  const geoCabo = new THREE.ExtrudeGeometry(forma, { depth: CT, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 10 });
  geoCabo.translate(0, 0, -CT / 2); geoCabo.rotateX(-Math.PI / 2);   // face larga para cima, como na foto
  const caboMadeira = new THREE.Mesh(geoCabo, matCabo); caboMadeira.position.x = C0;
  const geoRebite = new THREE.CylinderGeometry(.052, .052, CT + .05, 18);
  const rebites = [.4, 1.0].map((x) => { const r = new THREE.Mesh(geoRebite, matRebite); r.position.x = C0 + x; return r; });
  concha.add(haste, bojo, anel, caboMadeira, ...rebites);
  /* inclinação de 22°: a haste sai do caldo (y 1,72) a ~1,35 da beira; a madeira (meia espessura ,07) apoia por cima
     da beira (raio 2,42, y 2,12), por isso a origem fica em y 2,225 e o fundo do cabo passa ,12 acima do caldo.
     Direção: para a direita e um pouco para trás na tela (compensa o giro de -0,35 da peça), longe da alça */
  const ANGC = .697, RIM = 2.47;
  concha.position.set(RIM * Math.cos(ANGC), 2.225, -RIM * Math.sin(ANGC));
  concha.rotation.set(0, ANGC, 22 * Math.PI / 180);
  grupo.add(concha);

  /* ---------- boca do forno: arco de tijolo, aro de ferro preto e o fogo lá dentro ---------- */
  const boca = new THREE.Group();
  const arcoEm = (s, w, h) => { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0); return s; };
  const arco = (w, h) => arcoEm(new THREE.Shape(), w, h);
  const moldura = new THREE.Mesh(new THREE.ExtrudeGeometry(arco(2.72, 2.02), { depth: .42, bevelEnabled: true, bevelSize: .06, bevelThickness: .05, bevelSegments: 3, curveSegments: 32 }),
    new THREE.MeshStandardMaterial({ color: 0xd2b893, roughness: .92 }));
  const aroShape = arco(2.3, 1.7); aroShape.holes.push(arcoEm(new THREE.Path(), 1.9, 1.42));
  const aro = new THREE.Mesh(new THREE.ExtrudeGeometry(aroShape, { depth: .1, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 32 }),
    new THREE.MeshStandardMaterial({ color: 0x141210, roughness: .42, metalness: .75 }));
  aro.position.z = .44;
  const fogoGeo = new THREE.ShapeGeometry(arco(1.92, 1.44), 32);
  fogoGeo.computeBoundingBox();
  const bb = fogoGeo.boundingBox;
  const fogoMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, mn: { value: new THREE.Vector2(bb.min.x, bb.min.y) }, sz: { value: new THREE.Vector2(bb.max.x - bb.min.x, bb.max.y - bb.min.y) } },
    vertexShader: 'uniform vec2 mn,sz; varying vec2 vUv; void main(){ vUv=(position.xy-mn)/sz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float t;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 uv=vUv;
        float q=n(vec2(uv.x*4.,uv.y*3.-t*2.1))*.6+n(vec2(uv.x*9.,uv.y*6.-t*3.3))*.4;
        // lenha queimando no fundo à esquerda, como nos fornos da casa; o piso brilha em brasa
        float coluna=exp(-pow((uv.x-.27+.04*sin(t*1.7+uv.y*5.))/.17,2.));
        float chama=coluna*(1.-smoothstep(.05,.9,uv.y+q*.38-.05));
        float chao=smoothstep(.34,.0,uv.y);
        vec3 fundo=mix(vec3(.06,.02,.008),vec3(.42,.14,.035),chao);
        fundo+=vec3(.16,.05,.01)*smoothstep(.9,.2,uv.y)*(1.-chao);
        vec3 fogo=mix(vec3(.92,.3,.04),vec3(1.,.84,.48),chama*chama);
        vec3 col=mix(fundo,fogo,clamp(chama*1.5,0.,1.));
        col+=chao*vec3(.6,.22,.05)*(.65+.35*n(vec2(uv.x*14.,t*1.3)));
        col*=.55+.45*smoothstep(.0,.16,min(uv.x,1.-uv.x));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const fogo = new THREE.Mesh(fogoGeo, fogoMat);
  fogo.position.z = .5;
  boca.add(moldura, aro, fogo);
  boca.position.set(0, 0.02, 2.5);
  boca.scale.setScalar(0.001);
  grupo.add(boca);

  /* ---------- chaminé de inox ---------- */
  const inox = new THREE.MeshStandardMaterial({ color: 0xd9dcdf, metalness: 1, roughness: .26, side: THREE.DoubleSide });
  const chamine = new THREE.Group();
  const cano = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, 2.1, 32, 1, true), inox); cano.position.y = 1.05;
  const colar = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, .22, 32), inox); colar.position.y = .11;
  const bocal = new THREE.Mesh(new THREE.TorusGeometry(.28, .035, 10, 32), inox); bocal.rotation.x = Math.PI / 2; bocal.position.y = 2.1;
  chamine.add(cano, colar, bocal);
  chamine.position.set(0, 1.86, -.95);
  chamine.scale.set(1, .001, 1); chamine.visible = false;
  grupo.add(chamine);

  const luzFogo = new THREE.PointLight(0xff7a2a, 0, 10, 1.5);
  luzFogo.position.set(0, .75, 3.7);
  grupo.add(luzFogo);

  /* ---------- a pá de madeira com a pizza ---------- */
  const matMadeira = new THREE.MeshStandardMaterial({ map: madeira.map, normalMap: madeira.normalMap, roughness: .7 });
  const pa = new THREE.Group();
  const lamina = new THREE.Mesh(new THREE.CylinderGeometry(.84, .84, .045, 64), matMadeira);
  const pescoco = new THREE.Mesh(new THREE.BoxGeometry(.34, .045, .5), matMadeira); pescoco.position.z = .95;
  const cabo = new THREE.Mesh(new THREE.CylinderGeometry(.05, .055, .95, 14), matMadeira); cabo.rotation.x = Math.PI / 2; cabo.position.set(0, .01, 1.645);
  const crostaMat = new THREE.MeshStandardMaterial({ color: 0xd9a35c, roughness: .8 });
  const pizza = new THREE.Group();
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .04, 64), [crostaMat, new THREE.MeshStandardMaterial({ map: pizzaTex, roughness: .55 }), crostaMat]);
  const borda = new THREE.Mesh(new THREE.TorusGeometry(.7, .065, 12, 64), new THREE.MeshStandardMaterial({ map: pizzaTex, roughness: .75 }));
  borda.rotation.x = Math.PI / 2; borda.position.y = .03;
  disco.position.y = .03;
  pizza.add(disco, borda); pizza.position.y = .03;
  pa.add(lamina, pescoco, cabo, pizza);
  /* a pá sai em 2 tempos: 1) reta para fora, centrada no vão da boca (vão de 1,9; a pá tem 1,68), até a lâmina passar
     inteira da frente do arco (z ≈ 3,0); 2) já do lado de fora, vira e desliza para a direita, onde fica de frente */
  const ANG = .78;
  const PA0 = new THREE.Vector3(0, .34, 2.2), PA1 = new THREE.Vector3(0, .36, 4.05), PA2 = new THREE.Vector3(1.5, .34, 4.15);
  pa.rotation.y = 0; pa.position.copy(PA0); pa.visible = false;
  grupo.add(pa);

  /* ---------- vapor ("saindo fumacinha") da panela e da pizza ---------- */
  const texVapor = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  function vapor(qtd, raio, altura, escala, cor) {
    const v = [];
    for (let i = 0; i < qtd; i++) {
      const m = new THREE.SpriteMaterial({ map: texVapor, color: cor, transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(m); s.renderOrder = 5; s.visible = false; grupo.add(s);
      v.push({ s, fase: i / qtd + rnd() * .05, a: rnd() * Math.PI * 2, r: Math.sqrt(rnd()) * raio, vel: .16 + rnd() * .1, giro: (rnd() - .5) * 1.2 });
    }
    return { v, altura, escala };
  }
  const vaporPanela = vapor(mobile ? 10 : 18, 1.7, 2.6, 1.5, 0xfff8ee);
  const vaporPizza = vapor(mobile ? 7 : 12, .5, 2.0, 1.0, 0xffffff);
  function animarVapor(V, t, cx, cy, cz, forca) {
    for (const p of V.v) {
      p.s.visible = forca > .01;
      if (!p.s.visible) continue;
      const vida = (p.fase + t * p.vel) % 1, a = p.a + vida * p.giro;
      p.s.position.set(cx + Math.cos(a) * p.r * (1 + vida * .4) + Math.sin(t * .7 + p.a) * .15 * vida, cy + vida * V.altura, cz + Math.sin(a) * p.r * (1 + vida * .4));
      const e = V.escala * (.45 + vida * 1.1); p.s.scale.set(e, e, 1);
      p.s.material.opacity = Math.sin(vida * Math.PI) * .26 * forca;
    }
  }

  /* ---------- chão: sombra suave ---------- */
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(3.6, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float d=length(vUv-.5)*2.; gl_FragColor=vec4(.18,.07,.02,(1.-smoothstep(.2,1.,d))*.45); }'
  }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = -0.01;
  scene.add(sombra);

  /* ================= estado e virada ================= */
  const S = { m: 0, giro: 0, n: 0, p: 0 };   // m = morph, n = noite (0..1), p = pizza saindo (0..1)
  let texAtual = 'barro';
  function usar(t, cor) { mat.color.setHex(cor); mat.map = t.map; mat.normalMap = t.normalMap; mat.roughnessMap = t.roughnessMap; mat.needsUpdate = true; }
  function aplicar() {
    corpo.morphTargetInfluences[0] = S.m;
    const tij = S.m > .5;
    if (tij && texAtual !== 'tijolo') { usar(tijolo, 0xeedcc4); texAtual = 'tijolo'; }
    if (!tij && texAtual !== 'barro') { usar(barro, 0xffffff); texAtual = 'barro'; }
    const p = 1 - Math.min(1, S.m * 2.2);
    alcas.scale.setScalar(Math.max(.001, p)); caldo.scale.setScalar(Math.max(.001, p)); concha.scale.setScalar(Math.max(.001, p));
    concha.visible = p > .01;
    boca.scale.setScalar(Math.max(.001, S.n));
    chamine.scale.y = Math.max(.001, S.n); chamine.visible = S.n > .01;
    pa.visible = S.n > .6;
    const a1 = sstep(0, .55, S.p), a2 = sstep(.55, 1, S.p);
    if (a2 <= 0) pa.position.lerpVectors(PA0, PA1, a1); else pa.position.lerpVectors(PA1, PA2, a2);
    pa.position.y += Math.sin(a2 * Math.PI) * .1;
    pa.rotation.y = ANG * a2;
  }
  function virar(f, instantaneo) {
    const noite = f === 'noite' ? 1 : 0;
    if (instantaneo || rm || !window.gsap) { S.m = noite; S.n = noite; S.p = noite; aplicar(); pedir(); return; }
    gsap.killTweensOf(S);
    const tl = gsap.timeline({ onUpdate: () => { aplicar(); pedir(); } });
    if (noite) {
      tl.to(S, { giro: S.giro + Math.PI * 2, duration: 1.15, ease: 'power3.inOut' }, 0)
        .to(S, { m: 1, duration: .7, ease: 'power2.inOut' }, .2)
        .to(S, { n: 1, duration: .45, ease: 'back.out(1.6)' }, .75)
        .fromTo(S, { p: 0 }, { p: 1, duration: 1.8, ease: 'none', immediateRender: false }, 1.15);
    } else {
      tl.to(S, { p: 0, duration: .35, ease: 'power2.in' }, 0)
        .to(S, { giro: S.giro - Math.PI * 2, duration: 1.15, ease: 'power3.inOut' }, .2)
        .to(S, { n: 0, duration: .35, ease: 'power2.in' }, .25)
        .to(S, { m: 0, duration: .7, ease: 'power2.inOut' }, .45);
    }
  }

  /* ================= tamanho, visibilidade e laço ================= */
  function tamanho() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 2, 2560 / innerWidth));
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    pedir();
  }
  let visivel = false, raf = 0;
  const relogio = new THREE.Clock();
  function quadro() {
    raf = 0;
    const t = relogio.getElapsedTime();
    caldoMat.uniforms.t.value = t; fogoMat.uniforms.t.value = t;
    const balanco = rm ? 0 : Math.sin(t * .6) * 0.1;
    grupo.rotation.set(rm ? 0 : Math.sin(t * .8) * 0.035, S.giro + balanco - 0.35, rm ? 0 : Math.cos(t * .7) * 0.03);
    luzFogo.intensity = S.n * (rm ? 6 : 5.5 + Math.sin(t * 13) * 1 + Math.sin(t * 7.3) * 1.4);
    const panela = 1 - Math.min(1, S.m * 2.2);
    animarVapor(vaporPanela, t, 0, 1.75, 0, rm ? 0 : panela);
    animarVapor(vaporPizza, t, pa.position.x, pa.position.y + .12, pa.position.z, rm ? 0 : (S.n > .6 ? sstep(.5, 1, S.p) : 0));
    renderer.render(scene, cam);
    if (visivel && !document.hidden && !rm) raf = requestAnimationFrame(quadro);
  }
  function pedir() { if (!raf && visivel && !document.hidden) raf = requestAnimationFrame(quadro); }
  new IntersectionObserver((es) => { visivel = es[0].isIntersecting; if (visivel) pedir(); }).observe(canvas);
  document.addEventListener('visibilitychange', pedir);
  addEventListener('face', (e) => virar(e.detail));
  virar(face, true);
  // contexto WebGL perdido: volta a foto reserva; recuperado: refaz texturas e redesenha
  const todas = [barro, tijolo, madeira].flatMap((x) => [x.map, x.normalMap, x.roughnessMap]).concat([pizzaTex, texVapor]);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; palco.classList.remove('webgl'); });
  canvas.addEventListener('webglcontextrestored', () => { todas.forEach((x) => { x.needsUpdate = true; }); mat.needsUpdate = true; palco.classList.add('webgl'); pedir(); });
  new ResizeObserver(tamanho).observe(canvas);
  tamanho();
  visivel = true; quadro(); visivel = canvas.getBoundingClientRect().bottom > 0 && canvas.getBoundingClientRect().top < innerHeight;
  palco.classList.add('webgl');
  window.PANELA = { S, virar, aplicar, render: () => { visivel = true; quadro(); }, renderer };
}
