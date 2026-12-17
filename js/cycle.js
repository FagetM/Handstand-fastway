// Cycles de 4 semaines : trois semaines de travail, une semaine plus légère qui finit par un test,
// puis un bilan (records, vidéos des tentatives) avant d’ouvrir le cycle suivant.
"use strict";
const monday = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
// le cycle part du lundi de la première séance si elle est récente, sinon de cette semaine ; sans bilan, il se clôt seul au bout de 5 semaines
function cyc(){
  if (!Array.isArray(S.cycles)) delete S.cycles;   // données abîmées : on repart proprement plutôt que de bloquer l’écran
  if (!S.cyc || typeof S.cyc.start !== "number" || !isFinite(S.cyc.start)) { const t0 = S.log.reduce((a, l) => typeof l.t === "number" && isFinite(l.t) ? Math.min(a, l.t) : a, Date.now()); S.cyc = {start:monday(Date.now() - t0 < 21 * 864e5 ? t0 : Date.now()), intent:""}; save(); }   // un historique ancien commence son premier cycle cette semaine : ni cycles fantômes, ni bilan d’emblée
  while (Date.now() - S.cyc.start >= 35 * 864e5) { const C = S.cyc, end = C.start + 28 * 864e5, best = {}; cycFigs(C.start, end).forEach(id => { best[id] = cycBest(id, C.start, end); });
    const worked = S.log.some(l => l.t >= C.start && l.t < end);
    if (worked) (S.cycles || (S.cycles = [])).push({start:C.start, end, intent:C.intent, best, refl:"", vids:C.vids});   // un cycle sans séance ne compte pas
    S.cyc = {start:worked && Date.now() - end < 21 * 864e5 ? end : monday(Date.now()), intent:C.intent};   /* après une longue absence : un cycle neuf cette semaine */ S._cs = 1; }   // le suivant commence là où l’autre finit
  if (S._cs) { delete S._cs; save(); }
  return S.cyc; }
// le test attend un jour plus frais : poignet au repos, fatigue, gêne récente ou jour de récupération (même règle que la séance)
function cycTestHeld(){ const PS = painState(); return (PS.phase === 1 && (PS.zones || [PS.zone]).includes("poignet")) || moodToday() === "fatigue" || !!(S.caution && Date.now() - S.caution < 36 * 3600e3) || needRest(); }
const cycDay = () => Math.floor((Date.now() - cyc().start) / 864e5);
const cycN = () => (S.cycles || []).length + 1;
const cycDays = () => { const s0 = cyc().start; return new Set(S.log.filter(l => l.t >= s0).map(l => dayKey(l.t))).size; };   // jours d’entraînement dans ce cycle
const cycTest = () => cycDay() >= 25;                                                              // fin de cycle : jour de test, puis bilan
const cycLight = () => { const d = cycDay(); return d >= 21 && d < 25 && cycDays() >= 8; };        // 4e semaine plus légère, avant le test, si le cycle a été travaillé
// les figures suivies : les plus travaillées du cycle (tenues ou répétitions chiffrées)
function cycFigs(since, until){ const n = {}; S.log.filter(l => l.t >= since && l.t < (until || Infinity) && typeof l.v === "number" && idOfLog(l)).forEach(l => { const i = idOfLog(l); n[i] = (n[i] || 0) + 1; });
  return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 4); }
function cycBest(id, a, b){ let m = 0; S.log.forEach(l => { if (typeof l.v === "number" && l.t >= a && l.t < b && idOfLog(l) === id) m = Math.max(m, l.v); }); return m; }
// Aujourd’hui : une ligne de cycle, et la carte du test ou du bilan au bon moment
function renderCycle(){
  const box = $("cycle"); if (!box) return; box.textContent = ""; box.hidden = false; const C = cyc(), d = cycDay(), w = Math.min(4, Math.floor(d / 7) + 1);
  box.append(el("div","cyline","Cycle " + cycN() + ", semaine " + w + " sur 4" + (cycLight() ? ", semaine légère" : "")));
  if (d >= 28) { const c = el("div","cycard"); c.append(el("b",null,"Ton cycle est terminé"), el("p","mut","Tes records du cycle, puis le cycle suivant.")); const b = el("button","btn","Faire le bilan"); b.onclick = cycBilan; c.append(b); box.append(c); }
  else if (cycTest() && C.tested) { const c = el("div","cycard"); c.append(el("b",null,"Test fait"), el("p","mut","Mobilité jusqu’à la fin du cycle, puis le bilan. Tu peux encore ajouter la vidéo d’une tentative."));
    cycFigs(C.start).forEach(id => { const fm = el("button","chip cyfilm", ((C.vids || {})[id] ? "Vidéo gardée : " : "Ajouter une vidéo : ") + MS[id].name); fm.onclick = () => vPick(id, renderCycle); c.append(fm); }); romTest(c); box.append(c); }
  else if (cycTest()) { const figs = cycFigs(C.start); if (figs.length) { const c = el("div","cycard"); const held = cycTestHeld();
      c.append(el("b",null, held ? "Test reporté" : "Jour de test"), el("p","mut", held ? "Pas aujourd’hui : ton corps demande du calme. Le test attendra un jour plus frais, avant la fin du cycle." : "Ta séance du jour est le test : échauffement, deux montées en charge, puis une tentative au maximum par figure. C’est ce qui recale tes dates."));
      figs.forEach(id => { const m = MS[id], x = el("button","cytest"), b = cycBest(id, C.start, Date.now()); x.append(el("span",null,m.name), el("span","mut","record du cycle : " + (b ? fmt(m, b) : "aucun"))); x.onclick = () => openMs(id);
        const ft = (C.vids || {})[id] ? "Vidéo gardée, refaire" : "Filmer la tentative", fm = el("button","chip cyfilm", ft); fm.setAttribute("aria-label", ft + " : " + m.name); fm.onclick = () => vPick(id, renderCycle); c.append(x, fm); });
      if (!held) romTest(c); box.append(c); } }
}
// la mesure de souplesse du cycle : un repère différent à chaque cycle, après l’échauffement du test
function romTest(c){ const r = romOfCycle(), done = romLog(r.id).some(e => e.t >= cyc().start), x = el("button","cytest");
  x.append(el("span",null,"Souplesse : " + r.name), el("span","mut", done ? "mesurée ce cycle, " + r.lv[romLv(r.id)].toLowerCase() : "à mesurer après l’échauffement")); x.onclick = () => romOpen(r.id, () => { renderCycle(); renderSouple(); }); c.append(x); }
function cycBilan(){
  const box = $("qkBody"), C = cyc(), end = Date.now(), prev = (S.cycles || []).slice(-1)[0]; box.textContent = "";
  const hd = el("div","sqhd"); hd.innerHTML = ICON.flag || ""; hd.append(el("div","lab","Cycle " + cycN()), el("h2",null,"Le bilan")); box.append(hd);
  const figs = cycFigs(C.start), best = {}; figs.forEach(id => { best[id] = cycBest(id, C.start, end); });
  { const s = el("div","qkinfo"), sc = el("section"); sc.append(el("h3",null,"Tes records du cycle"));
    if (!figs.length) sc.append(el("p","mut","Rien de chiffré ce cycle-ci."));
    figs.forEach(id => { const m = MS[id], p = prev && prev.best && prev.best[id], r = el("div","cyrec"); r.append(el("span",null,m.name), el("b",null,fmt(m, best[id]) + (p ? (best[id] > p ? ", + " + fmt(m, Math.round((best[id] - p) * 10) / 10) : best[id] === p ? ", stable" : ", un peu moins") : ""))); sc.append(r); });
    s.append(sc); box.append(s); }
  { const vids = Object.keys(C.vids || {}); if (vids.length) { const s = el("div","qkinfo"), sc = el("section"); sc.append(el("h3",null,"Ton carnet vidéo"));
      vids.forEach(id => { if (!MS[id]) return; const row = el("div","vrow"); sc.append(el("p","mut",MS[id].name), row);
        const sa = el("div"), sb = el("div"); row.append(sa, sb);   // deux emplacements fixes : l’ordre reste le même quel que soit le temps de lecture
        if (prev && (prev.vids || {})[id]) vShow(sa, prev.start, id, "Cycle précédent"); vShow(sb, C.start, id, "Ce cycle"); }); s.append(sc); box.append(s); } }
  { const sc = romBilan(C.start); if (sc) { const s = el("div","qkinfo"); s.append(sc); box.append(s); } }
  const ok = el("button","btn cyok","Ouvrir le cycle suivant"); ok.onclick = () => {
    (S.cycles || (S.cycles = [])).push({start:C.start, end, intent:C.intent, best, vids:C.vids});
    S.cyc = {start:end}; save(); vPrune(); $("qkDlg").close(); render(); toast("Cycle " + cycN() + " ouvert. Bonne route."); };
  box.append(ok);
  $("qkT").textContent = "Bilan du cycle"; const qd = $("qkDlg"); qd.classList.remove("sqd"); if (!qd.open) qd.showModal(); qd.scrollTop = 0; qd.onscroll = null;
}
// Profil : la courbe de chaque record, cycle après cycle
function renderRecords(){
  const box = $("records"); if (!box) return; box.textContent = ""; const L = S.cycles || [], C = cyc();
  const ids = [...new Set(L.flatMap(c => Object.keys(c.best || {})).concat(cycFigs(C.start)))].filter(id => MS[id]).slice(0, 6);
  box.append(el("h2",null,"Mes records"), el("p","mut","Le meilleur de chaque cycle de 4 semaines."));
  if (!ids.length) { box.append(el("p","mut","Ils apparaîtront après tes premiers essais chiffrés.")); return; }
  ids.forEach(id => { const m = MS[id], pts = L.map(c => (c.best || {})[id] || 0).concat([cycBest(id, C.start, Date.now())]).filter(v => v > 0); if (!pts.length) return;
    const r = el("div","recrow"), mx = Math.max(1, ...pts), W = 120, H = 32, X = k => pts.length > 1 ? 4 + k * (W - 8) / (pts.length - 1) : W / 2, Y = v => H - 4 - v / mx * (H - 8);
    const g = el("span","recsvg"); g.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' + (pts.length > 1 ? '<polyline fill="none" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round" points="' + pts.map((v, k) => X(k).toFixed(1) + "," + Y(v).toFixed(1)).join(" ") + '"/>' : "") + pts.map((v, k) => '<circle cx="' + X(k).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="2.6" fill="var(--gold)"/>').join("") + '</svg>';
    const last = pts[pts.length - 1]; r.append(el("span","recn", m.name), g, el("b",null, last ? fmt(m, last) : "à venir")); g.setAttribute("role","img"); g.setAttribute("aria-label", "Record de " + m.name + " par cycle : " + pts.map(v => fmt(m, v)).join(", ")); box.append(r); });
}
// ---------- Carnet vidéo du cycle : une tentative filmée par figure le jour du test, gardée sur le téléphone (IndexedDB) ----------
// seuls les deux derniers cycles sont gardés : de quoi comparer, sans remplir la mémoire
let vdb = null;
const VDB = () => vdb || (vdb = new Promise((ok, ko) => { if (!window.indexedDB) return ko("indisponible"); const r = indexedDB.open("hs-videos", 1); r.onupgradeneeded = () => r.result.createObjectStore("v"); r.onsuccess = () => ok(r.result); r.onerror = () => { vdb = null; ko(r.error); }; }));
const vTx = (mode, fn) => VDB().then(db => new Promise((ok, ko) => { const t = db.transaction("v", mode), st0 = t.objectStore("v"), out = fn(st0); t.oncomplete = () => ok(out instanceof IDBRequest ? out.result : out); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); }));
const vKey = (start, id) => start + "|" + id;
const vPut = (start, id, blob) => vTx("readwrite", s => s.put(blob, vKey(start, id)));
const vGet = (start, id) => vTx("readonly", s => s.get(vKey(start, id)));
const vKeys = () => vTx("readonly", s => s.getAllKeys());
async function vPrune(){ try { const keep = new Set([cyc().start].concat((S.cycles || []).slice(-1).map(c => c.start))), ks = await vKeys();
  const old = ks.filter(k => !keep.has(+String(k).split("|")[0])); if (old.length) await vTx("readwrite", s => { old.forEach(k => s.delete(k)); }); } catch(e){} }
function vPick(id, after){   // filmer ou choisir une vidéo pour une figure du test
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = "video/*"; inp.hidden = true; document.body.append(inp);   // caméra ou photothèque, au choix du téléphone
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(e){}
  window.addEventListener("focus", () => setTimeout(() => { if (!inp.files || !inp.files.length) inp.remove(); }, 5000), {once:true});   // sélecteur annulé : rien ne reste dans la page
  inp.onchange = async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return; if (f.size > 80e6) { toast("Vidéo trop lourde (plus de 80 Mo) : coupe-la autour de la tentative."); return; }
    try { await vPut(cyc().start, id, f); S.cyc.vids = Object.assign(S.cyc.vids || {}, {[id]:1}); save(); vPrune(); toast("Vidéo gardée dans ton carnet du cycle."); if (after) after(); } catch(e){ toast("Impossible de garder la vidéo sur ce téléphone."); } };
  inp.click();
}
function vShow(box, start, id, label){   // une vidéo du carnet, lue sur place
  vGet(start, id).then(b => { if (!b) return; const f = el("figure","vfig"), v = document.createElement("video"), u = URL.createObjectURL(b); v.src = u; $("qkDlg").addEventListener("close", () => URL.revokeObjectURL(u), {once:true}); v.controls = true; v.playsInline = true; v.preload = "metadata"; v.setAttribute("aria-label", label);
    f.append(v, el("figcaption","mut",label)); box.append(f); }).catch(() => {});
}
