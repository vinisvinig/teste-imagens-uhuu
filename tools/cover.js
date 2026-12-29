// Cover builder (runs in Figma console). window.__cover(opts)
window.__cover = async (o) => {
  const hex = (h, a = 1) => { h = h.replace('#', ''); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a }; };
  const solid = (h, op = 1) => { const c = hex(h); return { type: 'SOLID', color: { r: c.r, g: c.g, b: c.b }, opacity: op }; };
  for (const s of ['Bold', 'Medium', 'Regular', 'Semi Bold']) await figma.loadFontAsync({ family: 'Inter', style: s });
  const shot = async (id, y0, h) => { const n = figma.getNodeById(id); const tmp = figma.createFrame(); tmp.resize(n.width, h); tmp.clipsContent = true; tmp.fills = []; const c = n.clone(); tmp.appendChild(c); c.x = 0; c.y = -y0; tmp.x = -30000;
    const bytes = await tmp.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: o.shotScale || 1.5 } }); tmp.remove(); return figma.createImage(bytes).hash; };
  const W = 1920, H = 1080;
  const page = o.page || figma.currentPage;
  const cover = figma.createFrame(); cover.name = o.name || 'Capa'; cover.resize(W, H); cover.clipsContent = true; page.appendChild(cover); cover.x = o.x || 0; cover.y = o.y || 0;
  const b1 = hex(o.bg), b2 = hex(o.bg2 || o.bg);
  cover.fills = [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0.7, 0.7, -0.2], [-0.7, 0.7, 0.5]], gradientStops: [{ position: 0, color: b1 }, { position: 1, color: b2 }] }];
  // mockups group
  const mock = figma.createFrame(); mock.name = 'Mockups'; mock.fills = []; mock.clipsContent = false; mock.resize(1500, 1300); cover.appendChild(mock);
  const shadow = [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.28 }, offset: { x: 0, y: 30 }, radius: 70, spread: 0, visible: true, blendMode: 'NORMAL', showShadowBehindNode: false }];
  const browser = async (x, y, w, shotY) => { const h = Math.round(w * (900 / 1440)) + 44; const f = figma.createFrame(); f.name = 'Browser'; f.resize(w, h); f.x = x; f.y = y; f.cornerRadius = 22; f.clipsContent = true; f.fills = [solid('#FFFFFF')]; f.effects = shadow; mock.appendChild(f);
    const bar = figma.createFrame(); bar.name = 'Bar'; bar.resize(w, 44); bar.fills = [solid('#EDEBE8')]; f.appendChild(bar);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { const e = figma.createEllipse(); e.resize(13, 13); e.x = 20 + i * 22; e.y = 15.5; e.fills = [solid(c)]; bar.appendChild(e); });
    const scr = figma.createRectangle(); scr.name = 'Screen'; scr.resize(w, h - 44); scr.y = 44; scr.fills = [{ type: 'IMAGE', imageHash: await shot(o.desktopId, shotY, 900), scaleMode: 'FILL' }]; f.appendChild(scr); return f; };
  const phone = async (x, y, w, shotY) => { const h = Math.round(w * (844 / 390)); const pad = Math.round(w * 0.04); const f = figma.createFrame(); f.name = 'Phone'; f.resize(w + pad * 2, h + pad * 2); f.x = x; f.y = y; f.cornerRadius = Math.round(w * 0.16); f.fills = [solid('#111111')]; f.effects = shadow; mock.appendChild(f);
    const scr = figma.createRectangle(); scr.name = 'Screen'; scr.resize(w, h); scr.x = pad; scr.y = pad; scr.cornerRadius = Math.round(w * 0.13); scr.fills = [{ type: 'IMAGE', imageHash: await shot(o.mobileId, shotY, 844), scaleMode: 'FILL' }]; f.appendChild(scr);
    const isl = figma.createRectangle(); isl.resize(w * 0.3, w * 0.075); isl.cornerRadius = 999; isl.x = pad + (w - w * 0.3) / 2; isl.y = pad + w * 0.035; isl.fills = [solid('#111111')]; f.appendChild(isl); return f; };
  await browser(0, 0, 1180, o.desktopY1 || 0);
  await browser(260, 700, 1180, o.desktopY2 || 900);
  await phone(o.phoneU ?? 620, o.phoneV ?? 560, 380, o.mobileY1 || 0);
  mock.rotation = o.rotation ?? 10; mock.x = o.mockX ?? 800; mock.y = o.mockY ?? -60;
  // card
  const card = figma.createFrame(); card.name = 'Card'; card.resize(o.cardW || 780, 880); card.x = 100; card.y = 100; card.cornerRadius = 44; card.fills = [solid(o.card || '#FFFFFF')]; card.effects = [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.18 }, offset: { x: 0, y: 20 }, radius: 50, spread: 0, visible: true, blendMode: 'NORMAL', showShadowBehindNode: false }]; cover.appendChild(card);
  let y = 72;
  if (o.logoId) { const lg = figma.getNodeById(o.logoId).clone(); card.appendChild(lg); const s = (o.logoH || 64) / lg.height; lg.rescale(s); lg.x = 64; lg.y = y; y += lg.height + 60; }
  const inner = (o.cardW || 780) - 128;
  const title = figma.createText(); title.fontName = { family: 'Inter', style: 'Bold' }; title.characters = o.title; title.lineHeight = { unit: 'PERCENT', value: 102 }; title.letterSpacing = { unit: 'PERCENT', value: -3 }; title.fills = [solid(o.ink || '#141414')]; title.textAutoResize = 'WIDTH_AND_HEIGHT';
  let fs = o.titleSize || 128; title.fontSize = fs; while (title.width > inner && fs > 60) { fs -= 2; title.fontSize = fs; }
  title.x = 64; title.y = y; card.appendChild(title); title.name = 'Title';
  y += title.height + 44;
  const chips = figma.createFrame(); chips.name = 'Tags'; chips.layoutMode = 'HORIZONTAL'; chips.layoutWrap = 'WRAP'; chips.itemSpacing = 16; chips.counterAxisSpacing = 16; chips.resize(inner, 10); chips.primaryAxisSizingMode = 'FIXED'; chips.counterAxisSizingMode = 'AUTO'; chips.fills = []; chips.x = 64; chips.y = y; card.appendChild(chips);
  for (const tg of o.tags) { const c = figma.createFrame(); c.name = 'Tag'; c.layoutMode = 'HORIZONTAL'; c.primaryAxisSizingMode = 'AUTO'; c.counterAxisSizingMode = 'AUTO'; c.paddingLeft = c.paddingRight = 34; c.paddingTop = c.paddingBottom = 18; c.itemSpacing = 18; c.counterAxisAlignItems = 'CENTER'; c.cornerRadius = 999; c.fills = [solid(o.chipBg || '#F1F1F1')];
    const dot = figma.createEllipse(); dot.resize(20, 20); dot.fills = [solid(o.accent || o.bg)]; c.appendChild(dot);
    const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Medium' }; t.characters = tg; t.fontSize = o.tagSize || 56; t.fills = [solid(o.ink || '#141414')]; c.appendChild(t); chips.appendChild(c); }
  if (o.subtitle) { const st = figma.createText(); st.fontName = { family: 'Inter', style: 'Regular' }; st.characters = o.subtitle; st.fontSize = 36; st.lineHeight = { unit: 'PERCENT', value: 130 }; st.fills = [solid(o.ink || '#141414', 0.72)]; st.resize(inner, 40); st.textAutoResize = 'HEIGHT'; st.x = 64; st.y = title.y + title.height + 28; card.appendChild(st); st.name = 'Subtitle'; chips.y = st.y + st.height + 40; }
  if (chips.y + chips.height < 880 - 72 - 60) { const au = figma.createText(); au.fontName = { family: 'Inter', style: 'Semi Bold' }; au.characters = o.author || 'Vinícius Souza Girardi'; au.fontSize = 32; au.fills = [solid(o.ink || '#141414', 0.75)]; au.x = 64; au.y = 880 - 72 - 38; card.appendChild(au); au.name = 'Author'; }
  return cover.id;
};
'cover ready';
