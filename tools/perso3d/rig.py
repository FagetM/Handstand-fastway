# Blender (module bpy) : assemble le personnage. Corps allégé et découpé en zones, vêtements en coques séparées (tee-shirt, short) avec ourlets,
# visage et cheveux, squelette de avatar3d.js, poids de peau, ombres de contact cuites dans les couleurs de sommets, export GLB.
# Les zones portent le nom de leur matière : l'app les colore et les montre selon la tenue.
# Entrée : body.npz (repère three.js : y haut, z avant). Blender : z haut, -y avant → (x, y, z)_blender = (x, -z, y)_three.
# Usage : python body.py && python rig.py && python pack.py athlete.glb ../../perso/athlete.glb
import bpy, bmesh, numpy as np, math, sys, os
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree

DIR = os.path.dirname(os.path.abspath(__file__)) + "/"
TARGET_TRIS = int(sys.argv[1]) if len(sys.argv) > 1 else 13000
OUT = sys.argv[2] if len(sys.argv) > 2 else "athlete.glb"
Z = np.load(DIR + "body.npz")
B = lambda p: Vector((float(p[0]), -float(p[2]), float(p[1])))   # three → blender
bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.context.scene.collection

def mat(name, hexc, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get("Principled BSDF")
    c = [int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = 0; return m
ZCOL = {"skin":"#d9a074", "torso":"#d9a074", "sleeve":"#d9a074", "arm":"#d9a074", "leg":"#d9a074", "foot":"#d9a074", "ankle":"#d9a074", "hand":"#d9a074", "wrist":"#d9a074",
        "hair":"#3a2a20", "eye":"#16120f", "brow":"#3a2a20", "lip":"#8a5040", "eyew":"#f4f2ec", "g_tee":"#f2f0ea", "g_tank":"#f2f0ea", "g_short":"#1d1d1b"}
ZONES = list(ZCOL); MATS = [mat(z, ZCOL[z], 0.3 if z == "eye" else 0.62) for z in ZONES]; ZI = {z: i for i, z in enumerate(ZONES)}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))

def obj_from(v, f, name):
    me = bpy.data.meshes.new(name); me.from_pydata([B(p) for p in v], [], [tuple(int(i) for i in t) for t in f]); me.update()
    o = bpy.data.objects.new(name, me); col.objects.link(o); [me.materials.append(m) for m in MATS]; return o
def select(o, others=()):
    bpy.ops.object.select_all(action="DESELECT"); [x.select_set(True) for x in others]; o.select_set(True); bpy.context.view_layer.objects.active = o
def clean(o, tris, smooth=3):   # normales vers l'extérieur, lissage, allègement
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data); bm.free(); select(o); d = o.modifiers.new("dec", "DECIMATE"); d.ratio = min(1.0, tris / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier="dec")
    for p in o.data.polygons: p.use_smooth = True
    print(o.name, ":", len(o.data.polygons), "facettes")

# ---- mesures (repère three.js) : les mêmes que body.py
A_ARM, A_LEG = math.radians(38), math.radians(6)
J = {}
for i, s in enumerate((1, -1)):
    S = np.array([s * 0.19, 1.49, 0]); d = np.array([s * math.sin(A_ARM), -math.cos(A_ARM), 0]); E = S + 0.30 * d; W = E + 0.235 * d
    H = np.array([s * 0.095, 0.96, 0]); dl = np.array([s * math.sin(A_LEG), -math.cos(A_LEG), 0]); K = H + 0.45 * dl; A = K + 0.44 * dl
    J[i] = dict(s=s, S=S, d=d, E=E, W=W, T=W + 0.19 * d, H=H, dl=dl, K=K, A=A, toe=np.array([A[0], 0.03, 0.15]))
SLEEVE, WR0, HEM, SOCK, ANK, TEE_HEM, WAIST = 0.15, 0.178, 0.225, 0.30, 0.395, 1.012, 1.052

def bisect(bm, co, no, keep):
    faces = [f for f in bm.faces if keep(f.calc_center_median())]; geom = set(faces)
    for f in faces: geom.update(f.edges); geom.update(f.verts)
    bmesh.ops.bisect_plane(bm, geom=list(geom), dist=1e-5, plane_co=co, plane_no=no, clear_inner=False, clear_outer=False)
def snap(bm, sd, proj, region):   # coupe nette sans éclats : sur chaque arête qui traverse la coupe, le sommet le plus proche vient s'y poser
    val = {v: sd(v.co) for v in bm.verts if region(v.co)}
    for e in bm.edges:
        a, b = e.verts
        if a in val and b in val and val[a] * val[b] < 0:
            v = a if abs(val[a]) < abs(val[b]) else b; v.co = proj(v.co); val[v] = 0.0
def tidy(bm, cuts, rounds=10):   # les sommets du bord se répartissent en une courbe régulière, sans quitter leur coupe
    bm.verts.ensure_lookup_table(); bv_ = [v for v in bm.verts if v.is_boundary]; idx = {v: k for k, v in enumerate(bv_)}
    nb = [[idx[e.other_vert(v)] for e in v.link_edges if e.is_boundary] for v in bv_]
    pr = [min([(abs(sd(v.co)), k2, pj) for k2, (rg, pj, sd) in enumerate(cuts) if rg(v.co) and abs(sd(v.co)) < 0.004] or [(0, 0, None)])[2] for v in bv_]   # chaque sommet reste sur la coupe où il se trouve
    for _ in range(rounds):
        P = [v.co.copy() for v in bv_]
        for k, v in enumerate(bv_):
            if pr[k] is not None and len(nb[k]) == 2: v.co = pr[k](0.5 * P[k] + 0.25 * (P[nb[k][0]] + P[nb[k][1]]))
def drop(bm, test):
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if test(f.calc_center_median())], context="FACES"); bm.faces.ensure_lookup_table()

# ---- le corps
body = obj_from(Z["bv"], Z["bf"], "body"); clean(body, TARGET_TRIS)
bm = bmesh.new(); bm.from_mesh(body.data)
for i in J:
    j = J[i]
    bisect(bm, B(j["K"] + SOCK * j["dl"]), B(j["dl"]), lambda c, j=j: (c - B(j["K"] + SOCK * j["dl"])).length < 0.12 and c.x * j["s"] > 0)   # haut de la chaussette
    bisect(bm, B(j["K"] + ANK * j["dl"]), B(j["dl"]), lambda c, j=j: (c - B(j["K"] + ANK * j["dl"])).length < 0.12 and c.x * j["s"] > 0)     # la cheville
    bisect(bm, B(j["E"] + WR0 * j["d"]), B(j["d"]), lambda c, j=j: (c - B(j["W"])).length < 0.12 and c.x * j["s"] > 0)                       # le bracelet
    bisect(bm, B(j["W"]), B(j["d"]), lambda c, j=j: (c - B(j["W"])).length < 0.12 and c.x * j["s"] > 0)                                      # le poignet
bm.faces.ensure_lookup_table()
def region(c):
    for i in J:
        j = J[i]
        if c.x * j["s"] > 0:
            rel = c - B(j["S"]); t = rel.dot(B(j["d"])); r = (rel - t * B(j["d"])).length
            if abs(c.x) > 0.165 and t > 0.1 and r < 0.1:
                tf = (c - B(j["E"])).dot(B(j["d"]))
                return "hand" if tf > 0.235 else "wrist" if tf > WR0 else "arm"
            if c.z < 0.9 and abs(c.x) < 0.33:
                tk = (c - B(j["K"])).dot(B(j["dl"]))
                return "foot" if tk > ANK else "ankle" if tk > SOCK else "leg"
    return "skin"
for f in bm.faces: f.material_index = ZI[region(f.calc_center_median())]
bm.to_mesh(body.data); bm.free()

# ---- le tee-shirt : la coque lissée, coupée au col, aux manches et à l'ourlet
# le col : un ovale autour du cou, penché vers l'avant (plus large d'une épaule à l'autre, plus serré devant)
COL_AX = Vector((0, -0.20, 1)).normalized(); COL_O = Vector((0, 0.004, 1.51)); COL_E1 = Vector((1, 0, 0)); COL_E2 = COL_AX.cross(COL_E1).normalized(); COL_RX, COL_RF, COL_RB = 0.086, 0.068, 0.09
def col_q(c): r = c - COL_O; a = r.dot(COL_E1) / COL_RX; b = r.dot(COL_E2); b /= COL_RF if b * COL_E2.y < 0 else COL_RB; return math.hypot(a, b)   # < 1 : dans le col
def col_proj(c): q = col_q(c); r = c - COL_O; ax = COL_AX * r.dot(COL_AX); return COL_O + ax + (r - ax) / max(q, 1e-6)
IN_COL = lambda c: 1.455 < c.z < 1.60 and abs(c.x) < 0.2
# l'emmanchure du débardeur : tout ce qui dépasse l'épaule, plus un rond creusé sous le bras
def arm_f(c, s): return max(c.x * s - 0.168 - 0.037 * ss(1.445, 1.40, c.z), 0.088 - math.hypot(c.x * s - 0.222, c.z - 1.445))   # > 0 : hors du débardeur (sous l'aisselle, la coupe s'écarte du flanc)
def arm_proj(c, s):
    for _ in range(3):
        f = arm_f(c, s); e = 1e-4; g = Vector(((arm_f(c + Vector((e, 0, 0)), s) - f) / e, 0, (arm_f(c + Vector((0, 0, e)), s) - f) / e)); c = c - g * (f / max(g.length_squared, 1e-9))
    return c
IN_ARM = lambda c, s: c.x * s > 0.1 and c.z > 1.25
tee = obj_from(Z["tv"], Z["tf"], "tee"); clean(tee, int(os.environ.get("T_TEE", 7000)), smooth=4)
bm = bmesh.new(); bm.from_mesh(tee.data)
CUT_HEM = (lambda c: c.z < 1.1, lambda c: Vector((c.x, c.y, TEE_HEM)), lambda c: TEE_HEM - c.z); CUT_COL = (IN_COL, col_proj, lambda c: (1 - col_q(c)) * 0.07)
snap(bm, lambda c: TEE_HEM - c.z, CUT_HEM[1], CUT_HEM[0]); snap(bm, lambda c: 1 - col_q(c), col_proj, IN_COL)
snap(bm, lambda c: c.z - 1.585, lambda c: Vector((c.x, c.y, 1.585)), lambda c: c.z > 1.5)
CUT_SL = []
for i in J:
    j = J[i]; P0 = B(j["S"] + SLEEVE * j["d"]); dd = B(j["d"]); pj = lambda c, P0=P0, dd=dd: c - dd * (c - P0).dot(dd); rg = lambda c, j=j: c.x * j["s"] > 0.2
    sdf = lambda c, P0=P0, dd=dd: (c - P0).dot(dd); snap(bm, sdf, pj, rg); CUT_SL.append((rg, pj, sdf))
def tee_out(c):
    if c.z < TEE_HEM or c.z > 1.585: return True
    if IN_COL(c) and col_q(c) < 1: return True
    for i in J:
        j = J[i]
        if c.x * j["s"] > 0.2 and (c - B(j["S"] + SLEEVE * j["d"])).dot(B(j["d"])) > 0: return True
    return False
drop(bm, tee_out); tidy(bm, [CUT_COL, CUT_HEM] + CUT_SL)
for f in bm.faces: f.material_index = ZI["g_tee"]
bm.to_mesh(tee.data)
# le débardeur : le même vêtement, sans les manches
CUT_ARM = []
for i in J:
    s_ = J[i]["s"]; rg = lambda c, s_=s_: IN_ARM(c, s_); pj = lambda c, s_=s_: arm_proj(c, s_); sdf = lambda c, s_=s_: arm_f(c, s_); snap(bm, sdf, pj, rg); CUT_ARM.append((rg, pj, sdf))
drop(bm, lambda c: any(IN_ARM(c, J[i]["s"]) and arm_f(c, J[i]["s"]) > 0 for i in J)); tidy(bm, [CUT_COL, CUT_HEM] + CUT_ARM)
for f in bm.faces: f.material_index = ZI["g_tank"]
tank = bpy.data.objects.new("tank", bpy.data.meshes.new("tank")); col.objects.link(tank); [tank.data.materials.append(m) for m in MATS]; bm.to_mesh(tank.data); bm.free()

# ---- le short
short = obj_from(Z["sv"], Z["sf"], "short"); clean(short, int(os.environ.get("T_SHORT", 4000)), smooth=4)
bm = bmesh.new(); bm.from_mesh(short.data)
snap(bm, lambda c: c.z - WAIST, lambda c: Vector((c.x, c.y, WAIST)), lambda c: c.z > 0.95)
for i in J:
    j = J[i]; P0 = B(j["H"] + HEM * j["dl"]); dd = B(j["dl"])
    snap(bm, lambda c, P0=P0, dd=dd: (c - P0).dot(dd), lambda c, P0=P0, dd=dd: c - dd * (c - P0).dot(dd), lambda c, j=j: c.x * j["s"] >= 0 and c.z < 0.85)
def short_out(c):
    if c.z > WAIST: return True
    for i in J:
        j = J[i]
        if c.x * j["s"] >= 0 and (c - B(j["H"] + HEM * j["dl"])).dot(B(j["dl"])) > 0: return True
    return False
CUT_W = (lambda c: c.z > 0.95, lambda c: Vector((c.x, c.y, WAIST)), lambda c: c.z - WAIST)
drop(bm, short_out); tidy(bm, [CUT_W])
for f in bm.faces: f.material_index = ZI["g_short"]
bm.to_mesh(short.data); bm.free()

# ---- ce que les coques recouvrent : sous le short, le corps disparaît ; sous le tee-shirt, il devient une zone qu'on cache quand on le porte
def cover(shell):
    bm = bmesh.new(); bm.from_mesh(shell.data); bm.faces.ensure_lookup_table(); bv = BVHTree.FromBMesh(bm)
    edge = [v.co.copy() for v in bm.verts if v.is_boundary] + [(e.verts[0].co + e.verts[1].co) / 2 for e in bm.edges if e.is_boundary]
    kd = kdtree.KDTree(len(edge)); [kd.insert(p, k) for k, p in enumerate(edge)]; kd.balance(); zone = [f.material_index for f in bm.faces]; bm.free(); return bv, kd, zone
tee_bv, tee_kd, _ = cover(tee); tk_bv, tk_kd, _ = cover(tank); sh_bv, sh_kd, _ = cover(short)
MARGIN = 0.022
bm = bmesh.new(); bm.from_mesh(body.data); gone = []
for f in bm.faces:
    c = f.calc_center_median()
    hit = sh_bv.find_nearest(c, 0.06)
    if hit[0] is not None and sh_kd.find(hit[0])[2] > MARGIN and f.material_index in (ZI["skin"], ZI["leg"]): gone.append(f); continue
    if f.material_index not in (ZI["skin"], ZI["arm"]) or c.z > 1.6: continue
    hit = tk_bv.find_nearest(c, 0.06)
    if hit[0] is not None and tk_kd.find(hit[0])[2] > MARGIN: f.material_index = ZI["torso"]; continue   # sous le débardeur : caché dès qu'on porte un haut
    hit = tee_bv.find_nearest(c, 0.06)
    if hit[0] is not None and tee_kd.find(hit[0])[2] > MARGIN: f.material_index = ZI["sleeve"]            # sous les manches seulement
print("corps sous le short :", len(gone), "facettes retirées")
body_full = body.copy(); body_full.data = body.data.copy(); col.objects.link(body_full); body_full.name = "body_full"   # le corps entier sert de modèle pour les poids des coques
bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(body.data); bm.free()

# une coque ouverte n'a pas de dedans : on oriente ses facettes en s'éloignant du corps
bmb = bmesh.new(); bmb.from_mesh(body_full.data); body_bv = BVHTree.FromBMesh(bmb); bmb.free()
for o in (tee, tank, short):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); tot = 0.0
    for f in bm.faces:
        c = f.calc_center_median(); near = body_bv.find_nearest(c)[0]; tot += f.normal.dot(c - near) * f.calc_area()
    if tot < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces); print(o.name, ": facettes retournées")
    bm.to_mesh(o.data); bm.free()
# ---- l'ourlet : le bord de chaque ouverture se replie vers la peau, d'un geste régulier tout le long ; le tissu prend de l'épaisseur et on ne voit pas dessous
for o in (tee, tank, short):
    bm = bmesh.new(); bm.from_mesh(o.data); lay = bm.verts.layers.int.new("rim"); edges = [e for e in bm.edges if e.is_boundary]; src = {e: e.link_faces[0].material_index for e in edges}
    bv_ = [v for v in bm.verts if v.is_boundary]; idx = {v: k for k, v in enumerate(bv_)}; nb = [[idx[e.other_vert(v)] for e in v.link_edges if e.is_boundary] for v in bv_]
    bm.normal_update(); P = np.array([v.co[:] for v in bv_]); N = np.array([(body_bv.find_nearest(v.co)[0] - v.co)[:] for v in bv_]); gap = np.linalg.norm(N, axis=1); N /= gap[:, None] + 1e-9
    N = np.array([(-v.normal)[:] for v in bv_])   # le repli part droit vers l'intérieur du vêtement
    T = np.array([P[n[0]] - P[n[-1]] for n in nb]); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    for _ in range(10):   # on lisse la direction et la profondeur le long du bord
        N = 0.4 * N + 0.6 * np.array([N[n].mean(0) for n in nb]); gap = 0.4 * gap + 0.6 * np.array([gap[n].mean() for n in nb])
    N -= T * (N * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    ret = bmesh.ops.extrude_edge_only(bm, edges=edges); new = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
    kd = kdtree.KDTree(len(bv_)); [kd.insert(v.co, k) for k, v in enumerate(bv_)]; kd.balance()
    for g in new:
        k = kd.find(g.co)[1]; g.co += Vector(N[k]) * float(np.clip(gap[k] * 0.8, 0.004, 0.014)); g[lay] = 1
    for e, mi in src.items():
        for f in e.link_faces: f.material_index = mi
    for f in bm.faces: f.smooth = True
    bm.to_mesh(o.data); bm.free()

# ---- cheveux, yeux, sourcils, bouche : des pièces rigides, attachées à la tête
bmb = bmesh.new(); bmb.from_mesh(body.data); bvh = BVHTree.FromBMesh(bmb); bmb.free()
hair = obj_from(Z["hv"], Z["hf"], "hair"); clean(hair, int(os.environ.get("T_HAIR", 2800)), smooth=2)
for p in hair.data.polygons: p.material_index = ZI["hair"]
parts = []
def piece(zone, at3, scale, rot=(0, 0, 0), lift=0.001, seg=12, rings=8):
    co, no, _, _ = bvh.find_nearest(B(at3)); bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1.0, location=co + no * lift, rotation=rot); e = bpy.context.active_object; e.scale = scale
    [e.data.materials.append(m) for m in MATS]
    for p in e.data.polygons: p.material_index = ZI[zone]; p.use_smooth = True
    parts.append(e)
EY, EX = 1.74, 0.039
for s in (1, -1):
    piece("eyew", (s * EX, EY, 0.1), (0.0165, 0.0058, 0.0118), lift=-0.0012, seg=16)                  # le blanc de l'œil
    piece("eye", (s * (EX - 0.001), EY - 0.0005, 0.1), (0.0082, 0.004, 0.009), lift=0.0022, seg=14)   # l'iris, grand et sombre
    piece("eyew", (s * (EX - 0.001) + 0.0032, EY + 0.0034, 0.1), (0.0024, 0.0016, 0.0024), lift=0.0058, seg=8, rings=5)   # le reflet
    piece("eye", (s * EX, EY + 0.0112, 0.1), (0.0178, 0.004, 0.0022), lift=0.002, seg=12, rings=6)    # la ligne des cils
    piece("brow", (s * 0.041, EY + 0.0275, 0.1), (0.02, 0.0045, 0.004), rot=(0, s * 0.05, 0), lift=0.0012)                 # sourcil, détendu
for k in range(17):   # un sourire : une ligne de petites perles en arc
    x = (k - 8) * 0.0034; piece("lip", (x, 1.666 + 0.009 * (x / 0.027) ** 2, 0.1), (0.0048, 0.0032, 0.003), lift=0.0006, seg=8, rings=5)
select(hair, parts); bpy.ops.object.join(); rigid = bpy.context.active_object; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# ---- squelette : les articulations de avatar3d.js, plus une clavicule et des os d'appoint (épaule, hanche) qui tournent à mi-course
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0)); arm = bpy.context.active_object; arm.name = "rig"; eb = arm.data.edit_bones; eb.remove(eb[0])
def bone(name, a, b, parent=None, connect=False):
    x = eb.new(name); x.head = B(a); x.tail = B(b); x.parent = eb[parent] if parent else None; x.use_connect = connect; return x
bone("pelvis", (0, 0.99, 0), (0, 1.19, 0)); bone("spine", (0, 1.19, 0), (0, 1.59, 0), "pelvis", True); bone("head", (0, 1.59, 0), (0, 1.86, 0), "spine", True)
for i in J:
    j = J[i]
    bone("clav%d" % i, (j["s"] * 0.03, 1.505, 0.01), j["S"], "spine")
    bone("arm%d" % i, j["S"], j["E"], "clav%d" % i); bone("fore%d" % i, j["E"], j["W"], "arm%d" % i, True); bone("hand%d" % i, j["W"], j["T"], "fore%d" % i, True)
    bone("thigh%d" % i, j["H"], j["K"], "pelvis"); bone("shin%d" % i, j["K"], j["A"], "thigh%d" % i, True); bone("foot%d" % i, j["A"], j["toe"], "shin%d" % i, True)
    h1 = bone("sh%d" % i, j["S"], j["S"] + 0.07 * j["d"], "clav%d" % i); h2 = bone("hp%d" % i, j["H"], j["H"] + 0.07 * j["dl"], "pelvis"); h1.use_deform = False; h2.use_deform = False
bpy.ops.object.mode_set(mode="OBJECT")

# ---- poids de peau : automatiques sur le corps entier, partagés avec les os d'appoint, lissés, puis reportés sur les coques
select(arm, [body_full]); bpy.ops.object.parent_set(type="ARMATURE_AUTO")
def share(o, src, dst, origin, axis, reach):
    gs = o.vertex_groups[src]; gd = o.vertex_groups.get(dst) or o.vertex_groups.new(name=dst); p0 = B(origin); a = B(axis)
    for v in o.data.vertices:
        w = next((g.weight for g in v.groups if g.group == gs.index), 0.0)
        if w <= 0: continue
        f = 1 - ss(0.0, reach, (v.co - p0).dot(a))
        if f > 0.01: gs.add([v.index], w * (1 - 0.9 * f), "REPLACE"); gd.add([v.index], w * 0.9 * f, "REPLACE")
for i in J:
    j = J[i]; share(body_full, "arm%d" % i, "sh%d" % i, j["S"], j["d"], 0.17); share(body_full, "thigh%d" % i, "hp%d" % i, j["H"], j["dl"], 0.2)
for n in ("sh0", "sh1", "hp0", "hp1"): arm.data.bones[n].use_deform = True
def smooth_w(o, rounds=2, keep=0.5):   # lisse les poids le long des arêtes
    me = o.data; n = len(me.vertices); G = len(o.vertex_groups); Wt = np.zeros((n, G), dtype=np.float32)
    for v in me.vertices:
        for g in v.groups: Wt[v.index, g.group] = g.weight
    e = np.array([ed.vertices[:] for ed in me.edges]); deg = np.zeros(n, dtype=np.float32); np.add.at(deg, e[:, 0], 1); np.add.at(deg, e[:, 1], 1); deg[deg == 0] = 1
    for _ in range(rounds):
        acc = np.zeros_like(Wt); np.add.at(acc, e[:, 0], Wt[e[:, 1]]); np.add.at(acc, e[:, 1], Wt[e[:, 0]]); Wt = keep * Wt + (1 - keep) * acc / deg[:, None]
    for gi, g in enumerate(o.vertex_groups):
        g.remove(list(range(n))); idx = np.nonzero(Wt[:, gi] > 0.01)[0]
        for k in idx: g.add([int(k)], float(Wt[k, gi]), "REPLACE")
smooth_w(body_full, 2)
def transfer(o, rounds):
    select(o); m = o.modifiers.new("dt", "DATA_TRANSFER"); m.object = body_full; m.use_vert_data = True; m.data_types_verts = {"VGROUP_WEIGHTS"}; m.vert_mapping = "POLYINTERP_NEAREST"
    m.layers_vgroup_select_src = "ALL"; m.layers_vgroup_select_dst = "NAME"; bpy.ops.object.datalayout_transfer(modifier="dt"); bpy.ops.object.modifier_apply(modifier="dt")
    if rounds: smooth_w(o, rounds)
def settle(o, to_pelvis=()):   # un haut ne suit pas les cuisses ; et le repli d'un ourlet bouge exactement comme son bord
    me = o.data; G = {g.name: g for g in o.vertex_groups}
    for v in me.vertices:
        extra = 0.0
        for g in list(v.groups):
            n = o.vertex_groups[g.group].name
            if n.startswith(to_pelvis) and to_pelvis: extra += g.weight; o.vertex_groups[g.group].remove([v.index])
        if extra > 0: G["pelvis"].add([v.index], extra, "ADD")
    rim = np.array([d.value for d in me.attributes["rim"].data], dtype=bool); src = [v.index for v in me.vertices if not rim[v.index]]
    kd = kdtree.KDTree(len(src)); [kd.insert(me.vertices[k].co, k) for k in src]; kd.balance()
    for v in me.vertices:
        if not rim[v.index]: continue
        k = kd.find(v.co)[1]
        for g in list(v.groups): o.vertex_groups[g.group].remove([v.index])
        for g in me.vertices[k].groups: o.vertex_groups[g.group].add([v.index], g.weight, "REPLACE")
transfer(body, 0); transfer(tee, 3); transfer(tank, 3); transfer(short, 3); settle(tee, ("thigh", "hp", "shin")); settle(tank, ("thigh", "hp", "shin")); settle(short)
g = rigid.vertex_groups.new(name="head"); g.add(list(range(len(rigid.data.vertices))), 1.0, "REPLACE")

# ---- ombres de contact : chaque sommet regarde autour de lui ; ce qui est caché du ciel s'assombrit (aisselles, cou, plis, sous les ourlets)
def occluder(objs):
    bm = bmesh.new()
    for o in objs: bm.from_mesh(o.data)
    bv = BVHTree.FromBMesh(bm); bm.free(); return bv
rng = np.random.default_rng(7); RAYS = []
while len(RAYS) < 40:
    v = rng.normal(size=3); v /= np.linalg.norm(v)
    if v[2] > 0.12: RAYS.append(v)
def ao(o, bv, reach=0.11, strength=0.9, floor=0.38, flat=None):
    me = o.data; n = len(me.vertices); val = np.ones(n, dtype=np.float32)
    for v in me.vertices:
        nz = v.normal; t = nz.cross(Vector((0, 0, 1)) if abs(nz.z) < 0.9 else Vector((1, 0, 0))).normalized(); b2 = nz.cross(t); org = v.co + nz * 0.0025; occ = 0.0; tot = 0.0
        for r in RAYS:
            dr = t * r[0] + b2 * r[1] + nz * r[2]; hit = bv.ray_cast(org, dr, reach); tot += r[2]
            if hit[0] is not None: occ += r[2] * (1 - hit[3] / reach)
        val[v.index] = 1 - strength * occ / tot
    e = np.array([ed.vertices[:] for ed in me.edges]); deg = np.zeros(n, dtype=np.float32); np.add.at(deg, e[:, 0], 1); np.add.at(deg, e[:, 1], 1); deg[deg == 0] = 1
    for _ in range(2):
        acc = np.zeros(n, dtype=np.float32); np.add.at(acc, e[:, 0], val[e[:, 1]]); np.add.at(acc, e[:, 1], val[e[:, 0]]); val = 0.5 * val + 0.5 * acc / deg
    val = np.clip(val, floor, 1.0)
    if "rim" in me.attributes:   # le repli de l'ourlet : une ombre unie, sans dents
        rimv = np.array([d.value for d in me.attributes["rim"].data], dtype=bool); val[rimv] = 0.8
    if flat is not None: val[flat] = 1.0
    ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT"); ca.data.foreach_set("color", np.repeat(val, 4).reshape(-1, 4).__setitem__((slice(None), 3), 1.0) or np.column_stack([val, val, val, np.ones(n, dtype=np.float32)]).ravel())
    me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0; print(o.name, "ombres : moyenne", round(float(val.mean()), 3), "min", round(float(val.min()), 3))
face_idx = sorted({v for p in rigid.data.polygons if p.material_index != ZI["hair"] for v in p.vertices})
ao(body, occluder([body_full, rigid])); ao(rigid, occluder([body_full, rigid]), flat=np.array(face_idx, dtype=int)); occ_all = occluder([body_full, rigid, tee, short]); ao(tee, occ_all, strength=0.6, floor=0.78); ao(short, occ_all, strength=0.7, floor=0.7); ao(tank, occluder([body_full, rigid, tank, short]), strength=0.6, floor=0.78)

# ---- assemblage et export
bpy.data.objects.remove(body_full, do_unlink=True)
select(arm, [body, tee, tank, short, rigid]); bpy.ops.object.parent_set(type="ARMATURE")
select(body, [tee, tank, short, rigid]); bpy.ops.object.join()
select(body); bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
un = sum(1 for v in body.data.vertices if not v.groups); print("sommets sans poids :", un, "sur", len(body.data.vertices), "| facettes :", len(body.data.polygons), "| triangles :", sum(len(p.vertices) - 2 for p in body.data.polygons))
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=DIR + OUT, export_format="GLB", export_yup=True, export_skins=True, export_animations=False, export_materials="EXPORT", use_selection=True, export_apply=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
print(OUT, round(os.path.getsize(DIR + OUT) / 1024), "ko")
