// Finish a template file: cover page (Capa, Capa 2, Links), thumbnail, page names.
// o: {desktopId, mobileId, logoId, bg, bg2, card, ink, accent, chipBg, title, subtitle, kind, repo, live, desktopY2}
window.__finish = async (o) => {
  const hex0 = (h) => { h = h.replace('#', ''); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 }; };
  if (!o.logoId && o.desktopId) { const lg = figma.getNodeById(o.desktopId).findAll(n => n.type === 'FRAME' && /logo|marca|brand/i.test(n.name) && n.y < 140); if (lg.length) o.logoId = lg[0].id; }
  const site = figma.getNodeById(o.desktopId).parent; site.name = '💻 Site';
  let cp = figma.root.children.find(p => p.name === '🖼️ Capa'); if (!cp) { cp = figma.createPage(); cp.name = '🖼️ Capa'; figma.root.insertChild(0, cp); }
  for (const n of [...cp.children]) n.remove();
  const base = { page: cp, name: 'Capa', desktopId: o.desktopId, mobileId: o.mobileId, bg: o.bg, bg2: o.bg2, card: o.card || '#FFFFFF', chipBg: o.chipBg || '#FFFFFF', ink: o.ink || '#141414', accent: o.accent || o.bg, logoId: o.logoId, logoH: o.logoH || 64, title: o.title, tags: o.tags || ['Desktop + mobile', 'Free code on GitHub'], desktopY1: 0, desktopY2: o.desktopY2 ?? 900, mobileY1: o.mobileY1 || 0, phoneU: 540, phoneV: 600 };
  const c1 = await __cover(base);
  const c2 = await __cover(Object.assign({}, base, { name: 'Capa 2 · com subtítulo', x: 2020, subtitle: o.subtitle }));
  if (o.logoInk) { const ink0 = hex0(o.ink || '#141414'); for (const cid of [c1, c2]) { const card = figma.getNodeById(cid).findOne(n => n.name === 'Card'); const logo = card.children.find(n => !['Title', 'Tags', 'Subtitle', 'Author'].includes(n.name)); if (!logo) continue; [logo, ...(logo.findAll ? logo.findAll(() => true) : [])].forEach(n => { try { if (n.fills && n.fills !== figma.mixed && n.fills.length) n.fills = n.fills.map(f => f.type === 'SOLID' ? Object.assign({}, f, { color: ink0 }) : f); if (n.strokes && n.strokes.length) n.strokes = n.strokes.map(f => f.type === 'SOLID' ? Object.assign({}, f, { color: ink0 }) : f); } catch (e) {} }); } }
  await figma.setFileThumbnailNodeAsync(figma.getNodeById(c1));
  for (const s of ['Bold', 'Regular', 'Medium']) await figma.loadFontAsync({ family: 'Inter', style: s });
  const hex = (h) => { h = h.replace('#', ''); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 }; };
  const ab = figma.createFrame(); ab.name = 'Links'; cp.appendChild(ab); ab.x = 0; ab.y = 1180; ab.layoutMode = 'VERTICAL'; ab.primaryAxisSizingMode = 'AUTO'; ab.counterAxisSizingMode = 'FIXED'; ab.resize(1920, 100); ab.paddingLeft = ab.paddingRight = 100; ab.paddingTop = ab.paddingBottom = 90; ab.itemSpacing = 28; ab.cornerRadius = 44; ab.fills = [{ type: 'SOLID', color: hex(o.card || '#FFFFFF') }];
  const ink = hex(o.ink || '#141414'), acc = hex(o.linkColor || o.accent || o.bg);
  const T = (txt, size, style, op = 1) => { const t = figma.createText(); t.fontName = { family: 'Inter', style }; t.characters = txt; t.fontSize = size; t.fills = [{ type: 'SOLID', color: ink, opacity: op }]; t.layoutAlign = 'STRETCH'; t.textAutoResize = 'HEIGHT'; ab.appendChild(t); return t; };
  T(o.fileName, 72, 'Bold');
  T(o.about, 36, 'Regular', 0.8);
  const link = (label, url) => { const t = T(label + ': ' + url, 36, 'Medium'); const a = label.length + 2, b = a + url.length; t.setRangeHyperlink(a, b, { type: 'URL', value: url }); t.setRangeFills(a, b, [{ type: 'SOLID', color: acc }]); t.setRangeTextDecoration(a, b, 'UNDERLINE'); return t; };
  link('Live preview', o.live); link('Download the code (GitHub)', o.repo); link("Let's connect (LinkedIn)", 'https://www.linkedin.com/in/vinicius-souza-girardi');
  T('Made by Vinícius Souza Girardi', 30, 'Medium', 0.6);
  // tidy site page labels
  await figma.setCurrentPageAsync(cp); figma.viewport.scrollAndZoomIntoView(cp.children);
  return { c1, c2, links: ab.id };
};
window.__showNode = async (id, width) => { const n = figma.getNodeById(id); const bytes = await n.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: width } });
  let ov = document.getElementById('__ov'); if (!ov) { ov = document.createElement('div'); ov.id = '__ov'; document.body.appendChild(ov); } ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#fff;overflow:hidden';
  ov.innerHTML = ''; const im = new Image(); im.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })); im.style.cssText = 'position:absolute;left:0;top:0'; ov.appendChild(im); await im.decode(); return [im.naturalWidth, im.naturalHeight]; };
window.__showSite = async (dId, mId, width = 1240) => { const tmp = figma.createFrame(); tmp.resize(1440 + 60 + 390, 1700); tmp.fills = [{ type: 'SOLID', color: { r: 0.93, g: 0.93, b: 0.93 } }]; tmp.clipsContent = true; tmp.x = -40000;
  const d = figma.getNodeById(dId).clone(); tmp.appendChild(d); d.x = 0; d.y = 0; const m = figma.getNodeById(mId).clone(); tmp.appendChild(m); m.x = 1500; m.y = 0;
  const bytes = await tmp.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: width } }); tmp.remove();
  let ov = document.getElementById('__ov'); if (!ov) { ov = document.createElement('div'); ov.id = '__ov'; document.body.appendChild(ov); } ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#fff;overflow:hidden';
  ov.innerHTML = ''; const im = new Image(); im.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })); im.style.cssText = 'position:absolute;left:0;top:0'; ov.appendChild(im); await im.decode(); return [im.naturalWidth, im.naturalHeight]; };
window.__hide = () => { const o = document.getElementById('__ov'); if (o) o.remove(); };
'finish ready';
