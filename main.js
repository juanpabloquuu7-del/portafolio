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
