// Coach caméra : le téléphone posé au sol te regarde. Dès que tu es en position, le chrono part tout seul ; à la chute, il s'arrête.
// Chute avant la cible : il propose de refaire (tu remontes) ou de garder le temps (tu restes debout). Pendant la tenue, il corrige à la voix.
// Tout se passe dans le téléphone : l'image n'est ni enregistrée ni envoyée (module de posture de MediaPipe, copié dans vendor/mediapipe).
const CO = {on:false, starting:null, vid:null, cv:null, cx:null, pl:null, stream:null, raf:0, lastTs:-1, lm:null, take:false, fam:null,
  inSince:0, outSince:0, seen:0, lostSay:0, redo:null, cueT:0, faultK:"", faultT:0, good:false, wake:null, err:""};
const CO_PASS = 12;   // secondes debout après une chute avant de garder le temps et passer à la suite

// ---------- quelles figures le coach sait reconnaître ----------
// inv : équilibres (mains au sol, bassin au-dessus des épaules) ; pl : planches (corps à l'horizontale) ; sit : équerres et manna
function coFam(ms){ if (!ms || !MS[ms] || MS[ms].type !== "hold") return null;
  if (/^(st_|b1_|b2_|in_|oa_)/.test(ms)) return "inv";
  if (/^pl_/.test(ms)) return "pl";
  if (/^pr_(lsit|stradL|vsit|vsitC|vsitH|mannaP|manna)$/.test(ms)) return "sit";
  return null; }
const CO_STRAIGHT = /^(b2_str15|in_str40|in_str60|in_toes|oa_oahs|oa_oahsw|oa_oahs10)$/;   // corps en ligne : bassin et jambes se corrigent
const CO_FEETDOWN = /lean|Elev/;   // planches où les pieds restent posés (sol ou banc)

// ---------- géométrie : points du corps (0 nez, 11-12 épaules, 13-14 coudes, 15-16 poignets, 23-24 hanches, 25-26 genoux, 27-28 chevilles) ----------
const coV = p => p ? (p.visibility == null ? 1 : p.visibility) : 0;
const coMid = (a, b) => ({x:(a.x + b.x) / 2, y:(a.y + b.y) / 2, v:Math.min(coV(a), coV(b)), w:Math.max(coV(a), coV(b))});
const coAng = (a, b, c) => { const u = [a.x - b.x, a.y - b.y], w = [c.x - b.x, c.y - b.y], n = Math.hypot(...u) * Math.hypot(...w); return n ? Math.acos(Math.max(-1, Math.min(1, (u[0]*w[0] + u[1]*w[1]) / n))) * 180 / Math.PI : 180; };
function coBody(lm){ if (!lm) return null;
  const sh = coMid(lm[11], lm[12]), hip = coMid(lm[23], lm[24]), wr = coMid(lm[15], lm[16]), an = coMid(lm[27], lm[28]);
  if (Math.min(sh.w, hip.w, wr.w, an.w) < 0.5) return null;   // il faut voir épaules, bassin, mains et pieds
  const L = Math.hypot(sh.x - hip.x, sh.y - hip.y) || 0.001, s = coV(lm[11]) + coV(lm[23]) + coV(lm[27]) >= coV(lm[12]) + coV(lm[24]) + coV(lm[28]) ? 0 : 1;   // le côté le mieux vu, pour les angles
  const P = i => lm[i + s];
  const kn = i => coAng(lm[23 + i], lm[25 + i], lm[27 + i]), k0 = kn(0), k1 = kn(1);
  return {sh, hip, wr, an, L, elbow:coAng(P(11), P(13), P(15)), shoulder:coAng(P(23), P(11), P(13)), hipA:coAng(P(11), P(23), P(27)), knee:coAng(P(23), P(25), P(27)),
    kneeMin:Math.min(k0, k1), kneeMax:Math.max(k0, k1), hipK:coAng(P(11), P(23), P(25))}; }
// en position ? (l'image a l'axe y vers le bas)
function coIn(b, fam, ms){ if (!b) return false; const {sh, hip, wr, an, L} = b;
  if (fam === "inv") return hip.y < sh.y - 0.3 * L && wr.y > sh.y + 0.1 * L;
  if (fam === "pl") return wr.y > sh.y + 0.3 * L && Math.abs(hip.y - sh.y) < 0.6 * L && Math.abs(hip.x - sh.x) > 0.55 * L && (CO_FEETDOWN.test(ms) || an.y < wr.y - 0.12 * L);
  if (fam === "sit") return wr.y > sh.y + 0.2 * L && hip.y < wr.y + 0.1 * L && an.y < wr.y - 0.12 * L;
  return false; }
// les corrections, une à la fois : la plus importante d'abord
function coFault(b, fam, ms){ if (!b) return null;
  if (fam === "inv") { if (b.shoulder < 150) return ["sh", "Ouvre les épaules. Pousse le sol."];
    if (CO_STRAIGHT.test(ms)) { if (b.knee < 158) return ["kn", "Tends les jambes."]; if (b.hipA < 158) return ["hp", "Aligne le bassin. Serre les fesses."]; } }
  if (fam === "pl") { if (b.elbow < 158) return ["el", "Verrouille les bras."];
    if (/^pl_(full|half|straddle|strNar|1leg|fullElev|fullBand|strBand|strBandL)$/.test(ms) && b.hipA < 158) return ["hp", "Bassin dans la ligne."]; }
  if (fam === "sit") { if (b.elbow < 158) return ["el", "Bras tendus."]; if (b.knee < 158) return ["kn", "Tends les jambes."];
    if (/^pr_(lsit|stradL)$/.test(ms) && b.an.y > b.hip.y + 0.25 * b.L) return ["ft", "Monte les pieds."]; }
  return null; }

// ---------- les répétitions : un mouvement qui va d'une position A à une position B ----------
// coude : tendu (A) puis plié (B), compté au retour bras tendus (pompes, dips, tirages, flexions) ;
// genou : jambes tendues puis pliées (squats) ; pont : bassin bas puis haut, compté en haut ;
// monte : compté en arrivant en équilibre (montées en force) ; descend : compté en sortant de l'équilibre (descentes)
const CO_REPS = [
  ["coude", /^(fd_push|fd_pushInc|fd_dips|fd_dipsB|pl_ppp|pl_tuckPu|in_hspu|pseudo|pushW|dipsW|volPush|volDips|volShP|protrac|leanPress)$/, true],
  ["coude", /^(volPull|volArm|volArmT|rowTable|tirage|biceps)$/, false],
  ["genou", /^(squatB|squat1)$/], ["pont", /^pontF$/],
  ["monte", /^(pr_straddle|pr_pike|pr_1leg|pr_elev|pr_elevLow|pr_wallPress|pr_tuckUp|pr_lsitHs|pl_strHs|pl_halfPress|pl_press|pr_stalder|pr_stalPart|elevpress|kickup)$/],
  ["descend", /^(pr_negS|pr_negP|pr_wallNeg|pr_lsitNeg|pr_halfSt|pl_hsDown|stalneg)$/],
  // élévations de jambes : jambe = assis, une jambe ou les deux décollent ; pieds = plié en pince, mains au sol, les deux pieds décollent ; debout = une jambe levée tendue
  ["jambe", /^(pr_lift1|pr_pikeLift|pr_stradLift|stradlift|pikeAct|ecartAct)$/], ["pieds", /^pr_float$/], ["debout", /^jambesMur$/]];
const CO_ATB = /^(pont|monte|descend|jambe|pieds|debout)$/;   // comptés en arrivant en B ; les autres au retour en A
function coRepOf(b, s){ if (!b || b.zen) return null; const k = [b.ms, b.mk, b.dk].filter(Boolean);
  const reps = sd.fx ? s.dur == null && s.reps != null && s.lab !== "essai" : b.kind !== "hold"; if (!reps) return null;
  for (const [t, re, hands] of CO_REPS) if (k.some(x => re.test(x))) return {t, hands:!!hands}; return null; }
// la position A, la position B, ou entre les deux (null) ; l'angle est lissé d'une image à l'autre
function coZone(body, R){ if (!body) return null;
  const sm = (k, v) => (R[k] = R[k] == null ? v : R[k] * 0.5 + v * 0.5);
  if (R.t === "coude") { if (R.hands && !(body.wr.y > body.sh.y)) return null; const e = sm("e", body.elbow); return e > 150 ? "A" : e < 120 ? "B" : null; }
  if (R.t === "genou") { const lo = sm("lo", body.kneeMin), hi = sm("hi", body.kneeMax); return lo < 115 ? "B" : hi > 155 && lo > 140 ? "A" : null; }
  if (R.t === "pont") { const h = sm("h", body.hipK); return h > 160 ? "B" : h < 140 ? "A" : null; }
  if (R.t === "jambe" || R.t === "pieds") {   // hauteur de la cheville par rapport à sa position au sol (axe y vers le bas)
    const lm = CO.lm, a0 = lm[27].y, a1 = lm[28].y, y = sm("y", R.t === "pieds" ? Math.max(a0, a1) : Math.min(a0, a1));   /* pieds : les deux décollés ; jambe : la plus haute */
    if (R.base == null || y > R.base) R.base = y; else R.base += (y - R.base) * 0.002;   // le sol : la position la plus basse, qui suit lentement un téléphone qui bouge
    const seat = R.t === "jambe" ? R.base - body.hip.y < 0.6 * body.L : body.wr.y > body.hip.y + 0.3 * body.L;   /* assis : bassin près du sol ; pince : mains plus bas que le bassin */
    if (!seat) return null; const lift = (R.base - y) / body.L; return lift > 0.08 ? "B" : lift < 0.03 ? "A" : null; }
  if (R.t === "debout") { if (!(body.hip.y < body.an.y - 1.2 * body.L)) return null;   // debout ; l'écart de hauteur entre les deux chevilles
    const d = sm("d", Math.abs(CO.lm[27].y - CO.lm[28].y) / body.L); return d > 0.5 ? "B" : d < 0.15 ? "A" : null; }
  const inv = coIn(body, "inv"); return R.t === "monte" ? (inv ? "B" : "A") : (inv ? "A" : "B"); }
// une répétition comptée : la voix dit le nombre, l'écran l'affiche ; en musculation, le compteur −/+ suit
function coRepTick(body, now){ const R = CO.rep, z = coZone(body, R); if (!z) return;
  if (z !== R.z) { if (!R.zT || R.zc !== z) { R.zc = z; R.zT = now; } if (now - R.zT < (R.t === "monte" || R.t === "descend" ? 350 : R.t === "coude" || R.t === "genou" ? 120 : 200)) return; }   /* une position tenue un instant, pas un tremblement */
  else { R.zT = 0; return; }
  const from = R.z; R.z = z; R.zT = 0; if (z === "A") R.aT = now; if (from == null) { if (z === "A") R.armed = true; return; }
  if (z === "B" && from === "A") { R.armed = true; if (CO_ATB.test(R.t) && (R.t !== "descend" || now - R.aT > 1200)) coCount(now); }   /* une descente compte si l'équilibre a été tenu un moment */
  else if (z === "A" && from === "B" && R.armed && !CO_ATB.test(R.t)) coCount(now); }
function coCount(now){ const R = CO.rep; R.n++; R.last = now; say(String(R.n));
  const ck = $("sdClock"); ck.style.display = ""; ck.className = "clock"; ck.textContent = String(R.n);
  if (sd.b.mus && musCnt != null) { musCnt = R.n; const n = document.querySelector("#sdCnt .cntrow b"); if (n) n.textContent = String(R.n); }
  if (R.goal && R.n >= R.goal && !sd.b.mus) { R.done = now; say(R.n + ". C’est fait.", true); } }
// fin de série : la cible faite (exercices à nombre fixe), ou plus rien depuis 7 secondes ; un côté puis l'autre si l'exercice se fait des deux côtés
function coRepEnd(now){ const R = CO.rep; if (!R.n) return; const quiet = now - R.last > 7000, hit = R.done && now - R.done > 1500; if (!quiet && !hit) return;
  if (sd.s.sides && R.side === 1) { R.side1 = R.n; R.side = 2; R.n = 0; R.z = null; R.done = 0; $("sdClock").textContent = "0"; say(R.side1 + ". Change de côté."); return; }
  const v = sd.s.sides ? Math.min(R.side1, R.n) : R.n; CO.rep = null; say(v + (sd.s.sides ? " de chaque côté" : "") + ". C’est noté.");   /* deux côtés : le plus faible compte */
  if (sd.fx) saveFixed(v); else saveSet(v); }

// ---------- la caméra et le modèle ----------
async function coStart(){
  if (CO.on) return true; if (CO.starting) return CO.starting;
  CO.starting = (async () => { coUi("Le coach se prépare…");
    try {
      if (!CO.pl) { const base = new URL("vendor/mediapipe/", location.href).href, V = await import(base + "vision_bundle.mjs"), fs = await V.FilesetResolver.forVisionTasks(base + "wasm");
        const mk = d => V.PoseLandmarker.createFromOptions(fs, {baseOptions:{modelAssetPath:base + "pose_landmarker_lite.task", delegate:d}, runningMode:"VIDEO", numPoses:1, minPoseDetectionConfidence:0.5, minTrackingConfidence:0.5});
        try { CO.pl = await mk("GPU"); } catch(e) { CO.pl = await mk("CPU"); } }
      CO.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:"user", width:{ideal:640}, height:{ideal:480}}, audio:false});
      CO.vid.srcObject = CO.stream; await CO.vid.play(); CO.on = true; CO.lastTs = -1; CO.seen = 0;
      try { if (navigator.wakeLock) CO.wake = await navigator.wakeLock.request("screen"); } catch(e) {}
      cancelAnimationFrame(CO.raf); CO.raf = requestAnimationFrame(coLoop); coUi(); return true;
    } catch(e) { coStop(); const no = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      toast(no ? "Sans accès à la caméra, le coach ne peut pas te voir. Chrono à la main ; l’icône caméra le relance." : "Le coach n’a pas pu démarrer sur ce téléphone. Chrono à la main.");
      S.coach = 0; save(); CO.take = false; coUi(); if (sd && $("sd").open && sd.mode === "idle") openSet(sd.bi, sd.si); return false; }   /* sans caméra : la séance continue comme avant, sans rester bloquée */
    finally { CO.starting = null; } })();
  return CO.starting; }
function coStop(){ CO.on = false; cancelAnimationFrame(CO.raf); CO.raf = 0; if (CO.stream) CO.stream.getTracks().forEach(t => t.stop()); CO.stream = null; if (CO.vid) CO.vid.srcObject = null;
  if (CO.wake) { CO.wake.release().catch(()=>{}); CO.wake = null; } CO.lm = null; CO.redo = null; coUi(); }

// ---------- la séance : le coach prend la main sur les tenues qu'il sait reconnaître ----------
// appelé à l'ouverture de chaque série ; vrai si c'est le coach qui lancera le chrono (la séance n'appuie alors pas sur Démarrer toute seule)
// le coach est là par défaut : il suffit de ne pas l'avoir coupé (icône caméra), et d'un téléphone qui a une caméra
const coWant = () => S.coach !== 0 && S.coach !== false && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly);
function coTake(){
  const b = sd && sd.b, fam = coWant() && sd && !sd.fx && b.kind === "hold" ? coFam(b.ms) : null, rp = coWant() && sd && !fam ? coRepOf(b, sd.s) : null;
  CO.take = !!(fam || rp); CO.fam = fam; CO.inSince = CO.outSince = 0; CO.faultK = ""; CO.good = false; CO.cueT = performance.now();
  CO.rep = rp ? Object.assign(rp, {n:0, z:null, side:1, goal:sd.fx ? sd.s.reps : 0, last:0}) : null;
  if (!CO.take) { CO.redo = null; coUi(); return false; }
  if (!CO.on) coStart();
  if (rp) { CO.redo = null; const ck = $("sdClock"); ck.style.display = ""; ck.className = "clock"; ck.textContent = "0";
    $("sdHint").textContent = nbsp("Je compte tes répétitions. Arrête-toi 7 secondes et je note." + (sd.s.sides ? " Un côté, puis l’autre." : ""));
    say("Je compte. Vas-y quand tu veux.", true); coUi(); return true; }
  if (CO.redo) { const v = Math.round(CO.redo.v); CO.redo.t = performance.now();
    $("sdHint").textContent = nbsp("Chute à " + v + " s. Remonte pour la refaire. Sinon, dans " + CO_PASS + " secondes, je garde " + v + " s.");
    say("Chute à " + secSay(v) + ". Remonte pour la refaire, ou reste debout pour passer."); }
  else { $("sdHint").textContent = nbsp("Mets-toi en position : le chrono part tout seul." + (sd.tg ? " Cible : " + sd.tg + " s." : "")); say("Mets-toi en position quand tu veux. Le chrono part tout seul.", true); }
  coUi(); return true; }
// démarrer : le chrono part sans décompte, en comptant le temps déjà tenu pendant qu'on vérifiait la position
function coGo(now){ if (!sd || sd.mode !== "idle") return; CO.redo = null; sd.camGo = true; sd.camLead = now - CO.inSince; CO.cueT = now; CO.good = false; $("sdGo").click(); sd.camGo = false; }
// la chute : le temps tenu s'arrête au moment où la position s'est perdue
function coFall(){ const v = Math.max(0, Math.floor((CO.outSince - sd.t0) / 100) / 10), tg = sd.tg || 0, auto = !!sd.s.auto;
  clearInterval(sdTimer); sdTimer = null; beep(440, 250);
  if (v < 1.5) { CO.redo = null; openSet(sd.bi, sd.si); say("Faux départ. Remonte quand tu veux."); return; }
  if (tg && v < tg * (auto ? 0.95 : 0.5)) { CO.redo = {v}; openSet(sd.bi, sd.si); return; }   // chute avant la cible : on propose de refaire
  saveSet(v); }   // tenue au maximum, ou cible presque atteinte : la chute marque la fin, le temps est gardé

// ---------- la boucle : une image analysée, une décision ----------
function coLoop(){ if (!CO.on) return; CO.raf = requestAnimationFrame(coLoop);
  const v = CO.vid, now = performance.now(); if (!v || v.readyState < 2 || v.currentTime === CO.lastTs || document.hidden) return; CO.lastTs = v.currentTime;
  let r = null; try { r = CO.pl.detectForVideo(v, now); } catch(e) { return; }
  CO.lm = r && r.landmarks && r.landmarks[0] || null; const body = coBody(CO.lm); if (body) CO.seen = now;
  coDraw(body); if (!CO.take || !sd || !$("sd").open) return;
  if (CO.rep) { if (sd.mode === "idle") { coRepTick(body, now); coRepEnd(now); } coUi(); return; }
  const ms = sd.b.ms, ok = coIn(body, CO.fam, ms);
  if (!body && now - CO.seen > 2500 && now - CO.lostSay > 15000 && sd.mode === "idle") { CO.lostSay = now; say("Recule un peu : je dois te voir des mains aux pieds.", true); }
  if (sd.mode === "idle") {
    if (ok) { if (!CO.inSince) CO.inSince = now; if (now - CO.inSince >= 350) coGo(now); }
    else { CO.inSince = 0; if (CO.redo && now - CO.redo.t > CO_PASS * 1000) { const keep = CO.redo.v; CO.redo = null; saveSet(keep); } } }
  else if (sd.mode === "run") {
    if (ok) { CO.outSince = 0; coCue(body, ms, now); }
    else { if (!CO.outSince) CO.outSince = now; if (now - CO.outSince >= 500) coFall(); } }
  coUi(ok); }
// une correction à la fois, si le défaut dure plus d'une seconde ; jamais plus d'une toutes les 6 secondes, ni dans les 3 dernières avant la cible
function coCue(body, ms, now){ const f = coFault(body, CO.fam, ms), held = (now - sd.t0) / 1000, left = sd.tg ? sd.tg - held : 99;
  if (!f) { CO.faultK = ""; if (!CO.good && held > 4 && left > 4 && now - CO.cueT > 6000) { CO.good = true; CO.cueT = now; say("C’est propre. Garde ça.", true); } return; }
  if (f[0] !== CO.faultK) { CO.faultK = f[0]; CO.faultT = now; return; }
  if (now - CO.faultT > 1000 && now - CO.cueT > 6000 && left > 3) { CO.cueT = now; CO.good = false; say(f[1], true); } }

// ---------- l'écran : l'image de la caméra, le squelette, l'état ----------
const CO_BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
function coDraw(body){ const cv = CO.cv, cx = CO.cx, v = CO.vid; if (!cx || !v.videoWidth) return;
  if (cv.width !== v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
  cx.clearRect(0, 0, cv.width, cv.height); const lm = CO.lm; if (!lm) return;
  cx.lineWidth = Math.max(3, cv.width / 120); cx.lineCap = "round"; cx.strokeStyle = CO.ok ? getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || "#e2b04a" : "rgba(255,255,255,.85)";
  CO_BONES.forEach(([a, b]) => { if (coV(lm[a]) < 0.4 || coV(lm[b]) < 0.4) return; cx.beginPath(); cx.moveTo(lm[a].x * cv.width, lm[a].y * cv.height); cx.lineTo(lm[b].x * cv.width, lm[b].y * cv.height); cx.stroke(); }); }
function coUi(ok){ CO.ok = !!ok; const box = $("coBox"), btn = $("sdCam"); if (btn) btn.setAttribute("aria-pressed", coWant() ? "true" : "false"); if (!box) return;
  const show = !!(coWant() && $("sd").open && CO.take); box.hidden = !show; $("sdArt").hidden = show; if (!show) return;
  const st = $("coSt"), mode = sd && sd.mode;
  st.textContent = !CO.on ? "Le coach se prépare…" : !CO.lm || performance.now() - CO.seen > 1500 ? "Je ne te vois pas en entier" : mode === "rest" ? "Repos" : CO.rep ? (CO.rep.n ? CO.rep.n + (CO.rep.n > 1 ? " répétitions" : " répétition") : "Je compte") : mode === "run" ? "Je compte" : CO.redo ? "Remonte, ou reste debout pour passer" : ok ? "En position" : "Mets-toi en position";
  st.className = "cost" + (mode === "run" || ok || (CO.rep && CO.rep.n) ? " on" : ""); }

// ---------- branchement ----------
{ const box = $("coBox"); if (box) { CO.vid = box.querySelector("video"); CO.cv = box.querySelector("canvas"); CO.cx = CO.cv.getContext("2d"); }
  const btn = $("sdCam"), ok = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly);
  if (btn) { btn.hidden = !ok; btn.onclick = async () => { S.coach = coWant() ? 0 : 1; save();
    if (coWant()) { toast("Coach caméra : pose le téléphone au sol, de profil, à 2 ou 3 mètres. Dès que tu es en position, le chrono part. L’image reste dans le téléphone."); if (sd && $("sd").open && sd.mode === "idle") coTake(); }
    else { coStop(); CO.take = false; coUi(); if (sd && $("sd").open && sd.mode === "idle") openSet(sd.bi, sd.si); } }; } }
$("sd").addEventListener("close", () => { CO.take = false; coStop(); });
