// ---------- Le ciel : une carte d’étoiles, partagée par Apprendre et le Parcours ----------
// Le moteur ne sait rien des leçons ni des figures : on lui donne des étoiles, des fils, des secteurs ; il dessine, déplace et zoome.
// o = {key, W, H, nebs:[{x,y,rx,ry,col}], tags:[{x,y,text,col,big}], sectors:[{name,col,a0,a1,nameR,arcR,neb:[x,y,r]}], seps:[{a,r0,r1}], rings:[{r,col,op,dash,name,at}], paths:[{d,col,lit}], links:[{d,col,lit}],
//      dots:[{x,y,r,col}], nodes:[{x,y,col,cls,html,name,side,aria,tap,bg}], labels:[{x,y,col,text,tap}], center:{big,small}, panel:{head,sub,rows:[{name,col,p,title}]},
//      view:{get,set}, kMin, focus:[x,y], k0, far}
const f0 = x => x.toFixed(0);
function skyMap(o){
  const W = o.W, H = o.H || W, C = W / 2, K = o.key, wrap = el("div","cst"), world = el("div","cstw"); world.style.width = W + "px"; world.style.height = H + "px"; wrap.append(world);
  const P = (r, t) => f0(C + Math.cos(t) * r) + " " + f0(C + Math.sin(t) * r);
  const arc = (r, a0, a1) => "M" + P(r, a0) + "A" + r + " " + r + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + P(r, a1);
  const arcBack = (r, a0, a1) => "M" + P(r, a1) + "A" + r + " " + r + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 0 " + P(r, a0);
  const defs = ['<filter id="' + K + 'g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>'], bg = [], glow = [], fg = [];
  // poussière d’étoiles, toujours la même (pseudo-hasard fixe), plus dense quand le ciel est grand
  let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  for (let i = 0, N = Math.min(600, Math.round(170 * W * H / 1440 / 1440)); i < N; i++) bg.push('<circle cx="' + f0(rnd() * W) + '" cy="' + f0(rnd() * H) + '" r="' + (rnd() * 1.4 + 0.3).toFixed(1) + '" fill="#fff" opacity="' + (rnd() * 0.5 + 0.15).toFixed(2) + '"/>');
  // les secteurs : une nébuleuse, un arc, et le nom courbé le long du bord (toujours à l’endroit)
  (o.sectors || []).forEach((s, i) => { const am = (s.a0 + s.a1) / 2, id = K + "s" + i;
    if (s.neb) { defs.push('<radialGradient id="' + id + 'n"><stop offset="0" stop-color="' + s.col + '" stop-opacity=".22"/><stop offset="1" stop-color="' + s.col + '" stop-opacity="0"/></radialGradient>');
      bg.push('<circle cx="' + f0(s.neb[0]) + '" cy="' + f0(s.neb[1]) + '" r="' + f0(s.neb[2]) + '" fill="url(#' + id + 'n)"/>'); }
    fg.push('<path d="' + arc(s.arcR, s.a0, s.a1) + '" stroke="' + s.col + '" stroke-width="2" fill="none" opacity=".5"/>');
    const low = Math.sin(am) > 0.2; defs.push('<path id="' + id + '" d="' + (low ? arcBack(s.nameR + 24, s.a0, s.a1) : arc(s.nameR, s.a0, s.a1)) + '"/>');
    fg.push('<text class="csts" fill="' + s.col + '" text-anchor="middle"><textPath href="#' + id + '" startOffset="50%">' + s.name.toUpperCase() + '</textPath></text>'); });
  (o.nebs || []).forEach((n, i) => { const id = K + "n" + i; defs.push('<radialGradient id="' + id + '"><stop offset="0" stop-color="' + n.col + '" stop-opacity=".2"/><stop offset="1" stop-color="' + n.col + '" stop-opacity="0"/></radialGradient>');
    bg.push('<ellipse cx="' + f0(n.x) + '" cy="' + f0(n.y) + '" rx="' + f0(n.rx) + '" ry="' + f0(n.ry) + '" fill="url(#' + id + ')"/>'); });
  (o.seps || []).forEach(s => bg.push('<line x1="' + f0(C + Math.cos(s.a) * s.r0) + '" y1="' + f0(C + Math.sin(s.a) * s.r0) + '" x2="' + f0(C + Math.cos(s.a) * s.r1) + '" y2="' + f0(C + Math.sin(s.a) * s.r1) + '" stroke="#8a84a3" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="2 9"/>'));
  // les orbites (le cercle central, les étages) ; leur nom se pose dans le plus grand vide de l’orbite
  (o.rings || []).forEach((r, i) => { bg.push('<circle cx="' + C + '" cy="' + C + '" r="' + r.r + '" fill="none" stroke="' + (r.col || "#8a84a3") + '" stroke-opacity="' + (r.op || .2) + '" stroke-width="' + (r.w || 1.5) + '"' + (r.dash ? ' stroke-dasharray="' + r.dash + '"' : "") + '/>');
    if (r.name) { const id = K + "r" + i, t = r.at, low = Math.sin(t) > 0.2, d = 0.5 * 260 / r.r; defs.push('<path id="' + id + '" d="' + (low ? arcBack(r.r + 14, t - d, t + d) : arc(r.r - 6, t - d, t + d)) + '"/>');
      fg.push('<text class="cstr" fill="' + (r.col || "#c9c3dc") + '" text-anchor="middle"><textPath href="#' + id + '" startOffset="50%">' + r.name + '</textPath></text>'); } });
  (o.links || []).forEach(l => bg.push('<path d="' + l.d + '" stroke="' + (l.lit ? l.col : "#8a84a3") + '" stroke-width="1.2" fill="none" stroke-dasharray="2 5" opacity="' + (l.lit ? .8 : .35) + '"/>'));
  // les fils : allumés (avec un halo) quand le chemin est ouvert, en pointillé pâle sinon
  // l’itinéraire vers le but : un fil d’or en pointillés qui avance doucement, par-dessus les autres
  const route = []; (o.paths || []).filter(p => p.route).forEach(p => { route.push('<path class="cstroute" d="' + p.d + '" fill="none"/>'); });
  (o.paths || []).filter(p => !p.route).forEach(p => { if (p.lit) glow.push('<path d="' + p.d + '" stroke="' + p.col + '" stroke-width="7" fill="none" opacity=".5" filter="url(#' + K + 'g)"/>');
    fg.push('<path d="' + p.d + '" stroke="' + (p.lit ? p.col : "#6e6884") + '" stroke-width="' + (p.lit ? 2.6 : 1.6) + '" fill="none" stroke-linecap="round"' + (p.lit ? "" : ' stroke-dasharray="1 6" opacity=".8"') + '/>'); });
  // des mots couchés le long d’un chemin (le nom d’une ligne, au pied de son rayon)
  (o.texts || []).forEach((x, i) => { const id = K + "t" + i; defs.push('<path id="' + id + '" d="' + x.d + '"/>');
    fg.push('<text class="cstt" fill="' + x.col + '" text-anchor="' + (x.anchor || "middle") + '"><textPath href="#' + id + '" startOffset="' + (x.off || "50%") + '">' + x.text + '</textPath></text>'); });
  (o.dots || []).forEach(d => fg.push('<circle cx="' + f0(d.x) + '" cy="' + f0(d.y) + '" r="' + d.r + '" fill="' + d.col + '"/>'));
  world.insertAdjacentHTML("beforeend", '<svg class="cste" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true"><defs>' + defs.join("") + '</defs>' + bg.join("") + glow.join("") + fg.join("") + route.join("") + '</svg>');
  // le cœur
  // « Toi » : une épingle posée sur ta prochaine étoile, qui garde sa taille à tous les zooms (comme « vous êtes ici » sur un plan)
  // des épingles qui gardent leur taille à tous les zooms : « Toi » sur ta prochaine étoile, « Ton but » sur le sommet visé
  (o.pins || (o.pin ? [o.pin] : [])).forEach(q => { const pn = el("div","cstpin" + (q.cls ? " " + q.cls : ""), q.text); pn.style.left = q.x + "px"; pn.style.top = q.y + "px"; pn.setAttribute("aria-hidden","true"); if (q.id) pn.dataset.pick = q.id; world.append(pn); });
  // le but sorti de l’écran : une pastille au bord, avec une flèche, qui y emmène d’un toucher
  const gp = (o.pins || []).find(q => q.cls === "goal" && q.id), edge = gp ? el("button","cstedge") : null; if (edge) { edge.hidden = true; wrap.append(edge); }
  if (o.center) { const h = el("div","csth"); h.style.left = (o.center.x != null ? o.center.x : C) + "px"; h.style.top = (o.center.y != null ? o.center.y : C) + "px"; h.append(el("b",null, o.center.big), el("span",null, o.center.small)); world.append(h); }
  // des noms posés dans le ciel (sommets des lignes, titres des massifs), qui ne captent pas le doigt
  (o.tags || []).forEach(g => { const t = el("span","cstg" + (g.big ? " big" : ""), g.text); t.style.left = g.x + "px"; t.style.top = g.y + "px"; t.style.color = g.col; world.append(t); });
  (o.labels || []).forEach(l => { const t = el("button","cstv", l.text); t.style.left = l.x + "px"; t.style.top = l.y + "px"; t.style.color = l.col;
    t.onclick = () => { if (!wrap.dataset.moved) l.tap(); }; world.append(t); });
  const btn = {}, sel = document.createElementNS("http://www.w3.org/2000/svg","svg"); sel.setAttribute("class","cstsel"); sel.setAttribute("width", W); sel.setAttribute("height", H); sel.setAttribute("aria-hidden","true"); world.append(sel);
  (o.nodes || []).forEach(n => { const b = el("button","cstn " + n.cls); if (n.id) { btn[n.id] = {b, n}; b.dataset.id = n.id; } b.style.left = n.x + "px"; b.style.top = n.y + "px"; b.style.setProperty("--c", n.col);
    if (n.bg) b.style.backgroundImage = "url(" + n.bg + ")"; b.innerHTML = n.html || "";
    // le nom se pose du côté indiqué (l’extérieur du zigzag, ou sous l’étoile), jamais sur le fil
    const nm = el("i",null, n.name), R = n.r || (/\bmaj\b/.test(n.cls) ? 30 : 22) + 6, [sx, sy] = n.side || [0, 1], ax = sx > .35 ? 0 : sx < -.35 ? -100 : -50, ay = sy > .35 ? 0 : sy < -.35 ? -100 : -50;
    nm.style.left = "calc(50% + " + f0(sx * R) + "px)"; nm.style.top = "calc(50% + " + f0(sy * R) + "px)"; nm.style.transform = "translate(" + ax + "%," + ay + "%)"; nm.style.textAlign = ax === 0 ? "left" : ax === -100 ? "right" : "center"; b.append(nm);
    if (n.fill) n.fill(b);   // un contenu vivant (le personnage animé), posé par l’appelant
    b.setAttribute("aria-label", n.aria || n.name); b.onclick = e => { if (wrap.dataset.moved) return; e.stopPropagation(); if (o.pick) pick(n.id); else n.tap(); }; world.append(b); });
  // toucher une étoile (mode « pick ») : ses fils vers ce qu’il manque et ce qu’elle ouvre s’allument, le reste du ciel s’efface, une carte s’ouvre en bas
  let card = null, bar = null; const dock = () => { if (bar) bar.remove(); bar = o.bar ? o.bar(pick) : null; if (bar) { bar.classList.add("cstbar"); wrap.append(bar); } };
  const clear = () => { wrap.classList.remove("sel"); wrap.classList.remove("leg"); sel.textContent = ""; Object.values(btn).forEach(x => x.b.classList.remove("hot")); if (card) { card.remove(); card = null; } dock(); };
  const line = (a, c, col, lit) => { const l = document.createElementNS("http://www.w3.org/2000/svg","line"); [["x1",a.x],["y1",a.y],["x2",c.x],["y2",c.y]].forEach(([k2, v]) => l.setAttribute(k2, f0(v)));
    l.setAttribute("stroke", lit ? col : "#cfc8e6"); l.setAttribute("stroke-width", lit ? 3 : 2); if (!lit) l.setAttribute("stroke-dasharray","4 6"); sel.append(l); };
  let back = null, auto = null;   /* la vue d’avant la fiche, et celle que la fiche a posée */
  const close = () => { const b0 = back, a0 = auto; back = auto = null; clear(); if (b0 && a0 && Math.abs(a0.tx - tx) < 1 && Math.abs(a0.ty - ty) < 1 && a0.k === k) { k = b0.k; tx = b0.tx; ty = b0.ty; apply(); keep(); } };   /* si tu n’as pas bougé la carte entre-temps */
  const pick = (id, far) => { const x = btn[id]; if (!x) return; if (far) back = null; else if (!wrap.classList.contains("sel")) back = {k, tx, ty}; clear(); if (k < 0.55) k = 0.75;   /* de loin : on s’approche, sinon rien n’est lisible */ wrap.classList.add("sel"); x.b.classList.add("hot");
    (x.n.rel || []).forEach(r => { const y = btn[r]; if (y) { y.b.classList.add("hot"); line(y.n, x.n, x.n.col, y.n.done); } });
    (x.n.unl || []).forEach(r => { const y = btn[r]; if (y) { y.b.classList.add("hot"); line(x.n, y.n, y.n.col, false); } });
    if (bar) { bar.remove(); bar = null; } card = o.card(x.n, pick, close); card.classList.add("cstcard"); wrap.append(card);
    // l’étoile touchée vient au-dessus de la carte, sans changer le zoom
    requestAnimationFrame(() => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || 520, ch = card.offsetHeight || 200; tx = w / 2 - x.n.x * k; ty = (h - ch) / 2 + 40 - x.n.y * k; auto = {k, tx, ty}; apply(); keep(); }); };
  // toucher une épingle, c’est toucher son étoile
  if (edge) edge.onclick = e => { e.stopPropagation(); if (o.pick) wrap.pick(gp.id); else wrap.goTo(gp.x, gp.y); };
  if (o.pick) world.querySelectorAll(".cstpin[data-pick]").forEach(pn => { pn.onclick = e => { if (wrap.dataset.moved) return; e.stopPropagation(); pick(pn.dataset.pick); }; });
  if (o.pick) { wrap.addEventListener("click", e => { if (!wrap.dataset.moved && wrap.classList.contains("sel") && !e.target.closest(".cstcard,.cstz,.csttop,.cstn")) close(); }); dock(); wrap.pick = id => { if (k < 0.6) { const x = btn[id]; if (x) wrap.goTo(x.n.x, x.n.y, 0.8); } pick(id, true); }; }   /* venu de loin (bulle, épingle) : on reste sur place en fermant */
  // le panneau de bord : le total, et une jauge par secteur
  if (o.panel) { wrap.classList.add("pan"); const pn = el("div","cstp"), hd = el("div","cstph"); if (!o.panel.rows.some(r => r.go)) pn.setAttribute("aria-hidden","true"); hd.append(el("b",null, o.panel.head), el("span",null, o.panel.sub)); pn.append(hd);
    o.panel.rows.forEach(r => { const x = el(r.go ? "button" : "div","cstpr"), bar = el("i"); if (r.go) { x.onclick = e => { e.stopPropagation(); r.go(); }; x.setAttribute("aria-label", r.title); } x.style.setProperty("--c", r.col); bar.style.setProperty("--p", r.p); x.title = r.title || r.name; x.append(el("span",null, r.name), bar); pn.append(x); });
    wrap.append(pn); }
  // déplacer au doigt, zoomer à deux doigts ou à la molette ; boutons + − ⤢ ; de loin, seuls les grands noms restent
  const kMin = o.kMin || 0.25, st0 = o.view.get(); let k = st0 ? st0.k : 0, tx = st0 ? st0.x : 0, ty = st0 ? st0.y : 0; const pts = new Map(); let base = null;
  // les noms ne se marchent pas dessus : ta prochaine étoile d’abord, puis les phares, puis le reste ; un nom coupé par le bord ou caché par une épingle s’efface
  let tt = 0; const hit = (a, b) => a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  const tidy = () => { const W0 = wrap.getBoundingClientRect(); if (!W0.width) return; const kept = [...world.querySelectorAll(".cstpin")].map(p => p.getBoundingClientRect()).filter(r => r.width);
    const L = [...world.querySelectorAll(".cstn > i")]; L.forEach(i => i.classList.remove("hid"));
    const rk = i => { const c = i.parentNode.classList; return c.contains("cur") ? 0 : c.contains("maj") ? 1 : c.contains("done") || c.contains("open") ? 2 : 3; };
    const box = i => { const g = document.createRange(); g.selectNodeContents(i); const r = g.getBoundingClientRect(); return r.width ? r : i.getBoundingClientRect(); };   /* le texte lui-même, pas sa boîte */
    L.map(i => [i, box(i)]).filter(x => x[1].width && x[1].bottom > W0.top && x[1].top < W0.bottom && x[1].right > W0.left && x[1].left < W0.right).sort((a, b) => rk(a[0]) - rk(b[0]))
      .forEach(([i, r]) => { if (r.left < W0.left + 2 || r.right > W0.right - 2 || kept.some(q => hit(r, q))) i.classList.add("hid"); else kept.push(r); }); };
  const tidySoon = () => { clearTimeout(tt); tt = setTimeout(tidy, 140); };
  if (typeof ResizeObserver === "function") new ResizeObserver(tidySoon).observe(wrap);   /* l’onglet qui s’affiche, l’écran qui tourne */
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(tidySoon);
  const apply = () => { tidySoon(); world.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + k + ")"; wrap.style.setProperty("--k", k); wrap.classList.toggle("far", k < (o.far || 0)); wrap.classList.toggle("close", k >= (o.close || 9));
    if (edge) { const w = wrap.clientWidth || 360, h = wrap.clientHeight || 520, sx = tx + gp.x * k, sy = ty + gp.y * k, top = 150, bot = 90, out = sx < -12 || sx > w + 12 || sy < top || sy > h - bot;   /* une épingle encore à moitié visible n’a pas besoin de flèche */
      edge.hidden = !out || wrap.classList.contains("sel") || wrap.classList.contains("leg"); if (out) { const up = sy < top, dn = sy > h - bot; edge.textContent = (up ? "↑ " : dn ? "↓ " : sx < 0 ? "← " : "→ ") + gp.text;
        { const hw = (edge.offsetWidth || 150) / 2 + 8, ey = up ? top + 4 : h - bot - 48, col = ey < 352 ? 56 : 0; edge.style.left = Math.max(hw, Math.min(w - hw - col, sx)) + "px"; }   /* au bord : à côté des boutons de zoom seulement à leur hauteur */ edge.style.top = (up ? top + 4 : h - bot - 48) + "px";   /* jamais au milieu de la carte : sous le panneau, ou au-dessus de la barre du bas */   /* entière à l’écran, à côté des boutons de zoom */ } } };
  const keep = () => o.view.set({k, x:tx, y:ty});
  const zoomAt = (f, cx, cy) => { const nk = Math.max(kMin, Math.min(1.6, k * f)); tx = cx - (cx - tx) * nk / k; ty = cy - (cy - ty) * nk / k; k = nk; apply(); keep(); };
  const fit = () => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || 520, top = wrap.classList.contains("full") ? 150 : 70, bot = 84; k = Math.max(kMin, Math.min(w / W, (h - top - bot) / H) * 0.98); tx = (w - W * k) / 2; ty = top + (h - top - bot - H * k) / 2; apply(); keep(); };   // tout le ciel, entre le panneau du haut et la barre du bas
  wrap.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); wrap.dataset.moved = ""; base = {tx, ty, k, p:[...pts.values()]}; });
  wrap.addEventListener("pointermove", e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); const Q = [...pts.values()];
    if (Q.length === 1 && base.p.length === 1) { const dx = Q[0][0] - base.p[0][0], dy = Q[0][1] - base.p[0][1]; if (Math.hypot(dx, dy) > 6) { wrap.dataset.moved = "1"; wrap.setPointerCapture(e.pointerId); } if (wrap.dataset.moved) { tx = base.tx + dx; ty = base.ty + dy; apply(); } }
    else if (Q.length === 2 && base.p.length === 2) { wrap.dataset.moved = "1"; const d0 = Math.hypot(base.p[0][0] - base.p[1][0], base.p[0][1] - base.p[1][1]), d1 = Math.hypot(Q[0][0] - Q[1][0], Q[0][1] - Q[1][1]), r = wrap.getBoundingClientRect();
      const cx = (Q[0][0] + Q[1][0]) / 2 - r.left, cy = (Q[0][1] + Q[1][1]) / 2 - r.top; k = base.k; tx = base.tx; ty = base.ty; zoomAt(d1 / d0, cx, cy); } });
  const up = e => { pts.delete(e.pointerId); base = {tx, ty, k, p:[...pts.values()]}; keep(); if (!pts.size) setTimeout(() => { wrap.dataset.moved = ""; }, 30); };
  wrap.addEventListener("pointerup", up); wrap.addEventListener("pointercancel", up);
  wrap.addEventListener("wheel", e => { e.preventDefault(); const r = wrap.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, {passive:false});
  const zb = el("div","cstz"), zp = el("button",null,"+"), zm = el("button",null,"−"), zf = el("button",null,"⤢");
  zp.setAttribute("aria-label","Zoomer"); zm.setAttribute("aria-label","Dézoomer"); zf.setAttribute("aria-label","Tout voir");
  zp.onclick = () => zoomAt(1.25, wrap.clientWidth / 2, wrap.clientHeight / 2); zm.onclick = () => zoomAt(0.8, wrap.clientWidth / 2, wrap.clientHeight / 2); zf.onclick = fit;
  zb.append(zp, zm, zf); wrap.append(zb);
  // la légende : ce que veulent dire les étoiles et les fils ; elle s’ouvre seule la première fois
  if (o.legend) { const q = el("button",null,"?"); q.setAttribute("aria-label","Que veulent dire les étoiles ?"); zb.append(q);
    const showLegend = () => { if (o.pick) { wrap.classList.remove("sel"); Object.values(btn).forEach(x => x.b.classList.remove("hot")); sel.textContent = ""; }
      if (card) card.remove(); if (bar) { bar.remove(); bar = null; } card = o.legend(() => { card.remove(); card = null; wrap.classList.remove("leg"); if (o.pick) dock(); }); card.classList.add("cstcard"); wrap.classList.add("leg"); wrap.append(card); };
    q.onclick = e => { e.stopPropagation(); showLegend(); }; if (o.legendFirst && o.legendFirst()) q.classList.add("new"); q.addEventListener("click", () => q.classList.remove("new")); }
  // se poser sur un point du ciel (la prochaine étoile, par défaut)
  wrap.goTo = (x, y, nk) => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || 520; k = nk || o.k0 || 0.62; tx = w / 2 - x * k; ty = h / 2 - y * k; apply(); keep(); };
  // première ouverture : cadrer deux points (toi et ton but) dans l’écran, entre le panneau du haut et la barre du bas
  const frame = f => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || 520, top = 200, bot = 120, dx = Math.abs(f[2] - f[0]) + 160, dy = Math.abs(f[3] - f[1]) + 160;
    const side = 64, fit = Math.min(f[4] || 0.8, (w - 24 - side) / dx, (h - top - bot) / dy);   // la colonne de boutons, à droite, reste libre
    // but trop loin pour tenir à une taille lisible (le combo, tout en haut) : on reste lisible, toi en bas de l’écran, l’itinéraire qui monte
    if (fit < 0.3) { k = 0.4; tx = (w - side) / 2 - f[0] * k; ty = h - bot - 140 - f[1] * k; }   /* « Départ », sous toi, reste au-dessus de la barre du bas */
    else { k = Math.max(kMin, fit); tx = (w - side) / 2 - (f[0] + f[2]) / 2 * k; ty = top + (h - top - bot) / 2 - (f[1] + f[3]) / 2 * k; }
    apply(); keep(); };
  wrap.frame = frame;
  // cadrer une boîte (un massif) entre le panneau du haut et la barre du bas ; trop haute pour tenir, on montre son pied : c’est de là qu’on grimpe
  wrap.box = (x0, y0, x1, y1) => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || 520, top = 160, bot = 110, fitK = Math.min((w - 88) / (x1 - x0 + 120), (h - top - bot) / (y1 - y0 + 120));
    k = Math.max(0.22, Math.min(0.7, fitK)); tx = (w - 64) / 2 - (x0 + x1) / 2 * k; ty = fitK >= 0.22 ? top + (h - top - bot) / 2 - (y0 + y1) / 2 * k : h - bot - 60 - y1 * k; apply(); keep(); };
  // le premier cadrage attend que le ciel soit réellement affiché (onglet ouvert) : ses vraies dimensions, pas des valeurs par défaut
  const first = () => { if (st0 && st0.k) return apply();
    if (!wrap.clientWidth) { apply(); if (typeof ResizeObserver === "function") { const ro = new ResizeObserver(() => { if (wrap.clientWidth) { ro.disconnect(); first(); } }); ro.observe(wrap); } return; }
    if (o.frame) frame(o.frame); else wrap.goTo(o.focus ? o.focus[0] : C, o.focus ? o.focus[1] : C); };
  requestAnimationFrame(first);
  return wrap;
}
// le plein écran : un titre et une ligne qui flottent en haut, un bouton pour revenir à l’autre vue
function skyFull(w, title, sub, btn, flip){ const top = el("div","csttop"), t = el("div"), tg = el("button","cstl", btn); w.classList.add("full");
  t.append(el("h2",null,title), el("span",null, sub)); tg.onclick = flip; top.append(t, tg); w.append(top); return w; }

// ---------- Le Parcours en constellation ----------
// Analogie : une montée en montagne, vue de nuit. Tu pars d’en bas ; le tronc commun est le sentier d’approche (quatre brins côte à côte) ;
// au carrefour, trois massifs (un bras, planche, force), chacun fait de lignes de progression qui montent ; tout en haut, le sommet : le combo.
// Les grandes étoiles sont les figures phares, les petites, les étapes ; ce qui est loin de toi reste dans la brume.
const SKY_COL = {trunk:"#efe3c6", onearm:"#e2b04a", planche:"#5cc2b3", ultime:"#ffd27a", press:"#a98be6", low:"#e8a0b0"};
const SKY_LINES = [
  ["trunk","Tronc commun",[["Force de base",["fd_plank","fd_pushInc","fd_push","fd_support","fd_dips"]],["Mur et sortie",["fd_roue","fd_pike","fd_c2w","st_bail30","st_bailc2w"]],
    ["Équilibre",["st_split","b1_free5","b2_str15","in_str40","in_str60"]],["Formes",["in_holds","in_changes","in_tuck","in_7s","in_7d","in_toes","in_toes7"]]]],
  ["onearm","Équilibre un bras",[["Drapeaux",["oa_strad30","oa_tuckflag","oa_flaghoriz","oa_flagfloor"]],["Transfert",["oa_wall","oa_shrug","oa_shift","oa_sidehold"]],
    ["Doigts",["oa_finger","oa_finger3","oa_finger2","oa_finger1"]],["Un bras",["oa_strarm","oa_lift","oa_oahs","oa_oahsw","oa_oahs10"]],["Formes à un bras",["oa_shTuck","oa_shStrad","oa_switch"]]]],
  ["planche","Full planche",[["Lean",["pl_lean","pl_ppp","pl_protr","pl_lean2"]],["Tuck",["pl_tuckP","pl_tuck","pl_tuckPu","pl_tuckO","pl_adv"]],
    ["Straddle",["pl_frog","pl_1leg","pl_strElev","pl_t2s","pl_strBand","pl_strBandL","pl_straddle"]],["Full",["pl_strNar","pl_half","pl_fullElev","pl_fullBand","pl_fullNeg","pl_full"]],
    ["Vers l’équilibre",["pl_strHs","pl_hsDown","pl_halfPress","pl_press"]]]],
  ["ultime","Combo",[["Combo ultime",["ul_c1","ul_c2","ul_c3","ul_c12","ul_full"]]]],
  ["press","Équilibre en force",[["Compression",["pr_lift1","pr_pikeLift","pr_stradLift"]],["Montées",["pr_wallNeg","pr_walk","pr_float","pr_negS","pr_wallPress","pr_1leg","pr_elev","pr_elevLow","pr_straddle","pr_negP","pr_pike"]],
    ["Équerres",["pr_lsit","pr_stradL","pr_vsit","pr_vsitC"]],["Stalder",["pr_halfSt","pr_tuckUp","pr_stalPart","pr_stalder","pr_lsitNeg","pr_lsitHs"]],["Manna",["pr_extSup","pr_mannaP","pr_vsitH","pr_manna"]]]],
  ["low","Sol",[["Au sol",["lo_elbow","lo_croc","lo_qdr"]]]],
];
// les figures phares : celles que tout gymnaste nomme, les portes vers une autre ligne, et le bout de chaque ligne
const SKY_MAJ = new Set(["fd_dips","st_bail30","b1_free5","in_str60","in_tuck","in_toes7","oa_flaghoriz","oa_sidehold","oa_finger1","oa_oahs","oa_oahs10","oa_switch","pl_lean2","pl_tuck","pl_adv",
  "pl_straddle","pl_half","pl_full","pl_press","pr_stradLift","pr_straddle","pr_pike","pr_lsit","pr_vsitC","pr_stalder","pr_lsitHs","pr_manna","lo_qdr","ul_c1","ul_c2","ul_c3","ul_full"]);
const SKY_AFTER = {"Manna":"pr_stalder"};   // lignes dont la première étoile se place à la hauteur d’une figure d’une autre ligne
// ordre de marche dans une ligne : chaque figure après ses prérequis de la même ligne
const skyOrder = ids => { const set = new Set(ids), out = [], seen = new Set(), go = id => { if (seen.has(id)) return; seen.add(id); (MS[id].req || []).filter(r => set.has(r)).forEach(go); out.push(id); }; ids.forEach(go); return out; };
function skyLayout(){
  if (skyLayout.v) return skyLayout.v;   // la forme du ciel ne dépend que de l’arbre : calculée une fois
  const pos = {}, line = {}, strands = [], groups = {}, sats = {}, GAP = 86, G = Object.fromEntries(SKY_LINES.map(x => [x[0], x]));
  const placed = new Set(SKY_LINES.flatMap(x => x[2].flatMap(l => l[1])));
  // les variantes (et toute figure qu’aucune ligne ne nomme) deviennent des satellites de leur prérequis
  Object.values(MS).forEach(m => { if (!placed.has(m.id)) { const p = (m.req || []).find(r => placed.has(r)) || "fd_plank"; (sats[p] || (sats[p] = [])).push(m.id); } });
  // un brin : les figures d’une ligne, de bas en haut, plus serrées pour les petites étapes
  const strand = (sid, lname, ids0, bx, by, fan) => { const ids = skyOrder(ids0); let y = by;
    ids.forEach((id, k) => { if (k) y -= SKY_MAJ.has(id) || SKY_MAJ.has(ids[k - 1]) ? 106 : 86;
      { const up = (MS[id].req || []).filter(r => !ids.includes(r) && pos[r] && line[r] && line[r].sid === sid && !line[r].sat).map(r => pos[r][1]); if (k && up.length) y = Math.min(y, Math.min(...up) - 50); }   /* jamais plus bas que ce qu’elle demande */
      const x = bx + fan * k + (k % 2 ? 7 : -7); pos[id] = [x, y]; line[id] = {sid, lname, k, ids};
      (sats[id] || []).forEach((sId, j) => { pos[sId] = [x + 46 + j * 26, y - 22 - j * 8]; line[sId] = {sid, lname, sat:id}; }); });   // les variantes, en lunes sur le côté
    strands.push({sid, lname, ids, x:pos[ids[ids.length - 1]][0], top:y}); return y; };
  // un massif : ses brins côte à côte, qui s’écartent un peu en montant
  const group = (sid, cx, by, fan) => { const ls = G[sid][2], n = ls.length, s0 = strands.length; let top = by;
    for (let pass = 0; pass < 2; pass++) { strands.length = s0; top = by;   /* deux passes : la seconde connaît la place des lignes posées après */
    // une ligne qui s’appuie sur une autre ligne du même massif démarre juste au-dessus de la figure qu’elle demande : plus haut veut toujours dire plus dur
    ls.forEach(([lname, ids], i) => { const off = i - (n - 1) / 2, first = skyOrder(ids)[0], rq = (MS[first].req || []).filter(r => pos[r] && line[r] && line[r].sid === sid && !line[r].sat).map(r => pos[r][1]);
      const after = SKY_AFTER[lname] && pos[SKY_AFTER[lname]], b0 = after ? after[1] : rq.length ? Math.min(...rq) - 50 : by; top = Math.min(top, strand(sid, lname, ids, cx + off * GAP, b0, off * fan)); }); }   // la manna démarre à la hauteur du stalder : elle est plus dure
    return (groups[sid] = {sid, name:G[sid][1], cx, by, top, half:(n - 1) / 2 * GAP + 60}); };
  // en bas le tronc commun et le sol à côté ; au-dessus du carrefour, les trois disciplines ; au sommet, le combo
  const T = group("trunk", 0, 0, 0); group("low", -T.half - 120, 0, 0);
  const gate = [0, T.top - 120], dB = gate[1] - 150;
  const A = group("onearm", -470, dB, 3), B = group("planche", 0, dB - 40, 3), D = group("press", 470, dB, 3);
  const U = group("ultime", 0, Math.min(A.top, B.top, D.top) - 230, 0);
  // le cadre : tout décalé pour laisser une marge autour
  const xs = Object.values(pos).map(p => p[0]), ys = Object.values(pos).map(p => p[1]), x0 = Math.min(...xs) - 150, y0 = Math.min(...ys) - 190;
  const W = Math.max(...xs) - x0 + 150, H = Math.max(...ys) - y0 + 260, sh = p => [p[0] - x0, p[1] - y0];
  Object.keys(pos).forEach(id => { pos[id] = sh(pos[id]); }); strands.forEach(x => { x.x -= x0; x.top -= y0; });
  Object.values(groups).forEach(g => { g.cx -= x0; g.by -= y0; g.top -= y0; });
  return (skyLayout.v = {pos, line, strands, groups, gate:sh(gate), W, H, toi:sh([0, 150])});
}
const figState = id => st(id).done ? "done" : eqSkip(id) ? "skip" : reqDone(id) ? "done" : !msLocked(MS[id]) ? "open" : (MS[id].req || []).every(r => reqDone(r) || !msLocked(MS[r])) ? "near" : "far";
// la légende d’un ciel : un titre, une phrase pour le sens de lecture, les symboles ; « lue » une fois fermée
const skyLegend = (title, sub, items, foot, read) => close => { const c = el("div"), hd = el("div","cstch0"), x = el("button","cstx","×"); x.setAttribute("aria-label","Fermer");
  x.onclick = e => { e.stopPropagation(); read(); close(); }; hd.append(el("b",null,title), el("span",null,sub), x); c.append(hd);
  const L = el("div","cstleg"); items.forEach(([k, t]) => { const r = el("div"); r.append(el("i","lg-" + k), el("span",null,t)); L.append(r); }); c.append(L, el("p","cstlegp", foot)); return c; };
function figSky(nextId, verifId){
  const Y = skyLayout(), {pos, line, W, H} = Y, colOf = id => SKY_COL[line[id] ? line[id].sid : "trunk"] || "#ddd", stOf = {}, unl = {};
  const sameName = id => Object.values(MS).filter(x => x.name === MS[id].name).length > 1;   /* deux figures de même nom : chacune dit sa cible */
  Object.keys(pos).forEach(id => { stOf[id] = figState(id); (MS[id].req || []).forEach(r => (unl[r] || (unl[r] = [])).push(id)); });
  const M = p => f0(p[0]) + " " + f0(p[1]), pass = id => stOf[id] === "done" || stOf[id] === "skip", lit = id => pass(id) || stOf[id] === "open";
  // les fils : le long de chaque brin, d’étoile en étoile ; du tronc au carrefour ; du carrefour au pied de chaque ligne des disciplines
  const paths = [], dots = [{x:Y.gate[0], y:Y.gate[1], r:7, col:SKY_COL.trunk}], tags = [], nebs = [];
  const curve = (a, b, col, on) => paths.push({d:"M" + M(a) + "C" + M([a[0], (a[1] + b[1]) / 2]) + " " + M([b[0], (a[1] + b[1]) / 2]) + " " + M(b), col, lit:on});
  Y.strands.forEach(R => { const col = SKY_COL[R.sid];
    for (let k = 1; k < R.ids.length; k++) curve(pos[R.ids[k - 1]], pos[R.ids[k]], col, stOf[R.ids[k - 1]] === "done" && (stOf[R.ids[k]] === "done" || stOf[R.ids[k]] === "open"));   // un fil s’allume derrière une étoile vraiment validée
    if (R.sid === "trunk") curve(pos[R.ids[R.ids.length - 1]], Y.gate, col, pass(R.ids[R.ids.length - 1]));
    else if (R.sid !== "low" && R.sid !== "ultime") { // une ligne part de la figure qu’elle demande dans son massif ; sinon, du carrefour
      const rq = (MS[R.ids[0]].req || []).filter(r => pos[r] && line[r].sid === R.sid && !line[r].sat), from = rq.length ? rq.reduce((a, b) => pos[b][1] < pos[a][1] ? b : a) : null;
      curve(from ? pos[from] : Y.gate, pos[R.ids[0]], col, from ? stOf[from] === "done" && lit(R.ids[0]) : lit(R.ids[0])); }
    // le nom de la ligne, au sommet de son brin, comme un fanion
    tags.push({x:R.x, y:R.top - 44, text:R.lname, col}); });
  // le combo part du sommet de la planche
  { const U = Y.strands.find(x => x.sid === "ultime"), Bp = Y.groups.planche; curve([Bp.cx, Bp.top - 80], pos[U.ids[0]], SKY_COL.ultime, lit(U.ids[0])); dots.push({x:Bp.cx, y:Bp.top - 80, r:5, col:SKY_COL.ultime}); }
  // chaque massif : une nébuleuse et son nom en grand (au pied pour le tronc et le sol, au-dessus des fanions pour les autres)
  Object.values(Y.groups).forEach(g => { const col = SKY_COL[g.sid], foot = g.sid === "trunk" || g.sid === "low";
    nebs.push({x:g.cx, y:(g.by + g.top) / 2, rx:g.half + 120, ry:(g.by - g.top) / 2 + 160, col});
    const hi = Y.strands.filter(x => x.sid === g.sid).reduce((a, b) => b.top < a.top ? b : a), tx0 = foot ? g.cx : g.cx + (hi.x > g.cx ? -1 : 1) * g.half * 0.5;
    tags.push({x:tx0, y:foot ? g.by + (g.sid === "low" ? 150 : 70) : g.top - 70, text:g.name, col, big:true}); });   /* « Sol » plus bas : de loin, il ne touche pas « Tronc commun » */
  // les étoiles vivantes : les figures phares, ta prochaine figure et celles qui sont ouvertes montrent le personnage en mouvement ;
  // les étapes faites restent de petits points cochés, ce qui est loin reste de la poussière
  const nodes = Object.keys(pos).map(id => { const m = MS[id], L = line[id], s = stOf[id], cur = id === nextId, maj = SKY_MAJ.has(id), live = maj || cur || (s === "open" && !L.sat);
    const size = maj ? 56 : cur ? 52 : 42, lk = s === "near" || s === "far";
    return {id, x:pos[id][0], y:pos[id][1], col:colOf(id), done:s === "done", rel:(m.req || []).filter(r => pos[r]), unl:(unl[id] || []).filter(r => pos[r]),
      cls:(cur ? "cur" : s) + (maj ? " maj" : " mn") + (L.sat ? " sat" : "") + (live ? " anim" : ""), r:live ? size / 2 + 4 : null,
      html:live ? (s === "done" ? '<b class="cstok">' + lnIcon("check", 12) + '</b>' : "") : s === "done" ? lnIcon("check", 12) : "",
      fill:live ? b => { const sp = el("span","sp"); sp.dataset.pose = poseId(id); sp.dataset.anim = id; sp.dataset.lk = lk ? 1 : ""; b.prepend(sp); sprPaint(sp, size); } : null,
      name:m.name + (sameName(id) && m.target ? ", " + goalTxt(m) : ""), side:[0, 1], aria:m.name + (s === "done" ? ", validée" : s === "skip" ? ", passée : pas besoin avec ton matériel" : cur ? ", ta prochaine figure" : s === "open" ? ", ouverte" : ", pas encore ouverte"), tap:() => quick(id)}; });
  // l’itinéraire : tout ce qui reste entre toi et ton but (prérequis non validés, sans les variantes ni les étapes passées grâce au matériel)
  const routeTo = g => new Set([...reqsOf(g), g].filter(id => pos[id] && !st(id).done && !MS[id].alt && !eqSkip(id)));
  let goal = goalTop(), rt = routeTo(goal), pinTxt = "Ton but";
  // le combo réunit presque tout l’arbre : on montre plutôt l’itinéraire vers ton prochain sommet (celui que le plan voit arriver en premier)
  if (rt.size > 45) { const Pn = plan(), c = ["in_str60","pr_stalder","pr_manna","pl_full","oa_oahs10"].filter(id => pos[id] && !st(id).done).sort((a, b) => (Pn.fin[a] || 999) - (Pn.fin[b] || 999))[0]; if (c) { goal = c; rt = routeTo(c); pinTxt = "Prochain sommet"; } }
  rt.forEach(id => (MS[id].req || []).forEach(r => { if (pos[r] && (rt.has(r) || pass(r))) { const a = pos[r], b = pos[id]; paths.push({d:"M" + M(a) + "C" + M([a[0], (a[1] + b[1]) / 2]) + " " + M([b[0], (a[1] + b[1]) / 2]) + " " + M(b), route:true}); } }));
  nodes.forEach(n => { if (rt.has(n.id)) n.cls += " route"; if (n.id === goal) n.cls += " goal"; });
  // la carte d’une étoile : où elle en est, ce qu’il manque (à toucher), ce qu’elle ouvre, et la fiche
  const chip = (id, go) => { const b = el("button","cstch", MS[id].name + (sameName(id) && MS[id].target ? ", " + goalTxt(MS[id]) : "")); b.style.setProperty("--c", colOf(id)); if (stOf[id] === "done") b.classList.add("done"); b.onclick = e => { e.stopPropagation(); go(id); }; return b; };
  const card = (n, go, close) => { const id = n.id, s = stOf[id], c = el("div"), hd = el("div","cstch0"), miss = (MS[id].req || []).filter(r => !reqDone(r)), op = (unl[id] || []).filter(r => !reqDone(r));
    // la figure en mouvement, son nom, et où tu en es : niveau atteint et prochain palier, ou la cible
    const m = MS[id], Lv = lvls(m), kk = lvlOf(m), nx = nextStep(m), sp = el("span","sp cstsp"); sp.dataset.pose = poseId(id); sp.dataset.anim = id; sp.dataset.lk = s === "far" || s === "near" ? 1 : ""; sprPaint(sp, 64);
    const where = s === "done" ? "Validée" : s === "skip" ? "Passée : avec ton matériel, l’autre chemin suffit" : (id === nextId ? "Ta prochaine figure" : s === "open" ? "Ouverte" : "Pas encore ouverte") + (s !== "done" && Lv.length > 1 && nx ? " · niveau " + kk + "/" + Lv.length + ", prochain palier " + unitTxt(m, nx) : m.target && s !== "done" ? " · cible " + goalTxt(m) : "");
    hd.append(sp, el("b",null, m.name + (sameName(id) && m.target ? ", " + goalTxt(m) : "")), el("span",null, where));
    const x = el("button","cstx","×"); x.setAttribute("aria-label","Fermer"); x.onclick = e => { e.stopPropagation(); close(); }; hd.append(x); c.append(hd);
    if (miss.length) { const r = el("div","cstrow"), all = id === goalTop() ? goalOf().ms.filter(x => x !== id && !eqSkip(x) && !st(x).done).length : [...reqsOf(id)].filter(r2 => !reqDone(r2) && !MS[r2].alt).length; r.append(el("span",null,"Il te manque")); miss.forEach(m => r.append(chip(m, go))); c.append(r);
      if (all > miss.length) c.append(el("p","cstlegp", "En tout, " + all + " étapes avant celle-ci : touche « Il te manque » pour remonter le chemin.")); }
    { const gl = glossOf(m); if (gl) c.append(el("p","cstlegp", gl)); }   /* un mot du métier : sa définition, sous le nom */
    if (op.length) { const r = el("div","cstrow"); r.append(el("span",null,"Elle ouvre")); op.slice(0, 4).forEach(m => r.append(chip(m, go))); c.append(r); }
    const f = el("button","btn","Voir la fiche"); f.onclick = e => { e.stopPropagation(); quick(id); }; c.append(f); return c; };
  // en bas, quand rien n’est touché : ta prochaine figure, à un geste
  const bar = go => { const tg = verifId && pos[verifId] ? verifId : nextId; if (!tg) return null; const b = el("button"); b.append(el("span",null, tg === verifId ? "À vérifier aujourd’hui" : "Prochaine"), el("b",null, MS[tg].name)); b.onclick = e => { e.stopPropagation(); wrap.pick(tg); }; return b; };   /* séance de vérification : la bulle dit ce que tu fais vraiment aujourd’hui */
  const ids = sid => SKY_LINES.find(x => x[0] === sid)[2].flatMap(l => l[1]), row = (name, sid) => { const xs = ids(sid), d = xs.filter(id => st(id).done).length, g = Y.groups[sid]; return {name, col:SKY_COL[sid], p:d / xs.length, title:name + " : " + d + "/" + xs.length, go:g ? () => wrap.box(g.cx - g.half, g.top, g.cx + g.half, g.by) : null}; };   // toucher une jauge : on survole son massif
  const all = Object.keys(pos), wrap = skyMap({key:"fs", W, H, nebs, paths, dots, tags, nodes, pick:true, card, bar, kMin:0.12, far:0.42, close:1.05, k0:0.8,
    center:{big:"Départ", small:"", x:Y.toi[0], y:Y.toi[1]},
    pins:nextId === goal && pos[goal] ? [{x:pos[goal][0], y:pos[goal][1] - 40, text:pinTxt === "Ton but" ? "Toi, devant ton but" : "Toi, devant ton sommet", id:goal}]   /* dernière marche : une seule épingle */
      : [nextId && pos[nextId] ? {x:pos[nextId][0], y:pos[nextId][1] - 34, text:"Toi", id:nextId} : null, pos[goal] && !st(goal).done ? {x:pos[goal][0], y:pos[goal][1] - 40, text:pinTxt, cls:"goal", id:goal} : null].filter(Boolean),
    frame:(a => [a[0], a[1], pos[goal] ? pos[goal][0] : a[0], pos[goal] ? pos[goal][1] : a[1] - 600, 0.75])(nextId && pos[nextId] ? pos[nextId] : Y.toi),
    legend:skyLegend("Lire le ciel", "De bas en haut : plus on monte, plus c’est dur.", [["maj","Une figure phare"],["ok","Validée"],["op","Ouverte : tu peux la travailler"],["cur","Toi : ta prochaine figure"],["rt","Pointillés d’or : ton itinéraire"],["nr","À un pas"],["far","Plus tard, dans la brume"],["th","Fil lumineux : chemin ouvert"]],
      "Touche une étoile pour voir ce qu’il te manque et ce qu’elle ouvre. Planche : corps à l’horizontale sur les mains, pieds décollés (pas la planche du yoga). Les jauges du haut se touchent : chacune cadre sa discipline.", () => { S.skyHelp = 1; save(); }),
    legendFirst:() => !S.skyHelp,
    panel:{head:all.filter(id => !MS[id].alt && st(id).done).length + "/" + all.filter(id => !MS[id].alt).length, sub:"validées", rows:[row("Tronc","trunk"), row("1 bras","onearm"), row("Planche","planche"), row("Force","press"), row("Combo","ultime")]},
    view:{get:() => S.skyV && S.skyV.v === 3 ? S.skyV : null, set:v => { S.skyV = Object.assign(v, {v:3}); }},   /* v3 : la carte a changé de forme, l’ouverture (toi et ton but) se recale une fois pour tous */ focus:nextId && pos[nextId] ? [pos[nextId][0], pos[nextId][1] - 110] : Y.toi});
  return wrap;
}
