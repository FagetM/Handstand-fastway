// Rendu des onglets (Séance, Progrès), fiche d’une figure avec chrono.
"use strict";
// les grandes figures de la route : les paliers montrés au-dessus de la séance
const SKY_MAJ = new Set(["fd_dips","st_bail30","b1_free5","in_str60","in_tuck","in_toes7","oa_flaghoriz","oa_sidehold","oa_finger1","oa_oahs","oa_oahs10","oa_switch","pl_lean2","pl_tuck","pl_adv",
  "pl_straddle","pl_half","pl_full","pl_press","pr_stradLift","pr_straddle","pr_pike","pr_lsit","pr_vsitC","pr_stalder","pr_lsitHs","pr_manna","lo_qdr","ul_c1","ul_c2","ul_c3","ul_full"]);
// Vestiaire : [identifiant, nom, niveau requis]. La médaille se débloque en terminant une quête principale.
const WARD = [
  {slot:"skin", name:"Peau", items:[["s1","Claire"],["s2","Hâlée"],["s3","Mate"],["s4","Foncée"]]},
  {slot:"hair", name:"Coiffure", items:[["none","Rasés"],["short","Courts"],["bun","Chignon"],["tail","Queue de cheval"]]},
  {slot:"hairc", name:"Couleur des cheveux", items:[["brown","Bruns"],["black","Noirs"],["blond","Blonds"],["red","Roux"],["grey","Gris"]]},
  {slot:"top", name:"Haut", items:[["none","Torse nu"],["tank_k","Débardeur noir"],["tee_w","T-shirt blanc"],["tank_w","Débardeur blanc",2],["tee_g","T-shirt gris",2],["tee_k","T-shirt noir",3],
    ["tee_o","T-shirt orange",5],["tank_o","Débardeur orange",6],["tee_b","T-shirt bleu",7],["ls_k","Manches longues noires",9],["tee_v","T-shirt vert",10],["ls_w","Manches longues blanches",11],
    ["tee_y","T-shirt jaune","b:st7"],["tee_r","T-shirt rouge","b:s100"],["tee_p","T-shirt violet","b:e10"],["ls_n","Manches longues marine","b:se10"],
    ["tee_x","T-shirt rose","m:in_holds"],["tank_v","Débardeur vert","m:pl_lean"],["ls_v","Manches longues vertes","m:pl_half"],["tank_r","Débardeur rouge","b:h180"],["ls_r","Manches longues rouges","m:oa_switch"],["tank_p","Débardeur violet","b:se200"],["ls_p","Manches longues violettes","b:se400"],["tank_y","Débardeur jaune","m:pl_press"],
    ["tee_n","T-shirt marine","l:oa_oahs10:1"],["tank_n","Débardeur marine",15],["ls_x","Manches longues roses",18],["tank_x","Débardeur rose",39],["ls_y","Manches longues jaunes",42]]},
  {slot:"bottom", name:"Bas", items:[["short_k","Short noir"],["short_g","Short gris",2],["short_o","Short orange",4],["short_b","Short bleu",5],["pants_k","Pantalon noir",6],["pants_g","Pantalon gris",8],
    ["pants_n","Pantalon marine",10],["short_v","Short vert","b:st3"],["short_r","Short rouge","b:h10"],["pants_w","Pantalon blanc","b:st30"],
    ["short_x","Short rose","m:in_7s"],["short_y","Short jaune","m:pr_lsit"],["pants_o","Pantalon orange","m:oa_wall"],["pants_r","Pantalon rouge","b:se100"],["pants_p","Pantalon violet","m:pr_manna"],["pants_x","Pantalon rose","b:h600"],["pants_y","Pantalon jaune",21]]},
  {slot:"feet", name:"Pieds", items:[["bare","Pieds nus"],["socks_w","Chaussettes blanches",2],["socks_k","Chaussettes noires",3],["shoes_k","Chaussures noires",4],["shoes_w","Chaussures blanches",6],["shoes_o","Chaussures orange",9],["shoes_y","Chaussures jaunes","b:se50"],
    ["socks_r","Chaussettes rouges","m:b2_str15"],["socks_x","Chaussettes roses","m:in_str40"],["shoes_x","Chaussures roses","m:oa_flaghoriz"],["flip_b","Palmes de plongée","m:st_split"],["clown_r","Chaussures de clown","b:se100"],
    ["socks_v","Chaussettes vertes","l:pl_straddle:1"],["shoes_v","Chaussures vertes","l:pl_straddle:2"],["socks_y","Chaussettes jaunes","b:st100"],["shoes_p","Chaussures violettes",33]]},
  {slot:"wrists", name:"Poignets et mains", items:[["none","Rien"],["wraps_w","Bandes blanches",3],["wraps_o","Bandes orange",4],["wraps_k","Bandes noires",7],["chalk","Magnésie","b:h10"],["wraps_r","Bandes rouges","m:in_str60"],["wraps_p","Bandes violettes","m:pl_tuck"],["wraps_y","Bandes jaunes","m:pr_lsitHs"],["box_r","Gants de boxe","m:oa_wall"],["wraps_v","Bandes vertes","l:pr_stalder:1"],["wraps_x","Bandes roses","b:st60"]]},
  {slot:"head", name:"Tête", items:[["none","Rien"],["band_o","Bandeau orange",5],["band_w","Bandeau blanc",5],["beanie_k","Bonnet noir",7],["cap_o","Casquette orange",8],["cap_k","Casquette noire",9],["beanie_r","Bonnet rouge","b:s1000"],["crown","Couronne","b:goal_oahs"],
    ["prop_b","Casquette à hélice",2],["party_r","Chapeau de fête","b:se10"],["cat_k","Oreilles de chat","m:b2_str15"],["chef_w","Toque de chef","m:in_str60"],["viking_g","Casque de viking","m:pl_straddle"],["horn","Corne de licorne","m:oa_oahs"],["halo","Auréole","m:pr_manna"],
    ["band_p","Bandeau violet","l:oa_oahs:1"],["beanie_p","Bonnet violet","l:oa_oahs:2"],["cap_v","Casquette verte","l:pl_full:1"],["beanie_x","Bonnet rose",24],["cap_p","Casquette violette",27],["band_x","Bandeau rose",30]]},
  {slot:"face", name:"Visage", items:[["none","Rien"],["stache","Moustache",3],["nose","Nez de clown","b:st3"],["shades","Lunettes de soleil","m:b1_free5"],["mono","Monocle","m:pr_straddle"],["beard","Barbe de sage","b:h60"]]},
  {slot:"extra", name:"Accessoire", items:[["none","Rien"],["belt_w","Ceinture blanche",3],["belt_o","Ceinture orange",6],["belt_k","Ceinture noire",12],["medal","Médaille","quest"],["medal2","Deux médailles","b:goal_planche"],
    ["bow_r","Nœud papillon","m:in_holds"],["duck","Bouée canard","m:pr_lsit"],["tutu","Tutu rose","m:in_7s"],["cape_r","Cape de super-héros","m:pr_straddle"],["cape_k","Cape noire","m:pl_press"],
    ["cape_v","Cape verte","l:pl_full:2"],["bow_y","Nœud papillon jaune","l:pr_manna:1"],["cape_b","Cape bleue","l:pr_manna:2"],["cape_p","Cape violette","m:ul_c1"],["bow_p","Nœud papillon violet","m:ul_c3"],["belt_p","Ceinture violette","m:ul_c12"],
    ["belt_x","Ceinture rose",36],["cape_y","Cape dorée",45],["cape_x","Cape rose","b:st365"]]},
];
// Postures que le personnage peut prendre : debout, plus celle de chaque jalon validé.
const poseOf = id => POSE3D[id] || (id.startsWith("pl_") ? id : null);
function unlockedPoses(){ const out = [["stand","Debout"]], seen = new Set(["stand"]);
  Object.keys(MS).forEach(id=>{ const p = poseOf(id); if (p && st(id).done && !seen.has(p)) { seen.add(p); out.push([p, MS[id].name]); } });
  return out; }
// les coffres du parcours ajoutent chacun une tenue au vestiaire
Object.entries(CHESTS).forEach(([sid, [slot, id, name]])=>{ const w = WARD.find(x=>x.slot === slot); if (w && !w.items.some(it=>it[0] === id)) w.items.push([id, name, "c:" + sid]); });
const wardOk = (need, Z) => !need || (need === "quest" ? Z.badges.some(b=>b.ok && b.id.startsWith("goal_")) : typeof need === "string" ? need.startsWith("l:") ? (([, id, k]) => MS[id] && lvlOf(MS[id]) >= +k)(need.split(":")) : need.startsWith("m:") ? st(need.slice(2)).done : (need.startsWith("c:") ? (chestOpen(SEC[need.slice(2)]) || (S.chests || []).includes(need.slice(2))) : (Z.badges.find(b=>b.id === need.slice(2)) || {}).ok) : Z.lvl >= need);
const FIT0 = {skin:"s2", hair:"short", hairc:"brown", top:"tee_w", bottom:"short_k", feet:"bare", wrists:"none", head:"none", face:"none", extra:"none"};
const fit = () => Object.assign({}, FIT0, S.fit || {}, {body:S.perso === "mannequin" ? "mannequin" : "athlete"});   /* le corps : personnage sculpté, ou l’ancien mannequin (Réglages) */
// ---------- Le chemin des programmes, à bulles : un rond par programme (cadenas, anneau de progression), et dessous les paliers de celui du jour ----------
const PG_ORDER = ["equilibre","planche-master-n1","planche-master-n2","planche-master-n3","planche-domination","planche-routine","quest-for-the-press","etirements-debutant","etirements-avance","detente"];
const PG_ART = {"planche-master-n1":["pl_tuck"], "planche-master-n2":["pl_adv"], "planche-master-n3":["pl_straddle"], "planche-domination":["pl_lean"], "planche-routine":["pl_full"], "quest-for-the-press":["pr_straddle"],
  "etirements-debutant":["z_pancake","z_pan1"], "etirements-avance":["z_frontsplit","f_front"], detente:["z_chiot","z_chiot"]};
const pgArt = (id, size) => { const a = id === "equilibre" ? [MS[goalTop()] ? goalTop() : "in_str60"] : PG_ART[id] || ["in_str60"], sp = el("span","sp"); sp.dataset.anim = a[0]; sp.dataset.pose = a[1] || poseId(a[0]); sp.dataset.lk = ""; sp.dataset.still = "1"; sprPaint(sp, size); return sp; };
// où en est un programme : palier courant sur le nombre de paliers ; pour « Ma séance », les figures du but
const pgProg = (id, pr) => { if (id === "equilibre") { const ms = goalOf().ms.filter(x => !eqSkip(x)); return ms.length ? ms.filter(x => st(x).done).length / ms.length : 0; }
  const n = (pr.steps || []).length, k = ((pg().by[id] || {}).step || 0); return pr.zen || n < 2 ? 0 : Math.min(1, k / n); };
function progPath(all){ const w = el("div","pgwrap"), strip = el("div","pgpath"), tip = el("div","pgtip"); tip.hidden = true; strip.setAttribute("role","group"); strip.setAttribute("aria-label","Tes programmes");
  const ids = PG_ORDER.filter(id => all[id]).concat(Object.keys(all).filter(id => !PG_ORDER.includes(id)));
  ids.forEach(id => { const pr = all[id], lock = progLock(id), on = P.id === id, b = el("button","pgn" + (on ? " on" : "") + (lock ? " lk" : "")), ring = el("span","pgr"); ring.style.setProperty("--p", pgProg(id, pr).toFixed(3)); ring.append(pgArt(id, 52));
    if (lock) ring.append(icon("lock","pgk")); if (on) b.append(el("span","pgb","Aujourd’hui")); b.append(ring, el("b",null, pr.name));
    { const n = (pr.steps || []).length, k = ((pg().by[id] || {}).step || 0); if (!pr.zen && !pr.builtin && n > 1 && !lock) b.append(el("em",null,"palier " + (Math.min(k, n - 1) + 1) + " sur " + n)); }
    b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", pr.name + (lock ? ", verrouillé" : on ? ", programme du jour" : ""));
    b.onclick = () => { if (lock) { tip.textContent = ""; tip.hidden = false; const miss = progReq(id).filter(x => MS[x] && !st(x).done); tip.append(icon("lock","pgk"), el("span",null, "« " + pr.name + " » s’ouvre après : " + lock + "."));
        if (miss.length) { const go = el("button","lnk","Voir sur le Parcours"); go.onclick = () => { showTab("path"); goHere(miss[0]); }; tip.append(go); } return; }
      if (on) return; if (dayStarted()) { if (!confirm("Ta séance du jour est commencée. Passer à « " + pr.name + " » ?")) return; } pg().cur = id; save(); render(); }; strip.append(b); });
  // sans programme personnel sur ce téléphone : une bulle pour les charger
  if (!Object.keys(PS).length) { const b = el("button","pgn add"), ring = el("span","pgr"); ring.append(el("span","pgplus","+")); b.append(ring, el("b",null,"Mes programmes")); b.setAttribute("aria-label","Charger mes programmes personnels");
    b.onclick = () => { S.sessOpen = true; save(); renderSess(); const f = document.querySelector("#sess form input"); if (f) { f.scrollIntoView({block:"center"}); f.focus(); } }; strip.append(b); }
  w.append(strip, tip); requestAnimationFrame(() => { const o = strip.querySelector(".pgn.on"); if (o) strip.scrollLeft = o.offsetLeft - strip.clientWidth / 2 + o.offsetWidth / 2; }); return w; }
const dayStarted = () => { try { return Object.keys(wkGet(todayIdx())).length > 0; } catch (e) { return false; } };
// les paliers du programme du jour : les étapes d’un programme importé, ou les grandes figures sur ta route pour « Ma séance »
function stepPath(all){ const w = el("div","pswrap"), row = el("div","pspath"), cap = el("div","pscap"); w.append(row, cap);
  if (P.builtin) { const gt = goalTop(), Pn = plan(), route = [...reqsOf(gt), gt].filter(id => MS[id] && SKY_MAJ.has(id) && !eqSkip(id)).sort((a, b) => (st(b).done ? 1 : 0) - (st(a).done ? 1 : 0) || (Pn.fin[a] || 999) - (Pn.fin[b] || 999));
    if (route.length < 2) { w.hidden = true; return w; } const cur = route.find(id => !st(id).done);
    route.forEach(id => { const d = st(id).done, b = el("button","pst art" + (d ? " done" : id === cur ? " cur" : " far")); b.append(pgArt2(id)); if (d) b.append(icon("check","psk")); b.setAttribute("aria-label", MS[id].name + (d ? ", validée" : id === cur ? ", ton prochain palier" : ", plus tard")); b.onclick = () => quick(id); row.append(b); });
    const n = route.filter(id => st(id).done).length; cap.append(el("b",null, cur ? "Prochain palier : " + MS[cur].name : "Tous les paliers sont franchis"), el("span",null, n + " sur " + route.length + " franchis"));
    requestAnimationFrame(() => { const o = row.querySelector(".pst.cur"); if (o) row.scrollLeft = o.offsetLeft - row.clientWidth / 2 + o.offsetWidth / 2; }); return w; }
  if (P.zen || (P.steps || []).length < 2) { w.hidden = true; return w; }
  const k = Math.min(pp().step, P.steps.length - 1);
  P.steps.forEach((s, i) => { const lock = stepLock(P.id, i), b = el("button","pst" + (i < k ? " done" : i === k ? " cur" : lock ? " lk" : " far"), i < k ? "" : String(i + 1)); if (i < k) b.append(icon("check","psk")); if (lock && i > k) b.append(icon("lock","psk"));
    b.setAttribute("aria-label", "Palier " + (i + 1) + " : " + s.name + (i < k ? ", fait" : i === k ? ", en cours" : lock ? ", verrouillé" : "")); if (i === k) b.setAttribute("aria-current","step");
    b.onclick = () => { if (lock) { toast("Ce palier s’ouvre après : " + lock); return; } if (i === k) return; if (dayStarted() && !confirm("Ta séance du jour est commencée. Passer au palier " + (i + 1) + " ?")) return; pp().step = i; save(); render(); toast("Palier " + (i + 1) + " : " + s.name); }; row.append(b); });
  const s = P.steps[k]; cap.append(el("b",null, "Palier " + (k + 1) + " sur " + P.steps.length + " : " + s.name)); if (s.goals && s.goals.length) cap.append(el("span",null, "Pour passer au suivant : " + s.goals.map(g => g.name + " " + g.target).join(", ")));
  requestAnimationFrame(() => { const o = row.querySelector(".pst.cur"); if (o) row.scrollLeft = o.offsetLeft - row.clientWidth / 2 + o.offsetWidth / 2; }); return w; }
const pgArt2 = id => { const sp = el("span","sp"); sp.dataset.anim = id; sp.dataset.pose = poseId(id); sp.dataset.lk = ""; sp.dataset.still = "1"; sprPaint(sp, 40); return sp; };
document.querySelectorAll("#fbDlg [data-k]").forEach(b=>b.onclick = () => { if (b.dataset.k === "pain") { $("fbZone").hidden = false; return; } feedback(b.dataset.k); });
document.querySelectorAll("#fbDlg [data-z]").forEach(b=>b.onclick = () => { S.painZone = b.dataset.z; feedback("pain"); $("fbZone").hidden = true; });
$("plX").onclick = () => { S.placed = true; save(); $("plDlg").close(); render(); };
// fenêtres : la croix ferme, et un toucher à côté de la fenêtre aussi
[["qkDlg","qkX"],["etaDlg","etaX"],["setDlg","setX"],["dlg","dX"],["sd","sdX"]].forEach(([id, x]) => { const d = $(id);
  const ok = () => true;
  $(x).onclick = () => { if (ok()) d.close(); }; d.addEventListener("click", e => { if (e.target === d && ok()) d.close(); }); d.addEventListener("cancel", e => { if (!ok()) e.preventDefault(); }); });
// le module 3D : chargé une fois, il fabrique les animations des exercices (le personnage n'est plus affiché seul)
function loadAnims(){ if (a3tried) return; a3tried = true;
  try { const c = document.createElement("canvas"); if (!(c.getContext("webgl2") || c.getContext("webgl"))) return; } catch(e){ return; }
  import(new URL("avatar3d.js", document.baseURI).href).then(m=>{ sprMod = m; buildSprites(); }).catch(()=>{});
}

// ---------- Rendu ----------
function render(){
  window._bb = null;
  const ids = goalOf().ms;
  const Z = stats(); lastZ = Z; loadAnims();
  renderCycle(); renderRecords();

  const tms = todayMs(), nextId = ids.find(id=>!reqDone(id) && !msLocked(MS[id]) && tms.has(id)) || ids.find(id=>!reqDone(id) && !msLocked(MS[id])) || ids.find(id=>!reqDone(id));   /* d’abord une figure que tu travailles aujourd’hui */
  { const d = new Date().toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}); $("todaySub").textContent = d.charAt(0).toUpperCase() + d.slice(1); }
  today: { // Aujourd’hui : la séance du jour d’un coup d’œil, et un seul bouton pour tout lancer
    const nc = $("nextCard"); nc.textContent = ""; pickP(); $("sessToggle").hidden = $("sess").hidden = false;
    const today = todayIdx(), day = pDay(today), vals = wkGet(today), all = allP();
    const tot = day.blocks.reduce((n,b)=>n + b.sets.length, 0), dn = Object.keys(vals).length;
    if (!S.placed && Object.keys(MS).filter(id=>st(id).done).length < 6) { const pb = el("button","place");
      pb.append(el("b",null,"Commence par ton bilan"), el("span",null,"3 minutes environ, tu peux t’arrêter quand tu veux"));
      pb.onclick = () => startPlacement(); nc.append(pb); $("sessToggle").hidden = $("sess").hidden = true; ["cycle"].forEach(i => { const e = $(i); if (e) e.hidden = true; });   // avant le bilan : rien d’autre à l’écran
      const sk = el("button","golink","Passer : je pars de zéro"); sk.onclick = () => { S.placed = true; save(); render(); }; nc.append(sk);
      break today; }
    if (Object.keys(PS).length) nc.append(progPath(all)); nc.append(stepPath(all));   /* tes programmes personnels s’il y en a, puis les paliers vers tes figures */
    // quel programme aujourd’hui : une pastille par programme, un seul toucher pour changer
    const chips = el("div","srcs"); chips.hidden = true;   /* remplacées par le chemin à bulles ci-dessus */ if (P.builtin && !S.moodEdit) chips.hidden = true;   /* l’autre programme se choisit dans les réglages du jour */ Object.keys(all).sort((a,b)=>(progLock(a) ? 1 : 0) - (progLock(b) ? 1 : 0)).forEach(id=>{ const lock = progLock(id), c = el("button","src" + (P.id === id ? " on" : "") + (lock ? " lk" : ""));
      if (lock) c.append(icon("lock","lki")); c.append(all[id].name); c.setAttribute("aria-pressed", P.id === id); if (lock) c.setAttribute("aria-label", all[id].name + ", verrouillé");
      c.onclick = () => { if (lock) { toast("« " + all[id].name + " » s’ouvre après : " + lock); return; } pg().cur = id; save(); render(); }; chips.append(c); }); nc.append(chips);
    // la durée : la seule chose à régler, d'une touche ; séance commencée, on ne la change plus
    if (P.builtin && dn && dn < tot) nc.append(el("div","moodset", S.endDay === dayKey(nowS()) ? "Séance terminée pour aujourd’hui" : "Séance en cours"));
    else if (P.builtin && !S.moodEdit) { const mb = el("button","moodset"); mb.textContent = nbsp("Durée " + (S.mins || 30) + " min, changer"); mb.onclick = () => { S.moodEdit = 1; render(); }; nc.append(mb); }
    if (P.builtin && !(dn && dn < tot) && S.moodEdit) { const tm = el("div","mins"); 
      (S.ex && S.ex.on ? [15,30,45,60,90] : [15,30,45,60]).forEach(v=>{ const b = el("button", (S.mins || 30) === v ? "on" : "", v + " min"); b.setAttribute("aria-label", v + " minutes"); b.setAttribute("aria-pressed", (S.mins || 30) === v); b.onclick = () => { S.mins = v; delete S.moodEdit; if (S.bday && !dn) S.bday = null; save(); render(); }; tm.append(b); }); nc.append(tm); }
    if (P.builtin && needRest()) nc.append(el("div","painnote","Jour de récup : trois jours d’entraînement de suite. Mobilité et poignets aujourd’hui, la force revient demain."));
    if (P.builtin && deloadWeek() && !cycTest()) nc.append(el("div","painnote","Semaine légère : moins de séries et pas de tentative à fond. Les tendons récupèrent."));
    { const PS = painState(); if (PS.phase) nc.append(el("div","painnote", PS.phase === 1 ? (PS.zone === "poignet" ? "Poignets au repos encore " + PS.days + " j : pas d’appui sur les mains." : PS.zone === "epaule" || PS.zone === "coude" ? "Encore " + PS.days + " j sans travail à un bras, ni planche, ni montées." : "Séance allégée encore " + PS.days + " j.") : PS.phase === 2 ? "Reprise : 60 % de la charge, sans tentative à fond." : "Reprise : 80 % de la charge.")); }
    { const rep3 = (S.fb || []).filter(x=>x.k === "pain" && Date.now() - x.t < 10 * 864e5).length; if (rep3 >= 3) nc.append(el("div","painnote","Trois douleurs en dix jours : arrête-toi et demande l’avis d’un professionnel de santé avant de reprendre.")); }
    // Maîtrise : on choisit sa séance de postures tenues (poignets, compression, ligne, contrôle, récup)
    if (P.zen) { const zw = el("div","srcs zchips"); ZEN.forEach((z, i) => { const b = el("button","src" + (pp().step === i ? " on" : ""), z.name); b.setAttribute("aria-pressed", pp().step === i); b.onclick = () => { pp().step = i; save(); render(); }; zw.append(b); });
      const z = ZEN[pp().step] || ZEN[0]; nc.append(zw, el("div","zt2", z.when + ". " + zenTxt(z)));
      if (forceDays().has((() => { const x = new Date(); x.setDate(x.getDate() - 1); return dayKey(x); })()) && ["poignets","controle"].includes((ZEN[pp().step] || {}).id)) nc.append(el("p","zt2","Hier : force. Ligne ou Compression ménagent mieux les poignets aujourd’hui."));
    }

    if (!tot){ nc.append(el("h2",null,"Repos aujourd’hui"), el("p",null, P.builtin ? "Aucune figure accessible pour l’instant." : "Rien de prévu ce jour-là dans « " + P.name + " ». Choisis un autre programme ci-dessus, ou repose-toi.")); }
    else {
      let secs = 0; const list = el("div","tlist");
      day.blocks.forEach((b,bi)=>{ const r = el("div","trow"), art = el("span","art"), g = el("div","grow"), done = b.sets.filter((_,si)=>vals[bi + "-" + si] != null).length;
        if (b.ms && MS[b.ms]) { const sp = el("span","sp"); sp.dataset.pose = poseId(b.ms); sp.dataset.anim = b.ms; sp.dataset.lk = ""; sprPaint(sp, 64); art.append(sp); } else if (blockAnim(b)) art.append(drSp(b, 64)); else art.append(el("span","num", String(bi + 1)));
        const s0 = b.sets[0], work = b.sets.filter(s=>!s.max), mx = b.sets.filter(s=>s.max);
        const one = s => s.goal ? (b.kind === "hold" ? s.goal + " s" : "× " + s.goal) : fixed(s) ? fixTxt(b, s, day.scale) : s.pct ? s.pct + " %" : "max";
        const u = s => b.kind === "hold" ? one(s) : one(s).replace("× ", "") + " rép.", ess = n => n + (n > 1 ? " essais" : " essai");
        const dose = mx.length && !work.length ? ess(mx.length) + " calmes" : mx.length ? work.length + " × " + u(work[0]) + " + " + ess(mx.length) + " à " + u(mx[0]) : b.sets.length > 1 ? (s0.lab ? (s0.lab === "essai" ? "jusqu’à " : "") + b.sets.length + " " + s0.lab + (b.sets.length > 1 ? "s" : "") : b.sets.length + " × " + (fixed(s0) ? fixTxt(b, s0, day.scale) : u(s0))) : fixed(s0) ? fixTxt(b, s0, day.scale) : u(s0);
        g.append(el("div","tn2", b.name), el("div","td", dose + (b.mus && b.w ? ", " + b.w + " kg" : "") + (b.ms && !b.confirm && canValToday(b.ms) ? ", validation possible aujourd’hui" : "")));
        const dots = el("div","dots"); if (dn) b.sets.forEach((s,si)=>{ const v = vals[bi + "-" + si]; dots.append(el("i", (v === -1 ? "" : v != null ? (b.kind === "hold" && s.goal && v < s.goal * 0.95 ? "half" : "ok") : "") + (s.max ? " t" : ""))); }); g.append(dots);
        b.sets.forEach(s=>{ secs += (s.rest || 20) + (s.goal && b.kind === "hold" ? s.goal : s.dur ? sDur(s, day.scale) * (s.sides ? 2 : 1) : 25); });
        const skp = vals[bi + "-0"] === -1; if (skp) g.querySelector(".td").textContent = "Passé aujourd’hui";
        if (b.mus && !list.querySelector(".tsep")) { const mb = day.blocks.filter(x => x.mus), sp = el("div","tsep"); sp.append(el("b",null, b.mus === "cardio" ? "Cardio" : "Musculation, " + MUS_NAME[b.mus]), el("span",null,"en plus, " + Math.max(1, Math.round(musSecs(mb) / 60)) + " min"));
          // tant qu’aucune série de ce bloc n’est notée, on peut s’en passer aujourd’hui, même séance commencée
          if (selDay === today && !day.blocks.some((x, xi) => x.mus && x.sets.some((_, si) => vals[xi + "-" + si] != null))) { const no = el("button","lnk","Pas aujourd’hui"); no.onclick = () => { S.musOff = dayKey(nowS()); if (S.bday && !Object.keys(wkGet(todayIdx())).length) S.bday = null; else if (S.bday) S.bday.blocks = S.bday.blocks.filter(x => !x.mus); save(); render(); toast("Retiré pour aujourd’hui. Pour toujours : Profil, Réglages, « Musculation et cardio »."); }; sp.append(no); } list.append(sp); }
        r.append(art, g); if (skp) r.classList.add("skp"); else if (done >= b.sets.length) r.classList.add("ok"); list.append(r); });
      { const nx = list.querySelector(".trow:not(.ok):not(.skp)"); if (nx) { nx.classList.add("cur");
          if (S.endDay !== dayKey(nowS())) { nx.setAttribute("role","button"); nx.tabIndex = 0; nx.setAttribute("aria-label", (dn ? "Reprendre : " : "Démarrer : ") + nx.querySelector(".tn2").textContent); nx.onclick = () => startGuided(); nx.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); startGuided(); } }; } } }   // l’exercice qui vient pulse, comme ta prochaine étoile
      nc.append(list);
      // gilet lesté : s’il n’est pas là aujourd’hui, un toucher et les exercices lestés passent en version lente sans charge
      if ((S.equip || {}).kg && (noVest() || day.blocks.some(b => b.dk && DRILLS[b.dk].eq === "kg"))) { const v = el("button","vest" + (noVest() ? " off" : "")); v.setAttribute("aria-pressed", noVest());
        v.append(el("b",null, noVest() ? "Sans gilet aujourd’hui" : "Gilet lesté prévu"), el("span",null, noVest() ? "Dips et pompes en version lente. Touche si tu l’as finalement." : "Pas de gilet sous la main ? Touche pour la version sans charge."));
        v.onclick = () => setNoVest(!noVest()); nc.append(v); }
      const dayMin = Math.max(5, Math.round(estSecs(day.blocks.filter(b => !b.mus)) / 60)) + Math.round(musSecs(day.blocks.filter(b => b.mus)) / 60);
      const stopped = S.endDay === dayKey(nowS()) && dn > 0 && dn < tot;   /* arrêtée en route, ressenti donné : elle est finie pour aujourd’hui */
      const bt = el("button","btn big top" + (dn >= tot || stopped ? " done" : ""), dn >= tot ? "Séance faite. Voir mes progrès" : stopped ? "Séance terminée. Voir mes progrès" : dn ? "Reprendre (" + dn + " / " + tot + ")" : "Démarrer" + " (" + dayMin + " min)");   /* le total : figures, plus la musculation ou le cardio du jour */ 
      bt.onclick = () => { if (dn >= tot || stopped) { showTab("path"); return; } startGuided(); }; nc.insertBefore(bt, list);   /* au-dessus de la liste : il ne flotte plus par-dessus les exercices */
      if (stopped) { nc.insertBefore(el("div","tmeta","Arrêtée après " + dn + " séries sur " + tot + ". C’est compté."), list); const re = el("button","lnk","Reprendre quand même"); re.onclick = () => startGuided(); nc.append(re); }
      if (!stopped && dn < tot && day.blocks.length > 3) { const b2 = el("button","btn line", dn ? "Reprendre la séance" : "Démarrer la séance (" + dayMin + " min)"); b2.onclick = () => startGuided(); nc.append(b2); }   /* au pied de la liste : plus besoin de remonter */
      if (!stopped && dn && dn < tot) { const fin = el("button","lnk","Terminer la séance ici"); fin.onclick = () => { selDay = todayIdx(); endSession(); }; nc.append(fin); }   // finir plus tôt : le ressenti est demandé, la séance compte
      if (dn >= tot) nc.append(el("div","tmeta", daySummary()));
      // effacer le dernier enregistrement du jour (une erreur de saisie, une série notée deux fois)
      { const u = undoList().pop(); if (u) { const ub = el("button","lnk undo", "Effacer le dernier enregistrement : " + u.label); ub.onclick = () => { if (!confirm("Effacer « " + u.label + " » ?")) return; const r = undoLast(); if (r) { render(); toast("Effacé : " + r.label); } }; nc.append(ub); }
        if (ukGet("day") && dn) { const ud = el("button","lnk undo", "Annuler l’entraînement du jour"); ud.onclick = () => { if (!confirm("Effacer tout ce qui a été enregistré aujourd’hui (séries, records, validations) ?")) return; if (undoDay()) { render(); toast("Entraînement du jour annulé."); } }; nc.append(ud); } }
    }
    // la semaine en un coup d’œil : un point par jour, plein si tu t’es entraîné
    const wk = el("div","twk"), d0 = new Date(); d0.setDate(d0.getDate() - today);
    DAYL.forEach((l,i)=>{ const dd = new Date(d0); dd.setDate(d0.getDate() + i); const did = S.log.some(x=>dayKey(x.t) === dayKey(dd)); const c = el("span", (did ? "did" : "") + (i === today ? " today" : "")); c.append(el("i"), el("b",null,l)); if (did) { c.setAttribute("role","button"); c.tabIndex = 0; c.setAttribute("aria-label", DAYN[i] + " : voir ce que tu as fait"); c.onclick = () => { histN = 30; openHist(dayKey(dd)); }; c.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.click(); } }; } wk.append(c); });
    nc.append(wk);
  }

  renderProgres(nextId);

  $("countdown").value = String(Math.max(3, S.countdown || 0)); $("theme").value = S.theme || "dark";
  renderSess();
}
function logRow(l, withName){
  const m = MS[l.id] || (String(l.id).startsWith("pg:") ? {name:l.id.slice(3), type:l.k} : null); const r = el("div","log"); if (!m) { r.style.display = "none"; return r; }
  const when = new Date(l.t).toLocaleDateString("fr-FR",{day:"numeric",month:"short"}) + ", " + new Date(l.t).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
  const left = el("span","grow"); if (withName) left.append(el("div",null,m.name)); left.append(el("div","mut",when + (l.pr ? ", record" : "")));
  r.append(left, el("span","v" + (l.pr ? " pr" : ""), l.v === true ? (String(l.id).startsWith("pg:") ? "Séance terminée" : "Validé") : fmt(m,l.v)));
  return r;
}

// ce que la séance du jour a apporté, en une ligne qui reste sur la carte
function daySummary(){ const d = dayKey(Date.now()), H = S.hit || {}, tl = S.log.filter(l => dayKey(l.t) === d);
  const val = Object.keys(H).find(id => MS[id] && st(id).done && (H[id].days || []).slice(-1)[0] === d);
  if (val) return "« " + MS[val].name + " » validée, " + doneIn(goalOf().ms) + "/" + goalOf().ms.length;
  const part = Object.keys(H).find(id => MS[id] && !st(id).done && (H[id].days || []).slice(-1)[0] === d);
  if (part) return MS[part].name + " : séance validée " + H[part].days.length + "/" + valRule(part).n;
  const pr = tl.filter(l => l.pr).pop(); if (pr) return "Record : " + num(pr.v) + (pr.k === "hold" ? " s" : " rép.") + ", " + pr.id.replace(/^pg:/, "");
  const hold = Math.round(tl.filter(l => l.k === "hold" && typeof l.v === "number").reduce((n, l) => n + l.v, 0));
  return tl.filter(l => typeof l.v === "number").length + " séries" + (hold ? ", " + (hold >= 60 ? Math.floor(hold / 60) + " min " + (hold % 60) + " s" : hold + " s") + " en appui" : "") + ", séance n° " + (cnt().sess || 1); }
// la figure peut-elle être validée dès aujourd’hui ? (dernière séance manquante, écart et étendue respectés)
function canValToday(id){ const h = (S.hit || {})[id], V = valRule(id), d = dayKey(Date.now()); if (!h || !h.days || h.days.length !== V.n - 1 || st(id).done || h.days.includes(d)) return false;
  return dayDiff(d, h.days[h.days.length - 1]) >= V.gap && dayDiff(d, h.days[0]) >= V.span; }
// ---------- Fiche jalon + chrono ----------
let cur = null, timer = null, phase = "idle", t0 = 0, beeped = false, ac = null, wake = null;
function beep(freq, ms){
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended" || ac.state === "interrupted") ac.resume().catch(()=>{});
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms/1000);
    o.start(); o.stop(ac.currentTime + ms/1000);
  } catch(e){}
  if (navigator.vibrate) navigator.vibrate(ms);
}
function openMs(id){
  cur = id; const m = MS[id];
  $("dT").textContent = m.name + (m.target ? ", " + goalTxt(m) : "");
  $("dS").textContent = [SEC[m.sec].name, m.sub].filter(Boolean).join(", ");
  $("dDesc").textContent = m.desc || "";
  const fg = $("dFig"); fg.textContent = "";
  { const pz = poseId(id);
    if (SPR[id]) { const sp = el("span","sp demo"); sp.dataset.pose = pz; sp.dataset.anim = id; sp.dataset.lk = ""; sprPaint(sp, 132); fg.append(sp); }
    else if (pz !== "stand") { const im = el("img","demo"); im.alt = ""; im.width = im.height = 132; im.src = "anim/" + (animOn() && STILLS.has(pz) && S.perso === "mannequin" ? "demo_" : "still_") + stillOf(pz) + ".webp";   /* les démonstrations animées montrent l’ancien mannequin */ im.onerror = () => { im.remove(); const f2 = figure(id); if (f2) fg.append(f2); }; fg.append(im); }
    else { const f2 = figure(id); if (f2) fg.append(f2); } }
  const dv = $("dVid"); dv.textContent = "";
  (m.img||[]).forEach(src=>{ const im = el("img","ph"); im.src = src; im.alt = "Exemple : " + m.name; im.loading = "lazy"; dv.append(im); });
  (m.yt||[]).forEach(([vid,title])=>{
    const a = el("a","yt"); a.href = "https://www.youtube.com/watch?v=" + vid; a.target = "_blank"; a.rel = "noopener";
    const im = el("img"); im.src = "https://i.ytimg.com/vi/" + vid + "/mqdefault.jpg"; im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove();
    const tx = el("span","grow"); tx.append(el("div","t",title), el("div","mut","Voir sur YouTube"));
    a.append(im, tx); dv.append(a);
  });
  $("dHold").style.display = m.type === "hold" ? "" : "none";
  $("dReps").style.display = m.type === "reps" ? "" : "none";
  $("reps").value = String(st(id).best > 0 ? st(id).best : m.target || 1);   // un compteur déjà réglé : on ajuste avec − et +, pas besoin du clavier
  resetClock(); fillDlg(); $("dlg").showModal(); $("dlg").scrollTop = 0;
}
function fillDlg(){
  const m = MS[cur], x = st(cur);
  $("toggle").textContent = x.done ? "Retirer la validation" : "Réussi aujourd’hui"; $("toggle").hidden = !x.done && m.type !== "check";   // tenues et répétitions : seule la mesure valide
  $("toggle").className = "btn" + (!x.done && m.type === "check" ? "" : " line");
  const dl = $("dLog"); dl.textContent = "";
  S.log.filter(l=>l.id===cur).slice(-5).reverse().forEach(l=>dl.append(logRow(l,false)));
}
function record(v){
  const m = MS[cur], x = st(cur), lv0 = lvlOf(m); let pr = false;
  if (v === true && msLocked(m)) { toast("Valide d’abord : " + missing(m) + "."); return; }
  pushUndo(m.name + ", " + (v === true ? "réussi" : num(v) + (m.type === "hold" ? " s" : " rép."))); base0(cur);
  if (v === true) chkHit(cur);
  else { if (v > x.best) { pr = x.best > 0; x.best = v; } if (v >= m.target && !x.done && SIDED.has(cur)) toast("Cible tenue. Valide les deux côtés en séance."); else if (v >= m.target && !x.done) { const msg = hitTarget(cur); toast(msg || "« " + m.name + " » validée."); } if (m.type === "hold") cnt().hold += v; }
  stamp(cur); S.log.push({t:Date.now(), id:cur, v, pr}); if (S.log.length > 6000) S.log = S.log.slice(-6000);
  save(); fillDlg(); render();
  const lv1 = lvlOf(m); if (lv1 > lv0 && lv1 < lvls(m).length) toast(m.name + ", niveau " + lv1 + " atteint.");
  const nd = document.querySelector('#tree .cstn[data-id="' + cur + '"]'); if (nd && lv1 > lv0) nd.classList.add("pop");   // l’étoile du ciel fleurit quand un niveau tombe
}
function resetClock(){
  clearInterval(timer); phase = "idle"; beeped = false;
  $("clock").textContent = "0,0"; $("clock").className = "clock";
  $("go").textContent = "Démarrer"; $("clockHint").textContent = cur && MS[cur].target ? "Objectif : " + goalTxt(MS[cur]) : "";
  if (wake) { wake.release().catch(()=>{}); wake = null; }
}
$("go").onclick = async () => {
  const m = MS[cur], ck = $("clock");
  if (phase === "idle"){
    keepAwake(w => wake = w);
    const left = cdSec(); let lastShown = -1;
    const startRun = () => { phase = "run"; t0 = performance.now(); ck.className = "clock"; $("go").textContent = "Arrêter"; $("clockHint").textContent = "Appuie sur Arrêter en redescendant"; beep(880, 350); };
    if (left > 0) { phase = "count"; ck.className = "clock count"; $("go").textContent = "Annuler"; $("clockHint").textContent = "Mets-toi en place"; t0 = performance.now(); } else startRun();
    timer = setInterval(()=>{
      const e = (performance.now() - t0) / 1000;
      if (phase === "count"){
        const r = Math.ceil(left - e);
        if (r <= 0) startRun();
        else { ck.textContent = String(r); if (r !== lastShown) { lastShown = r; if (r <= 3) beep(440, 120); } }
      } else if (phase === "run"){
        ck.textContent = e.toFixed(1).replace(".", ",");
        if (!beeped && e >= m.target) { beeped = true; ck.className = "clock hit"; beep(1320, 600); }
      }
    }, 50);
  } else if (phase === "count"){ resetClock(); }
  else if (phase === "run"){
    const v = Math.floor((performance.now() - t0) / 100) / 10;
    clearInterval(timer); phase = "idle"; $("go").textContent = "Nouvel essai";
    if (wake) { wake.release().catch(()=>{}); wake = null; }
    $("clockHint").textContent = v >= m.target ? "Objectif atteint" : "Il manque " + num(m.target - v) + " s";
    if (v >= 0.5) record(v);
  }
};
$("repsM").onclick = () => { $("reps").value = String(Math.max(1, (parseInt($("reps").value, 10) || 1) - 1)); };
$("repsP").onclick = () => { $("reps").value = String((parseInt($("reps").value, 10) || 0) + 1); };
$("saveReps").onclick = () => { const v = parseInt($("reps").value, 10); if (!(v > 0)) { toast("Entre un nombre de répétitions."); return; } if (!saneReps(v, MS[cur] && MS[cur].target)) return; record(v); };
$("toggle").onclick = () => { const x = st(cur); if (x.done) { if (!confirm("Retirer la validation de « " + MS[cur].name + " » ?")) return; x.done = false; if (S.hit && S.hit[cur]) S.hit[cur].days = (S.hit[cur].days || []).slice(0, -1); if (S.chk) delete S.chk[cur]; save(); fillDlg(); render(); } else record(true); };
$("dlg").addEventListener("close", resetClock);

// ---------- Historique : chaque jour d’entraînement, ce qui a été fait, dans l’ordre ----------
let histN = 30;
function histName(id){ if (MS[id]) return MS[id].name; return String(id).replace(/^pg:/, ""); }
function histVal(l){ const m = MS[l.id], k = m ? m.type : l.k; if (l.k === "try") return l.v ? "réussi" : "pas encore"; if (l.v === true || k === "check") return l.v === 0 ? "pas encore" : "réussi"; if (l.k === "fix") return l.v >= 60 ? Math.round(l.v / 60) + " min" : l.v + " s"; if (typeof l.v !== "number") return "";
  return k === "hold" ? num(l.v) + " s" : l.v + " rép."; }
// ---------- Modifier l’historique : effacer une journée, un exercice ou une série, corriger une valeur ----------
// tout ce qui en découle suit : records, compteurs, séances validées, validation d’une figure
const histFig = id => MS[id] ? id : (Object.values(MS).find(m => "pg:" + m.name === id) || {}).id || null;
function histApply(drop, change){   // drop : entrées à effacer ; change : [entrée, nouvelle valeur]
  pushUndo("Modification de l’historique"); const days = new Set(), figs = new Set(), names = new Set(), c = cnt(), top = {}, hadDays = {};
  // temps en appui cumulé : seules les tenues de figures y entrent (depuis la fiche ou en séance)
  const holdOf = l => typeof l.v === "number" && ((MS[l.id] && MS[l.id].type === "hold") || (l.k === "hold" && !!histFig(l.id)));
  // le record d’une figure venait-il d’une entrée touchée ? (sinon il vient d’ailleurs, du bilan par exemple, et on n’y touche pas)
  drop.concat(change.map(x => x[0])).forEach(l => { const f = histFig(l.id); if (f && typeof l.v === "number" && l.v >= st(f).best - 1e-9) top[f] = true; });
  Object.keys(S.hit || {}).forEach(id => { hadDays[id] = ((S.hit[id] || {}).days || []).slice(); });
  const rmSet = ref => { const [k, bs] = String(ref).split("#"), o = pg().wk[k]; if (o && bs in o) { delete o[bs]; c.sets = Math.max(0, c.sets - 1); if (!Object.keys(o).length) delete pg().wk[k]; } };
  drop.forEach(l => { days.add(dayKey(l.t)); const f = histFig(l.id); if (f) figs.add(f); if (String(l.id).startsWith("pg:")) names.add(l.id.slice(3));
    const end = l.k === "check" && String(l.id).startsWith("pg:") && !histFig(l.id);
    if (end) c.sess = Math.max(0, c.sess - 1); else if (l.s) rmSet(l.s);   // la série exacte est libérée dans la séance du jour
    if (holdOf(l)) c.hold = Math.max(0, c.hold - l.v); });
  change.forEach(([l, v]) => { days.add(dayKey(l.t)); const f = histFig(l.id); if (f) figs.add(f); if (String(l.id).startsWith("pg:")) names.add(l.id.slice(3));
    if (holdOf(l)) c.hold = Math.max(0, c.hold + v - l.v);
    if (l.s) { const [k, bs] = l.s.split("#"); if (pg().wk[k] && bs in pg().wk[k]) pg().wk[k][bs] = v; } l.v = v; });
  c.hold = Math.round(c.hold * 10) / 10;
  S.log = S.log.filter(l => !drop.includes(l));
  // journée vidée : ce qui reste rangé pour ce jour (séries d’avant l’historique complet) s’efface aussi, compteur compris
  days.forEach(d => { if (S.log.some(x => dayKey(x.t) === d)) return; const dd = dk(d), di = (dd.getDay() + 6) % 7, ws = new Date(dd); ws.setDate(dd.getDate() - di); const pre = dayKey(ws) + "|", suf = "|" + DAYK[di];
    Object.keys(pg().wk).forEach(k => { if (k.startsWith(pre) && k.endsWith(suf)) { c.sets = Math.max(0, c.sets - Object.keys(pg().wk[k]).length); delete pg().wk[k]; } }); });
  names.forEach(n => { const v = S.log.filter(l => l.id === "pg:" + n && typeof l.v === "number").map(l => l.v); if (v.length) pg().best[n] = Math.max(...v); else delete pg().best[n]; });
  let lost = [];
  figs.forEach(id => { const m = MS[id], x = st(id), vals = S.log.filter(l => (l.id === id || l.id === "pg:" + m.name) && typeof l.v === "number").map(l => l.v), mx = vals.length ? Math.max(...vals) : 0;
    x.best = top[id] ? Math.max(mx, x.b0 || 0) : Math.max(x.best, mx);   // un record effacé redescend, jamais sous celui du bilan
    const h = (S.hit || {})[id]; if (h && h.days) days.forEach(d => { const okDay = S.log.some(l => dayKey(l.t) === d && (l.id === id || l.id === "pg:" + m.name) && (l.v === true || (typeof l.v === "number" && m.target && l.v >= m.target)));
      if (!okDay) { h.days = h.days.filter(x => x !== d); if (h.d === d) h.n = 0; } });
    if ((S.chk || {})[id] && days.has(S.chk[id].d)) delete S.chk[id];
    // validée grâce à une journée effacée (n’importe laquelle de celles qui comptaient) : elle ne l’est plus
    const lostDay = h && (hadDays[id] || []).some(d => !h.days.includes(d));
    if (x.done && lostDay && h.days.length < valRule(id).n) { x.done = false; delete x.dt; lost.push(m.name); } });
  lastZ = null; save(); render(); openHist(histEdit); if (lost.length) toast("Plus validée : " + lost.join(", ") + ".");
}
let histEdit = null;
function openHist(focus){ const box = $("histBody"); box.textContent = ""; if (focus) histEdit = histEdit === focus ? focus : histEdit;
  const days = new Map(); S.log.forEach(l => { const k = dayKey(l.t); if (!days.has(k)) days.set(k, []); days.get(k).push(l); });
  const keys = [...days.keys()].reverse();
  if (!keys.length) { box.append(el("p","mut","Rien encore : tes séances apparaîtront ici, jour par jour.")); if (!$("histDlg").open) $("histDlg").showModal(); return; }
  keys.slice(0, histN).forEach(k => { const L = days.get(k), d = new Date(L[0].t), wrap = el("div","hday"); wrap.dataset.day = k;
    const end = L.filter(l => l.k === "check" && l.v === true && String(l.id).startsWith("pg:") && !MS[l.id]);
    const work = L.filter(l => !end.includes(l)), groups = [];
    work.forEach(l => { const g = groups[groups.length - 1]; if (g && g.id === l.id) g.ls.push(l); else groups.push({id:l.id, ls:[l]}); });
    const mins = Math.round((L[L.length - 1].t - L[0].t) / 60000);
    wrap.append(el("div","hd hdr", DAYN[(d.getDay() + 6) % 7] + " " + d.getDate() + " " + MOIS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "")),
      el("div","mut hs", groups.length + (groups.length > 1 ? " exercices" : " exercice") + ", " + work.length + (work.length > 1 ? " séries" : " série") + (mins >= 5 ? ", " + mins + " min" : "") + (end.length ? ", séance terminée" : "")));
    const ed = histEdit === k, eb = el("button","lnk hedit", ed ? "Terminé" : "Modifier"); eb.onclick = () => { histEdit = ed ? null : k; openHist(); }; wrap.firstChild.append(eb);
    if (ed) wrap.append(el("div","mut hs","Touche une série pour la corriger ou l’effacer, la corbeille efface tout l’exercice."));
    groups.forEach(g => { const r = el("div","hrow"), pr = g.ls.some(l => l.pr);
      if (!ed) { r.append(el("span","hn", histName(g.id)), el("span","hv", g.ls.map(histVal).filter(Boolean).join(", ") + (pr ? ", record" : ""))); if (pr) r.classList.add("pr"); wrap.append(r); return; }
      // mode modification : chaque série est un bouton (corriger ou effacer), et l’exercice entier s’efface
      r.classList.add("ed"); const vs = el("div","hvs");
      g.ls.forEach(l => { const b = el("button","hvb", histVal(l) || "—"); b.onclick = () => { const num0 = typeof l.v === "number";
          const a = prompt(num0 ? "Nouvelle valeur pour « " + histName(g.id) + " » (laisse vide pour effacer cette série) :" : "Effacer cette entrée ? (OK pour effacer)", num0 ? String(l.v).replace(".", ",") : "");
          if (a === null) return; const v = parseFloat(String(a).replace(",", "."));
          if (String(a).trim() === "" || !num0) histApply([l], []); else if (v > 0 && v < 10000) histApply([], [[l, Math.round(v * 10) / 10]]); else toast("Valeur non reconnue."); };
        vs.append(b); });
      const del = el("button","hdel"); del.setAttribute("aria-label", "Effacer « " + histName(g.id) + " » de cette journée"); del.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
      del.onclick = () => { if (confirm("Effacer « " + histName(g.id) + " » de cette journée ?")) histApply(g.ls, []); };
      r.append(el("span","hn", histName(g.id)), del); wrap.append(r, vs); });
    if (ed) { const dd = el("button","btn line hdday", "Supprimer toute cette journée"); dd.onclick = () => { if (confirm("Supprimer tout ce qui a été enregistré ce jour-là ? Les records, badges et validations qui en venaient seront recalculés.")) { histEdit = null; histApply(L, []); } }; wrap.append(dd); }
    box.append(wrap); });
  if (keys.length > histN) { const more = el("button","golink","Plus ancien"); more.onclick = () => { histN += 30; openHist(); }; box.append(more); }
  if (!$("histDlg").open) $("histDlg").showModal();
  if (focus) { const t = box.querySelector('[data-day="' + focus + '"]'); if (t) { t.classList.add("on"); t.scrollIntoView({block:"start"}); } } }
$("histOpen").onclick = () => { histN = 30; openHist(); };
$("histX").onclick = () => $("histDlg").close(); $("histDlg").addEventListener("click", e => { if (e.target === $("histDlg")) $("histDlg").close(); });


// ---------- Progrès : tes figures cibles, une carte chacune ----------
// l'étape en cours (un toucher ouvre sa fiche, avec le chrono), la part du chemin faite, la date estimée
const TARGETS = {both:["oa_oahs","pl_full","pr_stalder","pr_manna","ul_full"], oahs:["oa_oahs","oa_oahs10"], planche:["pl_full"], press:["pr_stalder","pr_manna"], min:["in_str60"]};
function targetInfo(T, order){ const steps = [...reqsOf(T), T].filter(id => MS[id] && !eqSkip(id)), done = steps.filter(id => reqDone(id)).length;
  const left = steps.filter(id => !reqDone(id)).sort((a, b) => order(a) - order(b)), cur = left.find(id => !msLocked(MS[id])) || left[0] || null;
  return {steps:steps.length, done, cur}; }
function renderProgres(nextId){
  const box = $("prog"); if (!box) return; box.textContent = ""; const Pn = plan(), all = goalOf().ms, order = id => { const i = all.indexOf(id); return i < 0 ? 1e4 + (Pn.fin[id] || 0) : i; };
  $("progSub").textContent = goalShort() + (Pn.fin[goalTop()] ? ", " + rangeTxt(planWk(Pn, [goalTop()])) : "");
  (TARGETS[S.goal] || TARGETS.both).filter(T => MS[T]).forEach(T => { const m = MS[T], I = targetInfo(T, order), ok = reqDone(T), c = el("button","tgt" + (ok ? " ok" : "") + (I.cur === nextId ? " now" : ""));
    const art = el("span","tgtart"), sp = el("span","sp"); sp.dataset.anim = T; sp.dataset.pose = poseId(T); sp.dataset.lk = ""; sp.dataset.still = "1"; sprPaint(sp, 64); art.append(sp);
    const g = el("span","grow"), bar = el("span","tgtbar"), fill = el("i"); fill.style.width = (I.steps ? I.done / I.steps * 100 : 0) + "%"; bar.append(fill);
    const w = Pn.fin[T]; g.append(el("b",null, m.name), el("span","tgtcur", ok ? "Acquise" : "Étape : " + MS[I.cur].name), bar, el("span","mut", I.done + " / " + I.steps + " étapes" + (!ok && w ? ", " + rangeTxt(w) : "")));
    c.append(art, g); c.setAttribute("aria-label", m.name + (ok ? ", acquise" : ", étape en cours : " + MS[I.cur].name + ", " + I.done + " étapes sur " + I.steps));
    c.onclick = () => openMs(ok ? T : I.cur); box.append(c); });
  const eta = el("button","lnk","Le détail des dates"); eta.onclick = () => { openEta(); const d = $("etaDlg"); if (!d.open) d.showModal(); }; box.append(eta);
}
