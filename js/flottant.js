// Fenêtre flottante : la séance continue dans un petit cadre, par-dessus une vidéo, de la musique ou une autre app.
// C'est l'« image dans l'image » du navigateur : le cadre est une vidéo fabriquée à partir d'un dessin (personnage, chrono, consigne).
// On regarde le cadre, on ne tape pas dedans ; ses boutons (pause, suivant) pilotent la séance. Le reste se note dans l'app.
const FL = {on:false, vid:null, cv:null, cx:null, wk:null, img:{}, name:"", t0:0};
const flIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const flOk = () => !!(document.pictureInPictureEnabled && window.HTMLCanvasElement && HTMLCanvasElement.prototype.captureStream && window.MediaStream)
  && !(flIOS && (navigator.standalone || matchMedia("(display-mode: standalone)").matches));   /* iPhone : refusé aux apps installées sur l'écran d'accueil */
const FW = 480, FH = 270;

// une horloge dans un worker : en arrière-plan, les minuteries de la page ralentissent, pas celles du worker
function flClock(on){
  if (!FL.wk && on) { try { FL.wk = new Worker(URL.createObjectURL(new Blob(["let t=0;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data)}"], {type:"text/javascript"}))); FL.wk.onmessage = flTick; } catch(e) { FL.wk = null; } }
  if (FL.wk) FL.wk.postMessage(on ? 100 : 0);
  clearInterval(FL.iv); FL.iv = 0; if (on && !FL.wk) FL.iv = setInterval(flTick, 100);   /* sans worker : une minuterie ordinaire */
}
// l'app cachée derrière la vidéo : on fait battre aussi le chrono de la séance, pour que le décompte et les enchaînements restent à l'heure
function flTick(){ if (!FL.on) return; if (document.hidden && sdTimer && sdTick) { try { sdTick(); } catch(e){} } flDraw(); }

const flCol = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888";
function flImg(src){ let im = FL.img[src]; if (!im) { im = FL.img[src] = new Image(); im.src = src; } return im.complete && im.naturalWidth ? im : null; }
function flWrap(cx, t, x, y, w, lh, max){ const words = String(t || "").split(/\s+/).filter(Boolean); let line = "", n = 0;
  for (let i = 0; i < words.length; i++) { const test = line ? line + " " + words[i] : words[i];
    if (cx.measureText(test).width > w && line) { if (++n === max) { while (line && cx.measureText(line + "…").width > w) line = line.slice(0, -1); cx.fillText(line + "…", x, y); return y + lh; } cx.fillText(line, x, y); y += lh; line = words[i]; }
    else line = test; }
  if (line) { cx.fillText(line, x, y); y += lh; } return y; }
const flShown = id => { const e = $(id); return e && !e.hidden && e.style.display !== "none"; };

function flDraw(){
  const cx = FL.cx; if (!cx) return; const C = FL.col, open = $("sd").open;
  cx.fillStyle = C.bg; cx.fillRect(0, 0, FW, FH);
  // le personnage, à gauche : la même animation que dans la séance
  const sp = open && $("sdArt").querySelector(".sp"); let tx = 24;
  if (sp) { const R = SPR[sp.dataset.anim], c = R && Math.min(R.n, COLS), im = R ? flImg(R.url) : flImg("anim/still_" + stillOf(sp.dataset.pose) + ".webp");
    cx.fillStyle = C.raise; cx.beginPath(); cx.arc(FH / 2, FH / 2, FH / 2 - 16, 0, Math.PI * 2); cx.fill();
    if (im) { if (R) { const f = Math.floor((performance.now() - FL.t0) * SPF / 1000) % R.n, s = im.naturalWidth / c; cx.drawImage(im, (f % c) * s, Math.floor(f / c) * s, s, s, 6, 6, FH - 12, FH - 12); }
      else cx.drawImage(im, 6, 6, FH - 12, FH - 12); }
    tx = FH + 8; }
  const w = FW - tx - 20; cx.textBaseline = "top"; cx.textAlign = "left";
  if (!open) {   // séance fermée : finie, ou mise en pause avec la croix
    let left = null; try { left = nextSet(); } catch(e) {}
    cx.fillStyle = C.acc; cx.font = "800 30px " + C.font; let y = flWrap(cx, left ? "Séance en pause" : "Séance terminée", 24, 60, FW - 48, 38, 2);
    cx.fillStyle = C.txt; cx.font = "600 21px " + C.font; flWrap(cx, left ? "Reviens dans l’app pour reprendre." : "Bravo. Reviens dans l’app pour dire comment ça s’est passé.", 24, y + 14, FW - 48, 28, 3); return;
  }
  let y = 22; cx.fillStyle = C.mut; cx.font = "600 17px " + C.font; y = flWrap(cx, $("sdS").textContent, tx, y, w, 22, 2);
  cx.fillStyle = C.txt; cx.font = "800 24px " + C.font; y = flWrap(cx, $("sdT").textContent, tx, y + 4, w, 29, 2);
  const ck = $("sdClock");
  if (flShown("sdClock")) { const k = ck.classList, paused = k.contains("paused");
    cx.fillStyle = k.contains("hit") ? C.acc : k.contains("count") || paused ? C.mut : C.txt; cx.font = "300 72px " + C.font; cx.fillText(ck.textContent, tx, y + 6); y += 84;
    if (paused) { cx.fillStyle = C.acc; cx.font = "700 18px " + C.font; cx.fillText("En pause", tx, y); y += 24; } }
  // ce que le cadre ne peut pas faire : noter des répétitions
  const note = flShown("sdReps") || $("sdCnt") ? "Note tes répétitions dans l’app." : "";
  cx.fillStyle = note ? C.acc : C.mut; cx.font = (note ? "700 " : "600 ") + "16px " + C.font; flWrap(cx, note || $("sdHint").textContent, tx, Math.max(y + 4, FH - 64), w, 21, 2);
  // le titre de la vidéo suit l'exercice (il s'affiche sur certains téléphones)
  const nm = $("sdT").textContent; if (nm !== FL.name && navigator.mediaSession && window.MediaMetadata) { FL.name = nm; try { navigator.mediaSession.metadata = new MediaMetadata({title:nm, artist:"Gymnastic Yoga"}); } catch(e){} }
  if (navigator.mediaSession) try { navigator.mediaSession.playbackState = sd && sd.paused ? "paused" : "playing"; } catch(e){}
}

// les boutons du cadre : pause et reprise du chrono, « suivant » = le bouton principal de la séance (Démarrer, Stop, Passer le repos…)
function flGo(){ if (!$("sd").open || !sd) return; if (sd.paused) { setPause(false); return; }
  if (sd.mode === "count" || !flShown("sdGo") || $("sdGo").disabled || flShown("sdReps") || $("sdCnt")) return; $("sdGo").click(); }
function flMedia(on){ const ms = navigator.mediaSession; if (!ms) return;
  const H = {play:() => { if (sd && sd.paused) setPause(false); }, pause:() => { if (sdTimer) setPause(true); }, nexttrack:flGo};
  Object.keys(H).forEach(k => { try { ms.setActionHandler(k, on ? H[k] : null); } catch(e){} });
  if (!on) try { ms.metadata = null; ms.playbackState = "none"; } catch(e){} }

async function flOpen(){
  if (FL.on) { try { await document.exitPictureInPicture(); } catch(e){} return; }
  if (!FL.cv) { FL.cv = document.createElement("canvas"); FL.cv.width = FW; FL.cv.height = FH; FL.cx = FL.cv.getContext("2d");
    const v = FL.vid = document.createElement("video"); v.muted = true; v.playsInline = true; v.disablePictureInPicture = false;
    v.addEventListener("leavepictureinpicture", flStop); }
  FL.col = {bg:flCol("--bg"), raise:flCol("--raise"), txt:flCol("--txt"), mut:flCol("--mut"), acc:flCol("--acc"), font:'"Nunito", ui-rounded, system-ui, sans-serif'};
  FL.t0 = performance.now(); FL.name = ""; FL.on = true; flDraw();
  try {
    if (!FL.vid.srcObject) FL.vid.srcObject = FL.cv.captureStream(12);
    await FL.vid.play(); await FL.vid.requestPictureInPicture();
  } catch(e) { FL.on = false; toast(e && e.name === "NotAllowedError" ? "Touche encore une fois le bouton pour faire flotter la séance." : "Ton téléphone n’a pas accepté la fenêtre flottante."); return; }
  flClock(true); flMedia(true); $("sdPip").setAttribute("aria-pressed", "true");
  if (!S.seenPip) { S.seenPip = 1; save(); toast("La séance flotte dans un coin : lance ta vidéo ou ta musique. Pause et Suivant sont dans la petite fenêtre."); }
}
function flStop(){ FL.on = false; flClock(false); flMedia(false); const b = $("sdPip"); if (b) b.setAttribute("aria-pressed", "false"); }

{ const b = $("sdPip"); if (b) { b.hidden = !flOk(); b.onclick = flOpen; } }
// séance fermée pendant que le cadre flotte : il le dit (fini ou en pause), et se range quand on revient dans l'app
$("sd").addEventListener("close", () => { if (FL.on) flDraw(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && FL.on && !$("sd").open && document.pictureInPictureElement) document.exitPictureInPicture().catch(()=>{}); });
