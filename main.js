const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// --- Selector de idioma ES / EN ---
(function initLangToggle() {
  const toggleBtn = $('#langToggle');
  if (!toggleBtn) return;
  const nodes = $$('[data-en]');
  nodes.forEach(el => { el.dataset.es = el.textContent; });
  const ariaNodes = $$('[data-aria-en]');
  ariaNodes.forEach(el => { el.dataset.ariaEs = el.getAttribute('aria-label') || ''; });
  const altNodes = $$('[data-alt-en]');
  altNodes.forEach(el => { el.dataset.altEs = el.getAttribute('alt') || ''; });

  let isEnglish = false;
  toggleBtn.addEventListener('click', () => {
    isEnglish = !isEnglish;
    document.documentElement.lang = isEnglish ? 'en' : 'es';
    nodes.forEach(el => { el.textContent = isEnglish ? el.dataset.en : el.dataset.es; });
    ariaNodes.forEach(el => el.setAttribute('aria-label', isEnglish ? el.dataset.ariaEn : el.dataset.ariaEs));
    altNodes.forEach(el => el.setAttribute('alt', isEnglish ? el.dataset.altEn : el.dataset.altEs));
    toggleBtn.textContent = isEnglish ? 'ES' : 'EN';
    toggleBtn.lang = isEnglish ? 'es' : 'en';
    requestAnimationFrame(() => { setupBand(); update(); });   // los textos cambian de ancho
  });
})();

// --- Menú móvil ---
const navbar = $('#navbar');
const hamburger = $('#hamburger');
const navLinks = $('#navLinks');
function setMenu(open) {
  navLinks.classList.toggle('open', open);
  hamburger.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
}
hamburger.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
navLinks.querySelectorAll('a').forEach(l => l.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && navLinks.classList.contains('open')) { setMenu(false); hamburger.focus(); }
});

// --- Hero: entrada ---
const hero = $('#hero');
requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('ready')));
$$('.hero .ln, .hero .rv').forEach((el, i) => {
  if (el.classList.contains('rv')) el.style.transitionDelay = `${0.5 + i * 0.08}s`;
  setTimeout(() => el.classList.add('in'), 60);
});

// --- Revelados al entrar en pantalla ---
// el clip-path oculta el elemento para el observador: se observa a su contenedor
const revealEls = $$('.rv:not(.hero .rv), .mk');
const clipEls = $$('.clip-reveal');
if (reducedMotion || !('IntersectionObserver' in window)) {
  revealEls.concat(clipEls).forEach(el => el.classList.add('in'));
} else {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { (e.target._reveal || e.target).classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  revealEls.forEach(el => io.observe(el));
  clipEls.forEach(el => { el.parentElement._reveal = el; io.observe(el.parentElement); });
}

// --- Servicios: fila abierta por hover / foco ---
(function initServices() {
  const rows = $$('.svc');
  rows.forEach((row) => {
    const open = () => { rows.forEach(r => r.classList.toggle('is-open', r === row)); };
    row.addEventListener('mouseenter', () => { if (finePointer) open(); });
    row.addEventListener('focusin', open);
  });
  if (!finePointer) {   // táctil: todo el texto visible; el toque solo resalta la fila
    rows.forEach(r => { r.classList.remove('is-open'); r.addEventListener('click', () => rows.forEach(o => o.classList.toggle('is-open', o === r))); });
  }
})();

// --- Vista previa de proyectos que sigue al cursor ---
const preview = $('#projPreview');
let pvX = 0, pvY = 0, pvTX = 0, pvTY = 0, pvTilt = 0;
(function initPreview() {
  if (!finePointer || !preview) return;
  const rows = $$('.proj-row');
  $$('.proj-thumb img').forEach(i => { const p = new Image(); p.src = i.getAttribute('src'); });
  const show = (row) => {
    const thumb = $('.proj-thumb', row);
    if (!thumb) return;
    preview.innerHTML = '';
    const clone = thumb.cloneNode(true);
    clone.removeAttribute('aria-hidden');
    clone.style.cssText = `display:${clone.classList.contains('tile') ? 'grid' : 'block'};position:absolute;inset:0;margin:0;max-width:none;aspect-ratio:auto;border-radius:0`;
    clone.querySelectorAll('img').forEach(i => {
      i.loading = 'eager'; i.decoding = 'sync';
      let tries = 0;
      i.addEventListener('error', () => { if (tries++ < 3) setTimeout(() => { i.src = i.getAttribute('src').split('?')[0] + '?r=' + Date.now(); }, 300); });
    });
    if (!clone.classList.contains('tile')) clone.querySelector('img').classList.add('pv-photo');
    preview.appendChild(clone);
    preview.classList.add('show');
    cursorEl && cursorEl.classList.add('small');
  };
  const hide = () => { preview.classList.remove('show'); cursorEl && cursorEl.classList.remove('small'); };
  rows.forEach((row) => {
    row.addEventListener('mouseenter', () => show(row));
    row.addEventListener('mouseleave', hide);
    row.addEventListener('focusin', () => {
      const r = row.getBoundingClientRect();
      pvTX = r.left + r.width * 0.55; pvTY = r.top + r.height / 2;
      show(row);
    });
    row.addEventListener('focusout', hide);
  });
  window.addEventListener('pointermove', (e) => { pvTX = e.clientX; pvTY = e.clientY; }, { passive: true });
})();

// --- Cursor discreto ---
const cursorEl = finePointer ? $('#cursor') : null;
let cx = -100, cy = -100, cTX = -100, cTY = -100;
if (cursorEl) {
  window.addEventListener('pointermove', (e) => {
    cTX = e.clientX; cTY = e.clientY; cursorEl.classList.add('on');
    if (cursorEl.dataset.init !== '1') { cx = cTX; cy = cTY; cursorEl.dataset.init = '1'; }
  }, { passive: true });
  document.addEventListener('pointerleave', () => cursorEl.classList.remove('on'));
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('a, button, [data-cursor]');
    cursorEl.classList.toggle('big', !!t && !e.target.closest('.proj-row'));
  });
}

// --- Banda horizontal fijada ---
const band = $('#hband');
const track = $('#hbandTrack');
const fill = $('#hbandFill');
const now = $('#hbandNow');
const cards = $$('.pcard', track);
const mqBand = window.matchMedia('(min-width: 900px)');
let bandDist = 0, bandOn = false;

function setupBand() {
  bandOn = mqBand.matches && !reducedMotion;
  if (!bandOn) { band.style.height = ''; track.style.transform = ''; return; }
  bandDist = Math.max(0, track.scrollWidth - window.innerWidth);
  band.style.height = `${bandDist + window.innerHeight}px`;
}
mqBand.addEventListener('change', () => { setupBand(); update(); });
window.addEventListener('resize', () => { setupBand(); update(); });
window.addEventListener('load', () => { setupBand(); update(); });

// --- Scroll: progreso, navbar, parallax, banda ---
const progress = $('#scrollProgress');
const parallaxEls = $$('[data-parallax]');
let ticking = false;

function update() {
  ticking = false;
  const y = window.scrollY, vh = window.innerHeight;
  navbar.classList.toggle('scrolled', y > 40);
  const docH = document.documentElement.scrollHeight - vh;
  progress.style.transform = `scaleX(${docH > 0 ? y / docH : 0})`;

  if (!reducedMotion) {
    parallaxEls.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const off = (r.top + r.height / 2 - vh / 2);
      const k = parseFloat(el.dataset.parallax);
      el.style.translate = `0 ${(off * k).toFixed(1)}px`;
    });
  }

  if (bandOn) {
    const r = band.getBoundingClientRect();
    const p = bandDist > 0 ? clamp(-r.top / bandDist, 0, 1) : 0;
    track.style.transform = `translate3d(${(-p * bandDist).toFixed(1)}px, 0, 0)`;
    fill.style.transform = `scaleX(${p})`;
    now.textContent = String(Math.min(cards.length, Math.round(p * (cards.length - 1)) + 1)).padStart(2, '0');
    // parallax de imagen dentro de cada tarjeta
    cards.forEach((c) => {
      const cr = c.getBoundingClientRect();
      if (cr.right < -100 || cr.left > window.innerWidth + 100) return;
      const k = (cr.left + cr.width / 2 - window.innerWidth / 2) / window.innerWidth;
      const inner = $('[data-pimg]', c);
      if (inner) inner.style.transform = `translate3d(${(k * -7).toFixed(2)}%, 0, 0)`;
    });
  }
}
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });

// --- Bucle ligero: cursor y vista previa (solo si hay puntero fino) ---
if (finePointer) {
  const loop = () => {
    if (cursorEl) {
      const k = reducedMotion ? 1 : 0.22;
      cx += (cTX - cx) * k; cy += (cTY - cy) * k;
      cursorEl.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    }
    if (preview) {
      const k = reducedMotion ? 1 : 0.14;
      const nx = pvX + (pvTX - pvX) * k, ny = pvY + (pvTY - pvY) * k;
      pvTilt += (clamp((nx - pvX) * 0.35, -5, 5) - pvTilt) * 0.2;
      pvX = nx; pvY = ny;
      const w = preview.offsetWidth, h = preview.offsetHeight;
      const px = clamp(pvX + 28, 8, window.innerWidth - w - 8);
      const py = clamp(pvY - h / 2, 8, window.innerHeight - h - 8);
      preview.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${pvTilt.toFixed(2)}deg)`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// --- Reloj de Bucaramanga ---
(function initClock() {
  const el = $('#clock');
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const tick = () => {
    const d = new Date();
    el.textContent = fmt.format(d);
    el.setAttribute('datetime', d.toISOString());
  };
  tick();
  setInterval(tick, 1000);
})();

// --- Scroll suave a anclas internas (respeta reduced-motion y mueve el foco) ---
$$('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', e => {
    const id = anchor.getAttribute('href');
    if (id.length < 2) return;
    const target = $(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: target.matches('.proj-row') ? 'center' : 'start' });
    if (anchor.classList.contains('skip-link')) target.focus({ preventScroll: true });
    if (target.matches('.proj-row')) {
      target.classList.remove('is-flash');
      void target.offsetWidth;
      target.classList.add('is-flash');
      target.addEventListener('animationend', () => target.classList.remove('is-flash'), { once: true });
    }
    history.replaceState(null, '', id);
  });
});

setupBand();
update();

// --- Hero Form Study: carrusel de proyectos destacados ---
(function fsCarousel() {
  const thumbs = $('#fsThumbs'), counter = $('#fsCounter'), feat = $('#fsFeat');
  const prev = $('#fsPrev'), next = $('#fsNext');
  if (!thumbs || !counter || !feat) return;
  const rows = $$('.proj-row');
  if (!rows.length) return;
  let active = 0, timer = null;
  const pad = (n) => String(n).padStart(2, '0');
  const dots = ['top:-4px;left:-4px', 'top:-4px;right:-4px', 'bottom:-4px;left:-4px', 'bottom:-4px;right:-4px', 'top:-4px;left:50%;transform:translateX(-50%)', 'bottom:-4px;left:50%;transform:translateX(-50%)', 'left:-4px;top:50%;transform:translateY(-50%)', 'right:-4px;top:50%;transform:translateY(-50%)'];
  const isEn = () => document.documentElement.lang === 'en';
  function renderCaption() {
    const r = rows[active];
    const name = $('.proj-name', r).textContent.trim();
    const type = $('.proj-type', r).textContent.trim();
    feat.innerHTML = '';
    const b = document.createElement('b'); b.textContent = name;
    const t = document.createElement('span'); t.textContent = type + ' · ';
    const v = document.createElement('span'); v.textContent = (isEn() ? 'View project' : 'Ver proyecto') + ' ↓';
    feat.append(b, t, v);
    feat.href = '#' + r.id;
    counter.textContent = pad(active + 1) + '/' + pad(rows.length);
  }
  function render() {
    thumbs.innerHTML = '';
    rows.forEach((r, i) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'fs-thumb' + (i === active ? ' on' : '');
      btn.setAttribute('aria-label', $('.proj-name', r).textContent.trim());
      btn.setAttribute('aria-pressed', i === active ? 'true' : 'false');
      const src = $('.proj-thumb > img', r);
      if (src) { const im = document.createElement('img'); im.src = src.getAttribute('src'); im.alt = ''; btn.appendChild(im); }
      else { const tl = document.createElement('span'); tl.className = 'fs-tile'; tl.textContent = pad(i + 1); btn.appendChild(tl); }
      if (i === active) {
        const f = document.createElement('div'); f.className = 'fs-frame'; btn.appendChild(f);
        dots.forEach((d) => { const e = document.createElement('div'); e.className = 'fs-dot'; e.style.cssText = d; btn.appendChild(e); });
      }
      btn.addEventListener('click', () => { go(i); restart(); });
      thumbs.appendChild(btn);
    });
    renderCaption();
  }
  function go(i) { active = (i + rows.length) % rows.length; render(); }
  function restart() { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => go(active + 1), 6000); }
  prev && prev.addEventListener('click', () => { go(active - 1); restart(); });
  next && next.addEventListener('click', () => { go(active + 1); restart(); });
  new MutationObserver(renderCaption).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  render(); restart();
})();

// --- Video del hero: solo en escritorio con buena conexión (en celular se usa la esfera CSS) ---
(function heroVideo() {
  const v = $('.fs-video');
  const heroEl = $('#hero');
  if (!v || !heroEl) return;
  const conn = navigator.connection || {};
  const light = matchMedia('(max-width: 860px)').matches || matchMedia('(hover: none)').matches
    || matchMedia('(prefers-reduced-motion: reduce)').matches || conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  if (light) return;
  v.preload = 'auto'; v.src = v.dataset.src; v.load();
  v.addEventListener('canplay', () => { heroEl.classList.add('has-video'); v.play().catch(() => {}); }, { once: true });
  // pausa el video cuando el hero no se ve
  new IntersectionObserver(([e]) => { if (!heroEl.classList.contains('has-video')) return; e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: 0.05 }).observe(heroEl);
})();

// --- Esfera de partículas verde con anillos orbitales (canvas, ligera) ---
(function fsOrb() {
  const cv = $('#fsOrb');
  const heroEl = $('#hero');
  if (!cv || !heroEl) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const small = matchMedia('(max-width: 860px)').matches || matchMedia('(hover: none)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = small ? 700 : 1300;            // puntos de la esfera
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.6);
  const pts = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = ga * i;
    pts.push({ x: Math.cos(t) * r, y, z: Math.sin(t) * r, k: Math.random() });
  }
  // anillos: [radio, inclinación X, inclinación Z, puntos, velocidad]
  const rings = [[1.32, 1.18, 0.25, small ? 90 : 160, 0.22], [1.62, 1.36, -0.5, small ? 70 : 130, -0.15], [1.05, 0.55, 0.9, small ? 50 : 90, 0.3]];
  let W = 0, H = 0, rot = 0.6, tiltX = 0.35, mx = 0, my = 0, raf = 0, last = 0, visible = true;
  function size() {
    const b = cv.getBoundingClientRect();
    W = Math.max(1, Math.round(b.width * dpr)); H = Math.max(1, Math.round(b.height * dpr));
    cv.width = W; cv.height = H;
  }
  function project(x, y, z, cx, cy, s) {
    const f = 3.2 / (3.2 - z * 0.55);
    return [cx + x * s * f, cy + y * s * f, f, z];
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const minDt = small ? 1000 / 30 : 1000 / 50;
    if (now - last < minDt) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    draw(dt);
  }
  function draw(dt) {
    rot += dt * 0.25; tiltX += (0.32 + my * 0.25 - tiltX) * 0.04;
    const cx = W / 2, cy = H / 2, s = Math.min(W, H) * 0.30;
    ctx.clearRect(0, 0, W, H);
    // brillo de fondo
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 1.9);
    g.addColorStop(0, 'rgba(34,214,163,0.20)'); g.addColorStop(0.55, 'rgba(20,150,115,0.07)'); g.addColorStop(1, 'rgba(20,150,115,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cr = Math.cos(rot + mx * 0.5), sr = Math.sin(rot + mx * 0.5), ct = Math.cos(tiltX), st = Math.sin(tiltX);
    const rot3 = (x, y, z) => { const x1 = x * cr + z * sr, z1 = -x * sr + z * cr; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };
    ctx.globalCompositeOperation = 'lighter';
    const body = ctx.createRadialGradient(cx - s * 0.3, cy - s * 0.35, s * 0.1, cx, cy, s * 1.05); body.addColorStop(0, 'rgba(34,214,163,0.16)'); body.addColorStop(0.7, 'rgba(10,80,62,0.12)'); body.addColorStop(1, 'rgba(34,214,163,0.22)'); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, s * 1.02, 0, 6.2832); ctx.fill();
    // esfera
    for (const p of pts) {
      const [x, y, z] = rot3(p.x, p.y, p.z);
      const [px, py, f] = project(x, y, z, cx, cy, s);
      const depth = (z + 1) / 2;                    // 0 atrás, 1 delante
      const a = Math.min(1, 0.16 + depth * 0.7 + (1 - Math.abs(z)) * 0.28);
      const r = (0.5 + p.k * 0.9) * f * dpr * (0.7 + depth * 0.6);
      ctx.fillStyle = p.k > 0.93 ? `rgba(190,255,230,${a})` : `rgba(${40 + depth * 60 | 0},${190 + depth * 55 | 0},${140 + depth * 40 | 0},${a})`;
      ctx.beginPath(); ctx.arc(px, py, r, 0, 6.2832); ctx.fill();
    }
    // anillos
    rings.forEach(([R, ax, az, n, sp], ri) => {
      const cax = Math.cos(ax), sax = Math.sin(ax), caz = Math.cos(az), saz = Math.sin(az);
      const ring = [];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 6.2832 + rot * sp * 4;
        let x = Math.cos(t) * R, y = 0, z = Math.sin(t) * R;
        let y1 = y * cax - z * sax, z1 = y * sax + z * cax;       // inclinación X
        let x1 = x * caz - y1 * saz, y2 = x * saz + y1 * caz;     // inclinación Z
        const [rx, ry, rz] = rot3(x1, y2, z1);
        const [px, py, f] = project(rx, ry, rz, cx, cy, s);
        const depth = (rz / R + 1) / 2;
        ring.push([px, py, depth]);
      }
      ctx.lineWidth = 1.1 * dpr; ctx.lineCap = 'round';
      for (let i = 0; i < ring.length; i++) {
        const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
        ctx.strokeStyle = `rgba(125,255,206,${0.1 + ((p0[2] + p1[2]) / 2) * 0.55})`;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      // satélite brillante
      const t = rot * sp * 4 + ri * 2.1;
      let x = Math.cos(t) * R, z = Math.sin(t) * R;
      let y1 = -z * sax, z1 = z * cax;
      let x1 = x * caz - y1 * saz, y2 = x * saz + y1 * caz;
      const [rx, ry, rz] = rot3(x1, y2, z1);
      const [px, py, f] = project(rx, ry, rz, cx, cy, s);
      const gg = ctx.createRadialGradient(px, py, 0, px, py, 14 * dpr * f);
      gg.addColorStop(0, 'rgba(210,255,238,0.95)'); gg.addColorStop(0.3, 'rgba(60,230,170,0.45)'); gg.addColorStop(1, 'rgba(34,214,163,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px, py, 14 * dpr * f, 0, 6.2832); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
  }
  size();
  addEventListener('resize', () => { size(); if (reduced) draw(0); }, { passive: true });
  if (!small) addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth - 0.5) * 2; my = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(heroEl);
  if (reduced) { draw(0); return; }
  raf = requestAnimationFrame(frame);
})();
