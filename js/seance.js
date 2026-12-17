// Séance : programmes, séance du jour, exercices d’accompagnement, bilan, séance guidée.
"use strict";
// ---------- Séance : programmes conservés sur l’appareil uniquement ----------
// Le contenu des programmes n’est pas lisible dans ce dépôt : il arrive chiffré (programs/*.enc, déverrouillé par une
// phrase que seul l’utilisateur connaît) ou par import d’un fichier au format "hs-program/1".
const DAYK = ["mon","tue","wed","thu","fri","sat","sun"], DAYL = ["L","M","M","J","V","S","D"];
const PKEY = "hs-fastway-progs", PPASS = "hs-fastway-pass"; let PS = {}, P = null;
try { PS = JSON.parse(localStorage.getItem(PKEY)) || {}; } catch(e){}
const savePS = () => { try { localStorage.setItem(PKEY, JSON.stringify(PS)); } catch(e){} };
const DAYN = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
// pendant une séance guidée, le « jour » reste celui du départ : passer minuit ne change ni la séance ni la semaine
let sessT = 0; const nowS = () => sessT && $("sd") && $("sd").open ? sessT : Date.now();
const todayIdx = () => (new Date(nowS()).getDay() + 6) % 7;
// une faute de frappe (9999) ne doit pas devenir un record : au-delà de 3 fois la cible, on demande confirmation
const saneReps = (v, tg) => v <= Math.max(30, 3 * (tg || 0)) || confirm(v + " répétitions : c’est bien ça ?");
let selDay = todayIdx();
const pg = () => { const g = S.pg || (S.pg = {}); g.best = g.best || {}; g.wk = g.wk || {}; g.by = g.by || {}; return g; };
// Séance d’équilibre : construite à partir de l’arbre (les prochains jalons accessibles de la quête 1), pas d’un programme importé.
function builtin(){
  // une fois la séance commencée, elle reste la même jusqu’au soir (les records du jour ne la modifient pas en route)
  if (S.bday && S.bday.d === dayKey(nowS())) return builtinOf(S.bday.blocks);
  // calculée une fois par état : render() la demande plusieurs fois (programmes, séance, carte du jour)
  return window._bb || (window._bb = builtinOf(builtinBlocks()));
}
const builtinOf = blocks => { const day = {type:"train", blocks};
  return {id:"equilibre", name:"Ma séance", builtin:true, steps:[{name:"Tes prochaines étapes", info:"Tes prochaines figures accessibles, dosées selon le temps choisi et tes dernières séances.", days:Object.fromEntries(DAYK.map(k=>[k, day]))}]}; };
// jours où une figure de force a été travaillée (planche, montées, pompes, dips)
// dernier jour où une figure a été travaillée (0 si jamais)
function lastWorked(id){ for (let i = S.log.length - 1; i >= 0; i--) if (idOfLog(S.log[i], true) === id) return S.log[i].t; return 0; }
// jours où l’on a travaillé sur un bras : 4 par semaine au plus, jamais 3 de suite (épaule et poignet d’appui)
function onearmOk(){ const d = daysWhere((l, i) => i && MS[i].sec === "onearm" && !SFX_STRICT.test(l.id));
  if (d.has(ago(1)) && d.has(ago(2))) return false; let n = 0; for (let k = 1; k <= 6; k++) if (d.has(ago(k))) n++; return n < 4 || d.has(ago(0)); }
// trois jours d’entraînement de suite : le lendemain, on récupère (mobilité, poignets)
function plancheDays(){ const since = (() => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - 6); return x.getTime(); })(), d = daysWhere((l, i) => (i && /^pl_/.test(i)) || /^pg:Planche/i.test(l.id), since);
  d.delete(dayKey(Date.now())); return d.size; }   // les programmes « Planche… » comptent aussi
// jours avec appui sur les mains sur les 6 derniers jours
// (les figures seulement : échauffement, postures et souplesse ne comptent pas)
function handDays(){ const out = new Set([1, 2, 3, 4, 5, 6].map(ago)), d = daysWhere((l, i) => !!i); (S.zw || []).forEach(x => d.add(x)); return [...d].filter(x => out.has(x)).length; }
function needRest(){ const days = daysWhere((l, i) => !!i); (S.zw || []).forEach(x => days.add(x));
  return !days.has(ago(0)) && days.has(ago(1)) && days.has(ago(2)) && days.has(ago(3)); }
function forceDays(){ const out = daysWhere((l, i) => (i && HEAVY(i)) || /^pg:Planche/i.test(l.id)); (S.zf || []).forEach(d => out.add(d)); return out; }
function forceOk(){ const fd = forceDays(), d = new Date(); d.setDate(d.getDate() - 1); if (fd.has(dayKey(d))) return false;
  let n = 0; for (let i = 1; i <= 6; i++) { const x = new Date(); x.setDate(x.getDate() - i); if (fd.has(dayKey(x))) n++; }   // sur 7 jours glissants, pas du lundi au dimanche
  return n < 3 || fd.has(dayKey(Date.now())); }
// semaine légère : la 4e de chaque cycle de 4 semaines (cycle.js) ; la semaine qui suit, pas de détection de plateau
const afterDeload = () => (S.cycles || []).length > 0 && cycDay() < 7, deloadWeek = () => cycLight();   // la semaine légère est la 4e du cycle (cycle.js)
// retour après 7 jours sans séance : une séance de reprise à 70 %
function comeback(){ const today = dayKey(Date.now()); for (let q = S.log.length - 1; q >= 0; q--) if (dayKey(S.log[q].t) !== today) return Date.now() - S.log[q].t >= 7 * 864e5; return false; }
// durée estimée d’une séance (s) : travail + repos de chaque série
const estSecs = blocks => blocks.reduce((t, b) => t + b.sets.reduce((u, s) => u + (s.rest || 20) + (s.goal && b.kind === "hold" ? s.goal : s.dur ? s.dur * (s.sides ? 2 : 1) : 25), 0), 0);
// le temps choisi est respecté : on retire des séries (d’abord aux exercices d’accompagnement, puis aux figures) jusqu’à tenir dedans
// excentriques comptés en répétitions isolées sur la séance : il faut au moins autant de séries que la cible, sinon la figure ne peut jamais se valider
const CUMUL = ["pl_fullNeg","pl_hsDown","pl_halfPress"];
function fitTime(blocks, mins){
  const cap = mins * 60 * 1.1; let guard = 300;
  while (estSecs(blocks) > cap && guard--) {
    const cut = (pool, min) => { const b = pool.filter(b => b.sets.filter(s => !s.max).length > min).sort((a, c) => c.sets.length - a.sets.length)[0];
      if (!b) return false; const i = b.sets.map(s => !s.max).lastIndexOf(true); b.sets.splice(i, 1); return true; };
    { const pool = blocks.filter(b => !b.ms && !b.keep && b.name !== DRILLS.poignets.name && b.sets.length > (["biceps","bandpl"].includes(b.dk) ? 2 : 1)); if (cut(pool, 0)) continue; }
    { const two = b => SIDED.has(b.ms) || MS[b.ms].sec === "onearm", att = blocks.filter(b => b.ms && FREE(MS[b.ms]) && b.sets.length > (MS[b.ms].sec === "onearm" ? 13 : two(b) ? 9 : 8))[0];   /* sur un bras : 13 essais au moins, 6 à 7 par côté */ if (att) { att.sets.splice(-(two(att) ? 2 : 1), two(att) ? 2 : 1); continue; } }   // équilibre : 8 essais suffisent ; un bras : 9, toujours impair (le côté faible garde son essai de plus)
    { const dI = blocks.map((b, i) => !b.ms && !b.keep && b.name !== DRILLS.poignets.name && b.dk !== "biceps" ? i : -1).filter(i => i >= 0).pop(); if (dI != null) { blocks.splice(dI, 1); continue; } }
    { const fb = blocks.filter(b => b.ms && b.sets.filter(s => !s.max).length > (b.sets[0] && b.sets[0].lab === "essai" ? 5 : CUMUL.includes(b.ms) ? Math.max(4, MS[b.ms].target) : /^pl_/.test(b.ms) ? (mins <= 30 ? 3 : 4) : SIDED.has(b.ms) ? 4 : 3)).slice(-1)[0];   // on coupe d’abord la dernière figure (la force), pas l’équilibre
      if (fb) { for (let q = 0; q < (SIDED.has(fb.ms) ? 2 : 1); q++) fb.sets.splice(fb.sets.map(s => !s.max).lastIndexOf(true), 1); continue; } }
    const mx = blocks.filter(b => b.ms && !b.confirm && !FREE(MS[b.ms]) && b.sets.filter(s => s.max).length > (b.ms === "pl_1leg" ? 4 : /^pl_/.test(b.ms) ? (mins <= 30 ? 2 : 3) : MS[b.ms].sec === "onearm" ? 4 : SIDED.has(b.ms) ? 2 : 1)).slice(-1)[0]; if (mx) { const k = SIDED.has(mx.ms) ? 2 : 1; for (let q = 0; q < k; q++) mx.sets.splice(mx.sets.findIndex(s => s.max), 1); continue; }
    // dernier recours : l’équilibre descend à 6 essais
    { const two = b => SIDED.has(b.ms) || MS[b.ms].sec === "onearm", att = blocks.filter(b => b.ms && FREE(MS[b.ms]) && b.sets.length > (MS[b.ms].sec === "onearm" ? 12 : two(b) ? 7 : 6))[0]; if (att) { att.sets.splice(-(two(att) ? 2 : 1), two(att) ? 2 : 1); continue; } }
    // budget réel : si ça déborde encore, on enlève dans l’ordre ce qui compte le moins aujourd’hui — la séance annoncée 30 min doit tenir en 30 min
    { const drop = test => { const k = blocks.findIndex(test); if (k < 0) return false; blocks.splice(k, 1); return true; }, trim = (test, min) => { const b = blocks.find(x => test(x) && x.sets.length > min); if (!b) return false; b.sets.pop(); return true; };
      if (drop(b => /, souplesse active$/.test(b.name))) continue;                       // la souplesse active se fera un jour de récup
      if (drop(b => /, entretien$/.test(b.name))) continue;                               // l’entretien d’une figure acquise attendra
      if (blocks.filter(b => b.confirm).length > 1 && drop(b => b.confirm && !SAFE.has(b.ms))) continue;   // une seule vérification par séance, la sortie de secours d’abord
      if (blocks.filter(b => b.confirm).length > 1) { const k = blocks.map(b => !!b.confirm).lastIndexOf(true); blocks.splice(k, 1); continue; }
      if (trim(b => b.tag === "bic", 0) || trim(b => b.tag === "bent", 2) || trim(b => b.tag === "anta", 1)) continue;
      if (trim(b => b.ms && !b.confirm && FREE(MS[b.ms]), 4)) continue;                    // l’équilibre : 4 essais au moins
      if (drop(b => b.tag === "anta")) continue;
      if (blocks.some(b => b.ms && !b.confirm && HEAVY(b.ms)) && drop(b => b.confirm)) continue;   // jour de force chargé : la vérification passe à demain
      if (trim(b => b.tag === "bent", 1)) continue; }
    break; }
  return blocks.filter(b => b.sets.length);   // un bloc vidé par le budget disparaît
}
// repos entre séries de planche : il augmente avec la difficulté
// repos entre les séries de travail d’une figure : la séance l’applique, le plan de la fiche l’annonce
const plCap = m => (S.mins || 30) <= 30 ? (/^pl_(straddle|strNar|half|full|press|strHs|hsDown|halfPress)/.test(m.id) ? 180 : 150) : (S.mins || 30) <= 45 ? 210 : 999;   // une séance courte reste courte : 2 min 30 à 3 min entre deux tenues de planche suffisent
const restOf = m => { const pr = /^pl_/.test(m.id); return pr ? Math.min(PL_REST[m.id] || 150, plCap(m)) : /^pr_/.test(m.id) && m.type === "reps" && !/Lift$|^pr_(lift1|walk|float)$/.test(m.id) ? (/Neg|negS|halfSt/.test(m.id) ? 120 : 150) : /Lift$|^pr_(lift1|walk|float)$/.test(m.id) ? 45 : m.sec === "base" ? 45 : m.id === "oa_wall" ? 90 : m.sec === "onearm" && m.type === "reps" ? 60 : 75; };
const PL_REST = {pl_t2s:240, pl_strElev:180, pl_fullElev:240, pl_protr:90, pl_strHs:240, pl_hsDown:210, pl_halfPress:240, pl_press:240, pl_fullNeg:240, pl_lean2:90, pl_tuckP:120, pl_tuckPu:120, pl_tuckO:120, pl_strBand:240, pl_strBandL:240, pl_strNar:240, pl_half:240, pl_fullBand:240, pl_lean:90, pl_ppp:90, pl_tuck:120, pl_adv:240, pl_frog:240, pl_1leg:240, pl_straddle:240, pl_full:300, pl_pike:240};   /* dès l’advanced tuck : 4 à 5 min, comme dans les programmes de planche */
// ---------- Musculation : jambes et prise de muscle, en plus du temps réglé ----------
// Chaque exercice a ses niveaux (du plus accessible au plus dur) et une fourchette de répétitions : on monte d’abord les
// répétitions, puis on passe au niveau suivant en repartant du bas de la fourchette (double progression).
const MUS = {
  squatB:{r:[8,12], lv:[["Fente arrière avec appui","Une main sur une chaise ou un mur : recule un pied et plie les deux genoux à mi-hauteur seulement, en 3 secondes. Repousse dans le talon avant pour revenir."],
    ["Fente arrière","Debout, recule un pied loin derrière et descends en 3 secondes jusqu’à frôler le sol du genou arrière, buste droit. Repousse dans le talon avant pour revenir."],
    ["Squat bulgare","Pied arrière posé sur une chaise, buste droit : descends en 3 secondes jusqu’à la cuisse avant à l’horizontale, remonte sans rebond."],
    ["Squat bulgare, pause en bas","Pied arrière sur une chaise : descends en 3 secondes, arrête-toi 2 secondes en bas, remonte sans rebond."]]},
  squat1:{r:[6,10], lv:[["Assis-debout sur une jambe, avec appui","Assis au bord d’une chaise, un pied au sol, l’autre décollé : lève-toi sur une jambe en t’aidant d’une main sur un meuble, puis rassieds-toi en 3 secondes."],
    ["Squat une jambe sur chaise","Debout sur une jambe devant une chaise : assieds-toi en 3 secondes sans te laisser tomber, relève-toi sur la même jambe, sans les mains."],
    ["Squat une jambe, assise basse","Même mouvement vers une assise plus basse (tabouret, marche) : plus tu descends, plus la cuisse travaille."]]},
  ischios:{r:[8,12], lv:[["Ischios glissés","Pour l’arrière des cuisses. Allongé sur le dos, talons sur une serviette (sol lisse) ou en chaussettes, bassin levé : laisse glisser les talons jusqu’aux jambes presque tendues, puis ramène-les sous les genoux sans poser le bassin."],
    ["Ischios glissés, aller lent","Même mouvement : 5 secondes pour tendre les jambes, bassin haut du début à la fin."]]},
  pontF:{r:[10,15], lv:[["Pont fessier une jambe","Allongé sur le dos, un pied au sol près des fesses, l’autre jambe tendue : pousse dans le talon, monte le bassin jusqu’à aligner épaule, hanche et genou, tiens une seconde, redescends lentement."],
    ["Pont fessier une jambe, pied surélevé","Le pied d’appui sur une chaise : plus d’amplitude. Monte le bassin, tiens une seconde, redescends lentement."]]},
  mollets:{r:[12,20], lv:[["Montées sur pointes","Avant-pieds sur une marche, une main au mur : monte haut, tiens une seconde, puis descends les talons sous la marche en 3 secondes."],
    ["Montées sur pointes, une jambe","Même mouvement sur une seule jambe ; fais le même nombre de chaque côté."]]},
  volPush:{r:[8,15], lv:[["Pompes inclinées lentes","Mains sur une chaise ou un banc, corps gainé : descente en 3 secondes, une seconde en bas, remontée bras tendus."],
    ["Pompes lentes","Au sol, corps gainé : descente en 3 secondes, une seconde en bas, remontée bras tendus."],
    ["Pompes lentes, pieds surélevés","Pieds sur une chaise, corps gainé : descente en 3 secondes, une seconde en bas, remontée bras tendus."]]},
  volDips:{r:[6,12], lv:[["Dips lents","Sur barres, parallettes hautes ou deux supports fixes : descends en 3 secondes jusqu’aux coudes à 90°, remonte bras tendus, épaules basses."],
    ["Dips lents, pause en bas","Même mouvement, avec 2 secondes d’arrêt en bas avant de remonter."]]},
  volPull:{r:[8,15], lv:[["Tirage sous une table, genoux pliés","Allongé sous une table solide et stable, mains au bord, pieds à plat : tire la poitrine vers la table, coudes près du corps, redescends en 3 secondes."],
    ["Tirage sous une table, jambes tendues","Sous une table solide et stable, corps droit des talons aux épaules : tire la poitrine vers la table, redescends en 3 secondes."],
    ["Tirage sous une table, pieds surélevés","Sous une table solide et stable, pieds sur une chaise, corps droit : tire la poitrine vers la table, redescends en 3 secondes."]]}};
MUS.volSh = {r:[8,15], lv:[["Élévations latérales à l’élastique","Debout sur l’élastique, une poignée dans chaque main : monte les bras tendus sur les côtés jusqu’à l’horizontale, pouces vers l’avant, redescends en 3 secondes. Les épaules restent basses."],
    ["Élévations latérales à l’élastique, pause en haut","Même mouvement, avec 2 secondes d’arrêt à l’horizontale. Raccourcis l’élastique quand c’est facile."]]};
MUS.volShP = {r:[6,12], lv:[["Pompes en V inversé","Bassin en l’air, mains et pieds au sol, corps en V inversé : plie les coudes pour amener le sommet de la tête vers le sol, devant les mains, puis repousse. Descente en 3 secondes."],
    ["Pompes en V inversé, pieds surélevés","Pieds sur une chaise, bassin au-dessus des épaules : même mouvement, descente en 3 secondes."]]};
MUS.volArm = {r:[10,15], lv:[["Flexions de biceps à l’élastique","Debout sur l’élastique, coudes collés au corps : monte les mains aux épaules, redescends en 3 secondes sans balancer le buste."],
    ["Flexions de biceps, pause en haut","Même mouvement, avec 2 secondes d’arrêt en haut. Plus de tension ou de charge quand le haut de la fourchette passe."]]};
MUS.volArmT = {r:[8,12], lv:[["Tirage sous une table, paumes vers toi","Sous une table solide et stable, mains en prise inversée (paumes vers toi), largeur d’épaules, genoux pliés si besoin : tire la poitrine vers la table, redescends en 3 secondes. Les biceps travaillent davantage."]]};
const MUS_NAME = {legs:"jambes", up:"haut du corps", cardio:"cardio"};
// cardio : le nombre de séries, l’effort et la récupération montent par paliers
const CARDIO = [[12,30,30],[14,30,30],[15,40,20],[18,40,20],[20,40,20]];   /* de 12 à 20 minutes */
const cardioOn = () => S.cardio !== 0;
const cardioBlock = (o, armOk) => { const M = musSt(), k = (S.equip || {}).rower && armOk ? "cardioR" : "cardioC",   /* bras ou poignet douloureux : pas de rameur non plus */ c = CARDIO[Math.min(CARDIO.length - 1, o.deload ? 0 : M.lv.cardio || 0)], b = drillBlock(k, false);
  b.name = DRILLS[k].name + ", " + c[0] + " × " + c[1] + " s"; if (k === "cardioC" && !armOk) b.how = "Change d’exercice à chaque série, à fond puis récupération en marchant : montées de genoux, sauts écartés, squats sautés. Rien en appui sur les mains aujourd’hui.";
  b.how += " " + c[1] + " secondes d’effort, " + c[2] + " de récupération."; b.sets = Array.from({length:c[0]}, () => ({dur:c[1], rest:c[2]})); b.keep = true; b.mus = "cardio"; return b; };
const musOn = () => S.muscu !== 0;
// durée réelle d’un bloc de musculation : une série par jambe compte double
const musSecs = bl => bl.reduce((t, b) => t + b.sets.reduce((u, s) => u + (s.rest || 20) + (s.dur ? s.dur : 30 * (s.sides ? 2 : 1)), 0), 0);
const musSt = () => { const M = S.mus || (S.mus = {}); M.lv = M.lv || {}; M.r = M.r || {}; M.log = M.log || []; return M; };
// niveau de départ : les bases pour qui débute, le niveau du milieu dès que les pompes sont acquises
const musLv0 = k => { const strong = st("fd_dips").done; return !st("fd_push").done ? 0 : k === "squatB" ? (strong ? 3 : 2) : ["squat1","volPush","volPull"].includes(k) ? (strong ? 2 : 1) : strong && ["ischios","pontF","mollets","volDips"].includes(k) ? 1 : 0; };   /* dips acquis : on part du haut */
MUS.volShD = {r:[10,15], lv:[["Élévations latérales aux haltères","Debout, un haltère dans chaque main : monte les bras presque tendus sur les côtés jusqu’à l’horizontale, redescends en 3 secondes. Les épaules restent basses, le buste ne balance pas."]]};
MUS.volArmD = {r:[8,12], lv:[["Flexions de biceps aux haltères","Debout, un haltère dans chaque main, coudes collés au corps : monte les mains aux épaules, redescends en 3 secondes sans balancer le buste."]]};
const MUS_VEST = new Set(["squatB","squat1","pontF","mollets","volPush","volDips","volPull"]), MUS_DB = new Set(["squatB","squat1","pontF","mollets","volShD","volArmD"]), MUS_W0 = {volShD:3, volArmD:5};
// la charge d’un exercice : le gilet d’abord, sinon les haltères quand le geste s’y prête ; {kind, max, w}
const musLoad = mk => { const E = S.equip || {}, M = musSt(), kind = MUS_VEST.has(mk) && E.kg ? "vest" : MUS_DB.has(mk) && E.db ? "db" : null; if (!kind) return null;
  const max = kind === "vest" ? E.kg : E.db, w0 = (M.w || {})[mk]; return {kind, max, w:Math.min(max, w0 != null ? w0 : Math.min(max, MUS_W0[mk] || 0))}; };
const musBlock = (k0, kind, o) => { const Eq = S.equip || {}, k = k0, mk = k0 === "volSh" ? (Eq.db ? "volShD" : Eq.band ? "volSh" : "volShP") : k0 === "volArm" ? (Eq.db ? "volArmD" : Eq.band ? "volArm" : "volArmT") : k0;   /* haltères, sinon élastique, sinon poids du corps */
  const M = musSt(), d = MUS[mk], lv = Math.min(d.lv.length - 1, M.lv[mk] != null ? M.lv[mk] : musLv0(mk)), reps = o.deload ? d.r[0] : Math.max(d.r[0], Math.min(d.r[1], M.r[mk] || d.r[0])), b = drillBlock(k, false), E = Eq;
  b.name = d.lv[lv][0]; b.how = d.lv[lv][1] + " Arrête-toi quand tu pourrais encore en faire une ou deux."
    + (E.rings && k === "volPull" ? " Aux anneaux, c’est le même tirage : plus tu t’inclines, plus c’est dur." : "");
  b.sets = b.sets.slice(0, o.deload ? 2 : lv === 0 && !st("fd_push").done ? Math.max(2, b.sets.length - 1) : b.sets.length); b.mk = mk;   /* débutant : une série de moins */ b.sets.forEach(x => { x.reps = reps; });   
  if (mk === "volPush" && lv === 0) b.an = "m_ipu";   /* mains surélevées : son propre dessin */
  { const ld = musLoad(mk); if (ld) { b.w = ld.w; b.wk = ld.kind; b.wmax = ld.max; b.how += ld.kind === "vest" ? " Avec ton gilet lesté : règle la charge ci-dessous, elle montera quand " + d.r[1] + " répétitions passeront." : (MUS_VEST.has(mk) ? " Un haltère dans chaque main : " : " ") + "Règle la charge ci-dessous, par main."; } }
  if (M.h && M.h[mk] && M.h[mk].length) b.how += " La dernière fois : " + M.h[mk].join(", ") + ((M.hw || {})[mk] ? " à " + M.hw[mk] + " kg" : "") + ".";
  b.keep = true; b.mus = kind; return b; };
// le bloc du jour : jambes ou haut du corps, 2 fois par semaine chacun, jamais deux jours de suite pour le même.
// Le haut du corps se pose de préférence les jours de force (planche, montées) : l’effort est regroupé, les jours légers restent légers.
function muscuBlocks(o){ if ((!musOn() && !cardioOn()) || o.mins <= 15 || o.tired || comeback() || S.musOff === dayKey(nowS())) return [];
  const M = musSt(), today = dayKey(nowS()), yest = dayKey(nowS() - 864e5), past = M.log.filter(x => nowS() - x.t < 7 * 864e5 && dayKey(x.t) !== today);
  const due = k => (k === "cardio" ? cardioOn() : musOn()) && new Set(past.filter(x => x.k === k).map(x => dayKey(x.t))).size < 2 && !past.some(x => x.k === k && dayKey(x.t) === yest);
  const Z = o.PS.phase ? (o.PS.zones || [o.PS.zone]) : [], legsOk = !Z.some(z => ["jambe","dos"].includes(z)), upOk = !Z.some(z => ["poignet","epaule","coude","dos"].includes(z));
  const begun = (M.log.find(x => dayKey(x.t) === today) || {}).k;   /* déjà entamé aujourd’hui : on ne change pas en route */
  // le cardio prend la séance où ni les jambes ni le haut du corps ne sont dus (la cinquième de la semaine, en général)
  if (begun && (o.PS.phase || (begun === "up" && !upOk) || (begun !== "up" && !legsOk))) return [];   /* séance recomposée après une douleur : le bloc entamé ne revient pas */
  // le cardio a sa séance garantie : dès que trois blocs de musculation sont passés sans lui dans la semaine
  const cardioFirst = legsOk && due("cardio") && !past.some(x => x.k === "cardio") && new Set(past.filter(x => x.k !== "cardio").map(x => dayKey(x.t))).size >= 3;
  const kind = begun || (cardioFirst ? "cardio" : null) || (o.heavy ? (upOk && due("up") ? "up" : legsOk && due("legs") ? "legs" : null) : legsOk && due("legs") ? "legs" : upOk && due("up") ? "up" : null) || (legsOk && due("cardio") ? "cardio" : null);
  if (!kind) return []; if (kind === "cardio") return [cardioBlock(o, upOk)];
  const B = M.log.filter(x => x.k === kind && dayKey(x.t) !== today).length % 2;   /* deux séances qui alternent */
  return (kind === "legs" ? (B ? ["squat1","pontF","mollets"] : ["squatB","ischios","mollets"]) : [B && st("fd_dips").done ? "volDips" : "volPush", "volPull", B ? "volArm" : "volSh"].filter(k => k !== "volSh" || (S.equip || {}).band || st("fd_push").done).filter(k => !((o.push || o.bent) && (k === "volPush" || k === "volDips")))).map(k => musBlock(k, kind, o)); }   /* pompes ou dips déjà au programme des figures : pas de poussée en plus */   /* les pompes en V inversé attendent les pompes */
// la première série de musculation du jour s’inscrit au rythme de la semaine
const musLog = kind => { const M = musSt(), today = dayKey(nowS()); if (!M.log.some(x => dayKey(x.t) === today)) { M.log.push({t:nowS(), k:kind}); if (M.log.length > 60) M.log = M.log.slice(-60); } };
// après le ressenti : « juste bien » ajoute une répétition (puis un niveau en haut de la fourchette), « léger » passe au niveau suivant
let musCnt = null, musKg = null;   // répétitions et charge notées pour la série de musculation en cours
const cntOff = () => { const c = $("sdCnt"); if (c) c.remove(); };
function musProgress(kind){ const M = musSt(), today = dayKey(nowS()); delete M.say; if (M.up === today || !["easy","ok","hard"].includes(kind) || !(S.bday && S.bday.d === today)) return;
  const vals = wkGet(todayIdx()); let any = false;
  S.bday.blocks.forEach((b, bi) => { if (b.mus !== "cardio" || deloadWeek() || !b.sets.every((_, i) => vals[bi + "-" + i] > 0)) return; any = true; M.cn = (M.cn || 0) + 1;   /* « léger » : palier suivant ; « juste bien » : une séance sur deux */
    if (kind === "hard") { M.lv.cardio = Math.max(0, (M.lv.cardio || 0) - 1); return; }
    if (kind === "easy" || M.cn % 2 === 0) M.lv.cardio = Math.min(CARDIO.length - 1, (M.lv.cardio || 0) + 1); });
  S.bday.blocks.forEach((b, bi) => { const k = b.mk || b.dk; if (!b.mus || !MUS[k] || deloadWeek() || !b.sets.every((_, i) => vals[bi + "-" + i] > 0)) return; any = true;
    const got = b.sets.map((_, i) => vals[bi + "-" + i]), plan0 = b.sets[0].reps, short = got.some(v => v < plan0), far = got.reduce((x, y) => x + y, 0) / got.length <= plan0 - 3; (M.h || (M.h = {}))[k] = got; const ld = b.wk ? {kind:b.wk, max:b.wmax || 0, w:b.w || 0} : null, stepW = ld && ld.kind === "db" ? 1 : 2; (M.hw || (M.hw = {}))[k] = ld ? ld.w : 0;
    let kd = kind; if (short && kd !== "hard") { if (!far) { M.say = M.say || "Musculation : on garde ce dosage."; return; } kd = "hard"; }   /* séries pas toutes complètes : on ne monte pas ; loin du compte : on allège */
    const d = MUS[k], lv = M.lv[k] != null ? M.lv[k] : musLv0(k), r = M.r[k] || d.r[0], top = lv >= d.lv.length - 1; (M.p || (M.p = {}))[k] = r;
    if (kd === "hard") { if (r > d.r[0]) M.r[k] = Math.max(d.r[0], r - 2); else if (ld && ld.w > 0) (M.w || (M.w = {}))[k] = Math.max(0, ld.w - stepW); else if (lv > 0) { M.lv[k] = lv - 1; M.r[k] = d.r[0]; } M.say = "Musculation : on allège la prochaine fois."; return; }
    if (top && r >= d.r[1] && ld && ld.w < ld.max) { (M.w || (M.w = {}))[k] = Math.min(ld.max, ld.w + stepW); M.r[k] = d.r[0]; M.say = "Musculation : " + stepW + " kg de plus la prochaine fois, répétitions au bas de la fourchette."; return; }   /* le haut de la fourchette passe : on charge */   /* « intense » : deux répétitions de moins, puis le niveau en dessous */
    if (kd === "easy" ? !top : r >= d.r[1] && !top) { M.lv[k] = lv + 1; M.r[k] = d.r[0]; M.say = "Musculation : exercice plus dur la prochaine fois."; }
    else { M.r[k] = Math.min(d.r[1], Math.max(r + (kd === "easy" ? 2 : 1), Math.min(...got))); if (!M.say && M.r[k] > r) M.say = "Musculation : " + (M.r[k] - r > 1 ? (M.r[k] - r) + " répétitions" : "une répétition") + " de plus la prochaine fois."; } });   /* tu en as fait plus que prévu : on repart de là */
  if (any) M.up = today; }
function builtinBlocks(){
  // météo du corps : fatigué·e, séance courte et sans tentative à fond ; raide, de la mobilité en plus
  const mood = moodToday(), tired = mood === "fatigue";
  const deload = deloadWeek();
  const mins = S.mins || 30, PS = painState(), pain = PS.phase === 1, armPain = pain && (PS.zones || [PS.zone]).some(z => ["epaule","coude"].includes(z)), nMs = tired || mins <= 15 ? 1 : mins <= 30 ? 2 : mins < 90 ? 3 : 4, EX = ({planche:"pl", press:"pr", oahs:"oa"})[S.goal] || (S.ex && S.ex.on ? S.ex.prio : null);   // mode expert : 90 min et une discipline prioritaire
  const red = Math.min(tired ? 0.6 : 1, deload ? 0.6 : 1, PS.ease, comeback() ? 0.7 : 1), scale = deload ? 0.6 : Math.max(0.6, Math.min(1.5, mins / 30)) * red;   /* semaine légère : 60 % quel que soit le temps choisi */   // fatigue, décharge, douleur : on garde la réduction la plus forte, sans les cumuler
  // jour de récupération après 3 jours d’entraînement de suite

  // fin de cycle : la séance de test (une fois), puis mobilité jusqu’au bilan
  const wristRest = pain && (PS.zones || [PS.zone]).includes("poignet"), cautT = S.caution && Date.now() - S.caution < 36 * 3600e3;
  if (typeof cycTest === "function" && cycTest() && cycDay() < 28 && (S.cyc || {}).tested) return soupleDay(PS);   // test fait : mobilité jusqu’au bilan
  if (typeof cycTest === "function" && cycTest() && cycDay() < 28 && !cycTestHeld()) {
    const caut = S.caution && Date.now() - S.caution < 36 * 3600e3, figs = []; let nF = 0, nO = 0;
    cycFigs(S.cyc.start).forEach(id => { const m = MS[id]; if (!m || figs.length >= 4 || ["pl_fullNeg","pl_hsDown","pl_halfPress"].includes(id) || (/^pl_/.test(id) && m.type === "reps")) return;
      const f = FORCE(id), o = /^oa_/.test(id); if ((f || o) && (PS.phase === 1 || PS.phase === 2 || caut)) return; if (f && nF >= 2) return; if (o && nO >= 1) return; if (f) nF++; if (o) nO++; figs.push(id); });
    if (figs.length) {
      const blocks = figs.map(id => { const m = MS[id], b = cycBest(id, S.cyc.start, Date.now()) || st(id).best || nextStep(m) || m.target || 5, g = k => Math.max(1, Math.round(b * k));
        return {name:m.name + ", test", ms:id, kind:m.type === "reps" ? "reps" : "hold", test:true, note:"Deux montées en charge, puis une seule tentative au maximum, après un repos complet.",
          sets:[{goal:g(0.5), rest:90, auto:true}, {goal:g(0.75), rest:150, auto:true}, {goal:Math.max(b, nextStep(m) || b), rest:180, max:true}]}; });
      return [Object.assign(drillBlock("miseEnRoute", false), {keep:true}), drillBlock("poignets", false)].concat(blocks);
    } }
  // douleur au poignet : 48 h sans appui sur les mains, on travaille le reste
  // poignets au repos : la souplesse, et les jambes ou le cardio sans appui sur les mains prennent le relais
  if (pain && (PS.zones || [PS.zone]).includes("poignet")) return soupleDay(PS).concat(muscuBlocks({mins, tired, deload, PS, heavy:false, bent:false}));
  if (needRest() && !(S.bday && S.bday.d === dayKey(Date.now()))) return soupleDay(PS);
  if (frag("poignet") && handDays() >= 4 && !(S.bday && S.bday.d === dayKey(Date.now()))) { const PW = Object.assign({}, PS, {phase:1, zones:["poignet"]}); return soupleDay(PW).concat(muscuBlocks({mins, tired, deload, PS:PW, heavy:false, bent:false})); }   // poignets fragiles : 4 jours d’appui sur 7 au plus
  const open = goalOf().ms.filter(id=>!st(id).done && !msLocked(MS[id]) && !eqSkip(id) && !(armPain && (/^(oa_|pl_|pr_|ul_)/.test(id) || id === "in_hspu"))), fok = forceOk() && !armPain;   /* épaule ou coude : ni un bras, ni planche, ni montées pendant l’éviction */
  // choix du jour : l’équilibre (une habileté) et, les jours de force, une place réservée à la force
  // vérifications du jour : d’abord les figures dont aucune autre déclarée ne dépend (les réussir confirme leurs prérequis),
  // celles de l’objectif en premier, la planche seulement si son plafond de jours le permet
  const Q = (tired || deload || PS.phase ? [] : S.confirm || []).filter(id => MS[id] && (fok || !FORCE(id)) && !(/^pl_/.test(id) && plancheDays() >= (EX === "pl" && !profHeavy() ? 3 : 2))), gset = new Set(goalOf().ms),
    top = id => !Q.some(x => x !== id && reqsOf(x).has(id)), confIds = Q.slice().sort((a, b) => (SAFE.has(b) - SAFE.has(a)) || (top(b) - top(a)) || (gset.has(b) - gset.has(a)))   /* la sortie de secours se vérifie toujours en vrai, en premier */.slice(0, 2);
  const dn = Math.floor(Date.now() / 864e5), oaOk = onearmOk(), fConf = confIds.filter(id => FORCE(id)).length;   // une vérification de force compte dans le plafond de 2
  // rotation : la première figure ouverte de chaque discipline (équilibre, un bras, compression, planche, montées),
  // celle travaillée il y a le plus longtemps passe en premier — aucune discipline n’étouffe les autres
  // les fondations qui mènent à la planche (appui, pompes, dips) comptent comme de la planche : elles ont leur place chaque jour, pas derrière la roue
  const plPre = reqsOf("pl_lean"), disc = id => /^oa_/.test(id) ? "oa" : /^pl_/.test(id) || plPre.has(id) ? "pl" : /^pr_(lsit|stradL|pikeLift|stradLift|vsit|vsitC|extSup)$/.test(id) ? "comp" : /^pr_/.test(id) ? "pr" : /^ul_/.test(id) ? "ul" : "eq";
  const prYest = daysWhere((l, i) => !!i && PRSK(i)).has(ago(1));   // une montée technique, jamais deux jours de suite
  const cand = open.filter(id => !HEAVY(id) && (oaOk || !/^oa_/.test(id)) && !(PRSK(id) && prYest)), heads = [], seen = new Set();
  cand.forEach(id => { const d = disc(id); if (!seen.has(d)) { seen.add(d); heads.push(id); } });
  // retard d’une figure = jours depuis son dernier travail, rapportés à son rythme cible (équilibre et un bras 3 j, compression et force 4 j)
  const late = id => (Date.now() - (lastWorked(id) || Date.now() - 30 * 864e5)) / 864e5 / (disc(id) === "oa" ? 2.2 : disc(id) === "eq" || disc(id) === "pr" ? 3 : 4) * (EX && disc(id) === EX ? 2 : 1);   /* montées : un geste, travaillé jusqu’à 3 fois par semaine ; la discipline prioritaire passe devant */
  // les plus en retard d’abord, une figure par discipline ; une figure laissée plus de 10 jours passe d’office, même si sa discipline est déjà servie
  const byLate = cand.slice().sort((a, b) => late(b) - late(a)); let nonF = []; { const got = new Set();
    byLate.forEach(id => { const d = disc(id), over = (Date.now() - lastWorked(id)) / 864e5 > 10 && lastWorked(id) > 0; if (!got.has(d) || over) { got.add(d); nonF.push(id); } });
    nonF = nonF.concat(byLate.filter(id => !nonF.includes(id))); }
  // force : la planche passe en priorité 2 jours sur 3 ; sinon la figure de force travaillée le moins récemment
  const famLast = {}; Object.keys(MS).forEach(x => { if (HEAVY(x)) famLast[famF(x)] = Math.max(famLast[famF(x)] || 0, lastWorked(x) || 0); });
  const mnDays = (() => { const d = daysWhere((l, i) => !!i && famF(i) === "mn" && HEAVY(i)); return [1, 2, 3, 4, 5, 6].filter(k => d.has(ago(k))).length; })();   // manna : 2 jours sur 7 au plus (épaules en extension, coudes), 3 si c’est la priorité
  const F = open.filter(id => HEAVY(id) && !(famF(id) === "mn" && mnDays >= (EX === "pr" ? 3 : 2))).sort((a, b) => (famLast[famF(a)] || 0) - (famLast[famF(b)] || 0) || lastWorked(a) - lastWorked(b)),   /* la famille la plus en retard d’abord (manna, descentes, combo), puis la figure la plus en retard */ plF = F.filter(id => /^pl_/.test(id)), npF = F.filter(id => !/^pl_/.test(id)), plOk = plancheDays() < (EX === "pl" && !profHeavy() ? 3 : 2) && plF[0], plDue = plOk && plancheDays() < 2 && (Date.now() - (lastWorked(plF[0]) || 0)) / 864e5 >= 2, pickF = (plDue && plF[0]) || (plOk && (!npF.length || late(plF[0]) >= late(npF[0]) * 0.6) && plF[0]) || npF[0] || (plOk ? plF[0] : null);   /* la planche garde la priorité, sauf quand une autre figure de force a pris trop de retard */   /* planche 2 jours sur les 7, les montées le 3e */   // la planche 3 jours sur 7, le reste de la force ensuite
  let next;
  if (fok && pickF && !fConf && !tired) next = nMs === 1 ? (dn % 2 || !nonF.length ? [pickF] : [nonF[0]]) : nonF.slice(0, nMs - 1).concat([pickF]);
  else next = nonF.slice(0, nMs);
  // séance longue : une deuxième figure de force d’une autre famille, si elle attend depuis plus de 4 jours (2 par jour au plus)
  if (fok && pickF && !fConf && !tired && nMs >= 3 && next.includes(pickF)) { const f2 = F.find(id => id !== pickF && !/^pl_/.test(id) && famF(id) !== famF(pickF) && late(id) > 0.6); if (f2) next = [next[0], f2, pickF]; }
  if (next.length < nMs) next = next.concat((fok && !tired ? F : []).filter(id => !next.includes(id) && !(/^pl_/.test(id) && (confIds.some(c => /^pl_/.test(c)) || plancheDays() >= (EX === "pl" && !profHeavy() ? 3 : 2) || next.some(x => /^pl_/.test(x))))).slice(0, Math.max(0, 2 - fConf - next.filter(HEAVY).length))).slice(0, nMs);   // 2 figures de force par jour au plus
  // rien d’ouvert aujourd’hui (un bras au repos, pas de force) : séance de mobilité plutôt qu’une page vide
  if (!next.length && !confIds.length) return soupleDay(PS);
  // combo : un seul par jour, en tout début de séance (frais) ; ces jours-là, le travail sur un bras est écourté
  { const u = next.filter(id => /^ul_/.test(id)); if (u.length) next = [u[0]].concat(next.filter(id => !/^ul_/.test(id))); }
  const ulDay = next.some(id => /^ul_/.test(id));
  next.forEach(checkPlateau);
  const nDr = mins <= 15 ? 1 : mins <= 30 ? 2 : mins <= 45 ? 3 : 4;
  // fragilités déclarées au profil : un mot sur chaque figure concernée, ajouté aux autres consignes
  const fragNote = id => [frag("poignet") && /^(pl_|pr_|oa_|lo_|in_|b[12]_)/.test(id) ? "Poignets fragiles : sur parallettes, briques ou poings fermés." : "", frag("epaule") && /^(oa_|pr_(manna|mannaP|vsitH|extSup)|ul_)/.test(id) ? "Épaules fragiles : arrête au premier pincement à l’avant de l’épaule." : "",
    (frag("coude") || frag("biceps")) && /^(pl_|pr_(manna|mannaP|vsitH))/.test(id) ? "Coude ou biceps fragile : stop à la moindre gêne au pli du coude, et jamais deux jours de suite." : "",
    frag("hyper") && /^(pl_|pr_|oa_|lo_|ul_)/.test(id) ? "Hyperlaxe : bras droits mais pas en hyperextension, le coude reste actif." : ""].filter(Boolean).join(" ");
  const blocks0 = next.map(id=>{ const m = MS[id], pl = planFor(m).n, base = {name:m.name, how:(DETAILS[id] && DETAILS[id].how ? DETAILS[id].how.slice(0, 2).join(" ") : m.desc) + (eqLine(id) ? " " + eqLine(id) : PARA_ALT[id] && !(S.equip || {}).para ? " Sans parallettes : " + PARA_ALT[id] : ""), ms:id, yt:m.yt && m.yt[0] ? m.yt[0][0] : undefined};
    const ecc = ["pl_fullNeg","pl_hsDown","pl_halfPress"].includes(id), plR = /^pl_/.test(id) && m.type === "reps", sets = ecc ? 4 : plR ? Math.min(5, Math.max(3, Math.round(pl.sets * scale))) : Math.max(3, Math.round(pl.sets * scale)),   /* excentriques en full planche : 4 × 1, jamais plus */
      tries = ecc || pain || PS.phase === 2 || (PS.phase === 3 && (PS.zone === "coude" || PS.zone === "epaule") && FORCE(id)) || tired || deload || (S.caution && Date.now() - S.caution < 36 * 3600e3) ? 0 : plR ? Math.min(1, pl.tries || 0) : pl.tries || 0;
    if (pl.attempts) return Object.assign(base, {kind:"hold", note:pl.sides ? "Alterne gauche et droite à chaque essai, en commençant par ton côté faible : il a un essai de plus." : undefined,
      sets:Array.from({length:pl.sides ? Math.min(ulDay || next.some(HEAVY) ? 13 : (/^oa_(lift|oahs|oahsw|oahs10)$/.test(id) && !PS.phase ? 25 : 17), sets * 2 + 1) : Math.min(pl.sets, sets)}, ()=>({goal:pl.T, rest:pl.rest || 30, max:true}))});   /* nombre impair : le côté faible, qui commence, a un essai de plus */
    if (m.type === "check") return Object.assign(base, {kind:"reps", note:/^ul_/.test(id) ? "Une réussite par séance suffit : il en faut sur 3 séances, à 2 jours d’écart au moins, sur 10 jours au moins." : "Réussis-la 3 fois dans la séance, deux jours différents, pour la valider.", sets:Array.from({length:/^ul_/.test(id) ? 4 : /^pr_/.test(id) ? 6 : Math.max(5, Math.min(sets, 8))}, ()=>({reps:1, lab:"essai", rest:/^ul_/.test(id) ? 180 : /^pr_/.test(id) ? 120 : 45}))});   /* montées : 6 essais, repos complet */
    const pr = /^pl_/.test(id), short = pr && (m.target || 0) <= 20; // planche : bras tendus, on récupère complètement (moins long sur les tenues courtes)
    if (id === "pl_fullNeg") base.note = "Descente de 3 s au moins, sinon elle ne compte pas.";
    if (pl.sides) base.note = /^pl_/.test(id) ? "Alterne la jambe à chaque série (séries paires d’une jambe, impaires de l’autre) : les deux doivent tenir la cible." : "Alterne le côté à chaque série (séries paires d’un côté, impaires de l’autre) : les deux doivent tenir la cible.";
    return Object.assign(base, {kind:m.type, sets:((W, T) => /^pl_/.test(id) && m.type === "hold" ? T.concat(W) : W.concat(T))(Array.from({length:pl.sides ? (/^pl_/.test(id) ? sets * 2 : 2 * Math.ceil(sets / 2)) : sets}, ()=>({goal:pl.work, rest:restOf(m), auto:true})), Array.from({length:pl.sides ? tries * 2 : tries}, ()=>({goal:pl.tryT || pl.T, rest:pl.sides ? 90 : pr ? Math.min(240, plCap(m)) : 120, max:true})))}); });   // planche : les tentatives à la cible d’abord, à frais ; le volume ensuite
  const blocks = blocks0.map(b => { const wy = MS[b.ms] && planFor(MS[b.ms]).why; if (wy) b.why = wy; const fn = fragNote(b.ms); if (fn) b.note = (b.note ? b.note + " " : "") + fn;
    // poignet fragile : sur un bras, un seul poignet porte tout le poids ; un tiers de séries en moins (en nombre pair quand on alterne les côtés)
    if (frag("poignet") && /^oa_/.test(b.ms || "") && b.ms !== "oa_strad30") { const sided = /Alterne/.test(b.note || ""), w = b.sets.filter(x => !x.max), mx = b.sets.filter(x => x.max); let n = Math.max(sided ? 2 : 1, Math.ceil(w.length * 2 / 3)); if (sided && n % 2) n++;
      if (n < w.length) { b.sets = w.slice(0, n).concat(mx.slice(0, sided ? 2 : 1)); b.note = (b.note ? b.note + " " : "") + "Séries réduites d’un tiers : un seul poignet porte tout."; } }
    return b; });
  // figures validées au bilan sur simple déclaration : on vérifie la sortie de secours en pratique
  // figures déclarées au bilan : on vérifie en vrai (2 par séance au plus) ; tenues et répétitions sont mesurées
  const conf = confIds.map(id=>{ const m = MS[id], base = {name:m.name + ", vérification", how:"Déclarée à ton bilan : montre-la pour la confirmer. Si l’essai ne passe pas, elle repasse à travailler.", ms:id, confirm:true};
    return m.type === "check" ? Object.assign(base, {kind:"reps", sets:Array.from({length:3}, ()=>({reps:1, lab:"essai", rest:45}))})
      : Object.assign(base, {kind:m.type, sets:Array.from({length:2}, ()=>({goal:m.target, rest:m.type === "hold" ? 120 : 90, max:true}))}); });
  const lists = next.slice().sort((a, b) => (FORCE(b) ? 1 : 0) - (FORCE(a) ? 1 : 0)).map(id => drillsFor(MS[id]).filter(k => !(k === "oawall" && next.includes("oa_wall")))), dr = [];
  if (next.some(id => /^pl_/.test(id)) && (fok || !next.some(FORCE))) dr.push("biceps");   // le tendon du biceps se prépare dès qu’on travaille la planche
  for (let r = 0; r < 6; r++) lists.forEach(l => { const k0 = l[r], k = k0 && frag("hyper") ? ({pancake:"ecartAct", epaules:"epAct"})[k0] || k0 : k0; if (k && !dr.includes(k)) dr.push(k); });   // hyperlaxe : la version active
  // raide : les tenues passives viennent après le travail, jamais avant (les étirements longs à froid affaiblissent l’appui)
  const mob = frag("hyper") ? [] : mood === "raide" ? ["epaules","pike"].filter(k=>!dr.includes(k)).map(k=>drillBlock(k, pain)) : [];
  // Postures « Poignets » ou « Contrôle » aujourd’hui ou hier : les poignets ont déjà travaillé, préparation raccourcie
  const zw = S.zw || [], wristDone = [0, 1].some(k => { const x = new Date(); x.setDate(x.getDate() - k); return zw.includes(dayKey(x)); });
  // semaine légère : vraiment plus courte, un exercice d’accompagnement de moins, rien de lesté
  const drs = dr.filter(k => !((deload || PS.phase) && DRILLS[k].eq === "kg")).slice(0, tired ? 1 : deload ? Math.max(1, nDr - 1) : nDr);
  // préparation ciblée, juste après les poignets et jamais coupée : épaules en extension avant la manna, biceps et appui penché avant la planche
  const prepB = (k, n, v) => { const b = drillBlock(k, false); b.sets = b.sets.slice(0, n); if (v) b.sets.forEach(s => { if (s.dur) s.dur = v; }); b.keep = true; b.name += ", préparation"; return b; };
  const prep = frag("poignet") ? [prepB("ironWrist", 2)] : []; if (next.some(id => /^pr_(manna|vsitH|extSup)|^ul_c3|^ul_full/.test(id))) { const e = prepB("extEp", 2, frag("epaule") ? 20 : 0); if (frag("epaule")) e.how += " Épaules fragiles : mains sur un banc, amplitude réduite."; prep.push(e); }
  // but planche, encore sur ses bases (pompes, dips, appui) : un premier contact léger avec l’appui penché, pour que chaque séance touche à la planche
  if (!next.some(id => /^pl_/.test(id)) && goalOf().ms.includes("pl_lean") && !st("pl_lean").done && st("fd_pushInc").done && !pain && !tired && next.concat(confIds).some(id => plPre.has(id))) { const b = prepB("lean", 2, 10); b.name = DRILLS.lean.name + ", premier contact avec la planche"; prep.push(b); }
  const post = [];   // après les figures : le renforcement, pour que les tentatives se fassent à frais
  if (next.some(id => /^pl_/.test(id))) { prep.push(prepB("lean", 2, 15), prepB("biceps", 1));
    const more = drillBlock("biceps", false); more.sets = more.sets.slice(0, next.some(id => /^pl_(straddle|strNar|half|full)/.test(id)) ? 2 : 1); more.keep = true; more.tag = "bic"; post.push(more); }
  // force bras pliés, jamais coupée les jours de planche dès le tuck : pompes pseudo-planche (ou dips lestés) — c’est elle qui porte la planche
  if (next.some(id => /^pl_/.test(id) && !/^pl_(lean|ppp|protr|lean2|tuckP)$/.test(id))) { const k = (S.equip || {}).kg && st("fd_dips").done ? "dipsW" : "pseudo"; if (DRILLS[k]) { const b = drillBlock(k, false); b.sets = b.sets.slice(0, 3); b.keep = true; b.tag = "bent"; post.unshift(b); } }
  // antagonistes, les jours de force : tirage et, en alternance, rotateurs externes ou extenseurs du poignet (à l’élastique)
  const anta = next.some(FORCE) && !pain ? ((S.equip || {}).band ? ["tirage", dn % 2 ? "rotext" : "extpoig"] : ["rowTable"])   /* sans élastique : le tirage se fait sous une table */.map(k => { const b = drillBlock(k, mins <= 30); b.keep = true; return b; }) : [];
  // entretien : une figure validée laissée plus de 10 jours revient pour 2 essais à 70 % (l’équilibre droit, puis la plus récente de chaque discipline)
  const keepUp = []; if (!pain && !tired && !deload && PS.phase !== 2) { const pool = ["in_str60"].concat(["onearm","planche","press"].map(sid => SEC[sid].ms.filter(m => st(m.id).done && m.type === "hold" && !SIDED.has(m.id) && !m.alt).map(m => m.id).pop())).filter(id => id && st(id).done && !next.includes(id));
    const lastK = id => { const n = "pg:" + MS[id].name; for (let q = S.log.length - 1; q >= 0; q--) { const l = S.log[q]; if (l.id === id || l.id === n || l.id === n + ", entretien") return l.t; } return 0; };
    const id = pool.filter(id => !(S.confirm || []).includes(id) && Date.now() - lastK(id) > 10 * 864e5).sort((a, b) => lastK(a) - lastK(b))[0];
    if (id) { const m = MS[id]; keepUp.push({name:m.name + ", entretien", kind:"hold", how:"Figure acquise : deux essais calmes pour l’entretenir. " + m.desc, keep:true, sets:Array.from({length:2}, () => ({dur:Math.max(3, Math.round(m.target * 0.7)), rest:60}))}); } }
  // la musculation du jour se décide avant de remplir le temps : un jour « haut du corps », son tirage en séries longues remplace le tirage d’appoint
  const musB = muscuBlocks({mins, tired, deload, PS, heavy:next.some(FORCE), bent:post.some(b => b.tag === "bent"), push:next.concat(confIds).some(id => /^fd_(push|pushInc|dips|dipsB)$/.test(id))}), antaK = musB.length && musB[0].mus === "up" ? anta.filter(b => !["tirage","rowTable"].includes(b.dk)) : anta;
  const BAD = armPain ? new Set(["lean","pseudo","dipsW","pushW","bandpl","oawall","oashrug","appuiArr","extEp","protrac","biceps"]) : new Set();
  return fitTime([Object.assign(drillBlock("miseEnRoute", false), {keep:true}), drillBlock("poignets", (pain || wristDone) && !frag("poignet"))].concat(prep, keepUp, conf, blocks, post.filter(b => !BAD.has(b.dk)), drs.filter(k => !BAD.has(k) && !prep.some(p => p.dk === k) && !post.some(p => p.dk === k)).map(k=>drillBlock(k, pain || deload)), antaK.map(b => Object.assign(b, {tag:"anta"})), mob, [romActive(next, PS)].filter(Boolean)), deload ? Math.max(10, Math.round(mins * 0.6)) : mins)
    .concat(musB);   /* la musculation s’ajoute après, hors du temps réglé : elle ne prend rien aux figures */
}
const PGROUPS = [
  ["Parcours", id => id === "equilibre"],
  ["Full planche", id => id === "planche-domination"],
  ["Autres programmes de planche", id => /^planche-/.test(id)],
  ["Souplesse", id => /^etirements/.test(id)],
  ["Secondaire, Équilibre en force", id => id === "quest-for-the-press"],
  ["Autres", id => true],
];
const allP = () => Object.assign({equilibre:builtin()}, PS);   // la séance vers tes figures, et tes programmes personnels s’il y en a
// Un programme s’ouvre quand le parcours y mène : on ne propose pas la planche à quelqu’un qui apprend à monter au mur.
// Renvoie null si le programme est accessible, sinon ce qu’il faut valider d’abord.
const needMs = ids => { const miss = ids.filter(id=>!st(id).done); return miss.length ? miss.map(id=>MS[id].name + (MS[id].target ? " " + goalTxt(MS[id]) : "")).join(" + ") : null; };
// les figures à valider avant qu’un programme s’ouvre
const progReq = id => id === "planche-domination" || id === "planche-master-n1" ? MS.pl_lean.req : id === "quest-for-the-press" ? MS.pr_straddle.req : id === "planche-master-n2" ? ["pl_tuck"] : id === "planche-master-n3" || id === "planche-routine" ? ["pl_adv"] : [];
function progLock(id){
  if (id === "equilibre" || id === "detente" || id === "etirements-debutant") return null;
  if (id === "etirements-avance") return cnt().stretch >= 10 || ROM.filter(r => romLv(r.id) >= 2).length >= 2 ? null : "10 séances d’étirements (" + cnt().stretch + " faites), ou deux repères de souplesse au palier 3";
  if (id === "planche-domination" || id === "planche-master-n1") return needMs(MS.pl_lean.req);
  if (id === "quest-for-the-press") return needMs(MS.pr_straddle.req);
  if (id === "planche-master-n2") return needMs(["pl_tuck"]);
  if (id === "planche-master-n3" || id === "planche-routine") return needMs(["pl_adv"]);
  return null;
}
// Dans Planche Domination, chaque étape s’ouvre quand la figure de l’étape précédente est validée.
const PD_STEPS = ["pl_lean","pl_tuck","pl_adv","pl_adv","pl_1leg","pl_straddle"];   // figure à valider pour ouvrir l’étape suivante du programme
const stepLock = (pid, i) => pid === "planche-domination" && i > 0 ? needMs([PD_STEPS[i - 1]]) : null;
const pickP = () => { const all = allP(); P = all[pg().cur]; if (!P) P = all.equilibre; else if (progLock(P.id)) { P = all.equilibre; pg().cur = "equilibre"; }
  const s = pp(); while (s.step > 0 && stepLock(P.id, s.step)) s.step--; };
const pp = () => pg().by[P.id] || (pg().by[P.id] = {step:0});
const pStep = () => P.steps[Math.min(pp().step, P.steps.length - 1)];
const wkKey = di => { const d = new Date(nowS()); d.setDate(d.getDate() - todayIdx()); return dayKey(d) + "|" + P.id + "|" + pp().step + "|" + DAYK[di]; };
const wkGet = di => pg().wk[wkKey(di)] || {};
const pDay = di => {
  const stp = pStep(), d = stp.days[DAYK[di]] || {type:"rest", blocks:[]};
  if (!d.routine) return Object.assign({blocks:[]}, d);
  const R = (P.routines || {})[d.routine] || {blocks:[]};
  return {type:d.type, name:R.name, equip:R.equip, blocks:R.blocks || [], scale:stp.scale || 1, routine:true, circuit:R.circuit, tips:R.tips, drive:R.drive, info:R.info};
};
const unit = b => b.kind === "hold" ? " s" : " rép.";
const fixed = s => s.dur != null || s.reps != null;
const sDur = (s, sc) => Math.max(5, Math.round(s.dur * (sc || 1)));
const sRun = (s, sc) => s.durMax ? Math.max(5, Math.round(s.durMax * (sc || 1))) : sDur(s, sc);
const fixTxt = (b, s, sc) => s.lab ? s.lab : (s.dur != null ? (s.durMax ? sDur(s, sc) + " à " + sRun(s, sc) + " s" : durTxt(sDur(s, sc))) : s.reps + (s.repsMax ? " à " + s.repsMax : "") + " rép.") + (s.sides ? " par côté" : "");
// « 45 s », « 5 min », « 1 min 30 »
const durTxt = n => n < 60 ? n + " s" : Math.floor(n/60) + " min" + (n % 60 ? " " + (n % 60) : "");
const restTxt = s => !s.rest ? "libre" : s.rest % 60 ? s.rest + (s.restMax ? " à " + s.restMax : "") + " s" : (s.rest/60) + (s.restMax ? " à " + (s.restMax/60) : "") + " min";
const pTarget = (b, s) => { if (s.goal) return s.goal; const best = pg().best[b.name]; return best ? Math.max(1, Math.round(best * (s.pct || 100) / 100)) : 0; };
const extLink = (href, txt) => { const a = el("a","lk",txt); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };
const ytLink = (id, txt) => extLink("https://www.youtube.com/watch?v=" + id, txt);
const drv = id => "https://drive.google.com/file/d/" + id + "/view";
const vidLink = b => b.yt ? ytLink(b.yt, "Vidéo") : b.url ? extLink(b.url, "Vidéo") : b.drive ? extLink("https://drive.google.com/file/d/" + b.drive + "/view", "Vidéo") : null;

// Programmes chiffrés publiés avec l’app
const normPass = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function decProg(o, pass){
  const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({name:"PBKDF2", salt:b(o.salt), iterations:o.iter, hash:"SHA-256"}, km, {name:"AES-GCM", length:256}, false, ["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM", iv:b(o.iv)}, key, b(o.ct))));
}
// Renvoie "ok", "code" (phrase refusée) ou "net" (pas de réseau / rien de publié).
async function loadRemote(pass){
  let idx; try { const r = await fetch("programs/index.json", {cache:"no-cache"}); if (!r.ok) throw 0; idx = await r.json(); } catch(e){ return "net"; }
  let changed = false;
  for (const e of idx){
    if (PS[e.id] && PS[e.id]._v === e.v) continue;
    let o; try { const r = await fetch(e.file, {cache:"no-cache"}); if (!r.ok) throw 0; o = await r.json(); } catch(err){ return "net"; }
    let d; try { d = await decProg(o, pass); } catch(err){ return "code"; }
    if (d && d.format === "hs-program/1" && Array.isArray(d.steps)) { d._v = e.v; PS[d.id] = d; changed = true; }
  }
  if (changed) savePS();
  try { localStorage.setItem(PPASS, pass); } catch(e){}
  return "ok";
}

// Lexique : vocabulaire général de la gymnastique au poids du corps, pour lire les noms d’exercices.
const LEX = [
  ["Planche","Figure où le corps tient à l’horizontale, uniquement sur les mains, bras tendus. Ne pas confondre avec « plank », le gainage."],
  ["Plank","Gainage : position de pompe (bras tendus) ou sur les avant-bras, corps aligné, tenue sans bouger."],
  ["Lean (planche lean, plank lean)","Position de pompe où l’on avance les épaules loin devant les mains. Plus on avance, plus c’est dur : première étape vers la planche."],
  ["Tuck","Groupé : genoux repliés contre la poitrine. C’est la planche la plus facile, parce que le corps est ramassé près des mains."],
  ["Advanced tuck","Groupé dos plat : les hanches montent à hauteur des épaules, les genoux s’éloignent de la poitrine."],
  ["Straddle","Jambes tendues et écartées. Écarter rapproche le poids des mains, donc allège la figure."],
  ["Pike","Hanches fléchies, jambes tendues : le corps forme un V."],
  ["Full","La figure complète : jambes tendues et serrées."],
  ["Hold, static hold, iso","Maintien : on tient la position sans bouger, pendant un temps donné."],
  ["Push up","Pompe. « Pseudo », « lean » ou « planche » push up : pompe avec les épaules en avant des mains."],
  ["Press","Mouvement fait bras tendus, où ce sont les épaules qui travaillent : avancer, monter le bassin, ou monter en équilibre."],
  ["Negative","La phase de descente seule, faite lentement."],
  ["Scapula, protraction, rétraction","Les omoplates. Protraction : on les écarte en arrondissant le haut du dos, comme pour repousser le sol. Rétraction : on les rapproche. En planche, on reste en protraction."],
  ["Hollow body","Position « en cuillère » : dos légèrement rond, abdos serrés, bassin basculé. La base du gainage en gymnastique."],
  ["L-sit","Équerre : en appui sur les mains, jambes tendues à l’horizontale devant soi."],
  ["Handstand","Équilibre sur les mains."],
  ["Headstand","Équilibre sur la tête, en appui sur la tête et les mains ou les avant-bras."],
  ["Straddle press, pike press, tuck press","Montées en force vers l’équilibre, sans élan : jambes écartées (la plus accessible), jambes tendues serrées (la plus dure), ou genoux groupés."],
  ["Float, hover","Flotter : les pieds quittent le sol sans élan, portés par les épaules et les abdos. Hover : tenir ce flottement."],
  ["Toe taps","En appui sur les mains, bassin haut : décoller les pieds puis reposer seulement les orteils, par petites touches."],
  ["Crane, crow","Posture de la grue ou du corbeau : mains au sol, genoux posés sur l’arrière des bras, pieds décollés. Bras tendus (crane) ou fléchis (crow)."],
  ["Drill","Exercice éducatif : un geste simplifié qui prépare la figure."],
  ["Core","La sangle abdominale : abdos, lombaires et muscles profonds du tronc."],
  ["Block, props","Brique de yoga ; plus largement, les accessoires (chaise, briques, mur)."],
  ["Elastic band, banded","Élastique passé autour des hanches ou sous les pieds, accroché en hauteur : il porte une partie du poids et rend la figure accessible."],
  ["Parallettes","Petites barres parallèles posées au sol : poignets droits, moins de contrainte."],
  ["Try-out","Tentative : on essaie la figure visée, même si on ne la tient que quelques secondes."],
  ["80 % / 100 %","Intensité de la série par rapport à ton maximum sur l’exercice. 100 % : tu vas à ton record. 80 % : tu t’arrêtes avant."],
  ["Circuit, tour (cycle)","Les exercices s’enchaînent sans pause ; on se repose seulement à la fin du tour, puis on recommence."],
  ["Grease the groove","« Graisser le sillon » : beaucoup de petites séries faciles réparties dans la journée, jamais jusqu’à l’épuisement, pour ancrer le geste."],
  ["TUT (time under tension)","Temps sous tension : on ralentit chaque phase du mouvement selon un tempo donné."],
  ["ROM (range of motion)","Amplitude : faire le mouvement en entier."],
  ["PNF","Technique d’étirement : contracter le muscle étiré 10 s, relâcher 5 s, puis aller un peu plus loin."],
];
function renderSess(){
  pickP();
  const box = $("sess"); box.textContent = "";
  { // en-tête repliable : la séance du jour en une ligne
    const tg = $("sessToggle"), open = !!S.sessOpen, d0 = pDay(todayIdx()), tot = d0.blocks.reduce((n,b)=>n + b.sets.length, 0), dn = Object.keys(wkGet(todayIdx())).length;
    tg.textContent = ""; const g = el("span","grow");
    g.append(el("div","t", "Détail de la séance"));
    tg.append(g, icon("chev","chev")); tg.setAttribute("aria-expanded", open); box.hidden = !open;
    tg.onclick = () => { S.sessOpen = !S.sessOpen; save(); renderSess(); };
  }
  const head = el("div","block"); head.style.border = "0"; box.append(head);
  const passForm = () => { const w = el("div");
    w.append(el("div","mut","Facultatif. Si tu as des programmes personnels protégés par une phrase d’accès, saisis-la ici : ils seront téléchargés et gardés sur ce téléphone. Sinon, ignore ce cadre : l’appli compose tes séances elle-même."));
    const f = el("form"), inp = el("input"), msg = el("div","mut"), b = el("button","btn","Charger mes programmes"); inp.placeholder = "Ta phrase d’accès";
    inp.type = "text"; inp.autocapitalize = "none"; inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("aria-label","Phrase d’accès aux programmes"); inp.className = "pass";
    b.type = "submit"; msg.style.marginTop = "10px";
    f.onsubmit = async e => { e.preventDefault(); const pass = normPass(inp.value); if (!pass) { msg.textContent = "Écris d’abord ta phrase d’accès. Sans phrase, l’appli compose tes séances elle-même : rien ne manque."; inp.focus(); return; }
      b.disabled = true; msg.textContent = "Chargement…";
      const r = await loadRemote(pass); b.disabled = false;
      if (r === "ok" && Object.keys(PS).length) { save(); render(); }
      else msg.textContent = r === "code" ? "Phrase incorrecte." : "Impossible de joindre les programmes. Vérifie ta connexion et réessaie."; };
    f.append(inp, b, msg); w.append(f); return w; };
  const step = pStep(), all = allP(), left = new Set(Object.keys(all));
  head.append(el("div","lab","Programme" + (P.author ? ", " + P.author : "")));
  const ps = el("select"); ps.setAttribute("aria-label","Programme"); ps.className = "big";
  PGROUPS.forEach(([label, test])=>{ const ids = [...left].filter(test); if (!ids.length) return;
    const og = document.createElement("optgroup"); og.label = label;
    ids.forEach(id=>{ left.delete(id); const lock = progLock(id), o = new Option(all[id].name + (lock ? ", verrouillé" : ""), id); o.disabled = !!lock; og.append(o); }); ps.append(og); });
  ps.value = P.id;
  ps.onchange = () => { pg().cur = ps.value; save(); render(); };
  head.append(ps);
  const sel = el("select"); sel.setAttribute("aria-label","Étape du programme"); sel.hidden = P.steps.length < 2;   /* une seule étape : rien à choisir */
  P.steps.forEach((s,i)=>{ const lock = stepLock(P.id, i), o = new Option(s.name + (lock ? ", verrouillée" : s.goals && s.goals.length ? ", " + s.goals[0].name + " " + s.goals[0].target : s.scale && s.scale < 1 ? ", semaine allégée" : ""), i); o.disabled = !!lock; sel.add(o); });
  sel.value = Math.min(pp().step, P.steps.length - 1);
  sel.onchange = () => { pp().step = +sel.value; save(); render(); };
  head.append(sel);
  if (step.goals && step.goals.length) { const g = el("div","mut","Pour passer à l’étape suivante : " + step.goals.map(g=>g.name + " " + g.target).join(", ")); g.style.marginTop = "10px"; head.append(g); }

  const wk = el("div","wk");
  DAYK.forEach((k,i)=>{
    const d = pDay(i), tot = d.blocks.reduce((n,b)=>n + b.sets.length, 0), dn = Object.keys(wkGet(i)).length;
    const b = el("button", (tot ? "tr" : "") + (i === todayIdx() ? " today" : "") + (i === selDay ? " on" : ""));
    b.setAttribute("aria-label", DAYN[i]); b.setAttribute("aria-pressed", i === selDay);
    b.append(el("b",null,DAYL[i]), el("small",null, !tot ? "" : dn >= tot ? "fait" : dn ? dn + "/" + tot : "·"));
    b.onclick = () => { selDay = i; renderSess(); };
    wk.append(b);
  });
  head.append(wk);

  const day = pDay(selDay), vals = wkGet(selDay);
  const dh = el("div","blk"); dh.style.borderTop = "0"; dh.style.paddingTop = "4px";
  dh.append(el("h2",null,DAYN[selDay] + (selDay === todayIdx() ? ", aujourd’hui" : "")));
  if (P.builtin && selDay !== todayIdx() && !Object.keys(vals).length) { // les autres jours se composent le jour même : on montre le rythme de la semaine, pas une copie d’aujourd’hui
    const open = goalOf().ms.filter(id => !st(id).done && !msLocked(MS[id]) && !eqSkip(id)), lab = id => MS[id].sec === "onearm" ? "Un bras" : /^pl_/.test(id) ? "Planche" : famF(id) === "mn" ? "Manna" : /^pr_/.test(id) ? "Montées et équerres" : /^ul_/.test(id) ? "Combo" : /^fd_/.test(id) ? "Bases (force, gainage)" : "Équilibre", seen = {};
    open.forEach(id => { const l = lab(id), d = planFor(MS[id]).days || 0, q = seen[l] || (seen[l] = [d, d]); q[0] = Math.min(q[0], d); q[1] = Math.max(q[1], d); });   /* selon la figure : une fourchette */
    dh.append(el("p","mut","Cette séance se composera ce jour-là, selon ce que tu auras fait avant et ta forme du moment."), el("div","lab","Ton rythme de la semaine"));
    if (musOn()) { seen["Musculation, jambes"] = [2, 2]; seen["Musculation, haut du corps"] = [2, 2]; }
    if (cardioOn()) seen["Cardio"] = [1, 2];
    const musList = []; if (musOn() || cardioOn()) { const o0 = {deload:false, bent:false, push:false}, nm = ks => ks.map(k => musBlock(k, "x", o0)).map(b => b.name + " " + b.sets.length + " × " + b.sets[0].reps).join(", ");
      if (musOn()) musList.push(["Jambes", nm(["squatB","ischios","mollets"]) + " ; ou " + nm(["squat1","pontF","mollets"])], ["Haut du corps", nm(["volPush","volPull","volSh"]) + " ; ou " + nm([st("fd_dips").done ? "volDips" : "volPush","volPull","volArm"])]);
      if (cardioOn()) { const c = cardioBlock(o0, true); musList.push(["Cardio", c.name]); } }
    Object.entries(seen).forEach(([l, d]) => { const r = el("div","cyrec"); r.append(el("span",null,l), el("b",null, d[1] ? (d[0] && d[0] !== d[1] ? d[0] + " à " + d[1] + " séances" : d[1] > 1 ? d[1] + " séances" : "1 séance") : "selon la forme")); dh.append(r); });
    if (musList.length) { dh.append(el("div","lab","En plus, en fin de séance")); musList.forEach(([t, x]) => { const q = el("p","mut"); q.append(el("b",null, t + " : "), x + "."); dh.append(q); }); }
    box.append(dh); return; }
  const info = !day.blocks.length ? (day.type === "rest" && !P.routines ? "Récupération active : mobilité, étirements, marche. Pas de travail de force." : day.type === "rest" ? "Jour de repos dans ce programme." : "Rien de prévu ce jour-là dans ce programme.")
    : day.circuit ? day.name + ". Circuit : " + day.circuit.rounds + " tours, les exercices s’enchaînent, repos " + restTxt(day.circuit) + " entre les tours."
    : day.routine ? day.name + (day.scale < 1 ? ", durées réduites cette semaine" : "") + ". Touche un exercice pour le lancer ; la suite s’enchaîne toute seule." + (day.equip ? " Matériel : " + day.equip : "")
    : day.type === "gtg" ? "Séries réparties sur la journée, sans aller à l’épuisement."
    : "Touche une série pour lancer le chrono. Le repos démarre tout seul après chaque série.";
  const ih = el("div","mut",info); ih.style.marginTop = "6px"; dh.append(ih);
  if (day.blocks.length && (day.info || step.info)) { const x = el("div","mut",day.info || step.info); x.style.marginTop = "6px"; dh.append(x); }
  if (day.blocks.length && day.drive) dh.append(extLink("https://drive.google.com/file/d/" + day.drive + "/view", "Vidéo de la séance"));
  if (day.blocks.length && day.tips && day.tips.length) { const det = el("details"); det.append(el("summary",null,"Rappels du programme")); const ul = el("ul"); ul.style.cssText = "margin:0;padding-left:18px;font-size:14px;color:var(--mut)"; day.tips.forEach(t=>ul.append(el("li",null,t))); det.append(ul); dh.append(det); }
  box.append(dh);
  day.blocks.forEach((b,bi)=>{
    const c = el("div","blk"), h = el("div","blk-h"), t = el("span","grow"), fx = fixed(b.sets[0]);
    t.append(el("div","t",b.name));
    const best = pg().best[b.name];
    const one = fx && b.sets.length === 1;
    t.append(el("div","mut", one ? [b.pnf ? "PNF" : "", b.muscles].filter(Boolean).join(", ")
      : fx ? b.sets.length + (day.circuit ? " tours, " : " séries, ") + fixTxt(b, b.sets[0], day.scale)
      : b.sets.length + (b.sets.length > 1 ? " séries" : " série") + (b.sets[0].rest ? ", repos " + restTxt(b.sets[0]) : "") + (best ? ", record " + num(best) + unit(b) : "")));
    if (b.how) t.append(el("div","how",b.how));
    if (b.why) t.append(el("div","why", b.why));   // la micro-intelligence explique sa charge, en une ligne
    if (b.fr && b.fr !== b.name) t.append(el("div","orig","En français : " + b.fr));
    if (b.terms && b.terms.length) { const det = el("details"); det.append(el("summary",null,"Les termes de ce cours, " + b.terms.length));
      const dl = el("dl","lex"); b.terms.forEach(([k,v])=>dl.append(el("dt",null,k), el("dd",null,v))); det.append(dl); t.append(det); }
    h.append(t); const vl = vidLink(b); if (vl) h.append(vl); c.append(h);
    const row = el("div","sets" + (one ? " one" : ""));
    b.sets.forEach((s,si)=>{
      const v = vals[bi + "-" + si], tg = pTarget(b,s);
      const x = el("button","set" + (v != null ? " dn" : ""));
      if (fx && !one) { x.setAttribute("aria-label", b.name + ", " + (si+1) + " sur " + b.sets.length); x.append(el("span","p", (si+1) + "/" + b.sets.length), el("span","v", v === -1 ? "passé" : v != null ? "fait" : s.lab ? s.lab : s.dur != null ? sDur(s, day.scale) + " s" : "× " + s.reps)); }
      else if (fx) { x.setAttribute("aria-label", b.name); x.append(el("span","v", v === -1 ? "Passé" : v != null ? (s.lab ? "Fait" : "Fait, " + fixTxt(b,s,day.scale)) : fixTxt(b,s,day.scale))); }
      else { x.setAttribute("aria-label","Série " + (si+1) + " sur " + b.sets.length);
        x.append(el("span","p", (si+1) + "/" + b.sets.length + (s.pct ? ", " + s.pct + " %" : "")), el("span","v", v === -1 ? "passé" : v != null ? num(v) + unit(b) : tg ? tg + unit(b) : "max")); }
      x.onclick = () => openSet(bi, si);
      row.append(x);
    });
    c.append(row); box.append(c);
  });
  const foot = el("div","blk");
  if (P.links && P.links.length) { const l = el("div"); l.style.cssText = "display:flex;flex-wrap:wrap;gap:4px 18px;margin-bottom:8px"; P.links.forEach(k=>l.append(k.url ? extLink(k.url, k.name) : k.drive ? extLink(drv(k.drive), k.name) : ytLink(k.yt, k.name))); foot.append(l); }
  const lx = el("details"); lx.append(el("summary",null,"Lexique : les termes des programmes"));
  const dl = el("dl","lex"); LEX.forEach(([k,v])=>dl.append(el("dt",null,k), el("dd",null,v))); lx.append(dl); foot.append(lx);
  if (!Object.keys(PS).length) foot.append(passForm());
  const fb = el("div","btns"), bi = el("button","btn line","Importer un fichier"), br = el("button","btn warn","Retirer");
  bi.onclick = () => $("pgFile").click();
  br.onclick = () => { if (confirm("Retirer « " + P.name + " » de cet appareil ? Tes records sont conservés.")) {
    if (P._v) { try { localStorage.removeItem(PPASS); } catch(e){} }
    delete PS[P.id]; savePS(); pg().cur = null; renderSess(); } };
  fb.append(bi); if (!P.builtin) fb.append(br); foot.append(fb); box.append(foot);
}
$("pgFile").onchange = async e => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!d || d.format !== "hs-program/1" || !d.id || !Array.isArray(d.steps) || !d.steps.length) throw 0;
    PS[d.id] = d; savePS(); pg().cur = d.id; save(); render();
  } catch(err){ alert("Fichier illisible : choisis le fichier de programme (.json) tel qu’il t’a été fourni."); }
};
{ let sp = null; try { sp = localStorage.getItem(PPASS); } catch(e){}
  if (sp) loadRemote(sp).then(r => { if (r === "ok") render(); }); }

// Série en cours : chrono (maintien) ou saisie (répétitions), puis repos automatique.
// Étirement à durée imposée : compte à rebours, changement de côté, puis enchaînement sur le suivant.
let sd = null, sdTimer = null, sdTick = null, sdWake = null, AUTO = false, sessRes = {};
// Fin de séance : la charge de chaque figure s’ajuste aux séries réussies ou ratées, puis à ton ressenti.
function endSession(){
  const ad = S.adapt || (S.adapt = {}), ids = Object.keys(sessRes);
  { const d0 = new Date(); d0.setHours(0, 0, 0, 0); const rs = ids.map(id => { const c = capEst(id, d0.getTime()), L = logsOf(id).filter(l => l.t >= d0.getTime()); if (!c || !c.v || !L.length) return null;
      const T = L.filter(l => !(l.g && !l.mx && l.v >= l.g * 0.95)); return T.length ? Math.max(...T.map(l => l.v)) / c.v : null;   /* la forme se lit sur les vraies limites (tentatives, séries ratées) ; la réserve a son propre signal */ }).filter(r => r != null);   /* seules les vraies mesures (tentatives, séries ratées) disent la forme : une série arrêtée à sa cible ne dit rien */
    const tot = ids.reduce((n, id) => n + sessRes[id].ok + sessRes[id].miss, 0), mi = ids.reduce((n, id) => n + sessRes[id].miss, 0),
      RR = S.log.filter(l => l.t >= d0.getTime() && l.rir != null).map(l => l.rir), res = RR.length ? Math.round(RR.reduce((a, b) => a + b, 0) / RR.length * 100) / 100 : undefined;   /* réserve moyenne du jour */
    if (rs.length || tot) { const pf = S.perf || (S.perf = []); if (pf.length && dayKey(pf[pf.length - 1].t) === dayKey(Date.now())) pf.pop(); pf.push({t:Date.now(), r:rs.length ? Math.round(rs.reduce((a, b) => a + b, 0) / rs.length * 100) / 100 : 1, miss:tot ? Math.round(mi / tot * 100) / 100 : 0, res}); if (S.perf.length > 60) S.perf = S.perf.slice(-60); } }
  const light = deloadWeek() || moodToday() === "fatigue" || painRecent();
  ids.forEach(id=>{ const r = sessRes[id], tot = r.ok + r.miss; if (!tot) return; const f0 = ad[id] || 1, up = !light && !lightWeek(id);   // jours allégés : on ne monte pas
    ad[id] = Math.round(Math.max(0.6, Math.min(1.35, r.miss / tot <= 0.25 ? (up ? f0 * (profHeavy() ? 1.03 : 1.05) : f0) : r.miss / tot >= 0.5 ? f0 * 0.92 : f0)) * 100) / 100; });
  { const z0 = P && P.zen ? ZEN[pp().step] : null, dd0 = P && P.builtin && typeof pDay === "function" ? pDay(todayIdx()) : null;   // souplesse douce : on la compte
    if ((z0 && z0.id === "souple") || (dd0 && dd0.blocks && /souplesse douce/.test((dd0.blocks[0] || {}).name || ""))) { (S.soft || (S.soft = [])).push(Date.now()); if (S.soft.length > 60) S.soft = S.soft.slice(-60);
      const SPL = [DRILLS.ecartF.name, DRILLS.ecartAP.name, DRILLS.demiEcart.name], bl = z0 ? zTier(z0).blocks : dd0.blocks; if (bl.some(b => SPL.includes(b.name))) S.lastSplit = dayKey(Date.now()); } }   // grands écarts faits aujourd’hui : pas demain
  if (P && P.zen) { save(); render(); const z = ZEN[pp().step]; if (z && z.free) { zenRate("ok"); return; } $("zfDlg").showModal(); say("Séance terminée. Et la forme ?", true); return; }
  { const dd = (typeof pDay === "function" && P) ? pDay(todayIdx()) : null; if (dd && dd.blocks && dd.blocks.some(b => b.test && sessRes[b.ms]) && S.cyc) { S.cyc.tested = dayKey(Date.now()); toast("Test fait : le bilan t’attend à la fin du cycle."); } }   // le test compte une seule fois
  save(); $("fbIds").value = ids.join(","); $("fbDlg").showModal(); $("fbDlg").focus(); say("Séance terminée. Comment tu te sens ?", true);
}
function feedback(kind){ if (window._lateToast) { const lt = window._lateToast; window._lateToast = null; if (kind !== "pain") setTimeout(() => toast(lt), 2600); }   // les badges gagnés pendant la séance
  const ad = S.adapt || (S.adapt = {}), ids = $("fbIds").value.split(",").filter(Boolean), mult = {easy:1.04, ok:1, hard:0.9, pain:1}[kind];   // la hausse vient surtout des séries réussies ; « facile » ajoute un petit cran, « dur » freine
  ids.forEach(id=>{ ad[id] = Math.round(Math.max(0.6, Math.min(1.35, (ad[id] || 1) * mult)) * 100) / 100; });
  musProgress(kind); (S.fb || (S.fb = [])).push({t:Date.now(), k:kind}); if (kind !== "pain") S.endDay = dayKey(nowS());   /* la séance du jour est close, même arrêtée en route */ if (S.fb.length > 200) S.fb = S.fb.slice(-200);
  if (kind === "pain") { const z = S.painZone || "autre", L = painLog(); S.pain = Date.now();
    // une même douleur signalée deux fois dans la journée (bouton « Ça fait mal », puis le ressenti de fin) ne compte qu’une fois
    if (!L.some(p => p.zone === z && S.pain - p.t < 6 * 3600e3)) { L.push({t:S.pain, zone:z}); if (S.painLog.length > 50) S.painLog.shift(); }
    // la séance du jour se recompose sans la zone douloureuse : ce qui était fait reste dans l’historique, mis de côté
    if (S.bday && S.bday.d === dayKey(nowS()) && P && P.builtin) { const k = wkKey(todayIdx()), o = pg().wk[k]; if (o && Object.keys(o).length) { (pg().wkPain || (pg().wkPain = {}))[k] = o; delete pg().wk[k]; } delete S.bday; } }
  sessRes = {}; S.ecoute = Date.now(); save(); $("fbDlg").close(); render(); window.scrollTo(0, 0);   // juste après : l’invitation à écouter le corps, sur Aujourd’hui
  if (sessVal && MS[sessVal] && st(sessVal).done) { const id = sessVal; sessVal = null; showTab("path"); goHere(id); if (window.A3 || typeof A3 !== "undefined") { try { A3.celebrate(); } catch(e){} } setTimeout(() => { toast("« " + MS[id].name + " » validée."); quick(id); }, 900); return; }
  toast(kind === "easy" ? "Noté : ça monte." : kind === "hard" ? "Noté : on réduit." : kind === "pain" ? (S.painZone === "poignet" ? "Noté. " + (painState().again ? "Deuxième fois en 3 semaines : 7 jours" : "3 jours") + " sans appui sur les mains." : S.painZone === "epaule" || S.painZone === "coude" ? "Noté : " + (painState().days || 7) + " j sans un bras, planche, montées." : S.painZone === "jambe" ? "Noté : pas de grand écart pendant " + (painState().days || 3) + " jours, puis reprise douce." : "Noté : séances allégées.") + (painState().again ? " Ça revient : consulte un kiné." : "") : (sessPR ? "Nouveau record : " + num(sessPR[1]) + sessPR[2] + " en " + sessPR[0] + "." : "Séance enregistrée.") + (musSt().say && kind !== "pain" ? " " + musSt().say : ""));
}
// Séance guidée : un seul toucher, puis l’app enchaîne décompte, série, repos et exercice suivant.
// la séance du jour est figée dès la première série (guidée ou non) : une figure validée en route ne la recompose pas
function freezeDay(){ if (P && P.builtin && !(S.bday && S.bday.d === dayKey(nowS()))) { S.bday = {d:dayKey(nowS()), blocks:builtinBlocks()}; save(); pickP(); } }
let sessVal = null;   // figure validée pendant la séance : fêtée à la fin, sur le parcours
let sessPR = null;   // record battu pendant la séance, annoncé à la fin
// les figures de la séance du jour (hors vérifications) : « Toi » et la prochaine victoire s’y posent d’abord
// la première figure à vérifier aujourd’hui (déclarée au bilan), quand la séance ne contient pas d’autre figure ouverte
function todayVerif(){ try { if (!P) pickP(); if (!(P && P.builtin)) return null; const bl = pDay(todayIdx()).blocks; if (bl.some(b => b.ms && !b.confirm)) return null; const c = bl.find(b => b.ms && b.confirm); return c ? c.ms : null; } catch (e) { return null; } }
function todayMs(){ try { if (!P) pickP(); return new Set(P && P.builtin ? pDay(todayIdx()).blocks.filter(b => b.ms && !b.confirm).map(b => b.ms) : []); } catch (e) { return new Set(); } }
function startGuided(){ delete S.endDay; sessVal = null; sessPR = null; sessRes = {}; sessT = 0; selDay = todayIdx(); sessT = Date.now(); voiceUnlock();
  freezeDay(); const nx = nextSet(); if (!nx) return; AUTO = true; openSet(nx[0], nx[1]); }
// dernière série finie : on ferme et, en séance guidée, on demande le ressenti (il règle la charge suivante)
function closeEnd(){ const was = AUTO; $("sd").close(); if (was) endSession(); }
const autoGo = (mode, ms) => { const me = sd; setTimeout(() => { if (AUTO && sd === me && sd.mode === mode && $("sd").open) $("sdGo").click(); }, ms); };
// pause : les chronos se figent (le temps écoulé en pause est rendu à chaque battement)
let pzT = 0; const pzShift = () => { const n = Date.now(), d = sd && sd.paused ? n - pzT : 0; pzT = n; return d; };
function setPause(on){ if (!sd || !sdTimer || !!sd.paused === !!on) return; sd.paused = !!on; pzT = Date.now(); $("sdClock").classList.toggle("paused", !!on); if (on) { hush(); toast("En pause. Dis « top » ou touche le bouton pour reprendre."); } else beep(880, 150); }
// consigne longue : la première phrase, et « Plus » pour lire la suite
// la consigne : en clair la première fois qu’on rencontre l’exercice, ensuite derrière un « i » (l’animation montre déjà le geste)
function howShort(t, first){ t = nbsp(t); const h = $("sdHow"); h.textContent = ""; if (!t) return; if (first) { h.textContent = t; return; }
  const more = el("button","ihelp","i"); more.setAttribute("aria-label","Comment faire"); more.onclick = () => { h.textContent = t; }; h.append(more); }
const cdSec = () => Math.max(3, S.countdown || 0);   // toujours au moins 3 secondes pour se placer
const sdStop = () => { clearInterval(sdTimer); sdTimer = null; if (sdWake) { sdWake.release().catch(()=>{}); sdWake = null; } };
const mmss = s => Math.floor(s/60) + ":" + String(Math.floor(s%60)).padStart(2,"0");
function nextSet(){
  const day = pDay(selDay), vals = wkGet(selDay), B = day.blocks;
  if (day.circuit) { const n = Math.max(0, ...B.map(b=>b.sets.length));
    for (let s = 0; s < n; s++) for (let b = 0; b < B.length; b++) if (s < B[b].sets.length && vals[b + "-" + s] == null) return [b, s]; }
  else for (let b = 0; b < B.length; b++) for (let s = 0; s < B[b].sets.length; s++) if (vals[b + "-" + s] == null) return [b, s];
  return null;
}
function openSet(bi, si){ cntOff(); { const rb = $("sdRes"); if (rb) rb.hidden = true; }
  sdStop(); if (selDay === todayIdx()) freezeDay(); $("sdNo").hidden = true; $("sdRedo").hidden = true; $("sdUndo").hidden = true; { const ub = ukGet("blk"); $("sdUndoB").hidden = !(ub && ub.bi === bi && ub.p === P.id + "|" + dayKey(nowS())); } oopsSync(); $("sdNote").hidden = true; $("sdSkip").hidden = !(P.builtin && selDay === todayIdx() && S.bday && S.bday.blocks[bi] && !S.bday.blocks[bi].confirm && !["miseEnRoute","poignets"].includes(S.bday.blocks[bi].dk));   /* jamais sur l’échauffement, les poignets, ni une vérification */
  const day = pDay(selDay), b = day.blocks[bi], s = b.sets[si], fx = fixed(s), tg = fx ? 0 : pTarget(b, s);
  sd = {bi, si, b, s, tg, fx, day, mode:"idle", side:1};
  { const seen = S.seenHow || (S.seenHow = {}), key = b.ms || b.dk || b.name, first = !seen[key] && !(b.ms && lastWorked(b.ms)); seen[key] = 1; $("sdT").textContent = b.name; howShort(b.how || "", first); }
  { const art = $("sdArt"); art.textContent = ""; if (b.ms && MS[b.ms]) { const sp = el("span","sp"); sp.dataset.pose = poseId(b.ms); sp.dataset.anim = b.ms; sp.dataset.lk = ""; sprPaint(sp, 110); art.append(sp); } else if (blockAnim(b)) art.append(drSp(b, 110)); }
  const sv = $("sdVid"); sv.textContent = ""; const vl = vidLink(b) || (day.drive ? extLink(drv(day.drive), "Vidéo de la séance") : null);
  if (vl) { if (vl.textContent === "Vidéo") vl.textContent = "Voir la vidéo de l’exercice"; sv.append(vl); }
  if (b.dk && DRILLS[b.dk].eq === "kg" && !noVest() && P.builtin) { const nv = el("button","golink","Pas de gilet sous la main ? Version sans charge"); nv.onclick = () => { setNoVest(true); openSet(sd.bi, sd.si); }; sv.append(nv); }
  const ck = $("sdClock"); ck.className = "clock";
  if (fx){
    const timed = s.dur != null;
    $("sdS").textContent = nbsp((b.mus ? (b.mus === "cardio" ? "Cardio, en plus · " : "Musculation, en plus · ") : "") + (b.sets.length > 1 ? (day.circuit ? "Tour " : "Série ") + (si+1) + "/" + b.sets.length + ", " : (bi+1) + "/" + day.blocks.length + ", ") + fixTxt(b, s, day.scale) + (b.pnf ? ", PNF" : ""));
    if (b.mus && si === 0 && !day.blocks.slice(0, bi).some(x => x.mus) && sd && AUTO && window._musSaid !== dayKey(nowS())) { window._musSaid = dayKey(nowS()); toast("Tes figures sont faites. La suite est en plus : tu peux t’arrêter là."); }
    ck.style.display = timed ? "" : "none"; if (timed) ck.textContent = mmss(sRun(s, day.scale));
    $("sdReps").style.display = "none"; $("sdGo").style.display = ""; const essai = s.lab === "essai" && b.ms && MS[b.ms] && MS[b.ms].type === "check"; $("sdGo").textContent = timed ? "Démarrer" : essai ? "Réussi" : "Fait"; $("sdNo").hidden = !essai;
    $("sdHint").textContent = [b.pnf ? "PNF : contracte 6 s à moitié de ta force, relâche, puis gagne un peu d’amplitude." : "", b.note].filter(Boolean).join(" ");
    // musculation : on note ce qu’on a vraiment fait (moins ou plus que prévu), c’est ce qui règle la suite
    musCnt = null; cntOff(); if (b.mus && !timed) { musCnt = s.reps; const row = el("div","cntrow"), m = el("button","cntb","−"), n = el("b",null, String(musCnt)), p2 = el("button","cntb","+"); m.setAttribute("aria-label","Une répétition de moins"); p2.setAttribute("aria-label","Une répétition de plus");
      const set = v => { musCnt = Math.max(0, Math.min(40, v)); n.textContent = String(musCnt); }; m.onclick = () => set(musCnt - 1); p2.onclick = () => set(musCnt + 1); row.append(m, n, el("span",null, "répétitions faites" + (s.sides ? ", par côté" : "")), p2); const box = el("div"); box.id = "sdCnt"; box.append(row);
      musKg = null; if (b.wk) { musKg = b.w || 0; const r2 = el("div","cntrow"), m2 = el("button","cntb","−"), n2 = el("b",null, String(musKg)), q2 = el("button","cntb","+"); m2.setAttribute("aria-label","Un kilo de moins"); q2.setAttribute("aria-label","Un kilo de plus");
        const setK = v => { musKg = Math.max(0, Math.min(b.wmax || 40, v)); n2.textContent = String(musKg); b.w = musKg; if (S.bday && S.bday.blocks[bi]) S.bday.blocks[bi].w = musKg; (musSt().w || (musSt().w = {}))[b.mk] = musKg; save(); };
        m2.onclick = () => setK(musKg - 1); q2.onclick = () => setK(musKg + 1); r2.append(m2, n2, el("span",null, b.wk === "vest" ? "kg, gilet lesté" : "kg par main, haltères"), q2); box.append(r2); }
      $("sdHint").after(box); }
  } else {
    $("sdS").textContent = nbsp((s.max ? "Essai " : "Série ") + (si+1) + "/" + b.sets.length + (s.pct ? ", " + s.pct + " %" : ""));
    const hold = b.kind === "hold";
    ck.style.display = hold ? "" : "none"; ck.textContent = "0,0";
    $("sdReps").style.display = hold ? "none" : ""; $("sdNum").value = "";
    { const q = $("sdQuick"); q.textContent = ""; const t0 = tg || s.reps || 0; if (!hold && t0) { q.append(el("div","qlab","Combien en as-tu fait ?")); [t0 - 2, t0 - 1, t0, t0 + 1].filter(n => n > 0).forEach(n => { const bq = el("button","qrep" + (n === t0 ? " on" : ""), String(n)); bq.setAttribute("aria-label", n + " répétitions"); bq.onclick = () => saveSet(n); q.append(bq); });   // la question, au-dessus des chiffres
        const ot = el("button","qrep alt","Autre"); ot.onclick = () => { $("sdReps").classList.add("typing"); $("sdNum").focus(); }; q.append(ot); }
      $("sdReps").classList.toggle("typing", !t0); }   /* un nombre d’un toucher ; le clavier seulement si on le demande */
    $("sdGo").style.display = hold ? "" : "none"; $("sdGo").textContent = "Démarrer";
    // tenue libre : impossible de toucher Stop la tête en bas, alors on peut noter sa tenue après coup
    if (hold) { const q = $("sdNoteQ"), T = tg || 10; q.textContent = ""; if (b.ms && /^fd_/.test(b.ms)) {} else [...new Set([0.3, 0.5, 0.75, 1, 1.25, 1.5].map(k => Math.max(1, Math.round(T * k))))].forEach(n => { const bq = el("button","src", n + " s"); bq.setAttribute("aria-label", "Tenue de " + n + " secondes"); bq.onclick = () => { clearInterval(sdTimer); sdTimer = null; saveSet(n); }; q.append(bq); }); }   /* les durées n’apparaissent qu’une fois le chrono lancé */
    $("sdHint").textContent = tg ? "Cible : " + tg + unit(b) + (s.pct && s.pct < 100 ? " (" + s.pct + " % de ton record)" : s.pct ? ", ton record ou mieux" : "")
      : "Premier passage : fais ton maximum propre, il servira de référence.";
    if (b.note) $("sdHint").textContent += " " + b.note;
  }
  { const h = $("sdHint"), sideTxt = /côté faible/.test(b.note || "") ? (si % 2 ? "côté fort" : "côté faible") : /^Alterne la jambe/.test(b.note || "") ? (si % 2 ? "autre jambe" : "première jambe") : /^Alterne le côté/.test(b.note || "") ? (si % 2 ? "côté droit" : "côté gauche") : "";
    if (sideTxt) h.textContent = h.textContent.replace(b.note, "").trim() + (h.textContent.replace(b.note, "").trim() ? " · " : "") + sideTxt.toUpperCase(); }   // la phrase d’alternance devient un mot
  $("sdHint").textContent = nbsp($("sdHint").textContent);
  if (!$("sd").open) $("sd").showModal();
  say(setSay(b, s, si, fx, tg, day));
  const coach = window.coTake ? coTake() : false;   // coach caméra : c'est lui qui lancera le chrono, dès que tu seras en position
  if (AUTO && !coach) { const timed = fx ? s.dur != null : b.kind === "hold";
    if (timed) { if (!fx) $("sdHint").textContent = nbsp(s.auto ? "Tiens " + tg + unit(b) + " : l’arrêt est automatique. Touche le bouton si tu chutes avant." : "Tiens le plus longtemps possible, puis touche Stop." + (tg ? " Cible : " + tg + unit(b).replace(/\.$/, "") + "." : "")); autoGo("idle", voiceOn() && !S.countdown ? 2600 : 900); } }
}
// ce que la voix annonce à l’ouverture d’une série : le nom, la série, la cible
function setSay(b, s, si, fx, tg, day){
  if (b.zen) return s.dur != null ? "" : b.name + ". " + s.reps + " répétitions. " + b.how; // tenue : la consigne est lue au départ de la posture
  const n = b.sets.length, ser = n > 1 ? (day.circuit ? "Tour " : "Série ") + (si+1) + " sur " + n + ". " : "";
  let what = "";
  if (fx) what = s.dur != null ? secSay(sDur(s, day.scale)) + (s.sides ? " de chaque côté." : ".") : s.reps != null ? s.reps + " répétitions." : "";
  else if (b.kind === "hold") what = s.auto && tg ? "Tiens " + secSay(tg) + "." : tg ? "Tiens le plus longtemps possible. Cible : " + secSay(tg) + "." : "Tiens le plus longtemps possible.";
  else what = tg ? tg + " répétitions." : "Ton maximum propre.";
  return b.name + ". " + ser + what;
}
// où la série est rangée dans la semaine : permet de l’effacer exactement depuis l’historique
const setRef = () => wkKey(selDay) + "#" + sd.bi + "-" + sd.si;
function storeSet(v){
  pushUndo2(sd.b.name + ", " + (v === 0 ? "pas encore" : sd.fx && sd.s.dur == null && sd.s.reps == null ? "fait" : num(v) + (sd.b.kind === "hold" || (sd.fx && sd.s.dur != null) ? " s" : " rép.")), {bi:sd.bi, si:sd.si});
  const k = wkKey(selDay), o = pg().wk[k] || (pg().wk[k] = {}), key = sd.bi + "-" + sd.si, fresh = o[key] == null; o[key] = v;
  if (fresh){ const c = cnt(); c.sets++; if (sd.b.kind === "hold" && sd.b.ms) c.hold += v * (sd.fx && sd.s.sides ? 2 : 1);
    if (!nextSet()) { c.sess++; if (/^etirements/.test(P.id)) c.stretch++; } }
  const keys = Object.keys(pg().wk); if (keys.length > 150) keys.slice(0, keys.length - 150).forEach(x=>delete pg().wk[x]);
}
// essai d’une figure « réussi / pas réussi » (roue, montée…) : 3 réussites le même jour = une séance validée
function chkTry(ok){ const id = sd.b.ms; if (ok && id) { pushUndo2(sd.b.name + ", réussi", {bi:sd.bi, si:sd.si}); chkHit(id); } }
$("sdNo").onclick = () => { if (sd && sd.fx && sd.s.lab === "essai") saveFixed(0); };
// passer un exercice : ce qui est fait reste, le reste du bloc disparaît pour aujourd’hui (jamais pour une vérification du bilan)
$("sdSkip").onclick = () => { if (!sd || !S.bday || !S.bday.blocks[sd.bi]) return; const bi = sd.bi, blk = S.bday.blocks[bi], vals = wkGet(selDay), done = blk.sets.filter((_, i) => vals[bi + "-" + i] != null).length; sdStop();
  if (done) blk.sets = blk.sets.slice(0, done); else { blk.sets = blk.sets.slice(0, 1); const k = wkKey(selDay); (pg().wk[k] || (pg().wk[k] = {}))[bi + "-0"] = -1; }   // -1 : passé, ni réussi ni raté
  save(); const nx = nextSet(); if (nx) openSet(nx[0], nx[1]); else closeEnd(); };   // « pas encore » : l’essai compte, sans réussite
function saveFixed(v){
  const {b, s, day, si} = sd; sdStop();
  const val = v != null ? v : s.dur != null ? sDur(s, day.scale) : s.reps; storeSet(val); if (b.mus) musLog(b.mus); const kgNow = b.mus && b.wk && musKg ? musKg : 0;
  // chaque série faite entre dans l’historique, même à durée ou nombre fixes, et chaque essai réussi / pas encore
  S.log.push(s.lab === "essai" ? {t:Date.now(), id:"pg:" + b.name, k:"try", v:val > 0, s:setRef()} : {t:Date.now(), id:"pg:" + b.name, k:s.dur != null ? "fix" : "reps", v:val, s:setRef(), m:b.ms || undefined}); if (kgNow) S.log[S.log.length - 1].w = kgNow; if (S.log.length > 6000) S.log = S.log.slice(-6000);
  if (b.confirm && (S.confirm || []).includes(b.ms) && b.sets.every((_,i)=>wkGet(selDay)[sd.bi + "-" + i] != null)) {
    const okN = b.sets.filter((_,i)=>wkGet(selDay)[sd.bi + "-" + i] > 0).length; S.confirm = (S.confirm || []).filter(x=>x !== b.ms);
    if (okN >= 2) { confirmUp(b.ms); toast("« " + MS[b.ms].name + " » confirmée."); } else { st(b.ms).done = false; st(b.ms).best = 0; st(b.ms).b0 = null; unDeclare(b.ms); toast("« " + MS[b.ms].name + " » pas encore confirmée : elle revient dans ton parcours."); } }
  // essais « réussi / pas encore » : trois « pas encore » de suite, et le bloc s’arrête là pour aujourd’hui (personne ne s’impose huit échecs)
  if (s.lab === "essai" && val === 0 && !b.confirm && S.bday && S.bday.blocks[sd.bi]) { const vals = wkGet(selDay); let miss = 0; for (let i = si; i >= 0 && vals[sd.bi + "-" + i] === 0; i--) miss++;
    if (miss >= 3 && b.sets.length > si + 1) { S.bday.blocks[sd.bi].sets = S.bday.blocks[sd.bi].sets.slice(0, si + 1); save(); toast("On s’arrête là pour cette figure aujourd’hui : elle reviendra, et les exercices autour la préparent."); } }
  const nx = nextSet();
  if (nx && AUTO && s.rest && nx[0] === sd.bi) { save(); render(); startRest(s, nx, v === 0 ? "Pas encore : l’essai compte quand même" : "Fait"); return; }
  if (!nx) S.log.push({t:Date.now(), id:"pg:" + P.name + (day.name ? ", " + day.name : ""), k:"check", v:true, pr:false});
  save(); render();
  if (nx && day.circuit && day.circuit.rest && nx[1] !== si) { startRest(day.circuit, nx, "Tour " + (si+1) + "/" + b.sets.length + " terminé"); return; }
  if (nx) openSet(nx[0], nx[1]); else closeEnd();
}
// la réserve : ce qu’il restait après une série de travail réussie (rien, un peu, beaucoup) ; la micro-intelligence s’en sert
function resAsk(){ const box = $("sdRes"); if (!box) return; box.textContent = ""; const l = S.log[S.log.length - 1];
  if (!l || !l.m || !l.g || l.mx || typeof l.v !== "number" || l.v < l.g * 0.95 || Date.now() - l.t > 120e3) { box.hidden = true; return; }
  box.append(el("div","mut", l.ty === "hold" || (MS[l.m] && MS[l.m].type === "hold") ? "Tu aurais pu tenir encore ?" : "Tu aurais pu en faire encore ?"), chipRow(l.ty === "hold" || (MS[l.m] && MS[l.m].type === "hold") ? [[0,"Non, c’était tout"],[1,"Quelques secondes"],[2,"Bien plus"]] : [[0,"Non, c’était tout"],[1,"1 ou 2"],[2,"Bien plus"]], k => l.rir === k, k => { l.rir = k; save(); })); box.hidden = false; }
function startRest(r, nx, title){
  let end = Date.now() + r.rest*1000, done = false; const ck = $("sdClock");
  sd.mode = "rest"; sd.next = nx; $("sdNo").hidden = true; $("sdSkip").hidden = true; $("sdRedo").hidden = true; $("sdNote").hidden = true; $("sdUndo").hidden = !undoList().length; { const ub = ukGet("blk"); $("sdUndoB").hidden = !(ub && ub.bi === sd.bi); } oopsSync();
  ck.style.display = ""; ck.className = "clock count"; $("sdReps").style.display = "none";
  $("sdS").textContent = title + ", repos " + restTxt(r); $("sdT").textContent = "Repos"; $("sdHow").textContent = ""; $("sdVid").textContent = "";
  $("sdGo").style.display = ""; $("sdGo").textContent = nx ? "Passer le repos" : "Terminer la séance"; $("sdGo").disabled = true; setTimeout(() => { $("sdGo").disabled = false; }, 600);   /* un double appui sur « Enregistrer » ne saute pas le repos */
  const nb = nx && pDay(selDay).blocks[nx[0]];
  { const art = $("sdArt"); art.textContent = ""; if (nb) { if (nb.ms && MS[nb.ms]) { const sp = el("span","sp"); sp.dataset.pose = poseId(nb.ms); sp.dataset.anim = nb.ms; sp.dataset.lk = ""; sprPaint(sp, 110); art.append(sp); } else if (blockAnim(nb)) art.append(drSp(nb, 110)); } }   /* pendant le repos : ce qui vient ensuite, en mouvement */
  resAsk();
  cntOff(); $("sdHint").textContent = nx ? "Ensuite : " + nb.name + (nb.sets.length > 1 ? ", " + (nx[1]+1) + "/" + nb.sets.length : "") : "C’était la dernière série du jour.";
  say(nx ? "Repos, " + secSay(r.rest) + ". Ensuite : " + (nx[0] === sd.bi ? "série " + (nx[1]+1) + " sur " + nb.sets.length : nb.name) + "." : "C’était la dernière série.");
  let warned = r.rest < 25;
  const tick = () => { end += pzShift(); const left = (end - Date.now())/1000;
    if (!warned && left <= 10 && left > 0) { warned = true; say("Dix secondes. Secoue les poignets, respire."); }
    if (left <= 0) { ck.textContent = "0:00"; ck.className = "clock hit"; if (!done) { done = true; beep(1320, 600); clearInterval(sdTimer); sdTimer = null; if (AUTO) { if (nx) autoGo("rest", 500); else closeEnd(); } } }
    else ck.textContent = mmss(Math.ceil(left)); };
  tick(); sdTimer = setInterval(sdTick = tick, 250);
}
function runFixed(){
  const {s, day, b} = sd, ck = $("sdClock"), dur = sRun(s, day.scale), zen = !!b.zen;
  const prep = zen ? (sd.side === 1 ? 6 : 4) : sd.side === 1 ? cdSec() : 5; $("sdRedo").hidden = false;
  if (prep && !zen && sd.side === 1) say("Départ dans " + prep + " secondes.", true);
  let end = Date.now() + prep*1000, last = -1; sd.mode = prep ? "count" : "run";
  let said10 = dur < 25, saidHalf = zen || dur < 60;
  const go = () => { sd.mode = "run"; end = Date.now() + dur*1000; ck.className = "clock"; beep(880, 350);
    setTimeout(() => { if (sd && sd.mode === "run") say(zen ? "Tiens. Contrôle." : cueFor(sd.b)); }, 450); };
  if (sd.side === 2) say(zen ? "L’autre côté." : "Change de côté.");
  else if (zen) say(b.name + ". " + b.how);
  if (!prep) go(); else ck.className = "clock count";
  $("sdGo").textContent = "J’ai fini";
  if (s.sides) $("sdS").textContent = (sd.bi+1) + "/" + day.blocks.length + ", côté " + sd.side + "/2" + (sd.b.pnf ? ", PNF" : "");
  sdTimer = setInterval(sdTick = ()=>{
    end += pzShift(); const left = (end - Date.now())/1000;
    if (sd.mode === "count"){ const r = Math.ceil(left); if (r <= 0) go(); else { ck.textContent = String(r); if (r !== last) { last = r; if (r <= 3) beep(440, 120); } } }
    else if (left <= 0){ clearInterval(sdTimer); sdTimer = null; beep(1320, 600);
      if (s.sides && sd.side === 1) { sd.side = 2; runFixed(); } else saveFixed(); }
    else { ck.textContent = mmss(Math.ceil(left));
      if (!saidHalf && left <= dur/2) { saidHalf = true; say("La moitié."); }
      if (!said10 && left <= 10) { said10 = true; say("Encore dix secondes."); } }
  }, 200);
}
function saveSet(v){
  const {b, s} = sd; if (b.ms) base0(b.ms); storeSet(v);
  // vérification d’une figure déclarée au bilan : réussie, elle est confirmée ; ratée sur tous les essais, elle repasse à travailler
  if (b.confirm && MS[b.ms] && (S.confirm || []).includes(b.ms)) { const vals = wkGet(selDay), hits = b.sets.map((_,i)=>vals[sd.bi + "-" + i] >= MS[b.ms].target), ok = SIDED.has(b.ms) ? hits.some((h,i)=>h && i % 2 === 0) && hits.some((h,i)=>h && i % 2 === 1) : v >= MS[b.ms].target, all = b.sets.every((_,i)=>wkGet(selDay)[sd.bi + "-" + i] != null);
    if (ok || all) { if (!ok) unDeclare(b.ms); else confirmUp(b.ms); S.confirm = (S.confirm || []).filter(x=>x !== b.ms); if (!ok) { const s0 = st(b.ms); s0.done = false; s0.best = Math.max(0, ...b.sets.map((_,i) => +wkGet(selDay)[sd.bi + "-" + i] || 0)); s0.b0 = null; toast("« " + MS[b.ms].name + " » pas encore confirmée : elle revient dans ton parcours."); } else toast("« " + MS[b.ms].name + " » confirmée."); } }
  const old = pg().best[b.name] || 0, pr = v > old; if (pr) pg().best[b.name] = v;
  // excentriques en full planche : des répétitions isolées ; ce qui compte, c’est le nombre de répétitions propres dans la séance
  let cv = v; if (b.ms && CUMUL.includes(b.ms) && v >= 1) { const vals = wkGet(selDay); cv = b.sets.reduce((n, _, i) => n + ((vals[sd.bi + "-" + i] || 0) >= 1 ? 1 : 0), 0); }   // la valeur notée reste la répétition ; le compte sert au record et à la validation
  if (b.ms && MS[b.ms] && MS[b.ms].type === b.kind) { const x = st(b.ms), l0 = lvlOf(MS[b.ms]); if (cv > x.best) x.best = cv; if (lvlOf(MS[b.ms]) > l0 && S.adapt) delete S.adapt[b.ms];   /* nouveau palier : la charge repart d’une base neutre */
    if (cv >= MS[b.ms].target && !x.done) { const msg = hitTarget(b.ms, sd.si % 2); /* séries alternées : paires d’un côté, impaires de l’autre */ if (msg) toast(msg); else { sessVal = b.ms; toast("« " + MS[b.ms].name + " » validée."); const dy = S.bday && S.bday.blocks[sd.bi]; if (dy) dy.sets = dy.sets.filter((q, i) => i <= sd.si || wkGet(selDay)[sd.bi + "-" + i] != null); } }   /* validée : le reste de la figure est offert */
    if (s.auto && sd.tg) { const r = sessRes[b.ms] || (sessRes[b.ms] = {ok:0, miss:0}); if (v >= sd.tg * 0.95) r.ok++; else r.miss++;
      // tenue bien en dessous de la cible : les séries suivantes de ce bloc, aujourd’hui, visent un peu plus court
      if (v < sd.tg * 0.5) { const ng = Math.max(3, Math.round(v * 1.3)); if (S.bday && S.bday.d === dayKey(Date.now()) && S.bday.blocks[sd.bi]) S.bday.blocks[sd.bi].sets.forEach((x, i) => { if (i > sd.si && x.auto && x.goal > ng) x.goal = ng; });
        toast("Suivantes : " + ng + " s."); } } }
  if (b.ms) stamp(b.ms); S.log.push({t:Date.now(), id:"pg:" + b.name, k:b.kind, v, pr:pr && old > 0, s:setRef(), g:s.goal || undefined, mx:s.max ? 1 : undefined, m:b.ms || undefined}); if (pr && old > 0) sessPR = [b.name, v, unit(b)]; if (S.log.length > 6000) S.log = S.log.slice(-6000);
  save(); render();
  const nx = nextSet();
  if (!s.rest) { sdStop(); if (nx && sd.day.type !== "gtg") openSet(nx[0], nx[1]); else closeEnd(); return; }
  const tgt = s.goal || sd.tg; startRest(s, nx, tgt ? (v >= tgt ? "Cible atteinte, " + num(v) + unit(b) : num(v) + " sur " + tgt + unit(b) + (v >= tgt * 0.75 ? " : presque" : "")) + (pr && old > 0 ? ", record" : "") : "Fait : " + num(v) + unit(b));
}
$("sdGo").onclick = async e => {
  if (e && e.isTrusted) voiceUnlock();
  if (sd && sd.paused) { setPause(false); return; }   /* en pause : le bouton reprend, sans rien valider */
  const ck = $("sdClock");
  if (sd.mode === "rest") { sdStop(); if (sd.next) openSet(sd.next[0], sd.next[1]); else { const was = AUTO; $("sd").close(); if (was) endSession(); } return; }
  if (sd.fx){
    if (sd.s.dur == null) { if (sd.s.lab === "essai") chkTry(true); saveFixed(sd.b.mus && musCnt != null ? musCnt : undefined); return; }
    if (sd.mode === "idle") { keepAwake(sdKeep); runFixed(); }
    else { clearInterval(sdTimer); sdTimer = null; if (sd.s.sides && sd.side === 1) { sd.side = 2; runFixed(); } else saveFixed(); }
    return;
  }
  if (sd.mode === "idle"){
    keepAwake(sdKeep);
    const left = sd.camGo ? 0 : cdSec(), hint0 = $("sdHint").textContent; let t = performance.now(), last = -1, hit = false; $("sdRedo").hidden = false;
    let said3 = !(sd.tg >= 8);
    const run = () => { sd.mode = "run"; t = performance.now() - (sd.camLead || 0); sd.camLead = 0; sd.t0 = t; ck.className = "clock"; $("sdHint").textContent = hint0; $("sdNote").hidden = !$("sdNoteQ").childElementCount; setTimeout(() => { if (sd && sd.mode === "run") say(cueFor(sd.b)); }, 450); $("sdGo").textContent = AUTO && sd.s.auto ? (/^(st_|b1_|b2_|in_|oa_|pr_)/.test(sd.b.ms || "") ? "J’ai chuté" : "J’arrête") : AUTO ? "Stop" : "Arrêter"; beep(880, 350); };
    if (left > 0) { sd.mode = "count"; ck.className = "clock count"; $("sdGo").textContent = "Annuler"; $("sdHint").textContent = "Mets-toi en position : le chrono démarre dans " + left + " secondes."; say("Départ dans " + left + " secondes.", true); } else run();
    sdTimer = setInterval(sdTick = ()=>{
      { const d = pzShift(); if (d) { t += d; if (sd.mode === "run") sd.t0 = t; } } const e = (performance.now() - t)/1000;
      if (sd.mode === "count"){ const r = Math.ceil(left - e); if (r <= 0) run(); else { ck.textContent = String(r); if (r !== last) { last = r; if (r <= 3) beep(440, 120); } } }
      else if (sd.mode === "run"){ ck.textContent = e.toFixed(1).replace(".", ","); if (!said3 && e >= sd.tg - 3) { said3 = true; say("Encore trois, en respirant."); }
        if (!hit && sd.tg && e >= sd.tg) { hit = true; if (!(AUTO && sd.s.auto)) say("Cible atteinte."); ck.className = "clock hit"; beep(1320, 600); if (AUTO && sd.s.auto) autoGo("run", 120); } }
    }, 50);
  } else if (sd.mode === "count"){ openSet(sd.bi, sd.si); }
  else if (sd.mode === "run"){
    const v = Math.floor((performance.now() - sd.t0)/100)/10; clearInterval(sdTimer); sdTimer = null;
    if (v >= 0.5) saveSet(v); else openSet(sd.bi, sd.si);
  }
};
// la photo retient aussi le programme, pour ne pas confondre deux exercices de même rang
const pushUndo2 = (label, at) => pushUndo(label, Object.assign({p:P.id + "|" + dayKey(nowS()), name:sd.b.name}, at));
// trompé d’exercice : on efface toutes ses séries du jour et on revient à la liste
$("sdUndoB").onclick = () => { if (!sd) return; const b = ukGet("blk"); if (!b || b.bi !== sd.bi) return; if (!confirm("Effacer toutes les séries de « " + b.name + " » faites aujourd’hui ?")) return; hush(); if (undoBlock()) { $("sd").close(); render(); toast("Exercice annulé : " + b.name); } };
// « Je me suis trompé… » : un seul lien, qui déplie les deux choix (cette série, tout l’exercice)
function oopsSync(){ const any = !$("sdUndo").hidden || !$("sdUndoB").hidden; $("sdOops").hidden = !any; $("sdOopsM").hidden = true; }
$("sdOops").onclick = () => { $("sdOopsM").hidden = !$("sdOopsM").hidden; };
// je me suis trompé : on efface la série qu’on vient d’enregistrer et on la refait
$("sdUndo").onclick = () => { if (!sd) return; hush(); const u = undoLast(); if (!u) return; render(); toast("Effacé : " + u.label); if (u.bi != null && pDay(selDay).blocks[u.bi]) openSet(u.bi, u.si); };
// faux départ : on efface le chrono et on repart du décompte, sans rien enregistrer
$("sdRedo").onclick = () => { if (!sd) return; hush(); const a = AUTO; openSet(sd.bi, sd.si); if (!a && sd.mode === "idle") $("sdGo").click(); };
$("sdSave").onclick = () => { const v = parseInt($("sdNum").value, 10); if (!(v > 0)) { toast("Entre un nombre de répétitions."); return; } if (saneReps(v, sd && sd.tg)) saveSet(v); };
$("sd").addEventListener("close", () => { AUTO = false; sdStop(); });
$("sdX").addEventListener("click", () => { hush(); render(); });   // la croix met en pause : ce qui est fait est gardé, « Reprendre » attend sur Aujourd’hui ; on termine quand on veut
// douleur pendant la séance : on arrête tout de suite et on demande où
$("sdPain").onclick = () => { hush(); sdStop(); $("sd").close(); $("fbIds").value = ""; $("fbZone").hidden = false; $("fbDlg").showModal(); };
// l’écran reste allumé pendant le chrono : le verrou est repris au retour dans l’app, et rendu s’il arrive trop tard
function sdKeep(w){ if (sdTimer) { sdWake = w; w.addEventListener && w.addEventListener("release", () => { if (sdWake === w) sdWake = null; }); } else w.release().catch(()=>{}); }
document.addEventListener("visibilitychange", () => { if (!document.hidden && sdTimer && !sdWake) keepAwake(sdKeep); });
