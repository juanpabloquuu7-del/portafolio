import * as THREE from 'three';

// Hero "Video Ribbon" (MotionSites) adaptado: una cinta de tarjetas (mi foto y mis proyectos) recorre la pantalla
// en 3D mientras haces scroll y al final aterriza en una cuadrícula. Todo sale de un solo número: el progreso del scroll.
// Sin videos: las tarjetas son texturas dibujadas en canvas, así que solo se vuelve a renderizar cuando algo cambia.
(function ribbon() {
  const hero = document.getElementById('hero');
  const cv = document.getElementById('rbGl');
  const track = document.getElementById('rbTrack');
  const stage = document.getElementById('rbStage');
  if (!hero || !cv || !track || !stage) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // queda el hero estático

  const small = matchMedia('(max-width: 760px)').matches || matchMedia('(hover: none)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !small, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return; }
  hero.classList.add('rb-on');

  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const out = (t) => 1 - (1 - t) ** 3;
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const isEn = () => document.documentElement.lang === 'en';
  const SCOPE = getComputedStyle(document.documentElement);
  const css = (n, f) => (SCOPE.getPropertyValue(n).trim() || f);
  const ACC = css('--accent', '#22d6a3'), ACC_L = css('--accent-light', '#7dffce');

  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  const FOV = 35, camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  /* ---------- riel de la cinta ---------- */
  let path, PATH_L = 1;
  const SAMPLES = 1200, pathP = [], pathT = [];
  const PH0 = -1.5, PH1 = Math.PI * 2 + 1.35;
  function buildPath() {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, ph = mix(PH0, PH1, t), cs = Math.cos(ph), u = 2 * t - 1;
      const depth = cs > 0 ? 7.6 + 16.4 * cs ** 0.9 : 7.6 + 2.2 * cs;   // arco suave cerca, tramos largos lejos
      const edge = 0.84 + 0.5 * span(0.14 - t, 0, 0.14) + 0.8 * span(t, 0.84, 1);
      pts.push(new THREE.Vector3(edge * Math.sin(ph) * depth * 0.561, 0.5 * Math.sign(u) * Math.abs(u) ** 1.4 * depth * 0.63, -depth));
    }
    path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    path.arcLengthDivisions = 1500;
    PATH_L = path.getLength(); pathP.length = pathT.length = 0;
    for (let i = 0; i <= SAMPLES; i++) { const u = i / SAMPLES; pathP.push(path.getPointAt(u)); pathT.push(path.getTangentAt(u)); }
  }
  const at = (s, op, ot) => {
    const f = clamp(s / PATH_L) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(f)), k = f - i;
    op.lerpVectors(pathP[i], pathP[i + 1], k); ot.lerpVectors(pathT[i], pathT[i + 1], k).normalize();
  };

  /* ---------- contenido de las tarjetas ---------- */
  const rows = [...document.querySelectorAll('.proj-row')];
  const items = [{ kind: 'photo', title: 'Juan Pablo', href: '#sobre-mi' }];
  rows.forEach((row, i) => {
    const im = row.querySelector('.proj-thumb > img');
    items.push({ kind: 'project', n: i + 1, row, title: row.querySelector('.proj-name').textContent.trim(), href: '#' + row.id, img: im && im.getAttribute('src'), tile: (row.querySelector('.proj-thumb').className.match(/tile--(\w)/) || [])[1] });
  });
  items.push({ kind: 'world', title: 'Mundo 3D', href: '#' });
  items.push({ kind: 'open', title: '', href: '#' });

  const TW = 1024, TH = 644;                       // misma proporción que la tarjeta 2.1 x 1.32
  const imgCache = {};
  const loadImg = (src) => imgCache[src] || (imgCache[src] = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
  const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace', DISP = '"Bricolage Grotesque", "Inter", system-ui, sans-serif';
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };

  function caption(c, it) {
    const y0 = 482;
    c.fillStyle = '#08130e'; c.fillRect(0, y0, TW, TH - y0);
    c.fillStyle = 'rgba(125,255,206,0.28)'; c.fillRect(0, y0, TW, 2);
    c.fillStyle = ACC; c.font = `500 26px ${MONO}`; c.textBaseline = 'alphabetic';
    c.fillText(String(it.n).padStart(2, '0'), 40, y0 + 52);
    c.fillStyle = '#eafaf3'; c.font = `700 46px ${DISP}`;
    let name = it.title; while (c.measureText(name).width > TW - 150 && name.length > 4) name = name.slice(0, -2);
    if (name !== it.title) name += '…';
    c.fillText(name, 102, y0 + 56);
    const type = it.row.querySelector('.proj-type').textContent.trim();
    c.fillStyle = '#8aab9f'; c.font = `400 25px ${MONO}`;
    c.fillText(type.toUpperCase(), 40, y0 + 112);
    c.fillStyle = ACC_L; c.textAlign = 'right'; c.fillText('↗', TW - 40, y0 + 56); c.textAlign = 'left';
  }
  function bg(c, a, b) {
    const g = c.createRadialGradient(TW * 0.25, 0, 0, TW * 0.25, 0, TW * 1.1);
    g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, TW, TH);
  }
  const MOCKS = {
    a: { c: ['#14705a', '#08241c'], lines: [['¿access(user_17)?', 0], ['gemini.verify() → OK', 1], ['log.write(entry)', 0]], icons: ['python', 'gemini', 'streamlit'] },
    b: { c: ['#1c6a78', '#0a1f26'], rows: [['id', 'grupo', 'estado'], ['0412', '3-B', 'OK'], ['0413', '2-A', 'OK'], ['0414', '1-C', '--']], icons: ['java', 'mysql'] },
    c: { c: ['#0e4d3c', '#06130e'], term: ['$ python main.py', '› vecinos.registrar()', '› cuotas.generar_reporte()', '✓ listo'], icons: ['python'] },
  };
  async function drawTile(c, it) {
    const m = MOCKS[it.tile] || MOCKS.c;
    bg(c, m.c[0], m.c[1]);
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.font = `800 360px ${DISP}`; c.textAlign = 'right'; c.fillText(String(it.n).padStart(2, '0'), TW - 20, 400); c.textAlign = 'left';
    [0, 1, 2].forEach((k) => { c.fillStyle = ['#ff6b6b', '#ffd166', '#7dffce'][k]; c.beginPath(); c.arc(46 + k * 26, 44, 7, 0, 7); c.fill(); });
    c.font = `500 30px ${MONO}`; c.textBaseline = 'middle';
    if (m.lines) m.lines.forEach(([t, me], k) => {
      const w = c.measureText(t).width + 56, x = me ? TW - 50 - w : 50, y = 100 + k * 92;
      c.fillStyle = me ? '#22d6a3' : 'rgba(255,255,255,0.1)'; rr(c, x, y, w, 64, 20); c.fill();
      c.fillStyle = me ? '#03140e' : '#d8f3e8'; c.fillText(t, x + 28, y + 33);
    });
    if (m.rows) m.rows.forEach((r, k) => {
      const y = 92 + k * 70; c.fillStyle = k ? 'rgba(255,255,255,0.07)' : 'transparent'; if (k) { rr(c, 50, y, TW - 100, 56, 12); c.fill(); }
      c.fillStyle = k ? '#d8f3e8' : '#7dffce'; c.font = `${k ? 400 : 500} 28px ${MONO}`;
      c.fillText(r[0], 80, y + 30); c.fillText(r[1], 380, y + 30);
      c.fillStyle = r[2] === 'OK' ? '#22d6a3' : (k ? '#8aab9f' : '#7dffce'); c.fillText(r[2], 700, y + 30);
    });
    if (m.term) m.term.forEach((t, k) => { c.fillStyle = k === 3 ? '#22d6a3' : (k ? '#c4efdf' : '#7dffce'); c.fillText(t, 54, 112 + k * 62); });
    c.textBaseline = 'alphabetic';
    const imgs = await Promise.all(m.icons.map((n) => loadImg(`img/tech/${n}.svg`)));
    imgs.forEach((im, k) => { if (im) c.drawImage(im, TW - 64 - (imgs.length - k) * 78 + 14, 396, 64, 64); });
  }
  async function drawPhoto(c) {
    bg(c, '#0e5a47', '#061a14');
    const im = await loadImg('img/juan.webp');
    if (im) { const h = TH * 1.04, w = h * (im.width / im.height); c.drawImage(im, TW - w - 10, TH - h + 14, w, h); }
    const g = c.createLinearGradient(0, 0, TW * 0.6, 0); g.addColorStop(0, 'rgba(6,26,20,0.85)'); g.addColorStop(1, 'rgba(6,26,20,0)'); c.fillStyle = g; c.fillRect(0, 0, TW, TH);
    c.fillStyle = ACC_L; c.font = `500 26px ${MONO}`; c.fillText('JP — 2026', 44, 64);
    c.fillStyle = '#b8d8cc'; c.font = `500 44px ${DISP}`; c.fillText(isEn() ? "Hi, I'm" : 'Hola, soy', 44, 262);
    c.fillStyle = '#eafaf3'; c.font = `700 92px ${DISP}`; c.fillText('Juan Pablo', 40, 352);
    c.fillStyle = ACC; c.fillText('Quintanilla', 40, 442);
    c.fillStyle = '#8aab9f'; c.font = `400 24px ${MONO}`; c.fillText('FRONTEND · BUCARAMANGA', 44, 548);
  }
  function drawWorld(c) {
    bg(c, '#0f6a55', '#050d0a');
    const cx = TW / 2, cy = 262, R = 150;
    for (let i = 0; i < 520; i++) {
      const y = 1 - (i / 519) * 2, r = Math.sqrt(1 - y * y), t = i * 2.39996, x = Math.cos(t) * r, z = Math.sin(t) * r;
      const d = (z + 1) / 2; c.fillStyle = `rgba(125,255,206,${0.1 + d * 0.8})`; c.beginPath(); c.arc(cx + x * R, cy + y * R * 0.96, 1.2 + d * 2.2, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(125,255,206,0.5)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(cx, cy, R * 1.55, R * 0.5, -0.32, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(125,255,206,0.28)'; c.beginPath(); c.ellipse(cx, cy, R * 1.25, R * 1.0, 0.9, 0, 7); c.stroke();
    c.fillStyle = '#eafaf3'; c.font = `700 52px ${DISP}`; c.fillText(isEn() ? 'Interactive 3D world' : 'Mundo 3D interactivo', 44, 566);
    c.fillStyle = ACC; c.font = `500 24px ${MONO}`; c.fillText(isEn() ? 'EXPLORE IT LIVE →' : 'EXPLÓRALO EN VIVO →', 44, 610);
  }
  function drawOpen(c) {
    bg(c, '#15785f', '#061611');
    c.fillStyle = ACC; c.beginPath(); c.arc(78, 92, 14, 0, 7); c.fill(); c.strokeStyle = 'rgba(34,214,163,0.4)'; c.lineWidth = 3; c.beginPath(); c.arc(78, 92, 28, 0, 7); c.stroke();
    c.fillStyle = '#c4efdf'; c.font = `500 26px ${MONO}`; c.fillText(isEn() ? 'AVAILABLE NOW' : 'DISPONIBLE', 128, 102);
    c.fillStyle = '#eafaf3'; c.font = `700 112px ${DISP}`; c.fillText(isEn() ? "Let's build" : 'Construyamos', 44, 300);
    c.fillStyle = ACC; c.fillText(isEn() ? 'something.' : 'algo juntos.', 44, 412);
    c.fillStyle = '#8aab9f'; c.font = `400 26px ${MONO}`; c.fillText(isEn() ? 'JUNIOR ROLES · FREELANCE' : 'ROLES JUNIOR · FREELANCE', 44, 540);
  }
  async function paint(card) {
    const it = card.it, c = card.ctx;
    c.clearRect(0, 0, TW, TH);
    if (it.kind === 'photo') await drawPhoto(c);
    else if (it.kind === 'world') drawWorld(c);
    else if (it.kind === 'open') drawOpen(c);
    else if (it.img) {
      c.fillStyle = '#0b1913'; c.fillRect(0, 0, TW, TH);
      const im = await loadImg(it.img);
      if (im) { const s = Math.max(TW / im.width, 482 / im.height); c.save(); c.beginPath(); c.rect(0, 0, TW, 482); c.clip(); c.drawImage(im, 0, 0, im.width * s, im.height * s); c.restore(); }
      caption(c, it);
    } else { await drawTile(c, it); caption(c, it); }
    card.tex.needsUpdate = true; card.mat.uniforms.ready.value = 1; dirty = true;
  }

  /* ---------- tarjetas ---------- */
  const CARD_W = 2.1, CARD_H = 1.32, GAP = 0.03, STEP = CARD_W + GAP, NX = small ? 16 : 28, NY = 3;
  const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const fsh = `uniform sampler2D map;uniform float aspect,ready,radius,lift;varying vec2 vUv;
void main(){
  vec2 q=(abs(vUv-.5)-.5)*vec2(aspect,1.)+radius;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
  float px=fwidth(d),a=1.-smoothstep(-px,px,d);
  if(a<.01)discard;
  vec2 uv=vUv;if(!gl_FrontFacing)uv.x=1.-uv.x;
  vec3 c=mix(vec3(.03,.075,.06),texture2D(map,uv).rgb,ready);
  c*=1.+lift*.14;
  float edge=smoothstep(-.012-px,-.012,d);
  gl_FragColor=vec4(mix(c,vec3(.49,1.,.81),edge*(.14+lift*.5)),a);
}`;
  const maxAniso = Math.min(small ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
  const cards = items.map((it, i) => {
    const cvs = document.createElement('canvas'); cvs.width = TW; cvs.height = TH;
    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = maxAniso;
    const geo = new THREE.PlaneGeometry(1, 1, NX, NY);
    const mat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fsh, transparent: true, side: THREE.DoubleSide,
      uniforms: { map: { value: tex }, aspect: { value: CARD_W / CARD_H }, ready: { value: 0 }, radius: { value: 0.018 }, lift: { value: 0 } } });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
    return { i, it, title: it.title, href: it.href, ctx: cvs.getContext('2d'), tex, geo, mat, mesh, rect: null, hv: 0, ht: 0 };
  });
  let dirty = true;
  const paintAll = () => cards.forEach((c) => paint(c));
  const fontsReady = Promise.race([
    Promise.all([document.fonts.load(`700 46px ${DISP}`), document.fonts.load(`500 26px ${MONO}`), document.fonts.load(`400 25px ${MONO}`)]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(paintAll);
  new MutationObserver(() => requestAnimationFrame(paintAll)).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ---------- diseño ---------- */
  const GZ = 8;
  let W = 1, H = 1, asp = 1, cols = 3, rows3 = 2, tanH = 0.3153;
  function resize() {
    W = innerWidth; H = innerHeight; asp = W / H;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2)); renderer.setSize(W, H, false);
    camera.aspect = asp; camera.fov = asp < 16 / 9 ? Math.atan(0.561 / asp) * 360 / Math.PI : FOV; camera.updateProjectionMatrix();
    tanH = Math.tan(camera.fov * Math.PI / 360);
    cols = asp < 0.9 ? 2 : 3; rows3 = asp < 0.9 ? 3 : 2;
    readScroll(); dirty = true;
  }
  function grid(i) {
    const vh = 2 * GZ * tanH, vw = vh * asp, gw = vw * (cols === 3 ? 0.74 : 0.88), gap = gw * 0.017;
    const cw = (gw - gap * (cols - 1)) / cols, ch = cw / (CARD_W / CARD_H), gh = ch * rows3 + gap * 1.6 * (rows3 - 1);
    const c = i % cols, r = Math.floor(i / cols);
    return { x: -gw / 2 + cw / 2 + c * (cw + gap), y: gh / 2 - ch / 2 - r * (ch + gap * 1.6), w: cw, h: ch, vw, vh, c, r };
  }

  /* ---------- scroll ---------- */
  let target = 0, p = 0;
  function readScroll() {
    const r = track.getBoundingClientRect(), range = Math.max(1, track.offsetHeight - innerHeight);
    target = clamp(-r.top / range);
  }
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', resize);

  /* ---------- poses ---------- */
  const op = new THREE.Vector3(), ot = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), vp = new THREE.Vector3();
  function poseRibbon(c, head) {
    const pos = c.geo.attributes.position, centre = head - c.i * STEP;
    for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix <= NX; ix++) {
      const k = iy * (NX + 1) + ix, lu = ix / NX - 0.5, lv = 0.5 - iy / NY;
      at(centre + lu * CARD_W, op, ot);
      up.copy(Y).addScaledVector(ot, -Y.dot(ot)).normalize();
      vp.copy(op).addScaledVector(up, lv * CARD_H);
      pos.setXYZ(k, vp.x, vp.y, vp.z);
    }
    pos.needsUpdate = true;
  }
  function poseGrid(c, q) {
    const g = grid(c.i), pos = c.geo.attributes.position, sc = 1 + 0.05 * c.hv;
    const dx = (g.c - (cols - 1) / 2) * 1.2, dy = g.r < rows3 / 2 ? 1 : -1;
    const ox = dx * g.vw * 0.62 * (1 - q), oy = dy * g.vh * (g.c === 1 ? 0.95 : 0.34) * (1 - q), tilt = (1 - q) * 0.22 * (g.c - 1 || 0.5) * dy;
    const cs = Math.cos(tilt), sn = Math.sin(tilt);
    for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix <= NX; ix++) {
      const k = iy * (NX + 1) + ix, x = (ix / NX - 0.5) * g.w * sc, y = (0.5 - iy / NY) * g.h * sc;
      pos.setXYZ(k, g.x + ox + x * cs - y * sn, g.y + oy + x * sn + y * cs, -GZ - (1 - q) * 0.6 * Math.sin(ix / NX * Math.PI) + c.hv * 0.25);
    }
    pos.needsUpdate = true;
    c.rect = g;
  }

  const RIB_A = 0.14, RIB_B = 0.63;
  const elL1 = $('rbL1'), elL2 = $('rbL2'), elCap = $('rbCap'), elGlow = $('rbGlow'), elRule = $('rbRule'), elCue = $('rbCue');
  const elStatus = $('rbStatus'), elAbout = hero.querySelector('.rb-about'), elMid = $('rbMid'), elGridCap = $('rbGridCap');
  function render() {
    const pp = p;
    const run = mix(0, 92, ease(span(pp, 0.03, 0.58)));
    elL1.style.transform = `translate3d(${run.toFixed(2)}vw,0,0)`;
    elL2.style.transform = `translate3d(${(-run).toFixed(2)}vw,0,0)`;
    elCap.style.opacity = 1 - span(pp, 0.04, 0.16);
    const intro = 1 - span(pp, 0, 0.05);
    elGlow.style.opacity = intro; elCue.style.opacity = intro; elStatus.style.opacity = 1 - span(pp, 0, 0.08);
    const late = 1 - span(pp, 0.72, 0.8);
    elAbout.style.opacity = late; elMid.style.opacity = late;
    elGridCap.style.opacity = span(pp, 0.8, 0.88);
    elRule.style.transform = `scaleX(${ease(span(pp, 0.72, 0.86))})`;
    const pr = span(pp, RIB_A, RIB_B), total = PATH_L + cards.length * STEP, head = mix(0, total, pr);
    for (const c of cards) {
      const s = head - c.i * STEP, end = PATH_L - CARD_W;
      if (s < end) {
        c.mesh.visible = s > CARD_W; c.rect = null;
        if (c.mesh.visible) poseRibbon(c, head);
      } else if (c.i < cols * rows3) {
        const st = mix(RIB_A, RIB_B, (end + c.i * STEP) / total), q = out(span(pp, st, st + 0.13));
        c.mesh.visible = q > 0.001;
        if (c.mesh.visible) poseGrid(c, q);
      } else { c.mesh.visible = false; c.rect = null; }
      c.mat.uniforms.lift.value = c.hv;
    }
    renderer.render(scene, camera);
  }

  /* ---------- hover y clic (solo cuando ya aterrizó la cuadrícula) ---------- */
  const nameEl = $('rbName');
  function hitAt(x, y) {
    if (p <= 0.86) return null;
    const nx = x / W - 0.5, ny = 0.5 - y / H;
    let hit = null;
    for (const c of cards) {
      const g = c.rect; if (!g || !c.mesh.visible) continue;
      if (Math.abs(nx * g.vw - g.x) < g.w / 2 && Math.abs(ny * g.vh - g.y) < g.h / 2) hit = c;
    }
    return hit;
  }
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const hit = hitAt(e.clientX, e.clientY);
    cards.forEach((c) => { const t = c === hit ? 1 : 0; if (c.ht !== t) { c.ht = t; dirty = true; } });
    stage.classList.toggle('hover', !!hit && hit.title !== '');
    const show = hit && hit.title;
    nameEl.style.opacity = show ? 1 : 0;
    if (show) { nameEl.textContent = hit.title; nameEl.style.transform = `translate(${e.clientX + 14}px,${e.clientY + 16}px)`; }
  });
  stage.addEventListener('pointerleave', () => { cards.forEach((c) => { c.ht = 0; }); nameEl.style.opacity = 0; stage.classList.remove('hover'); dirty = true; });
  stage.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const hit = hitAt(e.clientX, e.clientY);
    if (!hit || !hit.href || hit.href === '#') return;
    const el = document.querySelector(hit.href);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- bucle: solo dibuja si algo cambió ---------- */
  buildPath(); resize();
  function loop() {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    p += (target - p) * 0.09;
    let busy = false;
    if (Math.abs(target - p) < 0.00005) p = target; else busy = true;
    for (const c of cards) { const d = c.ht - c.hv; if (Math.abs(d) > 0.002) { c.hv += d * 0.2; busy = true; } else if (c.hv !== c.ht) { c.hv = c.ht; busy = true; } }
    if (!busy && !dirty) return;
    dirty = false;
    render();
  }
  loop();
})();
