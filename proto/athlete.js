// Prototype : le même mouvement, un autre corps. Le mannequin de avatar3d.js reste le marionnettiste (il calcule les postures),
// un personnage sculpté (athlete.glb, os nommés comme ses articulations) en reprend chaque rotation, image par image.
import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../vendor/GLTFLoader.js";

const A_ARM = 38 * Math.PI / 180, A_LEG = 6 * Math.PI / 180, ZAX = new THREE.Vector3(0, 0, 1);

export async function mountAthlete(host, A, url) {
  const rig = A.rig, canvas = document.createElement("canvas"); canvas.style.cssText = "display:block;width:100%;height:100%"; host.append(canvas);
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  // lumière : un ciel doux, une lampe principale chaude qui porte l'ombre, un contre-jour froid qui détache la silhouette
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a2440, 1.15));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.6); key.position.set(2.2, 4.2, 3.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left:-1.6, right:1.6, top:2.4, bottom:-0.4, near:0.5, far:12}); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5; scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db4ff, 1.5); rim.position.set(-2.5, 2.6, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.ShadowMaterial({opacity:0.42})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // le tapis : un disque qui prend la lumière, comme un sol de salle
  const mat = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.MeshStandardMaterial({color:0x3b3357, roughness:0.9})); mat.rotation.x = -Math.PI / 2; mat.position.y = -0.002; mat.receiveShadow = true; scene.add(mat);

  const gltf = await new GLTFLoader().loadAsync(url), model = gltf.scene, holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.add(model); scene.add(holder);
  // tenue du prototype : tee-shirt blanc et short noir ; le débardeur et la peau cachée sous le tee-shirt restent invisibles
  const SKIN = 0xc98a5e, COL = {g_tee:0xf4f1ea, g_short:0x26262b, hair:0x4a3222, brow:0x4a3222, eye:0x1b1b22, eyew:0xffffff, lip:0x6e4a35}, HIDE = {g_tank:1, torso:1, sleeve:1};
  const bones = {}, meshes = []; model.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { const z = o.material.name; meshes.push(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.visible = !HIDE[z];
    o.material = new THREE.MeshStandardMaterial({color:COL[z] || SKIN, roughness:0.8, vertexColors:true, side:z.startsWith("g_") ? THREE.DoubleSide : THREE.FrontSide}); } });
  model.updateMatrixWorld(true);
  const rest = {}; Object.entries(bones).forEach(([n, b]) => { rest[n] = b.getWorldQuaternion(new THREE.Quaternion()); });
  const armQ = bones.pelvis.parent.getWorldQuaternion(new THREE.Quaternion()), P0 = bones.pelvis.getWorldPosition(new THREE.Vector3());
  // de la pose de repos du modèle (bras à 38°, jambes à 6°) à la pose zéro du mannequin (bras et jambes à la verticale)
  const rz = a => new THREE.Quaternion().setFromAxisAngle(ZAX, a), ID = new THREE.Quaternion();
  // chaque os suit une articulation du mannequin : [os, articulation, alignement, parent]
  const MAP = [["pelvis", () => rig.root, ID, null], ["spine", () => rig.spine, ID, "pelvis"], ["head", () => rig.neck, ID, "spine"]];
  const SIDES = [0, 1].map(i => { const s = rig.limbs[i].sx, L = () => rig.limbs[i], qa = rz(-s * A_ARM), ql = rz(-s * A_LEG);
    MAP.push(["arm" + i, () => L().sh, qa, "clav" + i], ["fore" + i, () => L().el, qa, "arm" + i], ["hand" + i, () => L().wr, qa, "fore" + i],
      ["thigh" + i, () => L().hip, ql, "pelvis"], ["shin" + i, () => L().kn, ql, "thigh" + i], ["foot" + i, () => L().ank, ql, "shin" + i]);
    // la main à plat : dans la pose de repos, l'os pointe le long du bras et la paume regarde le corps
    const a = new THREE.Vector3(s * Math.sin(A_ARM), -Math.cos(A_ARM), 0), pn = new THREE.Vector3(-s * Math.cos(A_ARM), -Math.sin(A_ARM), 0), c = new THREE.Vector3().crossVectors(a, pn);
    return {i, s, qa, handRestInv:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, pn, c)).invert()}; });
  const qp = new THREE.Quaternion(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), tgt = {}, v = new THREE.Vector3(), seg = {}; Object.keys(bones).forEach(n => { tgt[n] = new THREE.Quaternion(); });
  const local = (name, parent) => bones[name].quaternion.copy(q.copy(parent ? tgt[parent] : armQ).invert()).multiply(tgt[name]);
  const segQ = (o, out) => o.getWorldQuaternion(out).premultiply(qp);
  const U = new THREE.Vector3(), BK = new THREE.Vector3(), G = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0), C3 = new THREE.Vector3(), M4 = new THREE.Matrix4(), FD = new THREE.Vector3();
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function size() { const w = host.clientWidth || 300, h = host.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  size(); if (typeof ResizeObserver === "function") new ResizeObserver(size).observe(host);

  function update() {
    rig.pivot.updateMatrixWorld(true); rig.pivot.getWorldQuaternion(qp).invert();
    // 1. le tronc, puis la clavicule : elle prend une petite part du geste du bras, comme une épaule qui monte
    MAP.slice(0, 3).forEach(([name, sg, align, parent]) => { segQ(sg(), tgt[name]).multiply(align).multiply(rest[name]); local(name, parent); });
    const spineSeg = segQ(rig.spine, seg.spine || (seg.spine = new THREE.Quaternion()));
    SIDES.forEach(({i}) => { const sh = segQ(rig.limbs[i].sh, q2), rel = q.copy(spineSeg).invert().multiply(sh);
      tgt["clav" + i].copy(spineSeg).multiply(ID.clone().slerp(rel, 0.15)).multiply(rest["clav" + i]); local("clav" + i, "spine"); });
    // 2. les membres
    MAP.slice(3).forEach(([name, sg, align, parent]) => { segQ(sg(), tgt[name]).multiply(align).multiply(rest[name]); local(name, parent); });
    // 3. les os d'appoint tournent à mi-course entre le tronc et le membre : l'épaule et la hanche ne s'écrasent plus
    SIDES.forEach(({i}) => { [["sh", "arm", "clav"], ["hp", "thigh", "pelvis"]].forEach(([h, limb, par]) => { const H = h + i, Lb = limb + i, P = par === "pelvis" ? "pelvis" : par + i;
      const still = q2.copy(tgt[P]).multiply(q.copy(rest[P]).invert()).multiply(rest[Lb]);   // le membre s'il ne bougeait pas par rapport à son parent
      tgt[H].copy(still).slerp(tgt[Lb], 0.5).multiply(q.copy(rest[Lb]).invert()).multiply(rest[H]); local(H, P); }); });
    // 4. une main qui porte le corps se pose à plat : doigts vers l'arrière en équilibre, vers l'avant en planche ou en équerre
    U.set(0, 1, 0).applyQuaternion(spineSeg); BK.set(0, 0, -1).applyQuaternion(spineSeg); G.set(U.x - U.y * BK.x, 0, U.z - U.y * BK.z);
    if (G.lengthSq() > 1e-4) { G.normalize(); SIDES.forEach(({i, handRestInv}) => { const L = rig.limbs[i]; FD.set(0, -1, 0).applyQuaternion(segQ(L.el, q2));   // direction de l'avant-bras
        const wy = L.wr.getWorldPosition(v).y, py = rig.root.getWorldPosition(C3).y, w = smooth(-0.45, -0.8, FD.y) * smooth(-0.05, -0.2, wy - py); if (w <= 0) return;
        C3.crossVectors(G, DN); M4.makeBasis(G, DN, C3); q.setFromRotationMatrix(M4).multiply(handRestInv).multiply(rest["hand" + i]);   // l'os le long de G, la paume vers le sol
        tgt["hand" + i].slerp(q, w); local("hand" + i, "fore" + i); }); }
    holder.matrix.copy(rig.pivot.matrixWorld); model.position.copy(rig.root.position).sub(P0); holder.updateMatrixWorld(true);
    // le sol : le point le plus bas du corps se pose à zéro (les proportions ne sont pas exactement celles du mannequin)
    let low = Infinity; meshes.forEach(m => { m.skeleton.update(); const n = m.geometry.attributes.position.count; for (let i = 0; i < n; i += 5) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (v.y < low) low = v.y; } });
    if (isFinite(low)) { holder.matrix.elements[13] -= low; holder.updateMatrixWorld(true); }
    cam.position.copy(rig.cam.position); cam.quaternion.copy(rig.cam.quaternion); cam.fov = rig.cam.fov; cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  return {update, canvas, png:() => canvas.toDataURL("image/png"), bones, meshes};
}
