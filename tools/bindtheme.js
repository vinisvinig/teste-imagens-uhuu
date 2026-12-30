// Liga as cores das telas (capturadas em claro) aos tokens da coleção "Tema", comparando com uma captura do mesmo site em escuro.
window.__bt = (() => {
const B = { log: [] };
const V = figma.variables;
const hx = (c) => [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const key = (c, a) => hx(c) + '@' + Math.round(a * 100);
B.index = async () => {
  const tema = (await V.getLocalVariableCollectionsAsync()).find(c => c.name === 'Tema'); B.tema = tema;
  const mL = tema.modes.find(m => m.name === 'Claro').modeId, mD = tema.modes.find(m => m.name === 'Escuro').modeId; B.mL = mL; B.mD = mD;
  const res = async (v, m) => { let x = v.valuesByMode[m]; while (x && x.type === 'VARIABLE_ALIAS') { const t = await V.getVariableByIdAsync(x.id); x = t.valuesByMode[Object.keys(t.valuesByMode)[0]]; } return x; };
  B.map = new Map();
  for (const id of tema.variableIds) { const v = await V.getVariableByIdAsync(id); const l = await res(v, mL), d = await res(v, mD); const k = key(l, l.a ?? 1) + '|' + key(d, d.a ?? 1); if (!B.map.has(k)) B.map.set(k, []); B.map.get(k).push(v); }
  return B.map.size;
};
// preferência quando mais de um token tem o mesmo par
const PREF = { fill: ['Fundo/', 'Botão/fundo', 'Selo/fundo', 'Linha/', 'Texto/'], text: ['Texto/', 'Botão/texto', 'Selo/texto'], stroke: ['Linha/', 'Botão/contorno', 'Texto/'], effect: ['Efeito/'] };
const pick = (vs, kind) => { if (vs.length === 1) return vs[0]; for (const p of PREF[kind]) { const f = vs.find(v => v.name.startsWith(p)); if (f) return f; } return vs[0]; };
const eff = (p) => (p.opacity ?? 1) * (p.color.a ?? 1);
B.walk = async (L, D, opts = {}) => {
  const st = { bound: 0, same: 0, miss: new Map(), mism: 0 };
  const extra = opts.extra || {};
  const look = (lp, dp, kind, node) => {
    const k = key(lp.color, eff(lp)) + '|' + key(dp.color, eff(dp));
    let vs = B.map.get(k);
    if (!vs && extra[k]) vs = [extra[k]];
    if (vs) return pick(vs, kind);
    if (k.split('|')[0] === k.split('|')[1]) { st.same++; return null; }
    const m = st.miss.get(k) || { n: 0, ex: [] }; m.n++; if (m.ex.length < 3) m.ex.push(kind + ':' + node.name.slice(0, 40)); st.miss.set(k, m); return null;
  };
  const bindPaints = (lps, dps, kind, node) => {
    if (!Array.isArray(lps) || !Array.isArray(dps) || lps.length !== dps.length) return null;
    let ch = false; const out = lps.map((p, i) => { const q = dps[i]; if (p.type !== 'SOLID' || q.type !== 'SOLID' || (p.boundVariables && p.boundVariables.color)) return p; const v = look(p, q, kind, node); if (!v) return p; ch = true; st.bound++; const np = V.setBoundVariableForPaint(Object.assign({}, p, { opacity: 1 }), 'color', v); return np; });
    return ch ? out : null;
  };
  const rec = async (a, b) => {
    if (a.type !== b.type) { st.mism++; return; }
    if (opts.apply !== false) {
      if (a.type === 'TEXT') {
        const sa = a.getStyledTextSegments(['fills']), sb = b.getStyledTextSegments(['fills']);
        if (sa.length === sb.length) for (let i = 0; i < sa.length; i++) { const np = bindPaints(sa[i].fills, sb[i].fills, 'text', a); if (np && !opts.dry) a.setRangeFills(sa[i].start, sa[i].end, np); }
      } else if ('fills' in a && a.fills !== figma.mixed) { const np = bindPaints(a.fills, b.fills, 'fill', a); if (np && !opts.dry) a.fills = np; }
      if ('strokes' in a && a.strokes && a.strokes.length) { const np = bindPaints(a.strokes, b.strokes, 'stroke', a); if (np && !opts.dry) a.strokes = np; }
      if ('effects' in a && a.effects && a.effects.length && b.effects && b.effects.length === a.effects.length) {
        let ch = false; const ne = a.effects.map((e, i) => { const f = b.effects[i]; if (!/SHADOW/.test(e.type) || !f.color || (e.boundVariables && e.boundVariables.color)) return e; const v = look({ color: e.color, opacity: 1 }, { color: f.color, opacity: 1 }, 'effect', a); if (!v) return e; ch = true; st.bound++; return V.setBoundVariableForEffect(e, 'color', v); });
        if (ch && !opts.dry) a.effects = ne;
      }
    }
    if ('children' in a) { const ca = a.children, cb = b.children; if (ca.length !== cb.length) { st.mism++; const n = Math.min(ca.length, cb.length); for (let i = 0; i < n; i++) if (ca[i].name === cb[i].name) await rec(ca[i], cb[i]); return; } for (let i = 0; i < ca.length; i++) await rec(ca[i], cb[i]); }
  };
  await rec(L, D);
  st.miss = [...st.miss.entries()].sort((x, y) => y[1].n - x[1].n);
  return st;
};
return B;
})();
'bt ready';
