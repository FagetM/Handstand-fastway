// Personnage 3D : un mannequin articulé construit avec des formes simples, posé selon le dernier jalon validé,
// habillable (tenue choisie dans le vestiaire) et capable de fêter un passage de niveau.
// Chargé à la demande ; si WebGL ou ce module manquent, l'app garde la silhouette 2D.
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

// Le personnage sculpté (perso/athlete.glb, fabriqué par tools/perso3d/) : un fichier chargé une fois, relu pour chaque scène.
// S'il manque, le mannequin en formes simples reste à l'écran.
let ATH_BUF = null;
const athleteBuffer = () => ATH_BUF || (ATH_BUF = fetch(new URL("./perso/athlete.glb", import.meta.url)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));

const PI = Math.PI;
// Angles en radians. pitch : bascule du corps vers l'avant (π = tête en bas). arm / hip : flexion (négatif = vers l'avant).
// armZ / hipZ : écartement latéral. knee : flexion (positif). elbow : flexion (négatif). Valeurs à deux éléments : [gauche, droite].
export const POSES = {
  stand:      {pitch:0,    arm:[0.08,0.08],   armZ:[0.13,0.13], elbow:[-0.22,-0.22], hip:[0,0],        hipZ:[0.05,0.05], knee:[0,0],     head:0},
  cheer:      {pitch:0,    arm:[-2.75,-2.75], armZ:[0.5,0.5],   elbow:[-0.25,-0.25], hip:[0,0],        hipZ:[0.12,0.12], knee:[0,0],     head:0.25},
  crouch:     {pitch:0.25, arm:[0.5,0.5],     armZ:[0.2,0.2],   elbow:[-0.7,-0.7],   hip:[-1.0,-1.0],  hipZ:[0.08,0.08], knee:[1.5,1.5], head:-0.1},
  hs:         {pitch:PI,   arm:[-PI,-PI],     armZ:[0,0],       hip:[0,0],        hipZ:[0,0],       knee:[0,0],     head:-0.35},
  hs_split:   {pitch:PI,   arm:[-PI,-PI],     armZ:[0,0],       hip:[-0.75,0.75], hipZ:[0,0],       knee:[0,0],     head:-0.35},
  hs_straddle:{pitch:PI,   arm:[-PI,-PI],     armZ:[0,0],       hip:[0,0],        hipZ:[0.7,0.7],   knee:[0,0],     head:-0.35},
  hs_tuck:    {pitch:PI+0.03, arch:0.1, arm:[-PI,-PI], armZ:[0,0],    hip:[-1.9,-1.9],  hipZ:[0,0],       knee:[2.1,2.1], head:-0.35},
  hs_seven1:  {pitch:PI+0.14,arm:[-PI-0.08,-PI-0.08],armZ:[0,0],  hip:[-1.7,0.05],     hipZ:[0,0],       knee:[0,0],     head:-0.45},
  // le 7 : bassin au-dessus des mains (légèrement en arrière), jambes tendues fermées à l'équerre, à l'horizontale ou un peu au-dessus
  hs_seven:   {pitch:PI+0.18,arm:[-PI,-PI],      armZ:[0,0],      hip:[-1.75,-1.75],hipZ:[0,0],       knee:[0,0],     head:-0.5, arch:0.05},   // épaules légèrement devant, dos jamais creusé
  oahs:       {pitch:PI,   arm:[-PI,-0.2],    armZ:[0.32,1.35], hip:[0,0],        hipZ:[0.55,0.55], knee:[0,0],     head:-0.3, roll:0.4},   // bras d'appui vertical, bassin au-dessus de la main
  pl_lean:    {pitch:1.225, arm:[-0.9,-0.9], armZ:[0,0],       hip:[0,0],        hipZ:[0,0],       knee:[0,0],     head:-0.5},
  pl_tuck:    {pitch:1.4, arm:[-1.3,-1.3], armZ:[0,0], arch:0.3, hip:[-2.65,-2.65], hipZ:[0,0], knee:[2.55,2.55], head:-0.6},   // dos arrondi, épaules devant les mains
  pl_adv:     {pitch:1.57, arm:[-1.12,-1.12], armZ:[0,0],       hip:[-1.55,-1.55],hipZ:[0,0],       knee:[2.0,2.0], head:-0.6},
  pl_frog:    {pitch:1.57, arm:[-1.08,-1.08],   armZ:[0,0],       hip:[-0.9,-0.9],  hipZ:[0.55,0.55], knee:[1.7,1.7], head:-0.6},
  pl_pike:    {pitch:1.57, arm:[-1.08,-1.08], armZ:[0,0],       hip:[-0.28,-0.28],hipZ:[0.55,0.55], knee:[0,0],     head:-0.6},
  pl_straddle:{pitch:1.57, arm:[-1.02,-1.02], armZ:[0,0],       hip:[0,0],        hipZ:[0.6,0.6],   knee:[0,0],     head:-0.7},
  pl_1legP:   {pitch:1.57, arm:[-1.12,-1.12], armZ:[0,0], hip:[-1.55,0], hipZ:[0,0], knee:[2.0,0], head:-0.6},   // advanced tuck, une jambe tendue derrière
  pl_pdown:   {feet:true, pitch:1.34, arm:[-0.3,-0.3], armZ:[0.15,0.15], elbow:[-1.3,-1.3], hip:[-0.05,-0.05], hipZ:[0,0], knee:[0,0], head:-0.6, point:0},   // pompe pseudo planche, en bas
  pl_full:    {pitch:1.57, arm:[-0.95,-0.95],   armZ:[0,0],       hip:[0,0],        hipZ:[0,0],       knee:[0,0],     head:-0.7},
  hs_flag:    {pitch:PI,   arm:[-PI,-PI],     armZ:[0,0.5],     hip:[0,0],        hipZ:[1.8,-0.4],  knee:[0,0],     head:-0.3, roll:-0.1},   // drapeau : le bassin part d'un côté, la jambe basse passe sous l'horizontale
  crow:       {pitch:1.2,  arm:[-0.75,-0.75], armZ:[0.1,0.1],   elbow:[-0.9,-0.9],   hip:[-2.25,-2.25],hipZ:[0.4,0.4],   knee:[2.5,2.5], head:-0.7},
  lever:      {pitch:1.57, arm:[-0.2,-0.2],   armZ:[0,0],       elbow:[-1.0,-1.0], hip:[0,0],        hipZ:[0.08,0.08], knee:[0,0],     head:-0.8},
};
// postures de passage, utilisées seulement pendant les transitions
Object.assign(POSES, {
  fold: {pitch:1.9,  arm:[-1.9,-1.9],   armZ:[0,0], hip:[-1.9,-1.9],   hipZ:[0,0],       knee:[0.15,0.15], head:-0.4},
  // montée en fente : bras tendus au-dessus de la tête, grand pas en avant genou fléchi (le bassin descend), puis bascule d'un bloc
  // accroupi pour poser les mains : genoux fléchis, bassin bas (avant la planche, les pompes, la montée face au mur)
  squat:{pitch:0.85, arch:0.1, arm:[-1.25,-1.25], armZ:[0.12,0.12], elbow:[-0.1,-0.1], hip:[-2.1,-2.1], hipZ:[0.18,0.18], knee:[2.15,2.15], head:-0.25, point:0},
  // appui sur barres ou parallettes, jambes groupées : bras tendus (haut) puis coudes à 90° (bas)
  sup_up:{pitch:0.05, arch:0.15, arm:[-0.25,-0.25], armZ:[0.12,0.12], elbow:[0,0], hip:[-2.25,-2.25], hipZ:[0.1,0.1], knee:[2.45,2.45], head:-0.1},   // en appui sur parallettes, genoux groupés devant
  sup_dn:{pitch:0.2, arch:0.15, arm:[0.65,0.65], armZ:[0.12,0.12], elbow:[-1.55,-1.55], hip:[-2.55,-2.55], hipZ:[0.1,0.1], knee:[2.5,2.5], head:-0.3},   // coudes à 90°, buste penché, genoux groupés
  reach:{pitch:0,    arm:[-2.95,-2.95], armZ:[0.05,0.05], hip:[0,0],      hipZ:[0.03,0.03], knee:[0,0],      head:0.05},
  lunge:{pitch:0.15, arm:[-3.0,-3.0],   armZ:[0.05,0.05], hip:[-1.5,0.8], hipZ:[0.04,0.04], knee:[1.5,0.08], head:0, point:0},   // genou avant à 90°, jambe arrière loin derrière
  tip:  {pitch:0.95, arch:-0.1, arm:[-3.0,-3.0], armZ:[0.05,0.05], hip:[-2.1,0.1], hipZ:[0.03,0.03], knee:[1.3,0], head:-0.15, point:0},
  plant:{pitch:1.62, arch:-0.15, arm:[-1.62,-1.62], armZ:[0.05,0.05], hip:[-2.5,-0.2], hipZ:[0,0], knee:[2.1,0], head:-0.45, point:0.4},
  kick: {pitch:2.45, arm:[-2.5,-2.5],   armZ:[0,0], hip:[-1.75,0.3],   hipZ:[0,0],       knee:[0.75,0],    head:-0.4},
  pike: {pitch:2.3,  arm:[-2.45,-2.45], armZ:[0,0], hip:[-1.15,-1.15], hipZ:[0.35,0.35], knee:[0,0],       head:-0.45},
});
const VIA = {fold:1, kick:1, pike:1, fold_s:1};
const FEET = {stand:1, cheer:1, crouch:1, pl_lean:1, fold:1, reach:1, lunge:1, tip:1, squat:1};
const cat = n => n.startsWith("pl_") || n.startsWith("lv_") || n === "crow" || n === "lever" ? "pl" : n.startsWith("hs") || n === "oahs" || n === "kick" || n === "pike" ? "hs" : "up";
// Chemin d'une posture à l'autre : [posture, durée en secondes]. On passe par un vrai mouvement
// (flexion puis lancer de jambe pour monter en équilibre, descente carpée pour aller en planche…).
function route(a, b){
  const A = cat(a), B = cat(b);
  if (A === "up" && B === "hs") return [["reach",0.3],["lunge",0.35],["tip",0.3],["plant",0.2],["kick",0.25],[b,0.55]];
  if (A === "hs" && B === "up") return [["kick",0.35],["plant",0.3],["tip",0.3],["lunge",0.35],[b,0.45]];   // on redescend une jambe après l'autre, en fente
  if (A === "up" && B === "pl") return b === "pl_lean" ? [["squat",0.45],[b,0.5]] : [["squat",0.45],["pl_lean",0.45],[b,0.55]];
  if (A === "pl" && B === "up") return a === "pl_lean" ? [["squat",0.45],[b,0.5]] : [["pl_lean",0.4],["squat",0.4],[b,0.5]];
  if (A !== B) return [["pike",0.5],[b,0.65]];
  // en appui sur les mains au sol (gainage, pompes) : on ramène les pieds, accroupi, avant de se relever
  if (/^(c2w_0|pu_down)$/.test(a) && b === "stand") return [["squat",0.45],[b,0.5]];
  return [[b,0.75]];
}
const back = t => { const c = 1.6, u = t - 1; return 1 + (c + 1)*u*u*u + c*u*u; };      // arrivée avec un léger dépassement          // postures en appui sur les pieds (ou pieds + mains)
// ---------- Animations propres à chaque jalon ----------
const P = (base, o) => Object.assign({}, POSES[base], o);
const mirror = p => Object.assign({}, p, {hipY:p.hipY ? [p.hipY[1],p.hipY[0]] : undefined, arm:[p.arm[1],p.arm[0]], armZ:[p.armZ[1],p.armZ[0]], elbow:p.elbow ? [p.elbow[1],p.elbow[0]] : undefined, hip:[p.hip[1],p.hip[0]], hipZ:[p.hipZ[1],p.hipZ[0]], knee:[p.knee[1],p.knee[0]], roll:-(p.roll || 0), one:p.one ? -p.one : p.one, twist:p.twist != null ? -p.twist : undefined}); // un bras : l'appui change de main
Object.assign(POSES, {
  // poitrine face au mur : dos au mur au départ, mains au sol, on remonte les pieds le long du mur en rapprochant les mains
  pu_down:  {point:0, feet:true, pitch:1.37, arm:[-0.55,-0.55], armZ:[0.2,0.2], elbow:[-1.45,-1.45], hip:[-0.1,-0.1], hipZ:[0,0], knee:[0,0], head:-0.6},
  c2w_0:    {point:0, feet:true, pitch:1.31, arm:[-1.31,-1.31], armZ:[0,0], hip:[-0.15,-0.15], hipZ:[0,0], knee:[0,0], head:-0.6},
  c2w_1:    {point:0, pitch:2.0, arm:[-2.0,-2.0], armZ:[0,0], hip:[-0.75,-0.55], hipZ:[0,0], knee:[0.5,0.2], head:-0.5},
  c2w_2:    {pitch:2.6, arm:[-2.6,-2.6], armZ:[0,0], hip:[-0.45,-0.2], hipZ:[0,0], knee:[0.25,0], head:-0.4},
  hs_cw1:   P("hs", {roll:1.15, hipZ:[0.8,0.8], feet:true}),                                             // sortie en roue : on bascule sur le côté…
  hs_cw2:   {pitch:PI, roll:PI, arm:[0.1,0.1], armZ:[0.3,0.3], elbow:[-0.2,-0.2], hip:[0,0], hipZ:[0.25,0.25], knee:[0,0], head:0, feet:true},   // …et on retombe debout
  hs_cw3:   {pitch:PI, roll:PI, arm:[0.08,0.08], armZ:[0.13,0.13], elbow:[-0.22,-0.22], hip:[0,0], hipZ:[0.05,0.05], knee:[0,0], head:0, feet:true},
  hs_splitM:mirror(POSES.hs_split),
  hs_split2:P("hs_split", {hip:[-0.5,0.95]}),
  hs_tuck90:P("hs", {pitch:PI+0.05, arm:[-PI,-PI], arch:0.1, hip:[-1.62,-1.62], knee:[1.9,1.9], head:-0.45}),
  hs_headin:P("hs", {head:0.6}),
  hs_7headin:P("hs_seven", {head:0.55}),
  hs_flagM: mirror(POSES.hs_flag),
  hs_flagLo:P("hs_flag", {roll:0.44, armZ:[0.44,-0.44], hipZ:[2.0,-0.25]}),
  hs_flagLoM:mirror(P("hs_flag", {roll:0.44, armZ:[0.44,-0.44], hipZ:[2.0,-0.25]})),
  lv_crow0: {pitch:1.2, arch:0.35, arm:[-0.9,-0.9], elbow:[-0.6,-0.6], armZ:[0.2,0.2], hip:[-2.2,-2.2], hipZ:[0.7,0.7], hipY:[0.5,0.5], knee:[2.3,2.3], head:-0.6, feet:true},   // accroupi, mains posées, genoux ouverts
  lv_frog:  {pitch:1.32, arch:0.3, arm:[-0.75,-0.75], elbow:[-1.1,-1.1], armZ:[0.25,0.25], hip:[-2.3,-2.3], hipZ:[0.75,0.75], hipY:[0.6,0.6], knee:[2.4,2.4], head:-0.9},         // grenouille : genoux posés à l'extérieur des coudes, bras fléchis
  lv_crow:  {pitch:1.42, arch:0.35, arm:[-1.0,-1.0], elbow:[-0.5,-0.5], armZ:[0.2,0.2], hip:[-2.45,-2.45], hipZ:[0.6,0.6], hipY:[0.4,0.4], knee:[2.5,2.5], head:-1.0},           // corbeau : bassin plus haut, bras presque tendus
  hs_mex:   {pitch:PI + 0.5, arch:-0.8, arm:[-PI + 0.15,-PI + 0.15], armZ:[0,0], hip:[0.35,0.35], hipZ:[0,0], knee:[0.45,0.45], head:-0.9},
  hs_hspu:  P("hs", {pitch:PI + 0.15, arm:[-PI + 0.75,-PI + 0.75], elbow:[-1.9,-1.9], armZ:[0.15,0.15], head:-0.7}),
  hs_shiftL:P("hs_straddle", {roll:0.14, armZ:[0,0.16]}),
  hs_shiftR:mirror(P("hs_straddle", {roll:0.14, armZ:[0,0.16]})),
  hs_finger:P("oahs", {arm:[-PI,-PI], armZ:[0.14,0.34], roll:-0.04}),   // main libre posée sur le bout des doigts
  hs_oastr: P("oahs", {arm:[-PI,-PI], armZ:[0.2,0.4], roll:0.06}),     // main libre au sol, bras tendu, loin sur le côté // main libre au sol, loin sur le côté
  hs_oafull:P("oahs", {arm:[-PI,-0.2], armZ:[0.32,1.3], roll:0.4, one:1}), // bras libre en balancier, bassin au-dessus de la main
  fold_s:   P("fold", {hipZ:[0.55,0.55]}),
  // montée jambes serrées : forte compression, hanches fermées, puis ouverture ; jambes écartées : on ouvre seulement une fois le bassin en haut
  hs_wsplit:P("hs", {hip:[0,0.8]}), hs_wsplitM:P("hs", {hip:[0.8,0]}),
  pk1:P("pike", {pitch:2.2, arch:0.35, arm:[-2.05,-2.05], hip:[-2.5,-2.5], hipZ:[0.03,0.03]}),
  pk2:P("hs_seven", {pitch:2.75, arch:0.25, arm:[-2.6,-2.6], hip:[-1.9,-1.9]}),
  sp2:P("hs_straddle", {pitch:2.7, arch:0.25, arm:[-2.55,-2.55], hip:[-1.7,-1.7], hipZ:[0.95,0.95]}),
  hs_spress:P("pike", {pitch:1.78, arch:0.35, arm:[-1.65,-1.65], hip:[-2.0,-2.0], hipZ:[0.85,0.85]}),   // épaules loin devant les doigts, bassin haut
  hs_stal0: {pitch:0.05, arch:0.32, arm:[-0.3,-0.3], armZ:[0.12,0.12], hip:[-2.15,-2.15], hipZ:[0.85,0.85], knee:[0,0], head:-0.15},     // équerre écartée, jambes au-dessus de l'horizontale
  hs_stal1: {pitch:1.05, arch:0.4, arm:[-1.35,-1.35], armZ:[0.05,0.05], hip:[-2.6,-2.6], hipZ:[1.05,1.05], knee:[0,0], head:-0.5},      // le bassin monte derrière, jambes le long des bras
  // de l'équerre (L-sit, jambes serrées) à l'équilibre : le bassin monte derrière, les jambes restent serrées et passent au-dessus
  lsit0:    {palm:1, pitch:0.05, arch:0.3, arm:[-0.3,-0.3], armZ:[0.22,0.22], hip:[-1.75,-1.75], hipZ:[0.03,0.03], knee:[0,0], head:-0.1},
  lsit1:    {pitch:1.0, arch:0.4, arm:[-1.3,-1.3], armZ:[0.26,0.26], hip:[-2.75,-2.75], hipZ:[0.03,0.03], knee:[0,0], head:-0.5},
  lsit2:    {pitch:1.9, arch:0.3, arm:[-2.0,-2.0], armZ:[0.2,0.2], hip:[-2.8,-2.8], hipZ:[0.03,0.03], knee:[0,0], head:-0.5},
  // assis jambes tendues (serrées ou écartées), entre l'accroupi et l'équerre : les pieds ne traversent plus le sol
  sit:      {palm:1, feet:true, pitch:0, arch:0.3, arm:[-0.25,-0.25], armZ:[0.22,0.22], hip:[-1.57,-1.57], hipZ:[0.03,0.03], knee:[0,0], head:-0.1, point:1},
  sit_s:    {palm:1, feet:true, pitch:0, arch:0.3, arm:[-0.25,-0.25], armZ:[0.22,0.22], hip:[-1.7,-1.7], hipZ:[0.85,0.85], knee:[0,0], head:-0.1, point:1},
  hs_stal2: {pitch:1.9, arch:0.2, arm:[-2.05,-2.05], armZ:[0,0], hip:[-2.2,-2.2], hipZ:[1.05,1.05], knee:[0,0], head:-0.5},          // bassin au-dessus des épaules, jambes encore basses
  lv_croc:  P("lever", {roll:0.35, arm:[-0.2,-0.35], elbow:[-1.0,-0.2], armZ:[0,0.35]}),   // deux mains au sol, un seul coude calé dans la hanche
  lv_qdr0:  {pitch:1.15, roll:0.45, arm:[-0.85,-1.1], armZ:[0,0.3], elbow:[-0.9,-0.3], hip:[-1.7,-1.4], hipZ:[0.2,0.3], knee:[1.7,1.5], head:-0.5, feet:true},
  lv_qdr:   {pitch:1.98, roll:1.25, arch:0.3, arm:[-0.3,-1.35], armZ:[0,0.5], elbow:[-2.0,-0.3], hip:[-1.5,-0.5], hipZ:[-0.9,0.6], hipY:[0.4,0], knee:[1.4,1.4], head:0.35, feet:true},   // sur le côté, hanche posée sur le coude, tête près du sol, genoux fléchis en l'air
  lv_qdr2:  {pitch:1.98, roll:1.25, arch:0.3, arm:[-0.3,-1.35], armZ:[0,0.5], elbow:[-2.0,-0.3], hip:[-1.2,0.2], hipZ:[-1.0,0.7], hipY:[-0.5,0], knee:[0.9,1.2], head:0.35, feet:true},      // les jambes s'ouvrent en ciseaux
});
Object.assign(FEET, {fold_s:1});
// Un script : [posture, durée du mouvement en s, temps de maintien en s]. wall : mur derrière (-1) ou devant (1). cut : la boucle se referme sans retour.
POSES.lsit3 = P("pk2", {hip:[-2.2,-2.2]});   // passage jambes serrées au-dessus des mains, pieds au-dessus du sol
const UP = [["reach",0.3,0.1],["lunge",0.4,0.25],["tip",0.3,0],["plant",0.2,0],["kick",0.25,0]];
export const SCRIPTS = {
  st_bail30: {wall:1, cut:true, s:[...UP,["hs",0.5,0.8],["hs_cw1",0.45,0],["hs_cw2",0.45,0.3],["hs_cw3",0.5,0.2]], still:"hs"},
  st_bailc2w:{wall:-1, cut:true, s:[["squat",0.45,0.1],["c2w_0",0.45,0.2],["c2w_1",1.0,0.2],["c2w_2",1.2,0.2],["hs",1.5,1.0],["hs_cw1",0.45,0],["hs_cw2",0.45,0.3],["hs_cw3",0.5,0.2]], still:"hs"},
  st_split:  {wall:-1, cut:true, s:[["squat",0.45,0.1],["c2w_0",0.45,0.2],["c2w_1",1.0,0.2],["c2w_2",1.2,0.2],["hs",1.5,0.4],["hs_wsplit",0.6,0.8],["hs_wsplitM",0.7,0.8],["hs",0.6,0.3],["c2w_2",1.4,0],["c2w_1",1.2,0],["c2w_0",1.0,0.2],["squat",0.5,0],["stand",0.4,0.1]], still:"hs_wsplit"},   // on redescend en marchant le long du mur
  b1_free5:  {s:[...UP,["hs_split",0.5,1.0],["hs_split2",0.5,0.4],["hs_split",0.5,0.8]]},
  b2_free15: {s:[...UP,["hs_straddle",0.5,0.8],["hs_split",0.6,0.9],["hs_straddle",0.6,0.6]], still:"hs_straddle"},
  b2_str15:  {s:[...UP,["hs_straddle",0.5,0.3],["hs",0.5,1.6]]},
  in_str40:  {s:[...UP,["hs",0.5,2.4]]},
  in_str60:  {s:[...UP,["hs",0.5,1.2],["hs_headin",0.5,0.5],["hs",0.5,1.0]], still:"hs"},
  in_holds:  {s:[...UP,["hs",0.5,0.3],["hs_straddle",0.6,0.7],["hs_tuck",0.6,0.7],["hs_split",0.6,0.7],["hs",0.6,0.3]], still:"hs_straddle"},
  in_changes:{s:[...UP,["hs_straddle",0.45,0.1],["hs_tuck",0.45,0.1],["hs",0.45,0.1],["hs_straddle",0.45,0.1],["hs_tuck",0.45,0.1],["hs",0.45,0.3]], still:"hs_tuck"},
  in_tuck:   {s:[...UP,["hs",0.5,0.2],["hs_tuck90",0.7,1.6]]},
  in_7s:     {s:[...UP,["hs",0.5,0.2],["hs_seven1",0.7,1.5]]},
  in_7d:     {s:[...UP,["hs",0.5,0.2],["hs_seven",0.8,1.5]]},
  in_toes:   {s:[...UP,["hs",0.5,0.5],["hs_headin",0.6,1.5]]},
  in_toes7:  {s:[...UP,["hs",0.5,0.2],["hs_seven",0.7,0.3],["hs_7headin",0.5,1.3]]},
  oa_flaghoriz:{yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_flag",0.8,0.8],["hs_straddle",0.6,0.1],["hs_flagM",0.8,0.8],["hs_straddle",0.6,0.1]], still:"hs_flag"},
  oa_flagfloor:{yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.2],["hs_flagLo",1.0,0.7],["hs_straddle",0.7,0.1],["hs_flagLoM",1.0,0.7],["hs_straddle",0.7,0.1]], still:"hs_flagLo"},
  in_mexican:{s:[...UP,["hs",0.5,0.4],["hs_mex",1.0,1.8],["hs",0.8,0.2]], still:"hs_mex"},
  in_hspu:   {s:[...UP,["hs",0.5,0.3],["hs_hspu",0.7,0.15],["hs",0.6,0.15],["hs_hspu",0.7,0.15],["hs",0.6,0.15],["hs_hspu",0.7,0.15],["hs",0.6,0.4]], still:"hs_hspu"},
  oa_shift:  {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_shiftL",0.5,0.7],["hs_straddle",0.4,0.1],["hs_shiftR",0.5,0.7],["hs_straddle",0.4,0.2]], still:"hs_shiftL"},
  oa_finger: {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.7,1.8]]},
  oa_strarm: {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.3],["hs_oastr",0.7,1.5]]},
  oa_oahs:   {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.2],["hs_oafull",0.8,1.8]]},
  oa_oahs10: {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.2],["hs_oafull",0.8,2.4]]},
  oa_lift:   {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_oastr",0.6,0.6],["hs_oafull",0.5,0.6],["hs_oastr",0.5,0.6],["hs_oafull",0.5,0.6],["hs_oastr",0.5,0.3]], still:"hs_oafull"},
  oa_wall:   {wall:1, yaw:-2.74, s:[...UP,["hs_straddle",0.5,0.4],["hs_finger",0.6,0.3],["hs_oafull",0.7,1.8]], still:"hs_oafull"},
  oa_strad30:{s:[...UP,["hs_straddle",0.5,2.4]]},
  pr_straddle:{s:[["fold_s",0.5,0.3],["hs_spress",0.8,0.3],["sp2",0.6,0.2],["hs_straddle",0.6,0.3],["hs",0.5,1.0]], still:"hs_spress"},
  pr_elev:   {s:[["fold_s",0.5,0.3],["hs_spress",0.8,0.3],["sp2",0.6,0.2],["hs_straddle",0.6,0.3],["hs",0.5,1.0]], still:"hs_spress"},
  pr_walk:   {s:[["stand",0.3,0.1],["fold_s",0.6,0.3],...[0,1].flatMap(() => [["hs_spress",0.9,0.4],["fold_s",0.8,0.2]])], still:"hs_spress"},
  pr_float:  {s:[["stand",0.3,0.1],["fold_s",0.6,0.4],["hs_spress",1.0,1.6],["fold_s",0.8,0.4]], still:"hs_spress"},
  pr_wallPress:{wall:1, s:[["fold_s",0.5,0.3],["hs_spress",0.9,0.3],["sp2",0.8,0.2],["hs_straddle",0.7,0.3],["hs",0.5,1.0]], still:"hs_spress"},
  pr_1leg:   {s:[["fold",0.5,0.3],["kick",0.8,0.2],["hs_split",0.6,0.3],["hs",0.5,1.0]], still:"hs_split"},
  pr_negS:   {cut:true, s:[...UP,["hs_straddle",0.5,0.6],["hs_spress",1.6,0.1],["fold_s",0.9,0.4],["stand",0.6,0.3]], still:"hs_spress"},
  pr_stradL: {cut:true, yaw:-0.55, s:[["crouch",0.4,0],["sit_s",0.4,0],["hs_stal0",0.6,2.2],["sit_s",0.4,0],["crouch",0.5,0.1],["stand",0.4,0.1]], still:"hs_stal0"},
  pr_pike:   {s:[["fold",0.5,0.3],["pk1",0.9,0.2],["pk2",0.7,0.1],["hs",0.8,1.2]], still:"pk1"},
  pr_lsit:   {cut:true, yaw:-0.7, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,2.0],["sit",0.4,0],["crouch",0.5,0.1],["stand",0.4,0.1]], still:"lsit0"},
  pr_lsitHs: {cut:true, yaw:-0.7, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,0.6],["lsit1",0.7,0.3],["lsit2",0.6,0],["lsit3",0.6,0],["hs",0.6,0.6],["lsit3",0.6,0],["lsit2",0.6,0],["lsit1",0.6,0],["lsit0",0.6,0.3],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"lsit1"},
  pr_stalder:{cut:true, yaw:-0.55, s:[["crouch",0.4,0],["sit_s",0.4,0],["hs_stal0",0.6,0.5],["hs_stal1",0.6,0],["hs_stal2",0.55,0],["sp2",0.5,0.1],["hs_straddle",0.5,0.15],["hs",0.45,0.4],["hs_straddle",0.45,0],["sp2",0.5,0],["hs_stal2",0.55,0],["hs_stal1",0.55,0],["hs_stal0",0.6,0.35],["sit_s",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"hs_stal0"},
  lo_frog:   {cut:true, yaw:-0.7, s:[["crouch",0.45,0],["lv_crow0",0.5,0.2],["lv_frog",0.6,1.1],["lv_crow",0.7,1.1],["lv_frog",0.5,0.1],["lv_crow0",0.5,0],["crouch",0.45,0],["stand",0.4,0.1]], still:"lv_frog"},
  lo_elbow:  {s:[["squat",0.45,0],["lever",0.7,1.9]]},
  lo_croc:   {s:[["squat",0.45,0],["lever",0.6,0.4],["lv_croc",0.7,1.6]]},
  lo_qdr:    {cut:true, yaw:-0.5, s:[["crouch",0.45,0],["lv_qdr0",0.5,0.1],["lv_qdr",0.8,1.0],["lv_qdr2",0.7,0.9],["lv_qdr",0.6,0.3],["lv_qdr0",0.6,0],["crouch",0.45,0],["stand",0.4,0.1]], still:"lv_qdr2"},
  fd_plank:  {s:[["squat",0.45,0],["c2w_0",0.5,2.4]], still:"c2w_0"},
  fd_push:   {s:[["squat",0.45,0],["c2w_0",0.5,0.4],["pu_down",0.55,0.05],["c2w_0",0.5,0.15],["pu_down",0.55,0.05],["c2w_0",0.5,0.15],["pu_down",0.55,0.05],["c2w_0",0.5,0.6]], still:"pu_down"},
  fd_roue:   {cut:true, yaw:-0.15, s:[["stand",0.2,0.2],...UP,["hs_straddle",0.45,0.2],["hs_cw1",0.45,0],["hs_cw2",0.45,0.3],["hs_cw3",0.5,0.2]], still:"hs_straddle"},
  fd_dips:   {wall:"bars", yaw:-0.6, s:[["stand",0.3,0.1],["crouch",0.4,0],["sup_up",0.5,0.4],["sup_dn",0.7,0.1],["sup_up",0.6,0.2],["sup_dn",0.7,0.1],["sup_up",0.6,0.6]], still:"sup_up"},
  pl_protr:  {cut:true, s:[["squat",0.45,0],["pl_lean",0.5,0.3],["dr_leanR",0.5,0.4],["pl_lean",0.5,0.3],["dr_leanR",0.5,0.4],["pl_lean",0.5,0.4]], still:"dr_leanR"},
  pl_t2s:    {cut:true, s:[["squat",0.45,0],["pl_adv",0.6,0.5],["pl_straddle",0.8,0.8],["pl_adv",0.8,0.4],["pl_straddle",0.8,0.8],["pl_adv",0.8,0.3]], still:"pl_straddle"},
  pr_lift1:  {cut:true, yaw:-1.0, s:[["crouch",0.4,0],["f_pike0",0.5,0.4],["z_lone",0.6,1.2],["f_pike0",0.6,0.3],["z_lone",0.6,1.2],["f_pike0",0.6,0.2]], still:"z_lone"},
  fd_pike:   {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.3],["z_dog",0.8,3.0],["c2w_0",0.8,0.2]], still:"z_dog"},
  fd_c2w:    {wall:-1, s:[["squat",0.45,0.1],["c2w_0",0.45,0.2],["c2w_1",1.0,0.2],["c2w_2",1.2,0.2],["hs",1.5,1.6],["c2w_2",1.4,0],["c2w_1",1.2,0],["c2w_0",1.0,0.2]], still:"hs"},
  me:        {s:[["stand",0.3,1.2],["cheer",0.5,0.7],["stand",0.5,0.4],["cheer",0.5,0.7],["stand",0.5,0.8]], still:"stand"},
  pl_lean:   {s:[["squat",0.45,0],["pl_lean",0.5,2.2]]},
  pl_tuck:   {s:[["squat",0.45,0],["pl_lean",0.45,0.2],["pl_tuck",0.6,1.8]]},
  pl_adv:    {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.3],["pl_adv",0.6,1.6]]},
  pl_1leg:   {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_adv",0.5,0.3],["pl_1legP",0.6,1.6]]},
  pl_ppp:    {s:[["squat",0.45,0],["pl_lean",0.5,0.3],["pl_pdown",0.6,0.1],["pl_lean",0.6,0.2],["pl_pdown",0.6,0.1],["pl_lean",0.6,0.6]], still:"pl_lean"},
  pl_frog:   {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_frog",0.6,1.6]]},
  pl_pike:   {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_pike",0.7,1.6]]},
  pl_straddle:{s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_straddle",0.7,1.7]]},
  pl_full:   {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_straddle",0.6,0.3],["pl_full",0.6,1.7]]},
};// étapes intermédiaires : postures dédiées quand le geste diffère, sinon l'animation de la figure dont elles dérivent
Object.assign(POSES, {
  hs_oafullM:mirror(POSES.hs_oafull),                                   // un bras, l'autre côté (côté faible)
  hs_tflag:P("hs_tuck", {roll:-0.1, armZ:[0,0.5], hipZ:[1.2,-0.4]}), // drapeau groupé : deux mains au sol, genoux sur le côté
  pl_halfL:P("pl_full", {hip:[-0.15,-0.15], knee:[1.6,1.6]}),            // half-lay : hanches tendues, genoux pliés
  pl_tuckDn:P("pl_tuck", {elbow:[-1.2,-1.2], arm:[-0.5,-0.5], pitch:1.5}),   /* les épaules descendent en restant devant les mains */               // pompe en tuck : coudes fléchis, pieds en l'air
  pl_strN:P("pl_straddle", {hipZ:[0.3,0.3]}),                            // straddle serrée
  sitP:P("sit", {hip:[-1.85,-1.85], arch:0.45, point:1}),                // élévation en pike : talons décollés
  sitSL:P("sit_s", {hip:[-1.9,-1.9], arch:0.45, point:1}),               // élévation jambes écartées
  pkC:P("pk2", {pitch:2.5, hip:[-2.6,-2.6], arch:0.35}), pk1L:P("pk1", {pitch:2.1}),   // descente pike : bassin qui recule, pieds posés près des mains
  lsitT:P("lsit0", {pitch:0.55, arch:0.5, arm:[-0.55,-0.55], armZ:[0.1,0.1], hip:[-2.9,-2.9], knee:[2.9,2.9], head:-0.35}),                   // équerre groupée
  tuckRise:P("hs_tuck", {pitch:2.2, arm:[-2.2,-2.2]}),                   // le bassin monte en groupé
});
POSES.hs_tflagM = mirror(POSES.hs_tflag);   // drapeau groupé, autre côté
// shapes sur un bras, manna, presses planche ⇄ équilibre
Object.assign(POSES, {
  hs_oatuck: P("hs_oafull", {pitch:PI + 0.06, hip:[-1.85,-1.85], knee:[2.1,2.1], hipZ:[0.12,0.12], roll:0.45}),   // un bras groupé
  hs_oastrad:P("hs_oafull", {hipZ:[0.95,0.95], roll:0.36}),                                                       // un bras jambes écartées
  hs_oaflag: P("hs_oafull", {hipZ:[-0.5,2.2], roll:0.5}),                                                       // un bras en drapeau
  hs_fingerM:mirror(POSES.hs_finger),
  vsitC: P("lsit0", {pitch:-0.45, arch:0.4, arm:[0,0], hip:[-2.45,-2.45], head:-0.2}),                     // V-sit jambes serrées
  mannaP:{pitch:-0.6, arch:0.25, arm:[0.25,0.25], armZ:[0.18,0.18], hip:[-2.7,-2.7], hipZ:[0.03,0.03], knee:[0,0], head:-0.2},   // les mains passent derrière le bassin, épaules qui s'ouvrent
  manna: {pitch:-0.7, arch:0.1, arm:[0.5,0.5], armZ:[0.16,0.16], hip:[-2.95,-2.95], hipZ:[0.03,0.03], knee:[0,0], head:-0.25},        // équilibré sur les mains : bassin devant les mains, mains derrière, jambes au-dessus du visage — manna : épaules en extension, jambes au-dessus de la tête
  hs_pl45:P("pl_full", {pitch:2.3, arm:[-1.75,-1.75], head:-0.55}),                                               // entre la full planche et l'équilibre, corps gainé
  pl_s45: P("pl_straddle", {pitch:2.3, arm:[-1.7,-1.7], head:-0.55}),
});
Object.assign(POSES, {
  revSup:{pitch:-1.0, arch:-0.1, arm:[1.15,1.15], armZ:[0.15,0.15], hip:[-0.7,-0.7], hipZ:[0.03,0.03], knee:[0,0], head:0.2},   // appui arrière : mains derrière, bassin levé
  vsitH: P("mannaP", {pitch:-0.6, arm:[0.8,0.8], hip:[-2.8,-2.8]}),                                                          // V haut, jambes verticales
});
POSES.hs_oatuckM = mirror(POSES.hs_oatuck); POSES.hs_oastradM = mirror(POSES.hs_oastrad); POSES.hs_oaflagM = mirror(POSES.hs_oaflag);
Object.assign(SCRIPTS, {
  oa_shTuck: {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.2],["hs_oafull",0.8,0.5],["hs_oatuck",0.8,1.4],["hs_oafull",0.8,0.4]], still:"hs_oatuck"},
  oa_shStrad:{yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.2],["hs_oafull",0.8,0.5],["hs_oastrad",0.7,1.4],["hs_oafull",0.7,0.3]], still:"hs_oastrad"},
  oa_shFlag: {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.2],["hs_oafull",0.8,0.5],["hs_oastrad",0.7,0.3],["hs_oaflag",0.8,1.4],["hs_oastrad",0.8,0.3]], still:"hs_oaflag"},
  oa_switch: {yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.2],["hs_finger",0.5,0.1],["hs_oafull",0.7,1.0],["hs_straddle",0.6,0.3],["hs_fingerM",0.5,0.1],["hs_oafullM",0.7,1.0],["hs_straddle",0.6,0.3]], still:"hs_oafull"},
  pr_extSup: {cut:true, yaw:-1.2, s:[["crouch",0.4,0],["sit",0.5,0.1],["revSup",0.8,1.6],["sit",0.6,0.1],["crouch",0.4,0],["stand",0.4,0.05]], still:"revSup"},
  pr_vsitH:  {cut:true, yaw:-1.2, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,0.3],["vsitC",0.6,0.1],["mannaP",0.7,0.1],["vsitH",0.7,1.4],["mannaP",0.6,0],["vsitC",0.6,0],["lsit0",0.6,0.1],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"vsitH"},
  pl_halfPress:{s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.1],["pl_halfL",0.6,0.6],["hs_pl45",1.0,0],["hs",0.8,0.6]], still:"pl_halfL"},
  ul_c12:    {cut:true, yaw:-0.6, s:[["crouch",0.35,0],["sit",0.35,0],["lsit0",0.5,0.3],["lsit1",0.55,0],["lsit2",0.5,0],["lsit3",0.5,0],["hs",0.5,0.2],["hs_finger",0.4,0],["hs_oafull",0.55,0.6],["hs",0.45,0],["hs_fingerM",0.4,0],["hs_oafullM",0.55,0.6],["hs",0.45,0.1],["hs_pl45",0.8,0],["pl_full",0.7,0.7],["hs_pl45",0.8,0],["hs",0.7,0.5],["kick",0.35,0],["plant",0.3,0],["tip",0.3,0],["lunge",0.35,0],["stand",0.45,0.1]], still:"pl_full"},
  pr_vsitC:  {cut:true, yaw:-0.7, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,0.3],["vsitC",0.7,1.4],["lsit0",0.6,0.2],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"vsitC"},
  pr_mannaP: {cut:true, yaw:-1.2, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,0.3],["vsitC",0.6,0.2],["mannaP",0.8,1.4],["vsitC",0.6,0.1],["lsit0",0.6,0.1],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"mannaP"},
  pr_manna:  {cut:true, yaw:-1.2, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,0.3],["vsitC",0.6,0.1],["mannaP",0.7,0.1],["manna",0.8,1.4],["mannaP",0.6,0],["vsitC",0.6,0],["lsit0",0.6,0.1],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"manna"},
  pl_strHs:  {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_straddle",0.6,0.6],["pl_s45",0.9,0],["hs_straddle",0.8,0.3],["hs",0.5,0.6]], still:"pl_s45"},
  pl_hsDown: {s:[...UP,["hs",0.5,0.6],["hs_pl45",1.2,0],["pl_full",1.0,0.8]], still:"hs_pl45"},
  pl_press:  {s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.1],["pl_straddle",0.5,0.1],["pl_full",0.6,0.8],["hs_pl45",1.1,0],["hs",0.9,0.8]], still:"hs_pl45"},
  ul_c1:     {cut:true, yaw:-0.5, s:[["crouch",0.4,0],["sit",0.4,0],["lsit0",0.6,0.3],["lsit1",0.7,0.2],["lsit2",0.6,0],["lsit3",0.6,0],["hs",0.6,0.5],["hs_finger",0.5,0],["hs_oafull",0.7,1.0],["hs",0.6,0.3],["hs_fingerM",0.5,0],["hs_oafullM",0.7,1.0],["hs",0.6,0.4],["kick",0.35,0],["plant",0.3,0],["tip",0.3,0],["lunge",0.35,0],["stand",0.45,0.1]], still:"hs_oafull"},
  ul_c2:     {s:[...UP,["hs",0.5,0.5],["hs_pl45",1.1,0],["pl_full",0.9,1.0],["hs_pl45",1.0,0],["hs",0.9,0.6]], still:"pl_full"},
  ul_c3:     {cut:true, yaw:-0.9, s:[...UP,["hs",0.5,0.5],["lsit3",0.6,0],["lsit2",0.6,0],["lsit1",0.6,0],["lsit0",0.7,0.5],["vsitC",0.6,0.2],["mannaP",0.6,0],["manna",0.7,1.0],["lsit0",0.8,0.2],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"manna"},
  // le combo ultime : équerre, montée, un bras de chaque côté, full planche aller-retour, équerre, manna
  ul_full:   {cut:true, yaw:-0.6, s:[["crouch",0.29,0.0],["sit",0.29,0.0],["lsit0",0.41,0.25],["lsit1",0.45,0.0],["lsit2",0.41,0.0],["lsit3",0.41,0.0],["hs",0.41,0.16],["hs_finger",0.33,0.0],["hs_oafull",0.45,0.41],["hs",0.37,0.0],["hs_fingerM",0.33,0.0],["hs_oafullM",0.45,0.41],["hs",0.37,0.08],["hs_pl45",0.66,0.0],["pl_full",0.57,0.49],["hs_pl45",0.66,0.0],["hs",0.57,0.08],["lsit3",0.41,0.0],["lsit2",0.41,0.0],["lsit1",0.41,0.0],["lsit0",0.45,0.16],["vsitC",0.41,0.0],["mannaP",0.41,0.0],["manna",0.49,0.57],["lsit0",0.49,0.0],["sit",0.29,0.0],["crouch",0.29,0.0],["stand",0.29,0.0]], still:"manna"},
  oa_oahsw:{yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.6,0.2],["hs_oafullM",0.8,1.8]], still:"hs_oafullM"},
  oa_sidehold:{yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_shiftL",0.6,2.0]], still:"hs_shiftL"},
  oa_tuckflag:{yaw:-0.15, s:[...UP,["hs_tuck",0.5,0.3],["hs_tflag",0.8,0.8],["hs_tuck",0.6,0.1],["hs_tflagM",0.8,0.8],["hs_tuck",0.6,0.1]], still:"hs_tflag"},
  oa_shrug:SCRIPTS.oa_wall, oa_finger3:SCRIPTS.oa_finger, oa_finger2:SCRIPTS.oa_finger,
  oa_finger1:{yaw:-0.15, s:[...UP,["hs_straddle",0.5,0.3],["hs_finger",0.7,0.8],["hs_oafull",0.5,0.4],["hs_finger",0.5,0.6]], still:"hs_finger"},
  pl_lean2:SCRIPTS.pl_lean, pl_tuckP:SCRIPTS.pl_tuck, pl_tuckO:SCRIPTS.pl_adv,
  pl_tuckPu:{s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.3],["pl_tuckDn",0.6,0.1],["pl_tuck",0.6,0.2],["pl_tuckDn",0.6,0.1],["pl_tuck",0.6,0.5]], still:"pl_tuck"},
  pl_strBand:SCRIPTS.pl_straddle, pl_strBandL:SCRIPTS.pl_straddle,
  pl_strNar:{s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_strN",0.7,1.7]], still:"pl_strN"},
  pl_half:{s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_halfL",0.7,1.7]], still:"pl_halfL"},
  pl_fullBand:SCRIPTS.pl_full,
  pl_fullNeg:{cut:true, s:[["squat",0.45,0],["pl_lean",0.45,0.1],["pl_tuck",0.5,0.2],["pl_straddle",0.6,0.2],["pl_full",0.6,0.4],["pl_lean",3.0,0.3],["squat",0.5,0],["stand",0.4,0.1]], still:"pl_full"},
  pr_pikeLift:{cut:true, s:[["crouch",0.4,0],["sit",0.4,0.2],["sitP",0.5,0.6],["sit",0.4,0.2],["sitP",0.5,0.6],["sit",0.4,0.2],["crouch",0.4,0],["stand",0.4,0.1]], still:"sitP"},
  pr_stradLift:{cut:true, yaw:-0.55, s:[["crouch",0.4,0],["sit_s",0.4,0.2],["sitSL",0.5,0.6],["sit_s",0.4,0.2],["sitSL",0.5,0.6],["sit_s",0.4,0.2],["crouch",0.4,0],["stand",0.4,0.1]], still:"sitSL"},
  pr_vsit:SCRIPTS.pr_stradL,
  pr_wallNeg:{wall:-1, cut:true, s:[["squat",0.45,0.1],["c2w_0",0.45,0.2],["c2w_1",1.0,0.2],["c2w_2",1.2,0.2],["hs",1.5,0.4],["hs_straddle",0.5,0.3],["sp2",0.8,0],["hs_spress",1.2,0.1],["fold_s",0.9,0.4],["stand",0.6,0.3]], still:"hs_spress"},   // monte en marchant au mur, ventre face au mur
  pr_elevLow:SCRIPTS.pr_elev,
  pr_negP:{cut:true, s:[...UP,["hs",0.5,0.6],["pk2",1.2,0],["pkC",1.0,0],["pk1L",0.6,0.1],["fold",0.8,0.3],["stand",0.6,0.2]], still:"pk2"},
  pr_halfSt:{cut:true, yaw:-0.55, s:[["crouch",0.4,0],["sit_s",0.4,0],["hs_stal0",0.6,0.3],["hs_stal1",0.6,0],["hs_stal2",0.55,0],["sp2",0.5,0],["hs_straddle",0.5,0.4],["sp2",1.0,0],["hs_stal2",1.0,0],["hs_stal1",1.0,0],["hs_stal0",1.0,0.3],["sit_s",0.4,0],["crouch",0.4,0],["stand",0.4,0.1]], still:"hs_stal1"},
  pr_tuckUp:{cut:true, yaw:-0.7, s:[["crouch",0.4,0],["sit",0.4,0],["lsitT",0.6,0.4],["tuckRise",0.8,0],["hs_tuck",0.6,0.3],["hs",0.6,0.6],["hs_tuck",0.6,0],["tuckRise",0.6,0],["lsitT",0.6,0.2],["sit",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"tuckRise"},
  pr_stalPart:{cut:true, yaw:-0.55, s:[["crouch",0.4,0],["sit_s",0.4,0],["hs_stal0",0.6,0.4],["hs_stal1",0.6,0],["hs_stal2",0.6,1.0],["hs_stal1",0.6,0],["hs_stal0",0.6,0.3],["sit_s",0.4,0],["crouch",0.4,0],["stand",0.4,0.05]], still:"hs_stal2"},
  pr_lsitNeg:SCRIPTS.pr_lsitHs,
});

Object.assign(SCRIPTS, {
  dr_dipsW: Object.assign({}, SCRIPTS.fd_dips, {vest:true}), dr_pushW: Object.assign({}, SCRIPTS.fd_push, {vest:true}),
  dr_hollow: {yaw:-1.45, s:[["stand",0.3,0.1],["crouch",0.45,0],["dr_sit",0.5,0.1],["dr_lie",0.7,0.3],["dr_hollow",0.6,0.9],["dr_hollow2",0.5,0.5],["dr_hollow",0.5,0.9],["dr_lie",0.6,0.4]], still:"dr_hollow"},
  dr_tirage: {wall:"band", yaw:-1.35, s:[["stand",0.3,0.1],["dr_rowA",0.5,0.3],["dr_rowB",0.6,0.5],["dr_rowA",1.1,0.15],["dr_rowB",0.6,0.5],["dr_rowA",1.1,0.15],["dr_rowB",0.6,0.5],["dr_rowA",1.1,0.3]], still:"dr_rowB"},
  dr_rotext: {wall:"band_side", yaw:-0.35, s:[["stand",0.3,0.1],["dr_erA",0.5,0.3],["dr_erB",0.8,0.4],["dr_erA",1.1,0.15],["dr_erB",0.8,0.4],["dr_erA",1.1,0.15],["dr_erB",0.8,0.4],["dr_erA",1.1,0.3]], still:"dr_erB"},
  dr_extpoig:{wall:"band_foot", yaw:-1.0, s:[["stand",0.3,0.1],["crouch",0.4,0],["dr_wrA",0.6,0.4],["dr_wrB",0.6,0.4],["dr_wrA",1.1,0.15],["dr_wrB",0.6,0.4],["dr_wrA",1.1,0.15],["dr_wrB",0.6,0.4],["dr_wrA",1.1,0.3]], still:"dr_wrB"},
});
// exercices d'accompagnement de la séance (gainage, antagonistes à l'élastique)
const DR = (o) => Object.assign({feet:true, hip:[0,0], armZ:[0.1,0.1], hipZ:[0.04,0.04], knee:[0,0], head:0}, o);
Object.assign(POSES, {
  dr_sit:   DR({pitch:-0.25, arch:0.2, arm:[0.5,0.5], hip:[-1.3,-1.3], knee:[0.9,0.9], point:0}),                              // assis, mains derrière
  dr_lie:   DR({pitch:-1.57, arm:[-3.05,-3.05], armZ:[0.05,0.05], hip:[0,0], point:1}),                                       // allongé sur le dos, bras derrière la tête
  dr_hollow:DR({pitch:-1.48, arch:0.2, arm:[-2.9,-2.9], armZ:[0.05,0.05], hip:[-0.27,-0.27], head:-0.2, point:1}),        // cuillère : épaules et jambes décollées, bas du dos au sol
  dr_hollow2:DR({pitch:-1.5, arch:0.24, arm:[-2.85,-2.85], armZ:[0.05,0.05], hip:[-0.32,-0.32], head:-0.22, point:1}),
  dr_rowA:  DR({pitch:-0.06, arm:[-1.45,-1.45], elbow:[-0.08,-0.08], hip:[-0.12,-0.12], knee:[0.18,0.18], point:0}),            // bras tendus devant, élastique tendu
  dr_rowB:  DR({pitch:-0.1, arch:-0.08, arm:[0.55,0.55], armZ:[0.16,0.16], elbow:[-2.0,-2.0], hip:[-0.12,-0.12], knee:[0.18,0.18], point:0}),   // coudes tirés en arrière, omoplates serrées
  dr_erA:   DR({pitch:0, arm:[0.02,0.08], armZ:[0.04,0.13], elbow:[-1.57,-0.22], armY:[-0.75,0], point:0}),                   // coude au corps, main devant le ventre
  dr_erB:   DR({pitch:0, arm:[0.02,0.08], armZ:[0.04,0.13], elbow:[-1.57,-0.22], armY:[0.95,0], point:0}),                    // la main s'écarte vers l'extérieur
  dr_wrA:   DR({pitch:0.12, arch:0.4, arm:[-0.25,0.1], armZ:[0.02,0.15], elbow:[-1.2,-0.3], hip:[-1.5,0.1], knee:[1.5,1.6], wr:[0.5,0], head:-0.25, point:0}),   // un genou au sol, avant-bras sur la cuisse, main relâchée
  dr_wrB:   DR({pitch:0.12, arch:0.4, arm:[-0.25,0.1], armZ:[0.02,0.15], elbow:[-1.2,-0.3], hip:[-1.5,0.1], knee:[1.5,1.6], wr:[-0.95,0], head:-0.25, point:0}),  // le poing se relève
  // postures au sol et de mobilité (séances « Postures », échauffement, récupération)
  z_quad:   DR({pitch:1.5, arm:[-1.5,-1.5], armZ:[0,0], hip:[-1.5,-1.5], knee:[1.5,1.5], head:-0.45, point:1}),                // à quatre pattes
  z_quadF:  DR({pitch:1.5, arm:[-1.2,-1.2], armZ:[0,0], hip:[-1.25,-1.25], knee:[1.5,1.5], head:-0.45, point:1}),              // épaules devant les mains
  z_quadB:  DR({pitch:1.55, arm:[-1.85,-1.85], armZ:[0,0], hip:[-1.9,-1.9], knee:[1.95,1.95], head:-0.4, point:1}),            // épaules derrière les mains
  z_fing:   DR({pitch:1.5, arm:[-1.5,-1.5], armZ:[0,0], hip:[-1.5,-1.5], knee:[1.5,1.5], wr:[-0.7,-0.7], head:-0.45, point:1}), // paumes décollées, sur les doigts
  z_dos:    DR({pitch:1.5, arm:[-1.5,-1.5], armZ:[0,0], hip:[-1.6,-1.6], knee:[1.6,1.6], wr:[1.3,1.3], head:-0.45, point:1}),   // dos des mains au sol
  z_chiot:  DR({pitch:2.05, arch:-0.12, arm:[-3.0,-3.0], armZ:[0.05,0.05], hip:[-2.05,-2.05], knee:[1.57,1.57], head:0.25, point:1}),
  z_enfant: DR({pitch:1.85, arch:0.3, arm:[-3.0,-3.0], armZ:[0.05,0.05], hip:[-2.5,-2.5], knee:[2.6,2.6], head:0.1, point:1}),
  z_dog:    DR({pitch:2.25, arm:[-3.05,-3.05], armZ:[0,0], hip:[-1.95,-1.95], head:0, point:0}),                               // chien tête en bas
  z_dogS:   DR({pitch:2.2, arch:0.1, arm:[-2.95,-2.95], armZ:[0,0], hip:[-1.92,-1.92], head:0, point:0}),                      // épaules relâchées
  z_dogB:   DR({pitch:2.45, arm:[-2.55,-2.55], armZ:[0.15,0.15], elbow:[-1.35,-1.35], hip:[-2.1,-2.1], head:0.1, point:0}),    // pompe en V inversé, en bas
  z_dogP:   DR({pitch:2.25, arm:[-3.05,-3.05], armZ:[0,0], hip:[-1.95,-1.95], knee:[0.5,0], head:0, point:0}),                 // on pédale
  z_creux:  DR({pitch:1.31, arch:0.22, arm:[-1.25,-1.25], armZ:[0,0], hip:[-0.22,-0.22], head:-0.5, point:0}),                 // gainage creux en position de pompe
  z_side:   DR({pitch:0, roll:1.27, arm:[0,0], armZ:[1.27,1.85], hip:[0,0], hipZ:[0,0], head:0, point:0}),                     // planche latérale
  z_war:    DR({pitch:1.45, arm:[-3.0,-3.0], armZ:[0.05,0.05], hip:[-1.45,0.05], head:0.3, point:0}),                          // guerrier III
  z_crowT:  DR({pitch:1.25, arch:0.2, arm:[-0.95,-0.95], elbow:[-0.12,-0.12], hip:[-2.3,-2.3], hipZ:[0.4,0.4], knee:[2.5,2.5], head:-0.7, point:1}),
  z_lgroup: DR({pitch:0.05, arch:0.15, arm:[-0.25,-0.25], armZ:[0.12,0.12], hip:[-2.25,-2.25], hipZ:[0.06,0.06], knee:[2.45,2.45], head:-0.1, point:1}),
  z_lone:   DR({pitch:0.05, arch:0.2, arm:[-0.27,-0.27], armZ:[0.12,0.12], hip:[-2.25,-1.72], hipZ:[0.06,0.06], knee:[2.45,0], head:-0.1, point:1}),
  z_pan0:   DR({pitch:0.1, arm:[-0.6,-0.6], hip:[-1.67,-1.67], hipZ:[0.85,0.85], head:0, point:0}),                            // assis jambes écartées
  z_pan1:   DR({pitch:0.85, arch:0.15, arm:[-2.3,-2.3], hip:[-2.42,-2.42], hipZ:[0.85,0.85], head:0.2, point:0}),              // penché en avant, dos plat
  z_pigeon: DR({pitch:0.2, arch:-0.1, arm:[-0.3,-0.3], armZ:[0.25,0.25], hip:[-1.75,1.3], hipY:[1.35,0], hipZ:[0.15,0], knee:[1.7,0.05], head:0, point:1}),
  z_twist:  DR({pitch:-1.57, arm:[-0.05,-0.05], armZ:[1.45,1.45], hip:[-1.5,-1.5], hipZ:[1.05,-1.05], knee:[1.5,1.5], head:0, point:1}),  // sur le dos, genoux d'un côté
  z_twist0: DR({pitch:-1.57, arm:[-0.05,-0.05], armZ:[1.45,1.45], hip:[-1.5,-1.5], knee:[1.5,1.5], head:0, point:1}),
  dr_bicA:  DR({pitch:0, arm:[-0.12,-0.12], elbow:[-0.12,-0.12], point:0}),
  dr_bicB:  DR({pitch:0, arm:[-0.95,-0.95], elbow:[-0.3,-0.3], point:0}),                                                     // bras presque tendus, levés devant
  dr_sit2:  DR({pitch:-0.45, arch:-0.1, arm:[1.0,1.0], hip:[-1.15,-1.15], knee:[0.9,0.9], point:0}),                           // assis, mains loin derrière : épaules en extension
  dr_leanR: DR({pitch:1.225, arch:0.25, arm:[-0.85,-0.85], armZ:[0,0], hip:[-0.08,-0.08], head:-0.4, point:0}),                // planche inclinée, dos arrondi
  // souplesse : pliage, grands écarts, fente, cavalier, levées de jambe, pont
  f_pike0:  DR({pitch:0.1, arm:[-0.6,-0.6], hip:[-1.67,-1.67], point:0}),                                                     // assis jambes serrées tendues
  f_pike1:  DR({pitch:1.2, arch:0.15, arm:[-2.5,-2.5], hip:[-2.77,-2.77], head:0.1, point:0}),                                // pliage, buste sur les cuisses
  f_pikeL:  DR({pitch:0.35, arch:0.25, arm:[-0.55,-0.55], armZ:[0.3,0.3], hip:[-2.15,-2.15], point:0}),                       // pliage actif : les talons décollent
  f_panL:   DR({pitch:0.85, arch:0.15, arm:[-2.3,-2.3], hip:[-2.42,-2.05], hipZ:[0.85,0.85], head:0.2, point:0}),             // écart penché, une jambe décolle
  f_mid0:   DR({pitch:0.05, arm:[-0.35,-0.35], armZ:[0.55,0.55], hip:[0,0], hipZ:[1.0,1.0], point:0}),                        // debout, jambes très écartées
  f_mid:    DR({pitch:0.05, arm:[-0.35,-0.35], armZ:[0.55,0.55], hip:[0,0], hipZ:[1.52,1.52], point:0}),                      // grand écart facial
  f_front:  DR({pitch:0, arm:[-0.2,-0.2], armZ:[0.45,0.45], hip:[-1.57,1.5], point:0}),                                       // grand écart antéro-postérieur
  f_half:   DR({pitch:0.85, arch:0.1, arm:[-0.9,-0.9], armZ:[0.3,0.3], hip:[-1.9,-0.85], knee:[0,1.57], point:0}),            // demi grand écart, genou arrière au sol
  f_lunge:  DR({pitch:0, arm:[-3.0,-3.0], armZ:[0.05,0.05], hip:[-1.45,0.5], knee:[1.45,1.07], point:0}),                     // fente basse, bras au ciel
  f_horse:  DR({pitch:0.1, arm:[-1.5,-1.5], armZ:[0.1,0.1], hip:[-1.35,-1.35], hipZ:[0.95,0.95], knee:[1.6,1.6]}),             // squat cavalier
  f_legF:   DR({pitch:0, arm:[0.08,0.08], armZ:[0.13,1.2], hip:[-1.4,0], point:0}),                                           // jambe levée devant
  f_legS:   DR({pitch:0, arm:[0.08,0.08], armZ:[0.13,1.2], hip:[0,0], hipZ:[1.1,0.05], point:0}),                             // jambe levée sur le côté
  f_bridge0:DR({pitch:-1.57, arm:[0.3,0.3], armZ:[0.15,0.15], hip:[-0.9,-0.9], knee:[1.9,1.9], point:0}),                     // allongé, genoux pliés
  f_bridge: DR({pitch:-1.8, arch:-0.8, arm:[-2.8,-2.8], armZ:[0.1,0.1], hip:[0.7,0.7], knee:[1.9,1.9], head:0.5, point:0}),   // pont bras tendus
});
const LP = (a, b, n, ta, tb) => Array.from({length:n}, () => [[a, ta || 0.6, 0.3], [b, tb || 0.6, 0.5]]).flat();
Object.assign(SCRIPTS, {
  z_bascules:{cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.3],...LP("z_quadF","z_quadB",3,0.9,0.9),["z_quad",0.6,0.3]], still:"z_quadF"},
  z_fing:    {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.4],["z_fing",0.5,3.0],["z_quad",0.5,0.3]], still:"z_fing"},
  z_dos:     {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.4],["z_dos",0.7,1.2],["z_quadB",0.9,1.0],["z_dos",0.9,0.6]], still:"z_dos"},
  z_ppoig:   {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.3],...LP("z_fing","z_quad",4,0.5,0.5)], still:"z_fing"},
  z_avbras:  {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.4],["z_quadB",1.0,2.0],["z_quad",0.9,0.3],["z_dos",0.7,0.5],["z_quadB",1.0,1.5]], still:"z_quadB"},
  z_chiot:   {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.3],["z_chiot",0.9,3.0],["z_quad",0.8,0.2]], still:"z_chiot"},
  z_enfant:  {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.3],["z_enfant",0.9,3.0],["z_quad",0.8,0.2]], still:"z_enfant"},
  z_dog:     {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.3],["z_dog",0.8,3.0],["c2w_0",0.8,0.2]], still:"z_dog"},
  z_dogP:    {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.2],["z_dog",0.8,0.5],...LP("z_dogP","z_dog",3,0.5,0.5)], still:"z_dog"},
  z_omoP:    {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.2],["z_dog",0.8,0.4],...LP("z_dogS","z_dog",4,0.5,0.5)], still:"z_dog"},
  z_pikepu:  {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.2],["z_dog",0.8,0.4],...LP("z_dogB","z_dog",3,0.8,0.6)], still:"z_dogB"},
  z_transi:  {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.6],...LP("z_dog","c2w_0",2,1.6,1.6)], still:"z_dog"},
  z_creux:   {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.3],["z_creux",0.5,3.0]], still:"z_creux"},
  z_chat:    {cut:true, s:[["squat",0.45,0],["c2w_0",0.5,0.4],["pu_down",0.9,3.0],["c2w_0",0.6,0.2]], still:"pu_down"},
  z_side:    {cut:true, yaw:0, s:[["squat",0.45,0],["c2w_0",0.5,0.4],["z_side",0.9,3.0],["c2w_0",0.8,0.2]], still:"z_side"},
  z_war:     {cut:true, s:[["stand",0.3,0.2],["reach",0.5,0.2],["z_war",1.0,3.0],["reach",0.8,0.2]], still:"z_war"},
  z_crowT:   {cut:true, yaw:-0.7, s:[["crouch",0.45,0],["lv_crow0",0.5,0.2],["z_crowT",0.7,3.0],["lv_crow0",0.5,0],["crouch",0.45,0]], still:"z_crowT"},
  z_lgroup:  {cut:true, s:[["crouch",0.4,0],["sit",0.4,0.3],["z_lgroup",0.6,3.0],["sit",0.5,0.2]], still:"z_lgroup"},
  z_lone:    {cut:true, s:[["crouch",0.4,0],["sit",0.4,0.3],["z_lgroup",0.6,0.6],["z_lone",0.6,2.5],["z_lgroup",0.5,0.2],["sit",0.5,0.2]], still:"z_lone"},
  z_murEp:   {cut:true, wall:-1, s:[["stand",0.3,0.4],["reach",0.9,3.0],["stand",0.8,0.2]], still:"reach"},
  z_dosMur:  {cut:true, wall:1, s:[...UP,["hs",0.5,3.2]], still:"hs"},
  z_pancake: {cut:true, yaw:-0.55, s:[["crouch",0.4,0],["z_pan0",0.5,0.5],["z_pan1",1.0,2.5],["z_pan0",0.9,0.4]], still:"z_pan1"},
  z_pigeon:  {cut:true, yaw:-1.0, s:[["crouch",0.4,0],["z_quad",0.5,0.2],["z_pigeon",0.9,3.0]], still:"z_pigeon"},
  z_twist:   {cut:true, yaw:-0.5, s:[["crouch",0.45,0],["dr_sit",0.5,0.1],["z_twist0",0.8,0.4],["z_twist",0.9,2.8],["z_twist0",0.8,0.3]], still:"z_twist"},
  dr_biceps: {wall:"band_foot", yaw:-1.0, s:[["stand",0.3,0.1],...LP("dr_bicB","dr_bicA",3,0.7,1.1)], still:"dr_bicB"},
  dr_extEp:  {cut:true, s:[["crouch",0.45,0],["dr_sit",0.5,0.4],...LP("dr_sit2","dr_sit",2,1.0,0.9)], still:"dr_sit2"},
  dr_protrac:{cut:true, s:[["squat",0.45,0],["pl_lean",0.5,0.3],...LP("dr_leanR","pl_lean",4,0.5,0.5)], still:"dr_leanR"},
  dr_t2s:    {cut:true, s:[["squat",0.45,0],["pl_adv",0.6,0.5],...LP("pl_straddle","pl_adv",2,0.8,0.8)], still:"pl_straddle"},
  z_pliage:  {cut:true, yaw:-1.0, s:[["crouch",0.4,0],["f_pike0",0.5,0.5],["f_pike1",1.1,2.6],["f_pike0",0.9,0.4]], still:"f_pike1"},
  z_ecartAct:{cut:true, yaw:-0.55, s:[["crouch",0.4,0],["z_pan0",0.5,0.3],["z_pan1",0.9,0.5],...LP("f_panL","z_pan1",3,0.6,0.5)], still:"f_panL"},
  z_midsplit:{cut:true, yaw:0, s:[["stand",0.3,0.2],["f_mid0",0.7,0.4],["f_mid",1.3,2.6],["f_mid0",1.0,0.3]], still:"f_mid"},
  z_frontsplit:{cut:true, yaw:-1.0, s:[["stand",0.3,0.1],["f_lunge",0.7,0.3],["f_half",0.8,0.5],["f_front",1.3,2.6],["f_half",1.0,0.3]], still:"f_front"},
  z_half:    {cut:true, yaw:-1.0, s:[["stand",0.3,0.1],["f_lunge",0.7,0.3],["f_half",0.9,3.0],["f_lunge",0.8,0.2]], still:"f_half"},
  z_lunge:   {cut:true, yaw:-1.0, s:[["stand",0.3,0.2],["f_lunge",0.9,3.0],["stand",0.8,0.2]], still:"f_lunge"},
  z_horse:   {cut:true, yaw:-0.3, s:[["stand",0.3,0.2],["f_horse",1.2,2.8],["stand",0.9,0.2]], still:"f_horse"},
  z_legs:    {cut:true, wall:-1, yaw:-0.7, s:[["stand",0.3,0.2],...LP("f_legF","stand",2,0.7,0.4),...LP("f_legS","stand",2,0.7,0.4)], still:"f_legF"},
  z_bridge:  {cut:true, yaw:-1.0, s:[["crouch",0.4,0],["dr_sit",0.5,0.1],["f_bridge0",0.6,0.4],["f_bridge",1.1,2.6],["f_bridge0",1.0,0.3]], still:"f_bridge"},
  z_poigF:   {cut:true, s:[["crouch",0.4,0],["z_quad",0.5,0.4],...LP("z_quadF","z_quad",2,1.0,0.6)], still:"z_quadF"},
});
// musculation et cardio : jambes, épaules, biceps, grimpeur, rameur
Object.assign(POSES, {
  m_gb0: DR({pitch:-1.57, arm:[0.3,0.3], armZ:[0.15,0.15], hip:[-0.9,-0.12], knee:[1.9,0], point:0}),                              // sur le dos, un genou plié, l’autre jambe tendue
  m_gb1: DR({pitch:-1.95, arm:[0.42,0.42], armZ:[0.15,0.15], hip:[0,0], knee:[1.95,0], point:0}),                                  // pont fessier une jambe : épaule, hanche et genou alignés
  m_gb2: DR({pitch:-1.95, arm:[0.42,0.42], armZ:[0.15,0.15], hip:[0,0], knee:[1.95,1.95], point:0}),                               // pont fessier, deux pieds au sol
  m_hs1: DR({pitch:-1.72, arm:[0.22,0.22], armZ:[0.15,0.15], hip:[0,0], knee:[0.3,0.3], point:0}),                                 // ischios glissés : talons loin, bassin toujours haut
  m_cf0: DR({pitch:0, arm:[0.08,-1.2], armZ:[0.13,0.05], elbow:[-0.22,-0.3], point:0}),                                            // debout, une main au mur
  m_cf1: DR({pitch:0, arm:[0.08,-1.2], armZ:[0.13,0.05], elbow:[-0.22,-0.3], point:1}),                                            // monté sur les pointes
  m_ps0: DR({pitch:0.05, arm:[-1.2,-1.2], hip:[0,-0.55], knee:[0,0.1], point:0}),                                                  // debout sur une jambe, l’autre devant
  m_ps1: DR({pitch:0.45, arm:[-1.45,-1.45], hip:[-1.75,-1.9], knee:[1.75,0.25], point:0}),                                         // assis sur une jambe
  m_bs0: DR({pitch:0.04, arm:[0.35,0.35], armZ:[0.4,0.4], elbow:[-1.5,-1.5], hip:[-0.45,0.35], knee:[0.45,0.95], point:0}),           // squat bulgare, en haut : pied arrière surélevé
  m_bs1: DR({pitch:0.06, arm:[0.35,0.35], armZ:[0.4,0.4], elbow:[-1.5,-1.5], hip:[-1.5,0.02], knee:[1.5,1.55], point:0}),           // squat bulgare, en bas
  m_mc1: DR({pitch:1.31, arm:[-1.31,-1.31], armZ:[0,0], hip:[-1.9,-0.1], knee:[1.9,0], head:-0.6, point:0}),                       // grimpeur : un genou vers la poitrine
  m_mc2: DR({pitch:1.31, arm:[-1.31,-1.31], armZ:[0,0], hip:[-0.1,-1.9], knee:[0,1.9], head:-0.6, point:0}),
  m_rw0: DR({pitch:0.3, arm:[-1.55,-1.55], hip:[-2.25,-2.25], knee:[2.0,2.0], point:0}),                                           // rameur : attaque, jambes pliées, bras tendus
  m_rw1: DR({pitch:-0.3, arm:[0.35,0.35], armZ:[0.2,0.2], elbow:[-1.9,-1.9], hip:[-1.3,-1.3], knee:[0.15,0.15], point:0}),         // rameur : dégagé, jambes tendues, coudes tirés
  m_lr1: DR({pitch:0, arm:[0.05,0.05], armZ:[1.5,1.5], elbow:[-0.1,-0.1], point:0}),                                               // élévations latérales : bras à l’horizontale
  m_cu1: DR({pitch:0, arm:[0.05,0.05], armZ:[0.12,0.12], elbow:[-2.3,-2.3], point:0}),
  m_ip0: DR({pitch:0.98, arm:[-0.98,-0.98], armZ:[0.05,0.05], hip:[-0.05,-0.05], head:-0.4, point:0}),                             // pompe inclinée, mains sur un support : bras tendus
  m_ip1: DR({pitch:1.08, arm:[-0.2,-0.2], armZ:[0.2,0.2], elbow:[-1.45,-1.45], hip:[-0.05,-0.05], head:-0.4, point:0}),            // pompe inclinée, en bas
  m_ir0: DR({pitch:-1.43, arm:[-1.71,-1.71], armZ:[0.1,0.1], hip:[0,0], knee:[0,0], head:0.1, point:0}),                           // tirage sous une table : suspendu, bras tendus, talons au sol
  m_ir1: DR({pitch:-1.0, arm:[-0.85,-0.85], armZ:[0.35,0.35], elbow:[-2.0,-2.0], hip:[0,0], knee:[0,0], head:0.1, point:0}),       // poitrine tirée vers la barre                                             // flexion de biceps : mains aux épaules
});
const MC = n => Array.from({length:n}, () => [["m_mc1",0.26,0.04],["m_mc2",0.26,0.04]]).flat();
Object.assign(SCRIPTS, {
  m_glute: {cut:true, yaw:-1.2, s:[["crouch",0.4,0],["dr_sit",0.5,0.1],["m_gb0",0.6,0.3],...LP("m_gb1","m_gb0",3,0.8,0.9)], still:"m_gb1"},
  m_ham:   {cut:true, yaw:-1.2, s:[["crouch",0.4,0],["dr_sit",0.5,0.1],["f_bridge0",0.6,0.2],["m_gb2",0.6,0.4],...LP("m_hs1","m_gb2",3,1.1,0.8)], still:"m_hs1"},
  m_calf:  {cut:true, yaw:-1.0, s:[["stand",0.3,0.1],["m_cf0",0.4,0.2],...LP("m_cf1","m_cf0",4,0.5,0.9)], still:"m_cf1"},
  m_sq1:   {cut:true, yaw:-1.0, s:[["stand",0.3,0.1],["m_ps0",0.5,0.2],...LP("m_ps1","m_ps0",3,1.2,0.7)], still:"m_ps1"},
  m_bulg:  {cut:true, yaw:-1.5, s:[["stand",0.3,0.1],["m_bs0",0.5,0.2],...LP("m_bs1","m_bs0",3,1.2,0.7)], still:"m_bs1"},
  m_mc:    {cut:true, yaw:-1.0, s:[["squat",0.45,0],["c2w_0",0.5,0.3],...MC(6),["c2w_0",0.4,0.3]], still:"m_mc1"},
  m_row:   {cut:true, yaw:-1.1, s:[["crouch",0.4,0],["m_rw0",0.5,0.3],...LP("m_rw1","m_rw0",4,0.6,0.9)], still:"m_rw1"},
  m_lat:   {cut:true, yaw:-0.3, s:[["stand",0.3,0.2],...LP("m_lr1","stand",3,0.7,1.1)], still:"m_lr1"},
  m_curl:  {cut:true, yaw:-1.0, s:[["stand",0.3,0.2],...LP("m_cu1","stand",3,0.7,1.1)], still:"m_cu1"},
  m_ipu:   {cut:true, wall:"bars", yaw:-1.25, s:[["stand",0.3,0.1],["m_ip0",0.6,0.3],...LP("m_ip1","m_ip0",3,0.9,0.6)], still:"m_ip1"},
  m_irow:  {cut:true, wall:"bars_hi", yaw:-1.25, s:[["crouch",0.4,0],["dr_sit",0.4,0],["m_ir0",0.6,0.3],...LP("m_ir1","m_ir0",3,0.7,1.0)], still:"m_ir1"},
});
const KEYS = ["point","hands","palm","one","spin","arch","twist","pitch","roll","head","arm0","arm1","armZ0","armZ1","elbow0","elbow1","hip0","hip1","hipZ0","hipZ1","hipY0","hipY1","knee0","knee1","armY0","armY1","wr0","wr1"];
const flat = name => { const p = POSES[name] || POSES.stand, n = POSES[name] ? name : "stand", e = p.elbow || [0, 0];
  // pointes de pied : tendues dès que les pieds quittent le sol (en gym, un pied en l'air est toujours pointé)
  return {point:p.point != null ? p.point : FEET[n] || p.feet ? 0 : 1, hands:FEET[n] || p.feet ? 0 : 1, palm:p.palm || 0, one:p.one ? p.one : n === "oahs" ? 1 : 0, spin:p.spin || 0, arch:p.arch || 0, twist:p.twist != null ? p.twist : Math.max(-0.3, Math.min(0.3, ((p.arm[0] - p.arm[1]) * 0.45 + (p.hip[1] - p.hip[0]) * 0.5) * 0.09)), pitch:p.pitch, roll:p.roll || 0, head:p.head, arm0:p.arm[0], arm1:p.arm[1], armY0:(p.armY || [0,0])[0], armY1:(p.armY || [0,0])[1], wr0:(p.wr || [0,0])[0], wr1:(p.wr || [0,0])[1],
    armZ0:p.armZ[0], armZ1:p.armZ[1], elbow0:e[0], elbow1:e[1], hip0:p.hip[0], hip1:p.hip[1], hipZ0:p.hipZ[0], hipZ1:p.hipZ[1], hipY0:(p.hipY || [0,0])[0], hipY1:(p.hipY || [0,0])[1], knee0:p.knee[0], knee1:p.knee[1]}; };
const mix = (a, b, k) => { const o = {}; KEYS.forEach(key => o[key] = a[key] + (b[key] - a[key]) * k); return o; };
const ease = t => t*t*(3 - 2*t);

const SKIN = {s1:"#f0c8a4", s2:"#d9a074", s3:"#a86e45", s4:"#6b452b"};
const CLOTH = {w:"#f2f0ea", k:"#1d1d1b", g:"#8a8880", o:"#ff5b2e", b:"#3d5f94", v:"#4f7a5b", y:"#dba622", r:"#b3362b", p:"#6a4c93", n:"#22324f", x:"#e58aa8"};
const HAIR = {brown:"#3a2a20", black:"#141312", blond:"#c9a45c", red:"#9a4a22", grey:"#9a9892"};
const OLD = {wraps:"wraps_o", band:"band_o", cap:"cap_o", shoes:"shoes_k", socks:"socks_w", belt:"belt_o"};   // anciens identifiants de tenue

// opts.bare : pas de socle, pas de rotation (vignettes) · opts.manual : pas d'horloge, on avance image par image avec step()
export function mount(host, opts = {}){
  // opts.offscreen : {canvas, w, h, colors} pour un rendu hors de la page (Web Worker) ; sinon rendu dans host
  const OFF = opts.offscreen, DOM = !OFF;
  const cssv = n => OFF ? (OFF.colors || {})[n] || "" : getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const renderer = new THREE.WebGLRenderer(Object.assign({antialias:true, alpha:true, preserveDrawingBuffer:!!opts.manual}, OFF ? {canvas:OFF.canvas} : {}));
  renderer.setPixelRatio(opts.manual ? 1 : Math.min(window.devicePixelRatio || 1, 2.5));
  const canvas = renderer.domElement;
  if (DOM) { canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab"; canvas.setAttribute("role","img"); host.append(canvas); }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8a84, 1.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2.5, 5, 4); scene.add(sun);
  const back = new THREE.DirectionalLight(0xa9c4ff, 1.5); back.position.set(-3, 3.2, -4); back.visible = false; scene.add(back);   // contre-jour froid : il détache la silhouette du personnage sculpté
  // l'ombre portée du personnage sculpté : une seule lampe la projette, sur le socle ou sur un sol invisible
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.shadow.mapSize.set(opts.manual ? 512 : 1024, opts.manual ? 512 : 1024);
  Object.assign(sun.shadow.camera, {left:-2.2, right:2.2, top:2.6, bottom:-1.2, near:0.5, far:14}); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  const shadowFloor = new THREE.Mesh(new THREE.CircleGeometry(3, 40), new THREE.ShadowMaterial({opacity:0.3})); shadowFloor.rotation.x = -PI / 2; shadowFloor.position.y = 0.002; shadowFloor.receiveShadow = true; shadowFloor.visible = false; scene.add(shadowFloor);

  const M = n => new THREE.MeshStandardMaterial({roughness:n, metalness:0.03});
  const mSkin = M(0.6), mTop = M(0.85), mBot = M(0.85), mShoe = M(0.7), mAcc = M(0.6), mHair = M(0.9), mDark = M(0.4), mGold = M(0.35), soft = M(0.95);
  const mHead = M(0.8), mWrist = M(0.8), mBelt = M(0.7), mChalk = M(0.95); mChalk.color.set("#f4f2ec");
  mHair.color.set("#2a211c"); mDark.color.set("#1b1b19"); mGold.color.set("#c9a227"); mGold.metalness = 0.6;
  const cap = (r, len, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 18), mat);
  const ball = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), mat);
  const cyl = (r, h, mat) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mat);
  const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const at = (mesh, parent, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

  const pivot = grp(scene, 0, 0, 0);             // rotation à la main, rotation lente, saut
  const root = grp(pivot, 0, 0, 0);              // bassin
  const pelvis = cap(0.108, 0.13, mBot); pelvis.rotation.z = PI/2; root.add(pelvis);
  const waist = at(cap(0.118, 0.1, mSkin), root, 0, 0.16, 0);
  const torso = at(cap(0.132, 0.2, mSkin), root, 0, 0.34, 0);
  const chest = cap(0.118, 0.21, mSkin); chest.rotation.z = PI/2; at(chest, root, 0, 0.47, 0);
  const belt = at(cyl(0.136, 0.05, mBelt), root, 0, 0.09, 0);
  const knot = at(cap(0.02, 0.07, mBelt), root, 0.03, 0.07, 0.135); knot.rotation.z = 0.5;
  const medal = grp(root, 0, 0, 0);
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 32), mAcc); ribbon.rotation.x = 1.15; at(ribbon, medal, 0, 0.5, 0.075);
  const coin = cyl(0.042, 0.012, mGold); coin.rotation.x = PI/2; at(coin, medal, 0, 0.385, 0.142);
  const coin2 = cyl(0.036, 0.012, mGold); coin2.rotation.x = PI/2; at(coin2, medal, 0.05, 0.345, 0.146);
  // sur le personnage sculpté, le ruban descend en V du cou jusqu'à la médaille, posé sur le buste
  const ribbonV = new THREE.Group(); medal.add(ribbonV); [-1, 1].forEach(s => { const c = new THREE.CatmullRomCurve3([[0.07, 0.585, -0.035], [0.066, 0.575, 0.012], [0.052, 0.535, 0.066], [0.036, 0.49, 0.1], [0.018, 0.44, 0.121], [0, 0.4, 0.127]].map(q => new THREE.Vector3(s * q[0], q[1], q[2])));
    ribbonV.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.0085, 6), mAcc)); });
  const neck = grp(root, 0, 0.6, 0);
  at(cyl(0.048, 0.1, mSkin), neck, 0, 0.03, 0);
  const head = at(ball(0.125, mSkin), neck, 0, 0.17, 0); head.scale.set(0.95, 1.05, 1);
  [-1, 1].forEach(s => at(ball(0.014, mDark), neck, s*0.045, 0.185, 0.113));
  const hairShort = new THREE.Mesh(new THREE.SphereGeometry(0.131, 28, 18, 0, 2*PI, 0, 1.25), mHair); hairShort.rotation.x = -0.45; hairShort.scale.set(0.97, 1.06, 1.02); at(hairShort, neck, 0, 0.172, -0.004);
  const bun = at(ball(0.052, mHair), neck, 0, 0.3, -0.07);
  const tail = at(cap(0.034, 0.16, mHair), neck, 0, 0.13, -0.15); tail.rotation.x = -0.35;
  const headband = at(cyl(0.126, 0.034, mHead), neck, 0, 0.215, 0); headband.rotation.x = -0.12;
  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.136, 28, 14, 0, 2*PI, 0, 1.75), mHead); beanie.rotation.x = -0.3; beanie.scale.set(0.99, 1.1, 1.03); at(beanie, neck, 0, 0.172, -0.002);
  const crown = grp(neck, 0, 0.275, 0); crown.rotation.x = -0.12;
  crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.092, 0.045, 20, 1, true), mGold)); crown.children[0].material.side = THREE.DoubleSide;
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 8), mGold), a = i / 6 * 2 * PI; sp.position.set(Math.cos(a)*0.095, 0.048, Math.sin(a)*0.095); crown.add(sp); }
  const capG = grp(neck, 0, 0.19, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.134, 28, 14, 0, 2*PI, 0, PI/2), mHead); dome.scale.set(1, 0.85, 1.03); capG.add(dome);
  const brim = cyl(0.1, 0.012, mHead); brim.scale.set(1, 1, 0.8); at(brim, capG, 0, 0.004, 0.13);
  // accessoires pour rire : chapeaux, visage, cape, tutu, bouée
  const mRed = M(0.5), mDuck = M(0.5), mCape = M(0.85), mTutu = M(0.9); mRed.color.set("#d2362b"); mDuck.color.set("#f2c230"); mTutu.color.set("#e58aa8"); mCape.side = mTutu.side = THREE.DoubleSide;
  const cone = (r, h, mat) => new THREE.Mesh(new THREE.ConeGeometry(r, h, 20), mat);
  const partyHat = grp(neck, 0, 0.33, -0.01); partyHat.rotation.x = -0.14; at(cone(0.062, 0.17, mHead), partyHat, 0, 0.05, 0); at(ball(0.02, mChalk), partyHat, 0, 0.14, 0);
  const chef = grp(neck, 0, 0.27, -0.005); chef.rotation.x = -0.12; at(cyl(0.1, 0.1, mChalk), chef, 0, 0.04, 0); { const puff = at(ball(0.135, mChalk), chef, 0, 0.12, 0); puff.scale.set(1, 0.55, 1); }
  const prop = grp(neck, 0, 0.305, 0); at(cyl(0.008, 0.05, mGold), prop, 0, 0.02, 0); const blades = grp(prop, 0, 0.045, 0);
  [0, 1].forEach(i => { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.034), i ? mRed : mDuck); bl.position.x = i ? -0.055 : 0.055; bl.rotation.x = i ? -0.35 : 0.35; blades.add(bl); });
  const horn = grp(neck, 0, 0.3, 0.06); horn.rotation.x = 0.35; at(cone(0.026, 0.15, mGold), horn, 0, 0.06, 0);
  const catEars = grp(neck, 0, 0.17, 0); [-1, 1].forEach(s => { const e = cone(0.04, 0.075, mHead); e.position.set(s*0.075, 0.125, -0.005); e.rotation.z = -s*0.35; catEars.add(e); });
  const viking = grp(neck, 0, 0.19, 0); { const d = new THREE.Mesh(new THREE.SphereGeometry(0.136, 28, 14, 0, 2*PI, 0, PI/2), mHead); d.scale.set(1, 0.9, 1.03); viking.add(d);
    [-1, 1].forEach(s => { const h = cone(0.03, 0.13, mChalk); h.position.set(s*0.15, 0.085, 0); h.rotation.z = -s*0.75; viking.add(h); }); }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 32), mGold); halo.rotation.x = PI/2 - 0.12; at(halo, neck, 0, 0.365, -0.01);
  const stache = grp(neck, 0, 0.135, 0.118); [-1, 1].forEach(s => { const m = cap(0.012, 0.04, mHair); m.position.set(s*0.028, -s*0 - 0.004, 0); m.rotation.z = PI/2 - s*0.35; stache.add(m); });
  const shades = grp(neck, 0, 0.187, 0.112); [-1, 1].forEach(s => { const g = ball(0.033, mDark); g.scale.set(1, 0.8, 0.3); g.position.x = s*0.046; shades.add(g); }); { const br = cyl(0.006, 0.05, mDark); br.rotation.z = PI/2; shades.add(br); }
  const nose = at(ball(0.03, mRed), neck, 0, 0.158, 0.125);
  const beard = at(ball(0.085, mChalk), neck, 0, 0.085, 0.062); beard.scale.set(1.05, 1.15, 0.7);
  const mono = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 24), mGold); at(mono, neck, -0.045, 0.186, 0.118);
  // les accessoires de tête, dans un groupe qu'on réduit à la taille de la tête du personnage sculpté (les 5 premiers enfants du cou sont le corps : cou, tête, yeux, cheveux)
  const hacc = grp(neck, 0, 0, 0); neck.children.slice(5).filter(o => o !== hacc && ![stache, shades, nose, beard, mono].includes(o)).forEach(o => hacc.add(o));
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.131, 28, 18, 0, 2*PI, 0, 1.85), mHair); hairCap.rotation.x = -0.55; hairCap.scale.set(0.95, 0.9, 1); hairCap.position.set(0, 0.168, -0.004); hairCap.visible = false; hacc.add(hairCap);   // sous une casquette ou un casque, des cheveux ras : la mèche sculptée traverserait la calotte
  // sur le personnage sculpté, le visage est plus étroit et placé plus bas : chaque accessoire a sa place et sa taille propres [objet, position, échelle]
  const HEADFIT = [[stache, [0, 0.09, 0.108], [0.75, 0.75, 0.75]], [shades, [0, 0.15, 0.106], [0.86, 0.86, 0.86]], [nose, [0, 0.118, 0.128], [0.75, 0.75, 0.75]], [beard, [0, 0.045, 0.055], [0.82, 0.59, 0.61]], [mono, [-0.039, 0.15, 0.108], [0.75, 0.75, 0.75]],
    [beanie, [0, 0.169, 0], [0.956, 0.88, 0.933]], [headband, null, [1.05, 1, 1.09]]]
    .map(([o, p1, s1]) => ({o, p0:o.position.clone(), s0:o.scale.clone(), p1:p1 ? new THREE.Vector3(...p1) : o.position.clone(), s1:s1 ? new THREE.Vector3(...s1) : o.scale.clone()}));
  // la cape : un drapé posé sur les épaules, qui s'évase vers le bas avec quelques plis, tenu par un col
  const cape = grp(root, 0, 0.56, 0); { const g = new THREE.PlaneGeometry(1, 1, 14, 12), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2, v = 0.5 - P.getY(i), k = 1 - 0.75 * v;   // u : d'une épaule à l'autre (-1 à 1) ; v : du col (0) à l'ourlet (1)
      P.setXYZ(i, u * (0.165 + 0.1 * v), -0.64 * v, -0.08 - 0.045 * Math.min(1, v / 0.12) - 0.045 * v + 0.06 * u * u * k * k + 0.013 * Math.sin(u * 7) * v); }
    g.computeVertexNormals(); cape.add(new THREE.Mesh(g, mCape));
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 28), mCape); col.rotation.x = PI/2 + 0.3; col.position.set(0, -0.012, -0.004); cape.add(col); }
  const bow = grp(root, 0, 0.575, 0.085); [-1, 1].forEach(s => { const c = cone(0.03, 0.055, mBelt); c.position.x = s*0.035; c.rotation.z = s*PI/2; bow.add(c); }); bow.add(ball(0.014, mBelt));
  const wings = grp(root, 0, 0.44, -0.15); [-1, 1].forEach(s => { const w = ball(0.13, mChalk); w.scale.set(0.75, 1.5, 0.14); w.position.set(s*0.17, 0.04, 0); w.rotation.z = -s*0.55; wings.add(w); });
  const tutu = at(new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.33, 0.1, 28, 1, true), mTutu), root, 0, 0.03, 0);
  const duck = grp(root, 0, 0.03, 0); { const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.065, 12, 32), mDuck); t.rotation.x = PI/2; duck.add(t); at(ball(0.065, mDuck), duck, 0, 0.11, 0.24);
    const bk = cone(0.025, 0.06, mRed); bk.rotation.x = PI/2; at(bk, duck, 0, 0.1, 0.31); [-1, 1].forEach(s => at(ball(0.01, mDark), duck, s*0.028, 0.135, 0.29)); }
  // gilet lesté : un plastron sombre avec ses poches de lest, porté sur les exercices lestés
  const vest = grp(root, 0, 0.385, 0), mVest = M(0.75); mVest.color.set("#2b2f36"); vest.visible = false;
  { const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.215), mVest); vest.add(body);
    [-1, 1].forEach(z => [-1, 0, 1].forEach(x => [-1, 1].forEach(y => { const pk = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.03), mDark); pk.position.set(x * 0.092, y * 0.065 - 0.01, z * 0.115); vest.add(pk); })));
    [-1, 1].forEach(x => { const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.2), mVest); strap.position.set(x * 0.1, 0.17, 0); vest.add(strap); }); }
  const limbs = [0, 1].map(i => { const sx = i ? -1 : 1;
    const sh = grp(root, sx*0.215, 0.5, 0);
    const shoulder = at(ball(0.066, mSkin), sh, 0, 0, 0);
    at(cap(0.05, 0.2, mSkin), sh, 0, -0.15, 0);
    const sleeve = at(cap(0.062, 0.1, mTop), sh, 0, -0.085, 0);
    const el = grp(sh, 0, -0.3, 0);
    const fore = at(cap(0.043, 0.19, mSkin), el, 0, -0.14, 0);
    const wr = grp(el, 0, -0.235, 0);   // poignet : la main peut se relever
    const hand = at(ball(0.052, mSkin), wr, 0, -0.065, 0); hand.scale.set(0.8, 1.05, 1.15);
    const thumb = at(ball(0.02, mSkin), wr, sx*-0.03, -0.05, 0.035);
    const wrist = at(cyl(0.049, 0.06, mWrist), el, 0, -0.225, 0);
    const hip = grp(root, sx*0.095, -0.03, 0);
    const thigh = at(cap(0.074, 0.3, mSkin), hip, 0, -0.22, 0);
    const short = at(cap(0.084, 0.13, mBot), hip, 0, -0.12, 0);
    const kn = grp(hip, 0, -0.45, 0);
    const shin = at(cap(0.056, 0.3, mSkin), kn, 0, -0.21, 0);
    const ank = grp(kn, 0, -0.44, 0);   // cheville : le pied se tend dans le prolongement du tibia
    const foot = cap(0.043, 0.1, mSkin); foot.rotation.x = PI/2; at(foot, ank, 0, 0, 0.06);
    const sock = at(cyl(0.058, 0.09, mShoe), kn, 0, -0.36, 0);
    const sole = cap(0.05, 0.13, mShoe); sole.rotation.x = PI/2; sole.scale.set(1.1, 1, 0.62); at(sole, ank, 0, -0.025, 0.07);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.3), mShoe); at(fin, ank, 0, -0.03, 0.22);
    return {wr, sx, sh, el, hip, kn, ank, hand, thumb, fore, upper:sh.children[1], shoulder, sleeve, wrist, thigh, short, shin, foot, sock, sole, fin}; });
  // articulation de la taille : le haut du corps (torse, cou, épaules) peut se cambrer ou s'arrondir par rapport au bassin
  const spine = grp(root, 0, 0.2, 0);
  [torso, chest, neck, medal, cape, bow, wings, vest, limbs[0].sh, limbs[1].sh].forEach(o => { o.position.y -= 0.2; spine.add(o); });

  // ---------- le personnage sculpté : il reprend, os par os, les rotations du mannequin, qui reste le marionnettiste ----------
  // un liseré de lumière sur les contours, comme un personnage de dessin animé éclairé de dos
  const rimFx = m => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.8) * 0.3;"); }; return m; };
  const ATH = {on:false, want:true, model:null, zm:{}}, mLip = M(0.6), BODY = [pelvis, torso, chest, waist, ...neck.children.slice(0, 5)]; let lastFit = null;
  const A_ARM = 38 * PI / 180, A_LEG = 6 * PI / 180, ZAX = new THREE.Vector3(0, 0, 1);
  const _qp = new THREE.Quaternion(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _sp = new THREE.Quaternion(), _v = new THREE.Vector3(), _u = new THREE.Vector3(), _bk = new THREE.Vector3(), _g = new THREE.Vector3(), _c3 = new THREE.Vector3(), _fd = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _dn = new THREE.Vector3(0, -1, 0);
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function athSetup(model){ const bones = {}, meshes = []; model.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; o.userData.zone = o.material.name; o.castShadow = o.receiveShadow = true; meshes.push(o); } });
    if (!bones.pelvis || !meshes.length) return; model.updateMatrixWorld(true);
    const rest = {}, tgt = {}; Object.entries(bones).forEach(([n, b]) => { rest[n] = b.getWorldQuaternion(new THREE.Quaternion()); tgt[n] = new THREE.Quaternion(); });
    // de la pose de repos du modèle (bras à 38°, jambes à 6°) à la pose zéro du mannequin (membres à la verticale) ; la main : l'os le long du bras, la paume vers le corps
    const sides = limbs.map((L, i) => { const sx = L.sx, a = new THREE.Vector3(sx * Math.sin(A_ARM), -Math.cos(A_ARM), 0), pn = new THREE.Vector3(-sx * Math.cos(A_ARM), -Math.sin(A_ARM), 0), c = new THREE.Vector3().crossVectors(a, pn);
      return {i, qa:new THREE.Quaternion().setFromAxisAngle(ZAX, -sx * A_ARM), ql:new THREE.Quaternion().setFromAxisAngle(ZAX, -sx * A_LEG), handRestInv:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, pn, c)).invert()}; });
    Object.assign(ATH, {model, bones, meshes, rest, tgt, sides, armQ:bones.pelvis.parent.getWorldQuaternion(new THREE.Quaternion()), P0:bones.pelvis.getWorldPosition(new THREE.Vector3()), hands:meshes.filter(m => m.userData.zone === "hand")});
    pivot.add(model); dress(lastFit || {hair:"short"}); dirty = true; }
  // la tenue : chaque zone du corps prend la matière que le vestiaire lui donne ; les formes du mannequin se cachent
  function athDress(o){ const on = ATH.on = !!(ATH.model && ATH.want); if (ATH.model) ATH.model.visible = on;
    sun.castShadow = on; shadowFloor.visible = on && !!opts.bare; base.receiveShadow = on;
    // l'éclairage du personnage sculpté : une lampe chaude, un ciel plus doux, un contre-jour ; le mannequin garde sa lumière neutre
    hemi.color.set(on ? 0xfff3e2 : 0xffffff); hemi.groundColor.set(on ? 0x6c6884 : 0x8a8a84); hemi.intensity = on ? 1.45 : 1.9; sun.color.set(on ? 0xfff0dc : 0xffffff); sun.intensity = on ? 2.1 : 1.6; back.visible = on;   /* vignettes : un sol invisible ; grand format : le socle reçoit l'ombre */
    limbs.forEach(L => { L.sh.position.x = L.sx * (on ? 0.19 : 0.215); }); if (on) { hacc.scale.set(0.8, 1.02, 0.93); hacc.position.set(0, 0.006, -0.012); } else { hacc.scale.setScalar(1); hacc.position.set(0, 0, 0); }   /* les chapeaux couvrent les cheveux sculptés */
    HEADFIT.forEach(h => { h.o.position.copy(on ? h.p1 : h.p0); h.o.scale.copy(on ? h.s1 : h.s0); });
    hairCap.visible = on && o.hairOn && !!o.under;
    // les accessoires du buste se posent sur les vêtements du personnage sculpté, un peu plus amples que le mannequin
    { const top = o.tk !== "none"; ribbon.visible = !on; ribbonV.visible = on; medal.position.z = on && !top ? -0.013 : 0; coin.position.set(0, on ? 0.39 : 0.385, on ? 0.129 : 0.142); coin2.position.set(0.05, on ? 0.35 : 0.345, on ? 0.132 : 0.146);
      belt.position.set(0, on ? 0.04 : 0.09, on ? -0.009 : 0); belt.scale.set(on ? (top ? 1.45 : 1.32) : 1, 1, on ? (top ? 1.07 : 0.95) : 1); knot.position.set(0.03, on ? 0.02 : 0.07, on ? (top ? 0.136 : 0.122) : 0.135);
      cape.position.z = on ? -0.026 : 0; tutu.position.y = on ? 0 : 0.03; tutu.scale.set(on ? 1.1 : 1, on ? 1.5 : 1, on ? 0.95 : 1);
      vest.scale.set(on ? 1.14 : 1, 1, on ? 1.22 : 1); }
    if (!on) { BODY.forEach(m => { m.visible = true; }); hairShort.visible = o.hairOn; limbs.forEach(L => { [L.shoulder, L.upper, L.fore, L.hand, L.thumb, L.thigh, L.shin].forEach(m => { m.visible = true; }); }); return; }
    BODY.forEach(m => { m.visible = false; }); limbs.forEach(L => { [L.shoulder, L.upper, L.sleeve, L.fore, L.hand, L.thumb, L.wrist, L.thigh, L.short, L.shin, L.foot, L.sock].forEach(m => { m.visible = false; }); if (!o.clown) L.sole.visible = false; });
    mLip.color.copy(mSkin.color).multiplyScalar(0.5);
    const top = o.tk !== "none", Zm = {skin:mSkin, torso:mSkin, sleeve:mSkin, arm:o.long ? mTop : mSkin, leg:o.pants ? mBot : mSkin, ankle:o.shoes || o.socks ? mShoe : o.pants ? mBot : mSkin, foot:o.shoes || o.socks ? mShoe : mSkin,
      hand:o.wk === "chalk" ? mChalk : o.wk === "box" ? mWrist : mSkin, wrist:o.wk === "wraps" ? mWrist : o.long ? mTop : mSkin, hair:mHair, eye:mDark, eyew:mChalk, brow:mHair, lip:mLip, g_tee:mTop, g_tank:mTop, g_short:mBot};
    // les vêtements sont des coques : le tee-shirt cache le torse (et les épaules s'il a des manches) ; torse nu, on montre la peau
    const show = {torso:!top, sleeve:!o.sleeves, g_tee:o.sleeves, g_tank:top && !o.sleeves, hair:o.hairOn && !o.under};
    ATH.meshes.forEach(m => { const z = m.userData.zone, src = Zm[z] || mSkin, c = ATH.zm[z] || (ATH.zm[z] = rimFx(new THREE.MeshStandardMaterial({vertexColors:true, side:z.startsWith("g_") ? THREE.DoubleSide : THREE.FrontSide})));
      c.color.copy(src.color); c.roughness = src.roughness; c.metalness = src.metalness; m.material = c; m.visible = show[z] !== false; }); }   /* une matière par zone : elle lit les ombres cuites dans les sommets et prend la couleur du vestiaire */
  function athPose(p){ const {bones, rest, tgt, armQ, P0, model, meshes} = ATH; pivot.updateMatrixWorld(true); pivot.getWorldQuaternion(_qp).invert();
    const segQ = (o, out) => o.getWorldQuaternion(out).premultiply(_qp), loc = (n, par) => bones[n].quaternion.copy(_q.copy(par ? tgt[par] : armQ).invert()).multiply(tgt[n]);
    segQ(root, tgt.pelvis).multiply(rest.pelvis); loc("pelvis", null); segQ(spine, tgt.spine).multiply(rest.spine); loc("spine", "pelvis"); segQ(neck, tgt.head).multiply(rest.head); loc("head", "spine");
    const sp = segQ(spine, _sp);
    ATH.sides.forEach(({i, qa, ql}) => { const L = limbs[i]; tgt["clav" + i].copy(sp).multiply(rest["clav" + i]); loc("clav" + i, "spine");
      [["arm", L.sh, qa, "clav" + i], ["fore", L.el, qa, "arm" + i], ["hand", L.wr, qa, "fore" + i], ["thigh", L.hip, ql, "pelvis"], ["shin", L.kn, ql, "thigh" + i], ["foot", L.ank, ql, "shin" + i]].forEach(([n, o, al, par]) => { segQ(o, tgt[n + i]).multiply(al).multiply(rest[n + i]); loc(n + i, par); });
      // les os d'appoint tournent à mi-course entre le tronc et le membre : l'épaule et la hanche ne s'écrasent pas
      [["sh", "arm", "clav" + i], ["hp", "thigh", "pelvis"]].forEach(([h, limb, P]) => { const H = h + i, Lb = limb + i; _q2.copy(tgt[P]).multiply(_q.copy(rest[P]).invert()).multiply(rest[Lb]); tgt[H].copy(_q2).slerp(tgt[Lb], 0.5).multiply(_q.copy(rest[Lb]).invert()).multiply(rest[H]); loc(H, P); }); });
    // une main qui porte le corps (ou posée au sol, assis) se pose à plat : doigts vers l'arrière en équilibre, vers l'avant en planche ou en équerre
    _u.set(0, 1, 0).applyQuaternion(sp); _bk.set(0, 0, -1).applyQuaternion(sp); _g.set(_u.x - _u.y * _bk.x, 0, _u.z - _u.y * _bk.z);
    if (_g.lengthSq() > 1e-4) { _g.normalize(); const py = root.getWorldPosition(_c3).y; ATH.sides.forEach(({i, handRestInv}) => { const L = limbs[i]; _fd.set(0, -1, 0).applyQuaternion(segQ(L.el, _q2));
        const w = sstep(-0.45, -0.8, _fd.y) * Math.max(p.palm, sstep(-0.05, -0.2, (L.wr.getWorldPosition(_v).y - py) / scale));   /* assis, le bassin est aussi bas que les mains : la pose dit qu'elles sont au sol */ if (w <= 0) return;
        _c3.crossVectors(_g, _dn); _m4.makeBasis(_g, _dn, _c3); _q.setFromRotationMatrix(_m4).multiply(handRestInv).multiply(rest["hand" + i]); tgt["hand" + i].slerp(_q, w);
        bones["hand" + i].quaternion.copy(_q.copy(tgt["fore" + i]).invert()).multiply(tgt["hand" + i]); }); }
    model.position.copy(root.position).sub(P0); model.updateMatrixWorld(true);
    // l'appui : le point le plus bas du personnage (ses mains seules, sur des barres) se pose au niveau où le mannequin a posé le sien
    const set = bars.visible && p.hands > 0.5 ? ATH.hands : meshes; let low = Infinity;
    set.forEach(m => { if (!m.visible) return; m.skeleton.update(); const n = m.geometry.attributes.position.count; for (let k = 0; k < n; k += 3) { m.getVertexPosition(k, _v).applyMatrix4(m.matrixWorld); if (_v.y < low) low = _v.y; } });
    if (isFinite(low)) { const dy = (pivot.position.y - low) / scale; model.position.y += dy; model.updateMatrixWorld(true); root.position.y += dy; pivot.updateMatrixWorld(true); } }   /* les accessoires, accrochés au mannequin, suivent le même recalage */
  const ready = opts.model === false ? Promise.resolve() : athleteBuffer().then(buf => buf ? new GLTFLoader().parseAsync(buf.slice(0), "") : null).then(g => { if (g) athSetup(g.scene); }).catch(() => {});

  // socle : disque + arc de progression vers le niveau suivant
  const base = at(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.03, 64), soft), scene, 0, -0.016, 0);
  const track = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.018, 8, 96), soft); track.rotation.x = PI/2; scene.add(track);
  if (opts.bare) base.visible = track.visible = false;
  // mur des exercices au mur : un panneau derrière ou devant le personnage
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.06), new THREE.MeshStandardMaterial({roughness:1, transparent:true, opacity:0.5})); wall.position.set(0, 1.25, -0.42); wall.visible = false;
  const wallPivot = grp(scene, 0, 0, 0); wallPivot.add(wall);                 // le mur suit la vue, pas les pirouettes du personnage
  // barres parallèles (dips) : deux barres sous les mains, à hauteur de hanches
  const BAR_H = 0.5, bars = grp(wallPivot, 0, 0, 0), barM = new THREE.MeshStandardMaterial({roughness:0.6, metalness:0.2}); bars.visible = false;
  const barL = [-1, 1].map(() => { const g = grp(bars, 0, 0, 0), top = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 12), barM); top.rotation.x = PI/2; top.position.y = BAR_H - 0.03; g.add(top);
    [-0.22, 0.22].forEach(z => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, BAR_H, 10), barM); post.position.set(0, BAR_H / 2, z); g.add(post); }); return g; });
  const ringM = new THREE.MeshStandardMaterial({roughness:0.5});
  const bandM = new THREE.MeshStandardMaterial({roughness:0.7, color:"#d2362b"}); let bandMode = null;
  const bandL = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), bandM); m.visible = false; scene.add(m); return m; });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 10), barM); post.visible = false; scene.add(post);
  const BA = new THREE.Vector3(), BH = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
  function bandUpd(){ bandL.forEach(m => m.visible = false); post.visible = false; if (!bandMode) return; pivot.updateMatrixWorld(true);
    limbs.forEach((L, i) => { if (bandMode === "side" && i) return; L.hand.getWorldPosition(BH);
      if (bandMode === "foot") { if (i) return; limbs[0].foot.getWorldPosition(BA); BA.y = 0.02; }
      else { BA.set(bandMode === "side" ? -0.75 : 0, bandMode === "side" ? 1.0 : 1.05, bandMode === "side" ? 0.15 : 0.95).applyAxisAngle(UPV, pivot.rotation.y); post.position.set(BA.x, 0.65, BA.z); post.visible = true; }
      const m = bandL[i], d = BH.clone().sub(BA), len = d.length(); if (len < 0.02) return; m.position.copy(BA).addScaledVector(d, 0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(UPV, d.multiplyScalar(1 / len)); m.visible = true; }); }
  let arc = null;
  const setArc = frac => { if (arc) { scene.remove(arc); arc.geometry.dispose(); }
    arc = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.03, 8, 96, Math.max(0.02, Math.min(1, frac)) * 2 * PI), ringM);
    arc.rotation.x = -PI/2; arc.rotation.z = PI/2; arc.visible = !opts.bare; scene.add(arc); };

  // confettis de célébration
  const NC = 110, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.035), new THREE.MeshBasicMaterial({side:THREE.DoubleSide}), NC);
  conf.visible = false; conf.frustumCulled = false; scene.add(conf);
  const cp = Array.from({length:NC}, () => ({})), dummy = new THREE.Object3D(), cols = ["#ff5b2e","#f2f0ea","#c9a227","#3d5f94","#8a8880"];
  cp.forEach((c, i) => conf.setColorAt(i, new THREE.Color(cols[i % cols.length])));

  function dress(f){
    f = Object.assign({}, f || {}); Object.keys(f).forEach(k => { if (OLD[f[k]]) f[k] = OLD[f[k]]; });
    const part = v => String(v || "none").split("_"), col = (c, d) => CLOTH[c] || CLOTH[d];
    mSkin.color.set(SKIN[f.skin] || SKIN.s2); mHair.color.set(HAIR[f.hairc] || HAIR.brown);
    const [tk, tc] = part(f.top), [bk, bc] = part(f.bottom || "short_k"), [fk, fc] = part(f.feet), [wk, wc] = part(f.wrists), [hk, hc] = part(f.head), [xk, xc] = part(f.extra), ck = part(f.face)[0];
    const topM = tk === "none" ? mSkin : mTop; mTop.color.set(col(tc, "w")); mBot.color.set(col(bc, "k"));
    [waist, torso, chest].forEach(m => m.material = topM);
    const pants = bk === "pants", sleeves = tk === "tee" || tk === "ls", long = tk === "ls", clown = fk === "clown", shoes = fk === "shoes" || clown, socks = fk === "socks";
    mShoe.color.set(col(fc, shoes ? "k" : "w")); mWrist.color.set(col(wc, "o")); mHead.color.set(col(hc, "o")); mBelt.color.set(col(xc, "o")); mCape.color.set(col(xc, "r"));
    limbs.forEach(L => { L.sleeve.visible = sleeves && !long; L.shoulder.material = sleeves ? mTop : mSkin; L.upper.material = long ? mTop : mSkin; L.fore.material = long ? mTop : mSkin;
      L.thigh.material = pants ? mBot : mSkin; L.shin.material = pants ? mBot : mSkin; L.short.visible = !pants;
      L.wrist.visible = wk === "wraps"; L.hand.material = L.thumb.material = wk === "chalk" ? mChalk : wk === "box" ? mWrist : mSkin;
      if (wk === "box") L.hand.scale.set(1.3, 1.35, 1.45); else L.hand.scale.set(0.8, 1.05, 1.15);
      if (clown) { L.sole.scale.set(1.75, 1.75, 1.05); L.sole.position.z = 0.12; } else { L.sole.scale.set(1.1, 1, 0.62); L.sole.position.z = 0.07; } L.fin.visible = fk === "flip";
      L.sock.visible = shoes || socks; L.sole.visible = shoes; L.foot.visible = !shoes; L.foot.material = socks ? mShoe : mSkin; });
    const covered = hk === "cap" || hk === "beanie" || hk === "prop" || hk === "viking" || hk === "chef";
    hairShort.visible = f.hair !== "none" && f.hair != null && hk !== "beanie"; bun.visible = f.hair === "bun" && !covered; tail.visible = f.hair === "tail";
    headband.visible = hk === "band"; capG.visible = hk === "cap" || hk === "prop"; prop.visible = hk === "prop"; partyHat.visible = hk === "party"; chef.visible = hk === "chef"; horn.visible = hk === "horn"; catEars.visible = hk === "cat"; viking.visible = hk === "viking"; halo.visible = hk === "halo";
    stache.visible = ck === "stache"; shades.visible = ck === "shades"; nose.visible = ck === "nose"; beard.visible = ck === "beard"; mono.visible = ck === "mono";
    cape.visible = xk === "cape"; bow.visible = xk === "bow"; wings.visible = xk === "wings"; tutu.visible = xk === "tutu"; duck.visible = xk === "duck"; beanie.visible = hk === "beanie"; crown.visible = hk === "crown";
    belt.visible = knot.visible = xk === "belt"; medal.visible = xk === "medal" || xk === "medal2"; coin2.visible = xk === "medal2";
    lastFit = f; ATH.want = f.body !== "mannequin"; athDress({tk, wk, sleeves, long, pants, shoes, socks, clown, hairOn:hairShort.visible, under:hk === "cap" || hk === "prop" || hk === "viking"});
  }
  function colors(){ wall.material.color.set(cssv("--mut") || "#918e86"); barM.color.set(cssv("--mut") || "#918e86"); const a = cssv("--acc") || "#ff5b2e"; mAcc.color.set(a); ringM.color.set(a); soft.color.set(cssv("--line") || "#2c2c29"); }

  let cur = flat("stand"), yaw = opts.yaw != null ? opts.yaw : -0.9, spin = !opts.bare, scale = 1, jump = 0, extraYaw = 0;
  let queue = [], seg = null, here = "stand", wob = null, pulse = null, holdT = 0, scripted = false;      // transition en cours, posture atteinte, oscillation d'arrivée
  const off = {p:0, r:0};
  const box = new THREE.Box3(), hb = new THREE.Box3(), tmp = new THREE.Vector3(); let camD = -1, camY = 1, camX = 0, camZ = 0; let lastC = {};   // appuis au sol de l'image précédente
  // mains posées : chaque main au sol reste à sa place (le bras s'ajuste) ; si le corps s'éloigne trop, elle fait un pas
  // appuis posés (mains, et pieds quand on est en appui sur les mains) : chaque appui garde sa place, le membre s'ajuste ;
  // si le corps s'éloigne trop, l'appui fait un pas (une main, ou un pied, à la fois)
  let plant = [null, null, null, null], fdt = 1 / 30; const HA = new THREE.Vector3(), HB = new THREE.Vector3();
  const STEP_D = 0.14, STEP_T = 0.32, LIFT = 0.08, MAXS = 0.25, GROUND = 0.035;
  const CH = limbs.map(L => ({a:L.sh, b:L.el, end:L.hand, hand:true})).concat(limbs.map(L => ({a:L.hip, b:L.kn, end:L.foot, hand:false})));
  function ik(C, T){   // membre à 3 angles (avant, côté, coude ou genou) : moindres carrés amortis, quelques itérations
    const q = [C.a.rotation.x, C.a.rotation.z, C.b.rotation.x], q0 = q.slice(), e0 = q[2], lo = C.hand ? Math.min(-2.6, e0) : Math.min(-0.05, e0), hi = C.hand ? Math.max(0.05, e0) : Math.max(2.6, e0);
    const set = () => { C.a.rotation.x = q[0]; C.a.rotation.z = q[1]; C.b.rotation.x = q[2]; C.a.updateMatrixWorld(true); };
    for (let it = 0; it < 8; it++) { set(); C.end.getWorldPosition(HA); const e = [T.x - HA.x, T.y - HA.y, T.z - HA.z]; if (e[0]*e[0] + e[1]*e[1] + e[2]*e[2] < 4e-6) break;
      const J = []; for (let j = 0; j < 3; j++) { q[j] += 1e-3; set(); C.end.getWorldPosition(HB); J.push([(HB.x - HA.x) / 1e-3, (HB.y - HA.y) / 1e-3, (HB.z - HA.z) / 1e-3]); q[j] -= 1e-3; }
      const M = [[0,0,0],[0,0,0],[0,0,0]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { let v = a === b ? 0.0025 : 0; for (let j = 0; j < 3; j++) v += J[j][a] * J[j][b]; M[a][b] = v; }
      const d3 = m => m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1]) - m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0]) + m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]), det = d3(M); if (Math.abs(det) < 1e-12) break;
      const col = k => M.map((row, a) => row.map((v, b) => b === k ? e[a] : v)), x = [d3(col(0)) / det, d3(col(1)) / det, d3(col(2)) / det];
      let dq = J.map(c => c[0]*x[0] + c[1]*x[1] + c[2]*x[2]); const n = Math.hypot(...dq); if (n > 0.3) dq = dq.map(v => v * 0.3 / n);
      for (let j = 0; j < 3; j++) q[j] += dq[j]; q[2] = Math.max(lo, Math.min(hi, q[2])); }
    set(); C.end.getWorldPosition(HA); if (HA.distanceTo(T) > 0.15 || HA.y < T.y - 0.025) { q.splice(0, 3, ...q0); set(); return false; } return true; }   // hors d'atteinte : on garde le geste d'origine
  function contactIK(feetOn){ pivot.updateMatrixWorld(true); const floor = pivot.position.y;
    const H = CH.map(C => { const c = new THREE.Vector3(); C.end.getWorldPosition(c); hb.setFromObject(C.end); return {c, g:hb.min.y < floor + GROUND, b:hb.min.y - floor}; });
    const snap = h => { const v = h.c.clone(); v.y -= h.b; return v; };   // l'appui touche le sol
    const T = [null, null, null, null]; let held = false; const lvl = (v, h) => { v.y = h.c.y - h.b; return v; };   // hauteur du centre selon l'orientation du moment : jamais dans le sol
    CH.forEach((C, i) => { const h = H[i]; let P = plant[i], g = h.g && (C.hand || feetOn);
      const grp = C.hand ? [0, 1] : [2, 3];
      if (!P) { if (g) { plant[i] = P = {p:snap(h)}; T[i] = lvl(P.p.clone(), h); held = true; } return; }
      if (!g) { P.rel = (P.rel || 0) + fdt / 0.12; if (P.rel >= 1) { plant[i] = null; return; } T[i] = P.p.clone().lerp(h.c, P.rel); return; }   // l'appui décolle : on le relâche en douceur
      P.rel = 0;
      const d = Math.hypot(h.c.x - P.p.x, h.c.z - P.p.z);
      if (!P.step && d > STEP_D && !grp.some(k => plant[k] && plant[k] !== P && plant[k].step)) P.step = {from:P.p.clone(), t:0};
      if (P.step) { P.step.t = Math.min(1, P.step.t + fdt / STEP_T); const t = P.step.t, k = t * t * (3 - 2 * t), to = snap(h), dx = to.x - P.step.from.x, dz = to.z - P.step.from.z, dl = Math.hypot(dx, dz);
        if (dl > MAXS) { to.x = P.step.from.x + dx * MAXS / dl; to.z = P.step.from.z + dz * MAXS / dl; }   // un pas fait 25 cm au plus : l'appui suit en plusieurs pas
        T[i] = lvl(P.step.from.clone().lerp(to, k), h); T[i].y += Math.sin(t * PI) * LIFT; if (C.hand) C.b.rotation.x = Math.min(C.b.rotation.x, -0.5);   /* pour lever la main, le coude se plie un peu */ if (t >= 1) { P.p.copy(to); P.step = null; } }
      else { T[i] = lvl(P.p.clone(), h); held = true; } });
    const pass = () => CH.forEach((C, i) => { if (T[i] && !ik(C, T[i]) && plant[i]) { plant[i].p = snap(H[i]); plant[i].step = null; } });   // hors d'atteinte : l'appui se repose là où le geste le met
    pass();
    // un appui posé qui n'atteint pas le sol (membre déjà tendu) : le corps descend jusqu'au contact, puis les membres se réajustent
    if (held) { pivot.updateMatrixWorld(true); box.setFromObject(root); const g = box.min.y - floor; if (g > 0.004) { root.position.y -= g / scale; pivot.updateMatrixWorld(true); pass(); } } }
  const reduce = !opts.manual && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function apply(p, breath){
    root.rotation.set(p.pitch + off.p, 0, p.roll + off.r); neck.rotation.x = p.head; spine.rotation.set(p.arch, p.twist, 0);   // le buste tourne sur le bassin
    limbs.forEach((L, i) => {
      L.sh.rotation.set(p["arm" + i], L.sx * p["armY" + i], L.sx * p["armZ" + i]); L.el.rotation.x = p["elbow" + i]; L.wr.rotation.x = p["wr" + i];
      L.hip.rotation.set(p["hip" + i], L.sx * p["hipY" + i], L.sx * p["hipZ" + i]); L.kn.rotation.x = p["knee" + i]; L.ank.rotation.x = p.point * 1.38; });
    torso.scale.set(1 + breath, 1, 1 + breath); chest.scale.set(1, 1 + breath, 1 + breath);
    root.position.set(0, 0, 0); pivot.position.y = 0; pivot.scale.setScalar(scale); pivot.rotation.y = yaw + extraYaw + p.spin; wallPivot.rotation.y = yaw + extraYaw; pivot.updateMatrixWorld(true);
    box.setFromObject(root); let low = box.min.y;
    if (bars.visible && p.hands > 0.5) { low = Infinity; limbs.forEach(L => { low = Math.min(low, hb.setFromObject(L.hand).min.y); }); }
    else if (p.hands > 0.5) { low = Infinity; limbs.forEach(L => { if (L.sx === (p.one < 0 ? -1 : 1) || Math.abs(p.one) < 0.5) low = Math.min(low, hb.setFromObject(L.hand).min.y); low = Math.min(low, hb.setFromObject(L.foot).min.y, hb.setFromObject(L.shin).min.y); }); }
    // centrage : sur le corps quand on est debout, sur les mains d'appui quand on est en appui (les mains ne glissent plus au sol)
    let cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2; const w = Math.max(0, Math.min(1, p.hands));
    if (w > 0) { let hx = 0, hz = 0, n = 0; limbs.forEach(L => { const k = L.sx === (p.one < 0 ? -1 : 1) ? 1 : 1 - Math.max(0, Math.min(1, Math.abs(p.one))); if (k > 0) { hb.setFromObject(L.hand); hx += k * (hb.min.x + hb.max.x) / 2; hz += k * (hb.min.z + hb.max.z) / 2; n += k; } });
      if (n) { cx += (hx / n - cx) * w; cz += (hz / n - cz) * w; } }
    tmp.set(cx, 0, cz); pivot.worldToLocal(tmp);
    root.position.set(-tmp.x, -low / scale, -tmp.z);                         // l'appui touche le socle, le corps est centré dessus
    pivot.position.y = jump + (bars.visible && p.hands > 0.5 ? BAR_H : 0);
    if (opts.bare && !wall.visible && !bars.visible) { pivot.updateMatrixWorld(true);
      const pts = []; limbs.forEach((L, i) => { [["h" + i, L.hand], ["f" + i, L.foot]].forEach(([k, o]) => { hb.setFromObject(o); pts.push([k, (hb.min.x + hb.max.x) / 2, hb.min.y, (hb.min.z + hb.max.z) / 2]); }); });
      const held = pts.find(([k, x, y]) => y < 0.03 && lastC[k]);
      if (held) { const [k, x, , z] = held, dx = lastC[k][0] - x, dz = lastC[k][1] - z; const v = new THREE.Vector3(dx, 0, dz); pivot.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert(); v.applyMatrix4(new THREE.Matrix4().extractRotation(inv)).multiplyScalar(1 / scale); root.position.x += v.x; root.position.z += v.z; pivot.updateMatrixWorld(true);
        pts.forEach(q => { q[1] += dx; q[3] += dz; }); }
      lastC = {}; pts.forEach(([k, x, y, z]) => { if (y < 0.03) lastC[k] = [x, z]; }); }   // debout entre les barres, puis en appui dessus
    // les barres suivent les mains (écartement et avancée)
    if (bars.visible) { pivot.updateMatrixWorld(true); limbs.forEach((L, i) => { hb.setFromObject(L.hand); hb.getCenter(tmp); wallPivot.worldToLocal(tmp); barL[i].position.x = tmp.x; barL[i].position.z = tmp.z; }); }
    // exercices au mur : le personnage reste au contact du mur (talons, pieds ou poitrine), au lieu de le traverser
    if (wall.visible) { const ry = pivot.rotation.y; pivot.rotation.y = p.spin; pivot.updateMatrixWorld(true); box.setFromObject(root);
      const side = wall.position.z > 0 ? 1 : -1, surf = side * (Math.abs(wall.position.z) - 0.03), ext = side > 0 ? box.max.z : box.min.z;
      const dz = surf - ext; root.position.z += (dz * side < 0 ? dz : dz * Math.max(0, Math.min(1, p.hands))) / scale; pivot.rotation.y = ry; pivot.updateMatrixWorld(true); }   // debout : le mur repousse seulement, il n'attire pas (les pieds ne glissent plus vers lui)
    if (opts.bare && !bars.visible) contactIK(p.hands > 0.5); else plant = [null, null, null, null];
    // vignettes : la caméra suit le personnage et se rapproche quand la figure est basse ou ramassée
    if (opts.bare) { pivot.updateMatrixWorld(true); box.setFromObject(root); box.getSize(tmp); const r = 0.5 * Math.hypot(tmp.x, tmp.y, tmp.z), cy = (box.min.y + box.max.y) / 2;
      // cadrage : la caméra suit aussi le centre horizontal (mur, barres, figures décalées) et recule assez pour tout voir
      const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      // recul juste suffisant pour que le corps tienne dans le cercle des vignettes (champ de 30°), plus la moitié de la profondeur
      const wantY = Math.max(0.42, cy), hy = Math.max(wantY - box.min.y, box.max.y - wantY), wantD = Math.max(1.7, Math.min(5.2, Math.hypot(tmp.x / 2 / cam.aspect, hy) * 1.05 / 0.268 + tmp.z / 2));
      if (camD < 0) { camD = wantD; camY = wantY; camX = cx; camZ = cz; } else { const k = 0.22, kc = 0.45; camD = wantD > camD ? wantD : camD + (wantD - camD) * k; camY += (wantY - camY) * kc; camX += (cx - camX) * kc; camZ += (cz - camZ) * kc; }   /* recule tout de suite, se rapproche en douceur : rien n’est coupé */
      cam.position.set(camX, camY + 0.03, camZ + camD); cam.lookAt(camX, camY, camZ); }
    if (ATH.on) athPose(p);
  }
  function size(){ const w = OFF ? OFF.w : host.clientWidth || 300, h = OFF ? OFF.h : host.clientHeight || 240; renderer.setSize(w, h, false); cam.aspect = w / h;
    if (opts.bare) { cam.position.set(0, 1.08, 4.25); cam.lookAt(0, 1.06, 0); } else { cam.position.set(0, 1.3, 5.6); cam.lookAt(0, 0.98, 0); }
    cam.updateProjectionMatrix(); }

  // célébration : flexion, saut bras levés avec un tour sur soi, confettis, puis retour à la posture
  let party = null, pending = false, restPose = "stand";
  function startParty(){
    pending = false; party = {t:0};
    cp.forEach(c => { const a = Math.random() * 2 * PI, r = 0.5 + Math.random() * 1.4;
      c.x = 0; c.y = 1.1 + Math.random() * 0.5; c.z = 0; c.vx = Math.cos(a) * r; c.vz = Math.sin(a) * r; c.vy = 2.2 + Math.random() * 2.4;
      c.rx = Math.random() * 6; c.ry = Math.random() * 6; c.sp = 3 + Math.random() * 6; });
    conf.visible = true; kick();
  }
  function partyStep(dt){
    const T = party.t += dt, D = 3.0, A = flat("crouch"), B = flat("cheer"), R = flat(restPose);
    if (T < 0.35) cur = mix(R, A, ease(T / 0.35));
    else if (T < 0.7) cur = mix(A, B, ease((T - 0.35) / 0.35));
    else if (T < 2.3) cur = B;
    else cur = mix(B, R, ease(Math.min(1, (T - 2.3) / 0.7)));
    const j = T < 0.5 ? 0 : T < 1.4 ? Math.sin((T - 0.5) / 0.9 * PI) * 0.42 : T < 2.0 ? Math.sin((T - 1.4) / 0.6 * PI) * 0.2 : 0; jump = j;
    extraYaw = T < 0.5 ? 0 : T < 1.4 ? ease((T - 0.5) / 0.9) * 2 * PI : 0;
    arc.scale.setScalar(1 + Math.sin(Math.min(1, T / 1.2) * PI) * 0.08); track.scale.copy(arc.scale);
    cp.forEach((c, i) => { c.vy -= 5.5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < 0.02) { c.y = 0.02; c.vx *= 0.8; c.vz *= 0.8; c.vy = 0; }
      dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(c.rx + T * c.sp, c.ry + T * c.sp * 0.7, 0); dummy.scale.setScalar(T > 2.4 ? Math.max(0, 1 - (T - 2.4) / 0.6) : 1); dummy.updateMatrix(); conf.setMatrixAt(i, dummy.matrix); });
    conf.instanceMatrix.needsUpdate = true; if (conf.instanceColor) conf.instanceColor.needsUpdate = true;
    if (T >= D) { party = null; conf.visible = false; jump = 0; extraYaw = 0; arc.scale.setScalar(1); track.scale.setScalar(1); cur = R; queue = []; seg = null; here = restPose; }
  }

  let last = performance.now(), visible = true, raf = 0, dirty = true, drag = null;
  let clock = 0;
  function frame(now){ raf = 0;
    if (!party && !seg && !queue.length && !drag && now - last < 30) { if (visible) raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; core(dt, now);
    if (visible && (!reduce || seg || queue.length || party)) raf = requestAnimationFrame(frame); }
  function core(dt, now){ fdt = dt || 1 / 30; if (prop.visible) blades.rotation.y += fdt * 9;
    if (party) { partyStep(dt); dirty = true; }
    else if (seg || queue.length || holdT > 0) {
      if (holdT > 0) { holdT -= dt; dirty = true; }
      else if (!seg) { const [name, dur, hold] = queue.shift(); seg = {from:cur, to:flat(name), name, dur:reduce ? 0.01 : dur, hold:hold || 0, t:0, last:!queue.length, soft:scripted}; }
      if (seg) {
      seg.t = Math.min(1, seg.t + dt / seg.dur); cur = mix(seg.from, seg.to, seg.last && !seg.soft ? back(seg.t) : ease(seg.t)); dirty = true;
      if (seg.t >= 1) { cur = seg.to; here = seg.name; holdT = seg.hold; const done = seg.last && !seg.soft; seg = null;
        if (done && !reduce) { const c = cat(here); wob = {t:0, a:c === "hs" ? 0.075 : c === "pl" ? 0.04 : 0.015}; pulse = {t:0}; } } } }
    off.p = 0; off.r = 0;
    if (!party && !reduce) {
      const c = cat(here), s = now / 1000, w = opts.loopT ? 2 * PI * clock / opts.loopT : 0;   // équilibre : micro-corrections permanentes
      if (opts.loopT) { if (!seg && c === "hs") { off.r += Math.sin(w) * 0.022; off.p += Math.sin(2*w) * 0.012; } if (!seg && c === "pl") off.p += Math.sin(2*w) * 0.012; }
      else {
      if (!seg && c === "hs") { off.r += Math.sin(s * 1.3) * 0.012; off.p += Math.sin(s * 0.9 + 1) * 0.01; }
      if (!seg && c === "pl") { off.p += Math.sin(s * 5.1) * 0.004; } }
      if (wob) { wob.t += dt; const k = Math.exp(-3.2 * wob.t) * wob.a * Math.sin(wob.t * 9); off.r += k; off.p += k * 0.6; if (wob.t > 1.6) wob = null; dirty = true; }
      if (pulse) { pulse.t += dt; const k = 1 + Math.sin(Math.min(1, pulse.t / 0.5) * PI) * 0.05; arc.scale.setScalar(k); track.scale.setScalar(k); if (pulse.t > 0.5) { pulse = null; arc.scale.setScalar(1); track.scale.setScalar(1); } dirty = true; }
    }
    if (spin && !reduce && !drag && !party) { yaw += dt * 0.25; dirty = true; }
    const breath = reduce ? 0 : opts.loopT ? Math.sin(2 * PI * clock / opts.loopT) * 0.02 : Math.sin(now / 900) * 0.012;
    if (dirty || !reduce) { apply(cur, breath); bandUpd(); renderer.render(scene, cam); dirty = false; }
  }
  const kick = () => { dirty = true; if (opts.manual) return; if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  if (DOM) {
  canvas.addEventListener("pointerdown", e => { drag = {x:e.clientX, yaw, moved:false}; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; });
  canvas.addEventListener("pointermove", e => { if (drag) { if (Math.abs(e.clientX - drag.x) > 4) { drag.moved = true; spin = false; } yaw = drag.yaw + (e.clientX - drag.x) * 0.012; kick(); } });
  canvas.addEventListener("pointerup", () => { const tap = drag && !drag.moved; drag = null; canvas.style.cursor = "grab"; if (tap && !party && !opts.bare) startParty(); });
  canvas.addEventListener("pointercancel", () => { drag = null; canvas.style.cursor = "grab"; });
  if (window.ResizeObserver) new ResizeObserver(() => { size(); kick(); }).observe(host);
  if (window.IntersectionObserver) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { if (pending) startParty(); kick(); } }).observe(host);
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; if (visible) kick(); });
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { colors(); kick(); });
  }
  colors(); size(); setArc(0); dress({hair:"short"});

  return {
    // pose : clé de POSES · frac : progression vers le niveau suivant (0 à 1) · level : niveau · fit : tenue choisie
    set({pose, frac, level, fit, label}){
      restPose = POSES[pose] ? pose : "stand";
      scripted = false;
      const goal = queue.length ? queue[queue.length - 1][0] : seg ? seg.name : here;
      if (!party && goal !== restPose) { const fromName = seg ? seg.name : here; queue = route(fromName, restPose); seg = null; }
      setArc(frac || 0);
      scale = 0.9 + Math.min(10, (level || 1) - 1) * 0.012;                   // le personnage grandit légèrement avec le niveau
      dress(fit); if (label && DOM) canvas.setAttribute("aria-label", label);
      colors(); kick();
    },
    // joue la célébration dès que le personnage est à l'écran
    celebrate(){ const r = host.getBoundingClientRect(); if (visible && r.width && r.bottom > 0 && r.top < innerHeight && !document.hidden) startParty(); else pending = true; },
    poses: Object.keys(POSES).filter(k => !VIA[k] && !/^(hs_cw|hs_splitM|hs_split2|hs_tuck90|hs_headin|hs_7headin|hs_flagM|hs_flagLo|hs_mex|hs_hspu|hs_shift|hs_finger|hs_oa|hs_spress|hs_stal|lsit|sit|pk1|pk2|sp2|hs_wsplit|hs_oafullM|hs_tflag|pl_halfL|pl_tuckDn|pl_strN|sitP|sitSL|lsitT|tuckRise|lv_|c2w_|pu_)/.test(k)),
    // capture image par image (génération des animations des nœuds de l'arbre)
    step(dt){ clock += dt; dirty = true; core(dt, clock * 1000); },
    jump(pose){ camD = -1; lastC = {}; plant = [null, null, null, null]; queue = []; seg = null; holdT = 0; wob = null; pulse = null; here = restPose = POSES[pose] ? pose : "stand"; cur = flat(here); clock = 0; dirty = true; },
    busy(){ return !!(seg || queue.length || wob); },
    moving(){ return !!(seg || queue.length || holdT > 0); },
    // joue un script : [[posture, durée, maintien], …] ; back : revient debout par le mouvement inverse
    play(steps, back){ scripted = true; holdT = 0; seg = null; queue = steps.map(s => s.slice()); if (back) { const last = steps[steps.length - 1][0]; route(last, "stand").forEach(r => queue.push([r[0], r[1], 0])); } restPose = "stand"; dirty = true; },
    at(){ return seg ? seg.name : here; },
    holding(){ return !seg && holdT > 0; },
    view(y){ yaw = y; dirty = true; },
    vest(on){ vest.visible = !!on; dirty = true; },
    wall(side){ bandMode = typeof side === "string" && side.startsWith("band") ? (side.slice(5) || "front") : null; bars.visible = side === "bars" || side === "bars_hi"; bars.scale.y = side === "bars_hi" ? 1.95 : 1; wall.visible = typeof side === "number" && !!side; wall.position.z = side > 0 ? 0.42 : -0.42; },
    canvas,
    png(){ return canvas.toDataURL("image/png"); },
    rig:{pivot, root, spine, neck, limbs, cam},   // les articulations et la caméra, pour habiller le même mouvement d'un autre corps (prototype proto/)
    ready,   // résolu quand le personnage sculpté est en place (ou a échoué) : les planches d'animation l'attendent
  };
}

// ---------- Erreurs de technique : la posture tenue d'une figure, qui se dégrade puis se corrige ----------
// clé « fx_<erreur>__<figure> » : bras pliés, dos creusé, dos rond, hanches qui tombent, genoux pliés, jambes écartées
const FX = {
  bras:  p => { const up = Math.abs(p.arm[0]) > 2.3, k = up ? -1.7 : -1.25; return {elbow:[k, p.one ? (p.elbow || [0,0])[1] : k]}; },   // bras au-dessus de la tête (équilibres, montées) : pli plus fort, sinon il ne se voit pas de profil   // bien plié : l'erreur doit se voir en vignette
  banane:p => ({arch:(p.arch || 0) - 0.55}),
  rond:  p => ({arch:(p.arch || 0) + 0.45}),
  hanches:p => ({hip:p.hip.map(h => h - 0.55)}),
  jambes:p => ({hip:p.hip.map(h => h + 0.45)}),
  bas:   p => ({pitch:p.pitch - 0.3}),        // tout le corps bascule : hanches plus basses que les épaules
  buste: p => ({pitch:p.pitch - 0.3, arch:(p.arch || 0) - 0.15}),
  genoux:p => ({knee:p.knee.map(k => k + 0.8)}),
  ecart: p => ({hipZ:p.hipZ.map(z => z + 0.45)}),
};
export function faultScript(key){
  if (SCRIPTS[key]) return SCRIPTS[key]; const m = /^fx_([a-z]+)__(.+)$/.exec(key || ""); if (!m || !FX[m[1]]) return null;
  const sc = SCRIPTS[m[2]]; if (!sc) return null; const hold = sc.still || sc.s[sc.s.length - 1][0], base = POSES[hold]; if (!base) return null;
  const bad = key + "_p"; POSES[bad] = Object.assign({}, base, FX[m[1]](base));
  const yw = sc.yaw != null ? sc.yaw : -1.15;   // vue de face : un coude plié ne se voit pas, on passe de profil
  return SCRIPTS[key] = {start:hold, wall:sc.wall, vest:sc.vest, yaw:m[1] === "bras" && Math.abs(yw) < 0.8 ? -1.25 : sc.yaw, cut:true, s:[[hold,0.3,0.7],[bad,0.9,1.3],[hold,0.9,0.5]], still:bad};
}
