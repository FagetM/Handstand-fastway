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
  return {sh, hip, wr, an, L, elbow:coAng(P(11), P(13), P(15)), shoulder:coAng(P(23), P(11), P(13)), hipA:coAng(P(11), P(23), P(27)), knee:coAng(P(23), P(25), P(27))}; }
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
      toast(no ? "Sans accès à la caméra, le coach ne peut pas te voir. Autorise-la dans les réglages du navigateur." : "Le coach n’a pas pu démarrer sur ce téléphone."); return false; }
    finally { CO.starting = null; } })();
  return CO.starting; }
function coStop(){ CO.on = false; cancelAnimationFrame(CO.raf); CO.raf = 0; if (CO.stream) CO.stream.getTracks().forEach(t => t.stop()); CO.stream = null; if (CO.vid) CO.vid.srcObject = null;
  if (CO.wake) { CO.wake.release().catch(()=>{}); CO.wake = null; } CO.lm = null; CO.redo = null; coUi(); }

// ---------- la séance : le coach prend la main sur les tenues qu'il sait reconnaître ----------
// appelé à l'ouverture de chaque série ; vrai si c'est le coach qui lancera le chrono (la séance n'appuie alors pas sur Démarrer toute seule)
function coTake(){
  const b = sd && sd.b, fam = S.coach && sd && !sd.fx && b.kind === "hold" ? coFam(b.ms) : null;
  CO.take = !!fam; CO.fam = fam; CO.inSince = CO.outSince = 0; CO.faultK = ""; CO.good = false; CO.cueT = performance.now();
  if (!fam) { CO.redo = null; coUi(); return false; }
  if (!CO.on) coStart();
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
function coUi(ok){ CO.ok = !!ok; const box = $("coBox"), btn = $("sdCam"); if (btn) btn.setAttribute("aria-pressed", S.coach ? "true" : "false"); if (!box) return;
  const show = !!(S.coach && $("sd").open && CO.take); box.hidden = !show; $("sdArt").hidden = show; if (!show) return;
  const st = $("coSt"), mode = sd && sd.mode;
  st.textContent = !CO.on ? "Le coach se prépare…" : !CO.lm || performance.now() - CO.seen > 1500 ? "Je ne te vois pas en entier" : mode === "rest" ? "Repos" : mode === "run" ? "Je compte" : CO.redo ? "Remonte, ou reste debout pour passer" : ok ? "En position" : "Mets-toi en position";
  st.className = "cost" + (mode === "run" || ok ? " on" : ""); }

// ---------- branchement ----------
{ const box = $("coBox"); if (box) { CO.vid = box.querySelector("video"); CO.cv = box.querySelector("canvas"); CO.cx = CO.cv.getContext("2d"); }
  const btn = $("sdCam"), ok = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly);
  if (btn) { btn.hidden = !ok; btn.onclick = async () => { S.coach = !S.coach; save();
    if (S.coach) { toast("Coach caméra : pose le téléphone au sol, de profil, à 2 ou 3 mètres. Dès que tu es en position, le chrono part. L’image reste dans le téléphone."); if (sd && $("sd").open && sd.mode === "idle") coTake(); }
    else { coStop(); CO.take = false; coUi(); if (sd && $("sd").open && sd.mode === "idle") openSet(sd.bi, sd.si); } }; } }
$("sd").addEventListener("close", () => { CO.take = false; coStop(); });
