// Style guide da Bombalô: variáveis (Primitivas + Tema claro/escuro), estilos de texto e a página no Figma.
window.__sg = async () => {
const hex = (h, a = 1) => { h = h.replace('#', ''); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a }; };
const V = figma.variables;
// limpa versões anteriores deste script
for (const c of await V.getLocalVariableCollectionsAsync()) if (['Primitivas', 'Tema'].includes(c.name)) c.remove();
for (const s of await figma.getLocalTextStylesAsync()) if (/^(Display|Texto)\//.test(s.name)) s.remove();

// ---------- primitivas ----------
const PRIM = [
  ['Laranja', [['Laranja/50', '#FFF1EA', 'Fundo de destaque claro'], ['Laranja/400', '#FF7A52', 'Hover do botão no escuro (blog e 404)'], ['Laranja/500', '#FF5B2E', 'Laranja Bombalô: botões, selos, destaques'], ['Laranja/600', '#F7572E', 'Números grandes no tema claro (19, +2,5 mi, 24h)'], ['Laranja/700', '#F04A1C', 'Hover do botão no claro'], ['Laranja/950', '#2A1913', 'Fundo de destaque escuro']]],
  ['Areia', [['Areia/0', '#FFFFFF', 'Branco'], ['Areia/50', '#F6F4EF', 'Fundo de cartão'], ['Areia/100', '#ECE8E0', 'Fundo elevado'], ['Areia/200', '#E4DFD5', 'Linhas e molduras'], ['Areia/300', '#D8D3C8', 'Cinza antigo das frases (não usado desde 30/12)'], ['Areia/400', '#C9C4B8', 'Contorno do botão secundário'], ['Areia/500', '#A7A398', 'Texto secundário no escuro'], ['Areia/600', '#A09379', 'Frases antes da animação (desde 30/12)'], ['Areia/700', '#5F5B52', 'Texto secundário no claro']]],
  ['Creme', [['Creme/100', '#F4F1EA', 'Texto principal e botão no escuro'], ['Creme/300', '#D5D1C6', 'Texto suave no escuro']]],
  ['Grafite', [['Grafite/450', '#5A5850', 'Contorno do botão secundário no escuro'], ['Grafite/500', '#4A4943', 'Frases antes da animação no escuro'], ['Grafite/600', '#3D3A33', 'Texto suave no claro'], ['Grafite/650', '#3A3934', 'Moldura no escuro'], ['Grafite/700', '#34332F', 'Linhas no escuro'], ['Grafite/800', '#262624', 'Fundo elevado no escuro'], ['Grafite/900', '#1D1D1B', 'Fundo de cartão no escuro'], ['Grafite/950', '#141413', 'Texto principal; fundo da página no escuro']]],
  ['Pastéis', [['Pastel/Pêssego', '#FFD5B5', 'Cartão "Site que vende"'], ['Pastel/Lilás', '#CFC2FF', 'Cartão "Redesign de produto"'], ['Pastel/Céu', '#C2E4F3', 'Cartão "Consultoria UX"']]],
];
const prim = V.createVariableCollection('Primitivas'); const pm = prim.modes[0].modeId; prim.renameMode(pm, 'Valor');
const P = {};
for (const [, items] of PRIM) for (const [n, h, d] of items) { const v = V.createVariable(n, prim, 'COLOR'); v.setValueForMode(pm, hex(h)); v.description = d; v.hiddenFromPublishing = false; P[n] = v; }

// ---------- tema ----------
const al = (n) => V.createVariableAlias(P[n]);
const TEMA = [
  ['Fundo', [['Fundo/página', '--bg', 'Areia/0', 'Grafite/950', 'Fundo do site'], ['Fundo/cartão', '--bg2', 'Areia/50', 'Grafite/900', 'Cartões, números, FAQ, passos'], ['Fundo/elevado', '--bg3', 'Areia/100', 'Grafite/800', 'Chips, miniaturas, botão de seta'], ['Fundo/menu', '--navbg', ['#FFFFFF', .88], ['#141413', .86], 'Menu fixo depois de rolar (com desfoque)']]],
  ['Texto', [['Texto/principal', '--ink', 'Grafite/950', 'Creme/100', 'Títulos e texto principal'], ['Texto/secundário', '--muted', 'Areia/700', 'Areia/500', 'Parágrafos de apoio, menu, legendas'], ['Texto/suave', '--soft', 'Grafite/600', 'Creme/300', 'Texto pequeno dos resultados'], ['Texto/número', '--num', 'Laranja/600', 'Laranja/500', 'Números grandes (19, +2,5 mi, 24h)'], ['Texto/destaque', '--acc', 'Laranja/500', 'Laranja/500', 'Palavras em laranja nos títulos'], ['Texto/frase apagada', '--off', 'Areia/600', 'Grafite/500', 'Frases "A gente entrega no prazo." antes de ficarem pretas']]],
  ['Botão', [['Botão/fundo', '--btn', 'Laranja/500', 'Creme/100', 'Botão principal'], ['Botão/texto', '--btn-ink', 'Areia/0', 'Grafite/950', 'Texto do botão principal'], ['Botão/hover', '--btn-h', 'Laranja/700', 'Areia/0', 'Botão principal ao passar o mouse'], ['Botão/contorno', '--ghost', 'Areia/400', 'Grafite/450', 'Contorno do botão secundário e dos campos']]],
  ['Selo', [['Selo/fundo', '--pill', 'Laranja/500', 'Laranja/500', 'Selos, linha do tempo, etiquetas'], ['Selo/texto', '--pill-ink', 'Areia/0', 'Areia/0', 'Texto dos selos']]],
  ['Linha', [['Linha/divisória', '--line', 'Areia/200', 'Grafite/700', 'Bordas de cartões e divisórias'], ['Linha/moldura', '--frame', 'Areia/200', 'Grafite/650', 'Moldura das imagens do topo']]],
  ['Efeito', [['Efeito/sombra', '--shadow', ['#141413', .18], ['#000000', .5], 'Sombra das imagens e cartões']]],
];
const tema = V.createVariableCollection('Tema'); const mL = tema.modes[0].modeId; tema.renameMode(mL, 'Claro'); const mD = tema.addMode('Escuro');
const T = {}; const ROWS = [];
for (const [g, items] of TEMA) for (const [n, css, l, d, uso] of items) {
  const v = V.createVariable(n, tema, 'COLOR');
  v.setValueForMode(mL, Array.isArray(l) ? hex(l[0], l[1]) : al(l)); v.setValueForMode(mD, Array.isArray(d) ? hex(d[0], d[1]) : al(d));
  v.description = uso + ' · CSS ' + css; v.setVariableCodeSyntax('WEB', `var(${css})`); T[n] = v; ROWS.push({ g, n, css, l, d, uso });
}
for (const n in P) P[n].setVariableCodeSyntax('WEB', P[n].name);

// ---------- fontes ----------
const fonts = new Set((await figma.listAvailableFontsAsync()).map(f => f.fontName.family + '|' + f.fontName.style));
const DISP = fonts.has('Clash Display|Semibold') ? { family: 'Clash Display', style: 'Semibold' } : { family: 'Outfit', style: 'SemiBold' };
const F = (s) => ({ family: 'Figtree', style: s });
for (const f of [DISP, F('Regular'), F('Medium'), F('SemiBold'), F('Bold'), F('ExtraBold'), { family: 'Inter', style: 'Regular' }]) await figma.loadFontAsync(f);
const TS = [
  ['Display/H1', DISP, 88, 100, -2, 'Título do topo · 44 a 88 px (clamp)'],
  ['Display/H2', DISP, 76, 100, -2, 'Título de seção · 40 a 76 px'],
  ['Display/Frase', DISP, 84, 102, -2, 'Frases grandes ("A gente entrega no prazo.") · 34 a 84 px'],
  ['Display/Número', DISP, 96, 95, -3, 'Números grandes · 52 a 96 px'],
  ['Display/H3', DISP, 40, 100, -2, 'Título de cartão · 30 a 40 px'],
  ['Display/Logo', DISP, 32, 100, -4, 'Logo bombalô no menu'],
  ['Texto/Destaque', F('Regular'), 21, 155, 0, 'Subtítulo do topo · 18 a 21 px'],
  ['Texto/Corpo', F('Regular'), 17, 155, 0, 'Texto padrão do site'],
  ['Texto/Botão', F('ExtraBold'), 16.5, 100, 0, 'Botões'],
  ['Texto/Menu', F('SemiBold'), 15, 155, 0, 'Links do menu'],
  ['Texto/Rótulo', F('SemiBold'), 14, 155, 0, 'Rótulo acima do título (kicker)'],
  ['Texto/Selo', F('ExtraBold'), 14, 100, 0, 'Selos laranja'],
];
const S = {};
for (const [n, fn, size, lh, ls, d] of TS) { const s = figma.createTextStyle(); s.name = n; s.fontName = fn; s.fontSize = size; s.lineHeight = { unit: 'PERCENT', value: lh }; s.letterSpacing = { unit: 'PERCENT', value: ls }; s.description = d; S[n] = s; }

// ---------- página ----------
let page = figma.root.children.find(p => p.name === '🎨 Style guide'); if (!page) { page = figma.createPage(); page.name = '🎨 Style guide'; }
figma.root.insertChild(0, page); await figma.setCurrentPageAsync(page);
for (const c of [...page.children]) c.remove();
const bind = (v) => [V.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)];
const fr = (name, o = {}) => { const f = figma.createFrame(); f.name = name; f.fills = []; f.layoutMode = o.dir || 'VERTICAL'; if (o.w) f.resize(o.w, 10); f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = o.w ? 'FIXED' : 'AUTO'; if (o.w && (o.dir === 'HORIZONTAL')) { f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'AUTO'; } f.itemSpacing = o.gap ?? 0; const p = o.pad ?? 0; [f.paddingTop, f.paddingRight, f.paddingBottom, f.paddingLeft] = Array.isArray(p) ? p : [p, p, p, p]; if (o.fill) f.fills = o.fill; if (o.r) f.cornerRadius = o.r; if (o.wrap) f.layoutWrap = 'WRAP'; if (o.cgap != null) f.counterAxisSpacing = o.cgap; return f; };
const tx = async (chars, style, fill, o = {}) => { const t = figma.createText(); await t.setTextStyleIdAsync(S[style].id); t.characters = chars; t.fills = fill; if (o.w) { t.textAutoResize = 'HEIGHT'; t.resize(o.w, t.height); } if (o.name) t.name = o.name; return t; };
const ink = bind(T['Texto/principal']), muted = bind(T['Texto/secundário']), acc = bind(T['Texto/destaque']);

const root = fr('Style guide · Bombalô', { w: 1440, gap: 120, pad: [96, 96, 120, 96], fill: bind(T['Fundo/página']) });
root.setExplicitVariableModeForCollection(tema, mL);
// cabeçalho
const head = fr('Cabeçalho', { gap: 20, w: 1248 }); root.appendChild(head);
head.appendChild(await tx('bombalô · style guide', 'Texto/Rótulo', muted));
const h1 = await tx('Cores e tipografia da Bombalô.', 'Display/H1', ink, { w: 1000 }); head.appendChild(h1);
{ const i0 = h1.characters.indexOf('Bombalô'); h1.setRangeFills(i0, i0 + 7, acc); }
head.appendChild(await tx('Tirado do código do site bombalo.com.br em 30/12/2026. As cores estão como variáveis (Primitivas e Tema, com modo Claro e Escuro) e os textos como estilos, prontos pra virar o Design System da Bombalô.', 'Texto/Destaque', muted, { w: 820 }));

const section = async (kicker, title, desc) => { const s = fr(kicker, { gap: 40, w: 1248 }); const h = fr('Título', { gap: 12, w: 1248 }); h.appendChild(await tx(kicker, 'Texto/Rótulo', muted)); h.appendChild(await tx(title, 'Display/H2', ink, { w: 1000 })); if (desc) h.appendChild(await tx(desc, 'Texto/Corpo', muted, { w: 760 })); s.appendChild(h); root.appendChild(s); return s; };

// primitivas
const s1 = await section('Paleta', 'Cores primitivas.', 'Os valores brutos. Não use direto nas telas: use os tokens do Tema, que trocam sozinhos entre claro e escuro.');
for (const [g, items] of PRIM) {
  const grp = fr(g, { gap: 16, w: 1248 }); grp.appendChild(await tx(g, 'Display/H3', ink));
  const row = fr('Amostras', { dir: 'HORIZONTAL', gap: 16, w: 1248, wrap: true, cgap: 16 }); grp.appendChild(row);
  for (const [n, h, d] of items) {
    const card = fr(n, { gap: 0, w: 196, fill: bind(T['Fundo/cartão']), r: 22 }); card.clipsContent = true; card.strokes = bind(T['Linha/divisória']); card.strokeWeight = 1; card.strokeAlign = 'INSIDE';
    const sw = figma.createRectangle(); sw.name = 'Cor'; sw.resize(196, 112); sw.fills = bind(P[n]); card.appendChild(sw); sw.layoutAlign = 'STRETCH';
    const info = fr('Info', { gap: 4, pad: [14, 16, 16, 16], w: 196 }); card.appendChild(info);
    info.appendChild(await tx(n, 'Texto/Menu', ink, { w: 164 })); info.appendChild(await tx(h, 'Texto/Rótulo', muted, { w: 164 })); const dd = await tx(d, 'Texto/Rótulo', muted, { w: 164 }); dd.fontSize = 12; dd.lineHeight = { unit: 'PERCENT', value: 135 }; info.appendChild(dd);
    row.appendChild(card);
  }
  s1.appendChild(grp);
}

// tema claro x escuro
const s2 = await section('Tokens', 'Tema claro e escuro.', 'Cada token aponta pra uma primitiva em cada modo. O site troca sozinho pelo modo do aparelho (prefers-color-scheme). O nome entre parênteses é a variável CSS do site.');
const cols = fr('Claro e escuro', { dir: 'HORIZONTAL', gap: 24, w: 1248 }); s2.appendChild(cols);
const resolve = (x) => Array.isArray(x) ? x[0].toUpperCase() + ' ' + Math.round(x[1] * 100) + '%' : PRIM.flatMap(p => p[1]).find(i => i[0] === x)[1];
for (const [mode, label, key] of [[mL, 'Claro', 'l'], [mD, 'Escuro', 'd']]) {
  const panel = fr('Tema ' + label, { gap: 8, w: 612, pad: 28, r: 28, fill: bind(T['Fundo/página']) }); panel.strokes = bind(T['Linha/divisória']); panel.strokeWeight = 1;
  panel.setExplicitVariableModeForCollection(tema, mode);
  panel.appendChild(await tx(label, 'Display/H3', ink));
  let lastG = '';
  for (const r of ROWS) {
    if (r.g !== lastG) { const gt = await tx(r.g, 'Texto/Rótulo', muted); gt.name = 'Grupo'; panel.appendChild(gt); lastG = r.g; }
    const row = fr(r.n, { dir: 'HORIZONTAL', gap: 14, w: 556, pad: [6, 0, 6, 0] }); row.counterAxisAlignItems = 'CENTER';
    const sw = figma.createRectangle(); sw.resize(44, 44); sw.cornerRadius = 12; sw.fills = bind(T[r.n]); sw.strokes = bind(T['Linha/divisória']); sw.strokeWeight = 1; row.appendChild(sw);
    const txt = fr('Texto', { gap: 2, w: 498 }); row.appendChild(txt);
    const v = r[key]; txt.appendChild(await tx(`${r.n.split('/')[1]}  (${r.css})`, 'Texto/Menu', ink, { w: 498 }));
    const sub = await tx(`${Array.isArray(v) ? 'rgba' : v} · ${resolve(v)} · ${r.uso}`, 'Texto/Rótulo', muted, { w: 498 }); sub.fontSize = 12.5; txt.appendChild(sub);
    panel.appendChild(row);
  }
  cols.appendChild(panel);
}
const note = await tx('No blog e na página 404, o botão no modo escuro continua laranja (Laranja/500 com texto branco) e o hover usa Laranja/400. Na home, o botão escuro é creme.', 'Texto/Corpo', muted, { w: 900 }); s2.appendChild(note);

// mudanças
const s3 = await section('Acessibilidade', 'Ajustes de 30/12/2026.', 'Dois tons mudaram pra passar no contraste do Lighthouse. Os botões continuam Laranja/500 com texto branco.');
const ch = fr('Mudanças', { dir: 'HORIZONTAL', gap: 24, w: 1248 }); s3.appendChild(ch);
for (const [t, a, b, d] of [['Números grandes (--num)', '#FF5B2E', 'Laranja/600', '"19", "+2,5 mi" e "24h" ficaram um pouco mais escuros: #FF5B2E → #F7572E.'], ['Frases antes da animação (--off)', '#D8D3C8', 'Areia/600', 'As frases começam num cinza mais escuro: #D8D3C8 → #A09379. No fim da animação continuam pretas.']]) {
  const c = fr(t, { gap: 16, w: 612, pad: 28, r: 22, fill: bind(T['Fundo/cartão']) }); c.strokes = bind(T['Linha/divisória']); c.strokeWeight = 1;
  c.appendChild(await tx(t, 'Display/H3', ink, { w: 556 }));
  const sw = fr('Antes e depois', { dir: 'HORIZONTAL', gap: 12 }); sw.counterAxisAlignItems = 'CENTER';
  const r1 = figma.createRectangle(); r1.resize(120, 64); r1.cornerRadius = 14; r1.fills = [{ type: 'SOLID', color: hex(a) }]; r1.name = 'Antes ' + a;
  const ar = await tx('→', 'Display/H3', muted);
  const r2 = figma.createRectangle(); r2.resize(120, 64); r2.cornerRadius = 14; r2.fills = bind(P[b]); r2.name = 'Depois ' + b;
  sw.appendChild(r1); sw.appendChild(ar); sw.appendChild(r2); c.appendChild(sw);
  c.appendChild(await tx(d, 'Texto/Corpo', muted, { w: 556 }));
  ch.appendChild(c);
}

// tipografia
const s4 = await section('Tipografia', 'Duas fontes.', DISP.family === 'Outfit' ? 'Títulos: Clash Display Semibold (grátis no Fontshare). Ela não está instalada neste Figma, então os estilos usam Outfit SemiBold no lugar. Instalando a Clash Display, dá pra trocar em Substituir fontes. Texto: Figtree.' : 'Títulos: Clash Display Semibold. Texto: Figtree.');
for (const [n, , size, lh, ls, d] of TS) {
  const row = fr(n, { dir: 'HORIZONTAL', gap: 32, w: 1248, pad: [20, 0, 20, 0] }); row.counterAxisAlignItems = 'CENTER'; row.strokes = bind(T['Linha/divisória']); row.strokeTopWeight = 1; row.strokeBottomWeight = 0; row.strokeLeftWeight = 0; row.strokeRightWeight = 0;
  const meta = fr('Info', { gap: 4, w: 300 }); meta.appendChild(await tx(n, 'Texto/Menu', ink, { w: 300 })); const m2 = await tx(`${S[n].fontName.family} ${S[n].fontName.style} · ${size}/${lh}% · ${ls}%\n${d}`, 'Texto/Rótulo', muted, { w: 300 }); m2.fontSize = 12.5; meta.appendChild(m2);
  row.appendChild(meta);
  const sample = n === 'Display/Número' ? '+2,5 mi' : n.startsWith('Display') ? (n === 'Display/Logo' ? 'bombalô' : 'Sites que fazem o cliente chamar.') : n === 'Texto/Botão' ? 'Pedir orçamento no WhatsApp' : n === 'Texto/Selo' ? 'feitos do zero' : 'Feitos do zero pro teu negócio, rápidos no celular e com proposta fechada em até 24h.';
  const st = await tx(sample, n, n === 'Display/Número' ? bind(T['Texto/número']) : ink, { w: 916 }); row.appendChild(st);
  s4.appendChild(row);
}
root.x = 0; root.y = 0;
figma.viewport.scrollAndZoomIntoView([root]);
return { root: root.id, prim: Object.keys(P).length, tema: Object.keys(T).length, styles: TS.length, font: DISP.family };
};
'sg ready';
