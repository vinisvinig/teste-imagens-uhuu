// HTML -> Figma converter, runs in a Figma editor tab console (global `figma`).
window.__h2f = (() => {
const H = { log: [] };
const L = (m) => { H.log.push(m); if (H.log.length > 200) H.log.shift(); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const px = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };

// ---------- colors ----------
const cv = document.createElement('canvas'); cv.width = cv.height = 1;
const cx = cv.getContext('2d', { willReadFrequently: true });
const colorCache = new Map();
function parseColor(s) {
  if (!s || s === 'transparent') return null;
  if (colorCache.has(s)) return colorCache.get(s);
  let out = null;
  const m = s.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    let a = m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
    out = { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a };
  } else {
    try { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data; out = { r: d[0] / 255, g: d[1] / 255, b: d[2] / 255, a: d[3] / 255 }; } catch (e) {}
  }
  if (out && out.a <= 0.001) out = null;
  colorCache.set(s, out); return out;
}
const solid = (c, op = 1) => ({ type: 'SOLID', color: { r: c.r, g: c.g, b: c.b }, opacity: Math.max(0, Math.min(1, c.a * op)) });

// split by top-level commas
function splitTop(s, sep = ',') { const out = []; let depth = 0, cur = '';
  for (const ch of s) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === sep && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; }
  if (cur.trim()) out.push(cur.trim()); return out; }

// ---------- gradients ----------
function parseStops(parts) {
  const stops = [];
  for (const p of parts) {
    const cm = p.match(/^(rgba?\([^)]*\)|#[0-9a-f]+|[a-z]+\([^)]*\)|[a-z]+)\s*(.*)$/i);
    if (!cm) continue; const c = parseColor(cm[1]) || { r: 0, g: 0, b: 0, a: 0 };
    const poss = cm[2].trim() ? cm[2].trim().split(/\s+/) : [];
    if (!poss.length) stops.push({ c, pos: null });
    for (const q of poss) stops.push({ c, pos: q.endsWith('%') ? parseFloat(q) / 100 : null });
  }
  if (!stops.length) return null;
  if (stops[0].pos == null) stops[0].pos = 0; if (stops[stops.length - 1].pos == null) stops[stops.length - 1].pos = 1;
  for (let i = 1; i < stops.length - 1; i++) if (stops[i].pos == null) { let j = i; while (stops[j].pos == null) j++;
    const a = stops[i - 1].pos, b = stops[j].pos; for (let k = i; k < j; k++) stops[k].pos = a + (b - a) * (k - i + 1) / (j - i + 1); }
  let last = 0; return stops.map(s => { last = Math.max(last, Math.min(1, Math.max(0, s.pos))); return { position: last, color: { r: s.c.r, g: s.c.g, b: s.c.b, a: s.c.a } }; });
}
function gradientPaint(str) {
  const m = str.match(/^(repeating-)?(linear|radial)-gradient\((.*)\)$/s); if (!m) return null;
  const parts = splitTop(m[3]);
  if (m[2] === 'linear') {
    let ang = 180; const first = parts[0];
    if (/deg|turn|rad/.test(first) && !/rgb|#/.test(first)) { ang = first.includes('turn') ? parseFloat(first) * 360 : first.includes('rad') ? parseFloat(first) * 180 / Math.PI : parseFloat(first); parts.shift(); }
    else if (/^to /.test(first)) { const t = first.slice(3); const map = { top: 0, right: 90, bottom: 180, left: 270, 'top right': 45, 'right top': 45, 'bottom right': 135, 'right bottom': 135, 'bottom left': 225, 'left bottom': 225, 'top left': 315, 'left top': 315 }; ang = map[t] ?? 180; parts.shift(); }
    const stops = parseStops(parts); if (!stops) return null;
    const r = ang * Math.PI / 180, dx = Math.sin(r), dy = -Math.cos(r), sx = 0.5 - 0.5 * dx, sy = 0.5 - 0.5 * dy;
    return { type: 'GRADIENT_LINEAR', gradientStops: stops, gradientTransform: [[dx, dy, -(dx * sx + dy * sy)], [-dy, dx, 0.5 + dy * sx - dx * sy]] };
  } else {
    if (!/rgb|#/.test(parts[0]) || /circle|ellipse|at /.test(parts[0])) parts.shift();
    const stops = parseStops(parts); if (!stops) return null;
    return { type: 'GRADIENT_RADIAL', gradientStops: stops, gradientTransform: [[1, 0, 0], [0, 1, 0]] };
  }
}

// ---------- images ----------
const imgCache = new Map();
async function imageHash(src, maxW) {
  if (!/^(data|blob):/.test(src)) { try { src = new URL(src, H.base || location.href).href; } catch (e) {} }
  const key = src + '|' + Math.round(maxW);
  if (imgCache.has(key)) return imgCache.get(key);
  const p = (async () => {
    try {
      const blob = await fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
      const url = URL.createObjectURL(blob); const im = new Image(); im.src = url; await im.decode();
      let w = im.naturalWidth || 800, h = im.naturalHeight || 600;
      if (blob.type.includes('svg')) { const s = Math.max(2, (maxW * 2) / w); w *= s; h *= s; }
      const lim = Math.max(400, maxW * 2); if (w > lim) { h = h * lim / w; w = lim; }
      const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let alpha = false; if (!/jpe?g/.test(blob.type)) { const d = g.getImageData(0, 0, c.width, c.height).data; const step = Math.max(4, Math.floor(d.length / 4 / 4000)) * 4; for (let i = 3; i < d.length; i += step) if (d[i] < 250) { alpha = true; break; } }
      const out = await new Promise(r => c.toBlob(r, alpha ? 'image/png' : 'image/jpeg', 0.9));
      return figma.createImage(new Uint8Array(await out.arrayBuffer())).hash;
    } catch (e) { L('img fail ' + String(src).slice(0, 80) + ' ' + e); return null; }
  })();
  imgCache.set(key, p); return p;
}
async function canvasHash(canvas) {
  try { const b = await new Promise(r => canvas.toBlob(r, 'image/png')); return figma.createImage(new Uint8Array(await b.arrayBuffer())).hash; } catch (e) { L('canvas fail ' + e); return null; }
}

// ---------- fonts ----------
let fontIndex = null; const fontLoad = new Map();
const WEIGHTS = [['Thin', 100], ['Hairline', 100], ['ExtraLight', 200], ['Extra Light', 200], ['UltraLight', 200], ['Light', 300], ['Regular', 400], ['Book', 400], ['Normal', 400], ['Medium', 500], ['SemiBold', 600], ['Semi Bold', 600], ['DemiBold', 600], ['Bold', 700], ['ExtraBold', 800], ['Extra Bold', 800], ['UltraBold', 800], ['Black', 900], ['Heavy', 900]];
function styleWeight(st) { const s = st.replace(/Italic|Oblique/i, '').trim() || 'Regular'; for (const [n, w] of WEIGHTS) if (s.replace(/\s/g, '').toLowerCase() === n.replace(/\s/g, '').toLowerCase()) return w; return 400; }
const GENERIC = { 'sans-serif': 'Inter', 'system-ui': 'Inter', '-apple-system': 'Inter', 'blinkmacsystemfont': 'Inter', 'ui-sans-serif': 'Inter', 'serif': 'Noto Serif', 'ui-serif': 'Noto Serif', 'monospace': 'Roboto Mono', 'ui-monospace': 'Roboto Mono', 'cursive': 'Caveat', 'helvetica': 'Inter', 'arial': 'Inter', 'segoe ui': 'Inter', 'georgia': 'Noto Serif' };
async function pickFont(cs) {
  if (!fontIndex) { fontIndex = new Map(); for (const f of await figma.listAvailableFontsAsync()) { const k = f.fontName.family.toLowerCase(); if (!fontIndex.has(k)) fontIndex.set(k, { family: f.fontName.family, styles: [] }); fontIndex.get(k).styles.push(f.fontName.style); } }
  const fams = splitTop(cs.fontFamily).map(f => f.replace(/^["']|["']$/g, '').trim());
  let entry = null;
  for (const f of fams) { const k = f.toLowerCase(); if (fontIndex.has(k)) { entry = fontIndex.get(k); break; } if (H.fontAlias && H.fontAlias[k] && fontIndex.has(H.fontAlias[k].toLowerCase())) { entry = fontIndex.get(H.fontAlias[k].toLowerCase()); break; }
    if (!GENERIC[k]) { const fz = [...fontIndex.keys()].filter(x => x.startsWith(k + ' ')).sort((a, b) => a.length - b.length)[0]; if (fz) { entry = fontIndex.get(fz); L('font alias ' + f + ' -> ' + entry.family); break; } }
    if (GENERIC[k] && fontIndex.has(GENERIC[k].toLowerCase())) { entry = fontIndex.get(GENERIC[k].toLowerCase()); break; } }
  if (!entry) L('font missing ' + fams.join('/'));
  if (!entry) entry = fontIndex.get('inter');
  const want = parseInt(cs.fontWeight) || 400, ital = cs.fontStyle !== 'normal';
  let best = null, bd = 1e9;
  for (const st of entry.styles) { const isI = /italic|oblique/i.test(st); const d = Math.abs(styleWeight(st) - want) + (isI === ital ? 0 : 1000) + (/condensed|expanded|narrow|wide|display|text/i.test(st) ? 50 : 0); if (d < bd) { bd = d; best = st; } }
  const fn = { family: entry.family, style: best };
  const k = fn.family + '|' + fn.style;
  if (!fontLoad.has(k)) fontLoad.set(k, figma.loadFontAsync(fn).then(() => true, () => false));
  if (!(await fontLoad.get(k))) { const fb = { family: 'Inter', style: want >= 600 ? 'Bold' : 'Regular' }; await figma.loadFontAsync(fb); return fb; }
  return fn;
}

// ---------- page prep ----------
H.prepare = async (url, width, height, popts = {}) => {
  const html0 = await fetch(url, { cache: 'no-store' }).then(r => r.text());
  const base = url.endsWith('/') ? url : url.replace(/[^/]*$/, ''); H.base = base;
  // inline external CSS/JS/fonts (the editor's CSP blocks them inside the iframe)
  const toData = async (u) => { try { const b = await fetch(u).then(r => { if (!r.ok) throw 0; return r.blob(); }); return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); } catch (e) { return u; } };
  const fixCss = async (css, cssUrl) => { const parts = []; const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g; let m, last = 0, out = '';
    while ((m = re.exec(css))) { out += css.slice(last, m.index); last = re.lastIndex; let u = m[2]; if (/^data:|^#/.test(u)) { out += m[0]; continue; } const abs = new URL(u, cssUrl).href; out += 'url("' + (/\.(woff2?|ttf|otf)(\?|$)/i.test(abs) ? await toData(abs) : abs) + '")'; }
    out += css.slice(last);
    const imps = [...out.matchAll(/@import\s+(?:url\()?['"]?([^'")\s;]+)['"]?\)?[^;]*;/g)]; for (const im of imps) { try { const iu = new URL(im[1], cssUrl).href; const t = await fetch(iu).then(r => r.text()); out = out.replace(im[0], await fixCss(t, iu)); } catch (e) {} }
    return out; };
  const doc0 = new DOMParser().parseFromString(html0, 'text/html');
  for (const ln of [...doc0.querySelectorAll('link[rel~="stylesheet"][href]')]) { try { const u = new URL(ln.getAttribute('href'), base).href; const css = await fetch(u).then(r => r.text()); const st = doc0.createElement('style'); if (ln.media) st.media = ln.media; st.textContent = await fixCss(css, u); ln.replaceWith(st); } catch (e) { L('css fail ' + e); } }
  for (const st of [...doc0.querySelectorAll('style')]) { if (/url\(/.test(st.textContent) && /\.(woff2?|ttf|otf)/i.test(st.textContent)) st.textContent = await fixCss(st.textContent, base); }
  for (const sc of [...doc0.querySelectorAll('script[src]')]) { try { const u = new URL(sc.getAttribute('src'), base).href; const t = await fetch(u).then(r => r.text()); sc.removeAttribute('src'); sc.textContent = t; } catch (e) { L('js fail ' + e); } }
  for (const im of doc0.querySelectorAll('img[loading]')) im.setAttribute('loading', 'eager');
  let html = '<!DOCTYPE html>' + doc0.documentElement.outerHTML;
  html = html.replace(/<head([^>]*)>/i, `<head$1><base href="${base}">`);
  const ifr = document.createElement('iframe');
  ifr.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;border:0;opacity:0.002;pointer-events:none;z-index:2147483647;background:#fff`;
  const fit = Math.min(1, (window.innerWidth - 4) / width, (window.innerHeight - 4) / height);
  ifr.style.transformOrigin = '0 0'; ifr.style.transform = `scale(${fit})`; ifr.dataset.fit = fit;
  document.body.appendChild(ifr);
  const loaded = new Promise(r => ifr.onload = r);
  ifr.src = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  await Promise.race([loaded, sleep(15000)]);
  const d = ifr.contentDocument, w = ifr.contentWindow;
  try { await Promise.race([d.fonts.ready, sleep(5000)]); } catch (e) {}
  // re-run scripts (blocked by CSP on parse)
  { const gc = w.HTMLCanvasElement.prototype.getContext; w.HTMLCanvasElement.prototype.getContext = function (type, attrs) { if (/webgl/.test(type)) attrs = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true }); return gc.call(this, type, attrs); }; }
  if (popts.reducedMotion) { const mm = w.matchMedia.bind(w); w.matchMedia = (q) => { if (/prefers-reduced-motion/.test(q)) { const r = mm('(min-width:0px)'); return { matches: /reduce/.test(q), media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } }; } return mm(q); }; }
  for (const old of [...d.querySelectorAll('script')]) {
    if (old.type && !/javascript|module|^$/.test(old.type)) continue;
    const s = d.createElement('script'); for (const a of old.attributes) s.setAttribute(a.name, a.value);
    if (old.src) { s.async = false; const p = new Promise(r => { s.onload = r; s.onerror = r; }); d.head.appendChild(s); await Promise.race([p, sleep(8000)]); }
    else { s.textContent = old.textContent; try { d.head.appendChild(s); } catch (e) { L('script err ' + e); } }
  }
  d.dispatchEvent(new w.Event('DOMContentLoaded', { bubbles: true }));
  w.dispatchEvent(new w.Event('load'));
  await sleep(1500);
  H.revealAll = () => { for (const el of d.querySelectorAll('[data-rev],[data-reveal],[data-anim],[data-aos],[data-animate],.reveal,.fade,.fade-up,.anima,.revela')) el.classList.add('visivel', 'visible', 'in', 'is-visible', 'show', 'revealed', 'aos-animate', 'ativo', 'is-in', 'on'); };
  const H2 = () => d.documentElement.scrollHeight;
  for (let y = 0; y < H2(); y += Math.round(height * 0.7)) { w.scrollTo(0, y); await sleep(220); }
  w.scrollTo(0, H2()); await sleep(600);
  w.scrollTo(0, 0); H.revealAll(); await sleep(2500);
  return ifr;
};
H.freeze = (ifr) => { const d = ifr.contentDocument; const st = d.createElement('style'); st.id = '__h2f_freeze'; st.textContent = '*,*::before,*::after{transition:none!important;animation-play-state:paused!important;caret-color:transparent!important}'; d.head.appendChild(st); };

// ---------- capture ----------
const SEMANTIC = new Set(['SECTION', 'HEADER', 'FOOTER', 'NAV', 'MAIN', 'ARTICLE', 'ASIDE', 'FORM', 'UL', 'OL', 'FIGURE', 'BUTTON', 'A', 'LI']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'META', 'LINK', 'HEAD', 'TITLE', 'BASE', 'IFRAME']);
const isInline = (el, cs) => cs.display === 'inline' && !['IMG', 'SVG', 'CANVAS', 'VIDEO', 'INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'BR', 'svg'].includes(el.tagName);

function nameOf(el) {
  const t = el.tagName.toLowerCase(); const id = el.id ? '#' + el.id : '';
  const cl = (typeof el.className === 'string' && el.className.trim()) ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
  const lab = el.getAttribute('aria-label') || el.getAttribute('alt') || '';
  return (lab ? lab.slice(0, 40) + ' · ' : '') + t + id + cl;
}

function cssMatrix(el, cs, w) {
  let m = new w.DOMMatrix();
  if (cs.translate && cs.translate !== 'none') { const p = cs.translate.split(/\s+/).map(px); m = m.translate(p[0] || 0, p[1] || 0); }
  if (cs.rotate && cs.rotate !== 'none') { const a = cs.rotate.match(/(-?[\d.]+)(deg|turn|rad)/); if (a) { let v = +a[1]; if (a[2] === 'turn') v *= 360; if (a[2] === 'rad') v *= 180 / Math.PI; if (!/[xy] /.test(cs.rotate)) m = m.rotate(v); } }
  if (cs.scale && cs.scale !== 'none') { const p = cs.scale.split(/\s+/).map(parseFloat); m = m.scale(p[0], p[1] ?? p[0]); }
  if (cs.transform && cs.transform !== 'none') m = m.multiply(new w.DOMMatrix(cs.transform));
  return m;
}

H.capture = async (ifr, opts = {}) => {
  const d = ifr.contentDocument, w = ifr.contentWindow;
  const vw = d.documentElement.clientWidth, docH = Math.max(d.documentElement.scrollHeight, d.body.scrollHeight);
  const root = figma.createFrame(); root.name = opts.name || 'Page'; root.resize(vw, docH); root.clipsContent = true;
  const bcs = w.getComputedStyle(d.body), hcs = w.getComputedStyle(d.documentElement);
  const bg = parseColor(bcs.backgroundColor) || parseColor(hcs.backgroundColor) || { r: 1, g: 1, b: 1, a: 1 };
  root.fills = [solid(bg)];
  if (opts.x != null) root.x = opts.x; if (opts.y != null) root.y = opts.y;
  let count = 0;
  const sx = () => w.scrollX, sy = () => w.scrollY;
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + sx(), y: r.top + sy(), w: r.width, h: r.height }; };

  async function makeText(segs, blockEl, parentNode, pr, rangeTarget) {
    // segs: [{text, el}] ; returns node
    let full = ''; const ranges = [];
    const pre = /pre/.test(w.getComputedStyle(blockEl).whiteSpace);
    for (const s of segs) {
      if (s.br) { full = full.replace(/ $/, ''); full += '\n'; continue; }
      let t = pre ? s.text : s.text.replace(/\s+/g, ' ');
      if (!pre && (full === '' || full.endsWith(' ') || full.endsWith('\n'))) t = t.replace(/^ /, '');
      if (!t) continue; ranges.push({ start: full.length, end: full.length + t.length, el: s.el }); full += t;
    }
    if (!pre) { const tr = full.replace(/\s+$/, ''); for (const r of ranges) r.end = Math.min(r.end, tr.length); full = tr; }
    if (!full.trim()) return null;
    // geometry
    const rg = d.createRange(); rg.selectNodeContents(rangeTarget);
    const rects = [...rg.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5);
    if (!rects.length) return null;
    const tops = []; for (const r of rects) { const c = Math.round(r.top + r.height / 2); if (!tops.some(t => Math.abs(t - c) < 4)) tops.push(c); }
    const multi = tops.length > 1;
    const first = rects.reduce((a, b) => (a.top + a.height / 2 < b.top + b.height / 2 - 2 ? a : b));
    const minL = Math.min(...rects.map(r => r.left)) + sx(), maxR = Math.max(...rects.map(r => r.right)) + sx();
    const bcs = w.getComputedStyle(blockEl);
    const br = blockEl.getBoundingClientRect();
    const cl = br.left + sx() + px(bcs.borderLeftWidth) + px(bcs.paddingLeft), cr = br.right + sx() - px(bcs.borderRightWidth) - px(bcs.paddingRight);
    if (multi && !pre && !/vertical|sideways/.test(w.getComputedStyle(blockEl).writingMode)) {
      // reproduce browser line breaks with U+2028
      const tw = d.createTreeWalker(rangeTarget, 5); const tops = []; let prevSpace = true; let tn;
      while ((tn = tw.nextNode())) { if (tn.nodeType === 1) { if (tn.tagName === 'BR') prevSpace = true; continue; } const pe = tn.parentElement; if (pe && w.getComputedStyle(pe).display === 'none') continue; const tx = tn.textContent;
        for (let i = 0; i < tx.length; i++) { const sp = /\s/.test(tx[i]); if (!sp && prevSpace) { const rr = d.createRange(); rr.setStart(tn, i); rr.setEnd(tn, i + 1); const cr2 = rr.getClientRects()[0]; tops.push(cr2 ? cr2.top + cr2.height / 2 : null); } prevSpace = sp; } }
      const chars = full.split(''); const starts = []; for (let i = 0; i < chars.length; i++) if (!/[ \n]/.test(chars[i]) && (i === 0 || /[ \n]/.test(chars[i - 1]))) starts.push(i);
      if (starts.length === tops.length) { for (let k = 1; k < starts.length; k++) { const a = tops[k - 1], b = tops[k]; if (a != null && b != null && b - a > 4 && chars[starts[k] - 1] === ' ') chars[starts[k] - 1] = '\u2028'; } full = chars.join(''); }
      else L('break mismatch ' + starts.length + '/' + tops.length + ' ' + full.slice(0, 30));
    }
    const t = figma.createText();
    const baseCs = w.getComputedStyle(ranges[0].el);
    const fn0 = await pickFont(baseCs); t.fontName = fn0; t.characters = full;
    for (const r of ranges) {
      if (r.end <= r.start) continue;
      const cs = w.getComputedStyle(r.el); const fn = await pickFont(cs);
      t.setRangeFontName(r.start, r.end, fn);
      t.setRangeFontSize(r.start, r.end, Math.max(1, px(cs.fontSize)));
      if (cs.lineHeight !== 'normal') t.setRangeLineHeight(r.start, r.end, { unit: 'PIXELS', value: px(cs.lineHeight) });
      const ls = cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing); if (ls) t.setRangeLetterSpacing(r.start, r.end, { unit: 'PIXELS', value: ls });
      let col = parseColor(cs.color); let fills = col ? [solid(col)] : [];
      if (!col && /text/.test(cs.webkitBackgroundClip || cs.backgroundClip || '')) { const gp = splitTop(cs.backgroundImage).map(gradientPaint).filter(Boolean); if (gp.length) fills = gp; }
      if (!fills.length) fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0 }];
      t.setRangeFills(r.start, r.end, fills);
      const tt = cs.textTransform; if (tt === 'uppercase') t.setRangeTextCase(r.start, r.end, 'UPPER'); else if (tt === 'lowercase') t.setRangeTextCase(r.start, r.end, 'LOWER'); else if (tt === 'capitalize') t.setRangeTextCase(r.start, r.end, 'TITLE');
      const dec = cs.textDecorationLine || ''; if (dec.includes('underline')) t.setRangeTextDecoration(r.start, r.end, 'UNDERLINE'); else if (dec.includes('line-through')) t.setRangeTextDecoration(r.start, r.end, 'STRIKETHROUGH');
    }
    const ta = bcs.textAlign; const align = /center/.test(ta) ? 'CENTER' : /right|end/.test(ta) ? 'RIGHT' : /justify/.test(ta) ? 'JUSTIFIED' : 'LEFT';
    t.textAlignHorizontal = align === 'JUSTIFIED' ? 'LEFT' : align;
    if (baseCs.textShadow && baseCs.textShadow !== 'none') t.effects = parseShadows(baseCs.textShadow, false);
    const tsw = px(baseCs.webkitTextStrokeWidth); if (tsw > 0) { const sc = parseColor(baseCs.webkitTextStrokeColor); if (sc) { t.strokes = [solid(sc)]; t.strokeWeight = tsw; t.strokeAlign = 'CENTER'; } }
    let x;
    if (/vertical|sideways/.test(bcs.writingMode)) {
      t.textAutoResize = 'WIDTH_AND_HEIGHT'; const minT = Math.min(...rects.map(r => r.top)) + sy();
      const W = t.width, Hh = t.height; const bx = minL - pr.x, by = minT - pr.y; const bw = maxR - minL;
      const offx = (bw - Hh) / 2;
      t.relativeTransform = [[0, -1, bx + offx + Hh], [1, 0, by]];
      t.name = full.slice(0, 40); parentNode.appendChild(t); count++; return t;
    }
    if (multi) { const base = Math.max(10, (cr - cl) + 1); const width = base * 1.04 + 2; t.textAutoResize = 'HEIGHT'; t.resize(width, t.height); x = align === 'CENTER' ? cl - (width - base) / 2 : align === 'RIGHT' ? cl - (width - base) : cl; }
    else { t.textAutoResize = 'WIDTH_AND_HEIGHT'; const tw = t.width;
      if (align === 'CENTER') x = (minL + maxR) / 2 - tw / 2; else if (align === 'RIGHT') x = maxR - tw; else x = minL; }
    const n = Math.max(1, Math.round(t.height / (t.fontSize === figma.mixed ? px(baseCs.fontSize) * 1.2 : (t.lineHeight.unit === 'PIXELS' ? t.lineHeight.value : t.fontSize * 1.2))));
    const lineH = t.height / (multi ? n : 1);
    const y = first.top + sy() + first.height / 2 - lineH / 2;
    t.x = x - pr.x; t.y = y - pr.y;
    t.name = full.slice(0, 40).replace(/\n/g, ' ');
    if (px(baseCs.opacity) < 1 && ranges[0].el === blockEl) {}
    parentNode.appendChild(t); count++;
    return t;
  }

  function parseShadows(str, isBox) {
    const out = [];
    for (const s of splitTop(str)) {
      const inset = /\binset\b/.test(s); const cm = s.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/i);
      const col = parseColor(cm ? cm[0] : 'rgba(0,0,0,.5)'); if (!col) continue;
      const nums = s.replace(cm ? cm[0] : '', '').replace('inset', '').trim().split(/\s+/).map(px);
      const [ox = 0, oy = 0, blur = 0, spread = 0] = nums;
      out.push({ type: inset ? 'INNER_SHADOW' : 'DROP_SHADOW', color: { r: col.r, g: col.g, b: col.b, a: col.a }, offset: { x: ox, y: oy }, radius: blur, spread: isBox ? spread : 0, visible: true, blendMode: 'NORMAL', ...(inset ? {} : { showShadowBehindNode: false }) });
    }
    return out.reverse();
  }

  function boxPaints(cs, el) {
    const paints = []; const bgc = parseColor(cs.backgroundColor); if (bgc) paints.push(solid(bgc));
    const layers = cs.backgroundImage && cs.backgroundImage !== 'none' ? splitTop(cs.backgroundImage) : [];
    return { paints, layers };
  }

  async function layerPaints(layers, cs, w0) {
    const out = [];
    const sizes = splitTop(cs.backgroundSize || 'auto');
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (l.startsWith('url(')) { const u = l.slice(4, -1).replace(/^["']|["']$/g, ''); const hsh = await imageHash(u, w0); if (hsh) { const sz = sizes[i] || sizes[0] || 'auto'; out.push({ type: 'IMAGE', imageHash: hsh, scaleMode: /contain/.test(sz) ? 'FIT' : 'FILL' }); } }
      else { const g = gradientPaint(l); if (g) out.push(g); }
    }
    return out;
  }

  function radiusOf(cs, w0, h0) {
    const f = (v) => { const p = v.split(/\s+/)[0]; return p.endsWith('%') ? Math.min(w0, h0) * parseFloat(p) / 100 : px(p); };
    const lim = Math.min(w0, h0) / 2;
    return [f(cs.borderTopLeftRadius), f(cs.borderTopRightRadius), f(cs.borderBottomRightRadius), f(cs.borderBottomLeftRadius)].map(v => Math.min(v, lim));
  }

  let fontCss = null;
  function fontFaces() { if (fontCss != null) return fontCss; fontCss = ''; for (const sh of d.styleSheets) { try { for (const ru of sh.cssRules) if (ru.type === 5) fontCss += ru.cssText + '\n'; } catch (e) {} } return fontCss; }
  async function svgNode(el, r) {
    const complex = el.querySelector('text,textPath,foreignObject,filter,mask,pattern,image,use');
    try {
      const clone = el.cloneNode(true); const src = [el, ...el.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
      src.forEach((s, i) => { const cs = w.getComputedStyle(s); const t = dst[i]; if (!t.setAttribute) return;
        for (const p of ['fill', 'stroke']) { const v = cs[p]; if (v && !v.startsWith('url')) t.setAttribute(p, v === 'none' ? 'none' : v); }
        if (cs.strokeWidth) t.setAttribute('stroke-width', cs.strokeWidth); if (cs.opacity !== '1') t.setAttribute('opacity', cs.opacity);
        if (cs.fillOpacity !== '1') t.setAttribute('fill-opacity', cs.fillOpacity); if (cs.strokeOpacity !== '1') t.setAttribute('stroke-opacity', cs.strokeOpacity);
        for (const p of ['strokeLinecap', 'strokeLinejoin']) t.setAttribute(p.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), cs[p]);
        t.removeAttribute('class'); t.removeAttribute('style'); });
      clone.setAttribute('width', r.w); clone.setAttribute('height', r.h); clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      if (!clone.getAttribute('viewBox') && el.viewBox && el.viewBox.baseVal && el.viewBox.baseVal.width) { const v = el.viewBox.baseVal; clone.setAttribute('viewBox', `${v.x} ${v.y} ${v.width} ${v.height}`); }
      if (complex) {
        if (el.querySelector('text')) { const st = d.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = fontFaces(); clone.insertBefore(st, clone.firstChild);
          [...el.querySelectorAll('text,textPath,tspan')].forEach((s, i) => {}); }
        // copy text font props
        src.forEach((s, i) => { if (/^(text|tspan|textPath)$/.test(s.tagName)) { const cs = w.getComputedStyle(s); const t = dst[i]; t.setAttribute('font-family', cs.fontFamily); t.setAttribute('font-weight', cs.fontWeight); t.setAttribute('font-size', cs.fontSize); if (cs.letterSpacing !== 'normal') t.setAttribute('letter-spacing', cs.letterSpacing); } });
        const sc = 3; clone.setAttribute('width', r.w * sc); clone.setAttribute('height', r.h * sc);
        const str = new XMLSerializer().serializeToString(clone);
        const im = new Image(); im.src = URL.createObjectURL(new Blob([str], { type: 'image/svg+xml' })); await im.decode(); await sleep(50);
        const c = document.createElement('canvas'); c.width = Math.ceil(r.w * sc); c.height = Math.ceil(r.h * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const b = await new Promise(rr => c.toBlob(rr, 'image/png')); const hash = figma.createImage(new Uint8Array(await b.arrayBuffer())).hash;
        const f = figma.createFrame(); f.resize(r.w, r.h); f.fills = [{ type: 'IMAGE', imageHash: hash, scaleMode: 'FILL' }]; return f;
      }
      const n = figma.createNodeFromSvg(new XMLSerializer().serializeToString(clone));
      return n;
    } catch (e) { L('svg fail ' + e); return null; }
  }

  let pseudoRule = false;
  function pseudoSpan(el, which) {
    const cs = w.getComputedStyle(el, which);
    if (!cs || cs.content === 'none' || cs.content === 'normal' || cs.display === 'none' || px(cs.opacity) === 0) return null;
    const txt = /^["']/.test(cs.content) ? cs.content.slice(1, -1).replace(/\\([0-9a-f]{1,6}) ?/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))) : '';
    const hasPaint = parseColor(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none') || (px(cs.borderTopWidth) + px(cs.borderBottomWidth) + px(cs.borderLeftWidth) + px(cs.borderRightWidth) > 0) || cs.boxShadow !== 'none';
    if (!hasPaint && !txt.trim()) return null;
    if (!pseudoRule) { const st = d.createElement('style'); st.textContent = '[data-h2fp~="b"]::before,[data-h2fp~="a"]::after{display:none!important}'; d.head.appendChild(st); pseudoRule = true; }
    const sp = d.createElement('span');
    for (let i = 0; i < cs.length; i++) { const p = cs[i]; if (p === 'content') continue; sp.style.setProperty(p, cs.getPropertyValue(p)); }
    sp.textContent = txt; sp.__pseudo = which;
    return sp;
  }
  function applyTransform(node, m, cs, x, y, wd, ht) {
    const o = (cs.transformOrigin || '50% 50%').split(/\s+/).map((v, i) => v.endsWith('%') ? (i ? ht : wd) * parseFloat(v) / 100 : px(v));
    const ox = o[0] ?? wd / 2, oy = o[1] ?? ht / 2;
    const det = m.a * m.d - m.b * m.c; const s = Math.sqrt(Math.abs(det)) || 1;
    if (Math.abs(s - 1) > 0.02 && s > 0.05 && 'rescale' in node) { try { node.rescale(s); } catch (e) {} }
    const sc = ('rescale' in node && Math.abs(s - 1) > 0.02) ? s : 1;
    const m00 = m.a / s, m01 = m.c / s, m10 = m.b / s, m11 = m.d / s;
    const tx = x + ox + m.e - (m00 * sc * ox + m01 * sc * oy), ty = y + oy + m.f - (m10 * sc * ox + m11 * sc * oy);
    try { node.relativeTransform = [[m00, m01, tx], [m10, m11, ty]]; } catch (e) { node.x = x + m.e; node.y = y + m.f; }
  }

  // stacking order: static wrappers holding positioned children paint in the positioned layer
  function zOf(k, c, pos, pcs) {
    if (c.zIndex !== 'auto' && (pos || /flex|grid/.test(pcs.display))) return parseInt(c.zIndex);
    if (pos) return 0.5;
    const ctx = parseFloat(c.opacity) < 1 || c.transform !== 'none' || (c.filter && c.filter !== 'none');
    if (!ctx) for (const ch of k.children) { if (w.getComputedStyle(ch).position !== 'static') return 0.5; }
    return 0;
  }
  async function walk(el, parentNode, pr, depth, pseudoMode) {
    if (SKIP.has(el.tagName) || count > (opts.maxNodes || 6000)) return;
    const cs = w.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
    if (/rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(cs.clip) || /inset\(50%\)/.test(cs.clipPath)) return;
    if (cs.position === 'absolute' && el.offsetWidth <= 1 && el.offsetHeight <= 1 && /hidden|clip/.test(cs.overflow)) return;
    if (el.getAttribute('aria-hidden') === 'true' && el.closest('[data-h2f-skip]')) return;
    if (el.parentElement && el.parentElement.tagName === 'DETAILS' && !el.parentElement.open && el.tagName !== 'SUMMARY') return;
    // neutralize transform while measuring subtree
    if (!pseudoMode) {
      if (cs.position === 'fixed') { if (w.scrollY !== 0) { w.scrollTo(0, 0); await sleep(250); } }
      else if (depth <= 3 && !/sticky/.test(cs.position)) { const bb = el.getBoundingClientRect(); if (bb.height >= 250) { const vh = w.innerHeight; const top = bb.top + w.scrollY; const target = Math.max(0, Math.min(d.documentElement.scrollHeight - vh, bb.height > vh ? top : top - (vh - bb.height) / 2)); if (Math.abs(target - w.scrollY) > 40 && !el.contains(d.querySelector('[data-h2f-anc]'))) { w.scrollTo(0, target); await sleep(250); } } }
    }
    const m = cssMatrix(el, cs, w); const hasT = !m.isIdentity;
    if (hasT && Math.abs(m.a * m.d - m.b * m.c) < 0.01) return;
    const saved = hasT ? [el.style.getPropertyValue('transform'), el.style.getPropertyPriority('transform'), el.style.getPropertyValue('translate'), el.style.getPropertyValue('rotate'), el.style.getPropertyValue('scale')] : null;
    if (hasT) { for (const p of ['transform', 'translate', 'rotate', 'scale']) el.style.setProperty(p, 'none', 'important'); }
    try {
      const r = rectOf(el);
      const tag = el.tagName;
      const isSvg = tag.toLowerCase() === 'svg';
      const isImg = tag === 'IMG', isCanvas = tag === 'CANVAS', isVideo = tag === 'VIDEO';
      const isField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isField && /hidden/.test(el.type)) return;
      const { paints, layers } = boxPaints(cs, el);
      const bws = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map(px);
      const bcs = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor].map(parseColor);
      const styles = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle];
      const hasBorder = bws.some((b, i) => b > 0 && bcs[i] && styles[i] !== 'none' && styles[i] !== 'hidden');
      const clip = /hidden|clip|auto|scroll/.test(cs.overflowX + cs.overflowY) && tag !== 'BODY' && tag !== 'HTML';
      const textClip = /text/.test(cs.webkitBackgroundClip || cs.backgroundClip || '');
      const visual = (paints.length || layers.length) && !textClip || hasBorder || cs.boxShadow !== 'none' || isImg || isCanvas || isVideo || isSvg || isField || px(cs.opacity) < 1 || hasT || (clip && el.children.length) || cs.backdropFilter && cs.backdropFilter !== 'none' || cs.filter && cs.filter !== 'none' || /^polygon\(/.test(cs.clipPath);
      let kids = [...el.childNodes];
      let elKids = kids.filter(k => k.nodeType === 1);
      const tooSmall = r.w < 0.5 || r.h < 0.5;
      if (tooSmall && !elKids.length) return;
      if (tooSmall && cs.overflow !== 'visible') return;
      const makeFrame = !tooSmall && (visual || depth <= 1 || SEMANTIC.has(tag) || elKids.length >= 2);
      let node = parentNode, nr = pr;
      if (isSvg) {
        if (r.w >= 0.5 && r.h >= 0.5) { const sn = await svgNode(el, r); if (sn) { sn.name = nameOf(el); sn.x = r.x - pr.x; sn.y = r.y - pr.y; parentNode.appendChild(sn); count++; if (px(cs.opacity) < 1) sn.opacity = px(cs.opacity); if (hasT) applyTransform(sn, m, cs, r.x - pr.x, r.y - pr.y, r.w, r.h); } }
        return;
      }
      if (makeFrame) {
        const f = figma.createFrame(); f.name = pseudoMode || nameOf(el); f.resize(Math.max(0.01, r.w), Math.max(0.01, r.h));
        f.x = r.x - pr.x; f.y = r.y - pr.y; f.clipsContent = !!clip; f.fills = [];
        const fills = textClip ? [] : [...paints, ...(await layerPaints(layers, cs, r.w))];
        if (isImg && (el.currentSrc || el.src)) { const hsh = await imageHash(el.currentSrc || el.src, r.w); if (hsh) { const of = cs.objectFit; fills.push({ type: 'IMAGE', imageHash: hsh, scaleMode: of === 'contain' || of === 'scale-down' ? 'FIT' : of === 'fill' ? 'CROP' : 'FILL' }); } f.name = (el.alt ? el.alt.slice(0, 50) + ' · ' : '') + 'img'; }
        if (isCanvas) { const hsh = await canvasHash(el); if (hsh) fills.push({ type: 'IMAGE', imageHash: hsh, scaleMode: 'FILL' }); }
        if (isVideo && el.poster) { const hsh = await imageHash(el.poster, r.w); if (hsh) fills.push({ type: 'IMAGE', imageHash: hsh, scaleMode: 'FILL' }); }
        f.fills = fills;
        [f.topLeftRadius, f.topRightRadius, f.bottomRightRadius, f.bottomLeftRadius] = radiusOf(cs, r.w, r.h);
        if (hasBorder) {
          const ci = bws.findIndex((b, i) => b > 0 && bcs[i]); f.strokes = [solid(bcs[ci])]; f.strokeAlign = 'INSIDE';
          if (bws.every(b => b === bws[0]) ) f.strokeWeight = bws[0];
          else { f.strokeTopWeight = bcs[0] ? bws[0] : 0; f.strokeRightWeight = bcs[1] ? bws[1] : 0; f.strokeBottomWeight = bcs[2] ? bws[2] : 0; f.strokeLeftWeight = bcs[3] ? bws[3] : 0; }
          if (/dashed|dotted/.test(styles[ci])) f.dashPattern = styles[ci] === 'dotted' ? [bws[ci], bws[ci]] : [bws[ci] * 3, bws[ci] * 2];
        }
        const fx = [];
        if (cs.boxShadow !== 'none') { for (const e of parseShadows(cs.boxShadow, true)) { if (e.type === 'INNER_SHADOW' && !e.radius && !e.offset.x && !e.offset.y && e.spread > 0 && !hasBorder) { f.strokes = [{ type: 'SOLID', color: { r: e.color.r, g: e.color.g, b: e.color.b }, opacity: e.color.a }]; f.strokeWeight = e.spread; f.strokeAlign = 'INSIDE'; } else fx.push(e); } }
        const bb = (cs.backdropFilter || '').match(/blur\(([\d.]+)px\)/); if (bb) fx.push({ type: 'BACKGROUND_BLUR', radius: +bb[1], visible: true });
        const lb = (cs.filter || '').match(/blur\(([\d.]+)px\)/); if (lb) fx.push({ type: 'LAYER_BLUR', radius: +lb[1], visible: true });
        if (fx.length) f.effects = fx;
        if (px(cs.opacity) < 1) f.opacity = px(cs.opacity);
        const bm = { multiply: 'MULTIPLY', screen: 'SCREEN', overlay: 'OVERLAY', darken: 'DARKEN', lighten: 'LIGHTEN', 'color-dodge': 'COLOR_DODGE', 'color-burn': 'COLOR_BURN', 'soft-light': 'SOFT_LIGHT', 'hard-light': 'HARD_LIGHT', difference: 'DIFFERENCE', exclusion: 'EXCLUSION', luminosity: 'LUMINOSITY', color: 'COLOR', hue: 'HUE', saturation: 'SATURATION' }[cs.mixBlendMode]; if (bm) f.blendMode = bm;
        parentNode.appendChild(f); count++;
        if (hasT) applyTransform(f, m, cs, r.x - pr.x, r.y - pr.y, r.w, r.h);
        node = f; nr = r;
        const mi = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : (cs.webkitMaskImage && cs.webkitMaskImage !== 'none' ? cs.webkitMaskImage : null);
        if (mi && /gradient/.test(mi)) {
          const grads = splitTop(mi).map(gradientPaint).filter(Boolean);
          if (grads.length) {
            const keepFills = f.fills, clipC = f.clipsContent; f.fills = []; f.clipsContent = false; let holder = f;
            for (const g of grads) { const mk = figma.createRectangle(); mk.name = 'mask'; mk.resize(r.w, r.h); mk.fills = [g]; holder.appendChild(mk); mk.isMask = true; try { mk.maskType = 'ALPHA'; } catch (e) {}
              const inner = figma.createFrame(); inner.name = 'content'; inner.resize(Math.max(0.01, r.w), Math.max(0.01, r.h)); inner.fills = []; inner.clipsContent = false; holder.appendChild(inner); holder = inner; }
            holder.fills = keepFills; holder.clipsContent = clipC; [holder.topLeftRadius, holder.topRightRadius, holder.bottomRightRadius, holder.bottomLeftRadius] = radiusOf(cs, r.w, r.h);
            node = holder;
          }
        }
        if (/^polygon\(/.test(cs.clipPath)) {
          const pts = cs.clipPath.replace(/^polygon\((?:(?:nonzero|evenodd),)?/, '').replace(/\)$/, '').split(',').map(pp => pp.trim().split(/\s+/).map((v, ax) => /%$/.test(v) ? parseFloat(v) / 100 * (ax ? r.h : r.w) : parseFloat(v)));
          if (pts.length >= 3 && pts.every(q => q.length === 2 && q.every(Number.isFinite))) {
            const keepFills = node.fills, clipC = node.clipsContent; node.fills = []; node.clipsContent = false;
            const mk = figma.createVector(); mk.name = 'clip-path'; const mnx = Math.min(...pts.map(q => q[0])), mny = Math.min(...pts.map(q => q[1])); mk.vectorPaths = [{ windingRule: 'NONZERO', data: 'M ' + pts.map(q => (q[0] - mnx).toFixed(2) + ' ' + (q[1] - mny).toFixed(2)).join(' L ') + ' Z' }]; mk.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }];
            node.appendChild(mk); mk.x = mnx; mk.y = mny; mk.isMask = true;
            const inner = figma.createFrame(); inner.name = 'content'; inner.resize(Math.max(0.01, r.w), Math.max(0.01, r.h)); inner.fills = keepFills; inner.clipsContent = clipC; node.appendChild(inner);
            [inner.topLeftRadius, inner.topRightRadius, inner.bottomRightRadius, inner.bottomLeftRadius] = radiusOf(cs, r.w, r.h);
            node = inner;
          }
        }
        if (isField) {
          const val = tag === 'SELECT' ? (el.selectedOptions[0] || {}).text : (el.value || el.placeholder || '');
          if (val && !/checkbox|radio|range|color|file|submit|button/.test(el.type)) {
            const isPh = !el.value && tag !== 'SELECT'; const pcs = isPh ? w.getComputedStyle(el, '::placeholder') : cs;
            const t = figma.createText(); t.fontName = await pickFont(cs); t.characters = val; t.fontSize = px(cs.fontSize) || 14;
            const c = parseColor(pcs.color) || parseColor(cs.color); if (c) t.fills = [solid(c)];
            t.textAutoResize = tag === 'TEXTAREA' ? 'HEIGHT' : 'WIDTH_AND_HEIGHT';
            const cl = px(cs.borderLeftWidth) + px(cs.paddingLeft);
            if (tag === 'TEXTAREA') { t.resize(Math.max(10, r.w - cl * 2), t.height); t.y = px(cs.borderTopWidth) + px(cs.paddingTop); } else t.y = (r.h - t.height) / 2;
            t.x = cl; t.name = val.slice(0, 30); f.appendChild(t); count++;
          }
          if ((el.type === 'submit' || el.type === 'button') && el.value) {
            const t = figma.createText(); t.fontName = await pickFont(cs); t.characters = el.value; t.fontSize = px(cs.fontSize) || 14; const c = parseColor(cs.color); if (c) t.fills = [solid(c)]; t.textAutoResize = 'WIDTH_AND_HEIGHT'; t.x = (r.w - t.width) / 2; t.y = (r.h - t.height) / 2; f.appendChild(t); count++;
          }
          return;
        }
        if (isImg || isCanvas || isVideo) return;
      }
      const pspans = [];
      if (!pseudoMode && !isField) { const b = pseudoSpan(el, '::before'), a = pseudoSpan(el, '::after'); const marks = [];
        if (b) { marks.push('b'); pspans.push(b); } if (a) { marks.push('a'); pspans.push(a); }
        if (marks.length) { el.setAttribute('data-h2fp', marks.join(' ')); if (b) el.insertBefore(b, el.firstChild); if (a) el.appendChild(a); } }
      try {
      kids = [...el.childNodes]; elKids = kids.filter(k => k.nodeType === 1);
      const inlineOnly = kids.every(k => k.nodeType === 3 || k.nodeType === 8 || (k.nodeType === 1 && (k.tagName === 'BR' || isInlineDeep(k))));
      const hasText = kids.some(k => k.nodeType === 3 && k.textContent.trim()) || elKids.some(k => k.tagName !== 'BR' && isInlineDeep(k) && k.textContent.trim());
      if (inlineOnly && hasText) {
        const segs = []; collectSegs(el, segs);
        await makeText(segs, el, node, nr, el);
      } else {
        // order children by stacking
        const items = kids.map((k, i) => { if (k.nodeType !== 1) return { k, i, z: 0 }; const c = w.getComputedStyle(k); const pos = c.position !== 'static'; const z = zOf(k, c, pos, cs); return { k, i, z }; });
        // capture in DOM order (scroll-driven scenes stay in their first state), then restack by z
        const made = [];
        for (const it of items) { const k = it.k; const before = node.children ? node.children.length : 0;
          if (k.nodeType === 3) { if (k.textContent.trim()) await makeTextNode(k, el, node, nr); }
          else if (k.nodeType === 1) await walk(k, node, nr, depth + 1, k.__pseudo);
          if (node.children) for (const c of node.children.slice(before)) made.push({ c, z: it.z, i: it.i }); }
        if (made.some(m => m.z !== 0)) { made.sort((a, b) => a.z - b.z || a.i - b.i); for (const m of made) { try { node.appendChild(m.c); } catch (e) {} } }
      }
      } finally { for (const sp of pspans) sp.remove(); if (pspans.length) el.removeAttribute('data-h2fp'); }
    } finally {
      if (hasT) { el.style.setProperty('transform', saved[0], saved[1]); el.style.setProperty('translate', saved[2]); el.style.setProperty('rotate', saved[3]); el.style.setProperty('scale', saved[4]); for (const p of ['transform', 'translate', 'rotate', 'scale']) if (!el.style.getPropertyValue(p)) el.style.removeProperty(p); }
    }
  }
  function isInlineDeep(k) { const c = w.getComputedStyle(k); if (c.display === 'none') return true; if (!isInline(k, c)) return false; return [...k.children].every(isInlineDeep); }
  function collectSegs(node, segs) {
    for (const k of node.childNodes) {
      if (k.nodeType === 3) segs.push({ text: k.textContent, el: node });
      else if (k.nodeType === 1) { if (k.tagName === 'BR') segs.push({ br: true }); else { const c = w.getComputedStyle(k); if (c.display !== 'none' && c.visibility !== 'hidden') collectSegs(k, segs); } }
    }
  }
  async function makeTextNode(textNode, el, parentNode, pr) {
    // single text node among block siblings: wrap range around the text node
    const span = d.createElement('span'); textNode.parentNode.insertBefore(span, textNode); span.appendChild(textNode);
    try { await makeText([{ text: textNode.textContent, el }], el, parentNode, pr, span); } finally { span.parentNode.insertBefore(textNode, span); span.remove(); }
  }

  const bodyR = { x: 0, y: 0, w: vw, h: docH };
  const sticky = [];
  if (opts.collapseSticky !== false) for (const el of d.querySelectorAll('body *')) { const c = w.getComputedStyle(el); if (c.position !== 'sticky' || !el.parentElement) continue; const pr0 = el.parentElement.getBoundingClientRect(), sr = el.getBoundingClientRect(); if (sr.height > w.innerHeight * 0.6 && pr0.height > sr.height * 1.4) sticky.push({ top: pr0.top + w.scrollY, bottom: pr0.bottom + w.scrollY, delta: pr0.height - sr.height }); }
  { const bcs = w.getComputedStyle(d.body); const bi = [...d.body.children].map((k, i) => { const c = w.getComputedStyle(k); return { k, i, z: zOf(k, c, c.position !== 'static', bcs) }; }); const made = []; for (const it of bi) { const before = root.children.length; await walk(it.k, root, bodyR, 1); for (const c of root.children.slice(before)) made.push({ c, z: it.z, i: it.i }); } made.sort((a, b) => a.z - b.z || a.i - b.i); for (const m of made) root.appendChild(m.c); }
  // remove the empty scroll space of sticky scenes
  sticky.sort((a, b) => b.top - a.top);
  const shift = (cont, cy, P) => { for (const c of [...(cont.children || [])]) { const top = cy + c.y, bottom = top + c.height;
      if (top >= P.bottom - 1) c.y -= P.delta;
      else if (bottom > P.bottom - 1 && 'resize' in c && c.type !== 'TEXT') { try { c.resize(c.width, Math.max(1, c.height - P.delta)); } catch (e) {} if (c.children && Math.abs(c.rotation || 0) < 0.5) shift(c, top, P); } } };
  for (const P of sticky) { if (P.bottom > root.height + 1) continue; shift(root, 0, P); root.resize(root.width, Math.max(1, root.height - P.delta)); L('collapsed scene ' + Math.round(P.top) + ' -' + Math.round(P.delta)); }
  L('nodes ' + count);
  return root;
};

H.render = async (url, { width = 1440, height = 900, name, x, y, fix, reducedMotion, collapseSticky } = {}) => {
  const ifr = await H.prepare(url, width, height, { reducedMotion });
  if (fix) { try { await fix(ifr.contentDocument, ifr.contentWindow); } catch (e) { L('fix err ' + e); } await sleep(1200); }
  if (collapseSticky === 'css') { const d = ifr.contentDocument, w = ifr.contentWindow; let n = 0;
    for (const el of d.querySelectorAll('body *')) { const cs = w.getComputedStyle(el); if (cs.position !== 'sticky' || !el.parentElement) continue; const p = el.parentElement; const sh = el.getBoundingClientRect().height, ph = p.getBoundingClientRect().height; if (sh > 50 && ph > sh * 1.4) { p.style.setProperty('height', sh + 'px', 'important'); p.style.setProperty('min-height', '0', 'important'); n++; } }
    if (n) { L('collapsed sticky ' + n); w.scrollTo(0, 1); await sleep(100); w.scrollTo(0, 0); w.dispatchEvent(new w.Event('scroll')); w.dispatchEvent(new w.Event('resize')); await sleep(1200); } }
  H.freeze(ifr); await sleep(100);
  const fr = await H.capture(ifr, { name, x, y, collapseSticky });
  H.lastIfr = ifr;
  return fr;
};
H.run = (url, o) => { H.status = 'running'; H.err = null; H.result = null; H.render(url, o).then(f => { H.result = f.id; H.status = 'done'; }, e => { H.err = String(e && e.stack || e); H.status = 'error'; }); return 'started'; };
return H;
})();
'h2f ready';
