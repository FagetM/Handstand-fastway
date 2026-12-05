# Blender (module bpy) : allège le corps sculpté, le découpe en zones (peau, haut, manches, short, jambes, pieds, mains…), pose le squelette de
# avatar3d.js, calcule les poids de peau, exporte en GLB. Les zones portent le nom de leur matière : l'app les colore selon la tenue.
# Entrée : body.npz (repère three.js : y haut, z avant). Blender : z haut, -y avant → (x, y, z)_blender = (x, -z, y)_three.
# Usage : python rig.py [nombre de facettes] [fichier de sortie]
import bpy, bmesh, numpy as np, math, sys, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

DIR = os.path.dirname(os.path.abspath(__file__)) + "/"
TARGET_TRIS = int(sys.argv[1]) if len(sys.argv) > 1 else 36000
OUT = sys.argv[2] if len(sys.argv) > 2 else "athlete.glb"
Z = np.load(DIR + "body.npz")
B = lambda p: Vector((float(p[0]), -float(p[2]), float(p[1])))   # three → blender

bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.context.scene.collection

def mat(name, hexc, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get("Principled BSDF")
    c = [int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]   # sRGB → linéaire
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = 0; return m
ZONES = ["skin", "torso", "sleeve", "arm", "short", "leg", "foot", "ankle", "hand", "wrist", "hair", "eye", "brow", "lip", "eyew"]
ZCOL = {"skin":"#d9a074", "torso":"#f2f0ea", "sleeve":"#f2f0ea", "arm":"#d9a074", "short":"#1d1d1b", "leg":"#d9a074", "foot":"#d9a074", "ankle":"#d9a074", "hand":"#d9a074", "wrist":"#d9a074", "hair":"#3a2a20", "eye":"#16120f", "brow":"#3a2a20", "lip":"#b0705a", "eyew":"#f4f2ec"}
MATS = [mat(z, ZCOL[z], 0.3 if z == "eye" else 0.62) for z in ZONES]; ZI = {z: i for i, z in enumerate(ZONES)}

def obj_from(v, f, name):
    me = bpy.data.meshes.new(name); me.from_pydata([B(p) for p in v], [], [tuple(int(i) for i in t) for t in f]); me.update()
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o

def select(o, others=()):
    bpy.ops.object.select_all(action="DESELECT"); [x.select_set(True) for x in others]; o.select_set(True); bpy.context.view_layer.objects.active = o

# ---- le corps : normales vers l'extérieur, lissage léger, allègement
body = obj_from(Z["bv"], Z["bf"], "body")
bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for _ in range(3): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(body.data); bm.free()
select(body); d = body.modifiers.new("dec", "DECIMATE"); d.ratio = TARGET_TRIS / len(body.data.polygons); bpy.ops.object.modifier_apply(modifier="dec")
print("corps allégé :", len(body.data.polygons), "facettes")

# ---- mesures (repère three.js) : les mêmes que body.py
A_ARM, A_LEG = math.radians(38), math.radians(6)
J = {}
for i, s in enumerate((1, -1)):
    S = np.array([s * 0.19, 1.49, 0]); d = np.array([s * math.sin(A_ARM), -math.cos(A_ARM), 0]); E = S + 0.30 * d; W = E + 0.235 * d
    H = np.array([s * 0.095, 0.96, 0]); dl = np.array([s * math.sin(A_LEG), -math.cos(A_LEG), 0]); K = H + 0.45 * dl; A = K + 0.44 * dl
    J[i] = dict(s=s, S=S, d=d, E=E, W=W, T=W + 0.19 * d, H=H, dl=dl, K=K, A=A, toe=np.array([A[0], 0.03, 0.15]))

# ---- zones : on coupe le maillage aux ourlets, puis on range chaque facette dans sa zone
body.data.materials.clear(); [body.data.materials.append(m) for m in MATS]
bm = bmesh.new(); bm.from_mesh(body.data)
def cut(co, no, keep):   # coupe les facettes proches (keep = test sur le centre, repère blender)
    faces = [f for f in bm.faces if keep(f.calc_center_median())]; geom = set(faces)
    for f in faces: geom.update(f.edges); geom.update(f.verts)
    bmesh.ops.bisect_plane(bm, geom=list(geom), dist=1e-5, plane_co=co, plane_no=no, clear_inner=False, clear_outer=False)
cut(B((0, 1.045, 0)), Vector((0, 0, 1)), lambda c: abs(c.x) < 0.24)                    # la taille
COL_R, COL_N = 0.079, 16
COL_AX = Vector((0, -0.10, 1)).normalized(); COL_O = Vector((0, 0.01, 1.50)); COL_E1 = Vector((1, 0, 0)); COL_E2 = COL_AX.cross(COL_E1).normalized()
COL_PL = [(COL_O + COL_R * (math.cos(t) * COL_E1 + math.sin(t) * COL_E2), math.cos(t) * COL_E1 + math.sin(t) * COL_E2) for t in [2 * math.pi * k / COL_N for k in range(COL_N)]]
def col_r(c):   # > COL_R hors du col : le col est un prisme à douze pans autour d'un axe un peu penché vers l'avant
    return COL_R + max((c - p).dot(n) for p, n in COL_PL)
def col_ang(c): r = c - COL_O; return math.atan2(r.dot(COL_E2), r.dot(COL_E1))
for k, (p, n) in enumerate(COL_PL):
    t = 2 * math.pi * k / COL_N
    cut(p, n, lambda c, t=t: 1.455 < c.z < 1.64 and abs(c.x) < 0.2 and abs((col_ang(c) - t + math.pi) % (2 * math.pi) - math.pi) < math.pi / COL_N * 3.2)
SLEEVE, WR0, HEM, SOCK, ANK = 0.135, 0.178, 0.21, 0.30, 0.395   # longueurs le long du bras et de la jambe
for i in J:
    j = J[i]; side = lambda c, j=j: c.x * j["s"] > 0
    cut(B(j["H"] + HEM * j["dl"]), B(j["dl"]), lambda c, j=j: (c - B(j["H"])).length < 0.4 and c.z < 1.0 and c.x * j["s"] > 0)       # bas du short
    cut(B(j["K"] + SOCK * j["dl"]), B(j["dl"]), lambda c, j=j: (c - B(j["K"] + SOCK * j["dl"])).length < 0.12 and c.x * j["s"] > 0)  # haut de la chaussette
    cut(B(j["K"] + ANK * j["dl"]), B(j["dl"]), lambda c, j=j: (c - B(j["K"] + ANK * j["dl"])).length < 0.12 and c.x * j["s"] > 0)    # la cheville
    cut(B(j["S"] + SLEEVE * j["d"]), B(j["d"]), lambda c, j=j: (c - B(j["S"])).length < 0.3 and c.x * j["s"] > 0)                    # bas de la manche
    cut(B(j["E"] + WR0 * j["d"]), B(j["d"]), lambda c, j=j: (c - B(j["W"])).length < 0.12 and c.x * j["s"] > 0)                      # le bracelet
    cut(B(j["W"]), B(j["d"]), lambda c, j=j: (c - B(j["W"])).length < 0.12 and c.x * j["s"] > 0)                                     # le poignet
bm.faces.ensure_lookup_table()
def region(c):
    for i in J:
        j = J[i]
        if c.x * j["s"] > 0:
            rel = c - B(j["S"]); t = rel.dot(B(j["d"])); r = (rel - t * B(j["d"])).length
            if abs(c.x) > 0.165 and t > -0.06 and r < 0.1:      # le bras
                if t < SLEEVE: return "sleeve"
                tf = (c - B(j["E"])).dot(B(j["d"]))
                return "hand" if tf > 0.235 else "wrist" if tf > WR0 else "arm"
            if c.z < 1.045 and abs(c.x) < 0.33:                  # la jambe
                if (c - B(j["H"])).dot(B(j["dl"])) < HEM: return "short"
                tk = (c - B(j["K"])).dot(B(j["dl"]))
                return "foot" if tk > ANK else "ankle" if tk > SOCK else "leg"
    if c.z < 1.045: return "short" if c.z > 0.7 else "skin"
    if abs(c.x) < 0.24 and c.z < 1.60 and (c.z < 1.455 or col_r(c) > COL_R): return "torso"
    return "skin"
for f in bm.faces: f.material_index = ZI[region(f.calc_center_median())]
# le tissu a une petite épaisseur, qui naît en douceur à partir de l'ourlet
bm.normal_update()
def hem(c):
    dd = abs(col_r(c) - COL_R) if c.z > 1.455 and abs(c.x) < 0.2 else 9
    for i in J:
        j = J[i]
        if c.x * j["s"] > 0:
            if c.z < 1.0: dd = min(dd, abs((c - B(j["H"] + HEM * j["dl"])).dot(B(j["dl"]))))
            if abs(c.x) > 0.165: dd = min(dd, abs((c - B(j["S"] + SLEEVE * j["d"])).dot(B(j["d"]))))
    return dd
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
CLOTH = {ZI["torso"], ZI["sleeve"], ZI["short"]}
for v in bm.verts:
    if v.link_faces and all(f.material_index in CLOTH for f in v.link_faces): v.co += v.normal * 0.0045 * ss(0.0, 0.02, hem(v.co))
bm.to_mesh(body.data)
bvh = BVHTree.FromBMesh(bm); bm.free()
for p in body.data.polygons: p.use_smooth = True

# ---- cheveux, yeux, sourcils, bouche : des pièces rigides, attachées à la tête
hair = obj_from(Z["hv"], Z["hf"], "hair"); bmh = bmesh.new(); bmh.from_mesh(hair.data); bmesh.ops.recalc_face_normals(bmh, faces=bmh.faces)
for _ in range(2): bmesh.ops.smooth_vert(bmh, verts=bmh.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bmh.to_mesh(hair.data); bmh.free(); select(hair); dh = hair.modifiers.new("dec", "DECIMATE"); dh.ratio = 0.2; bpy.ops.object.modifier_apply(modifier="dec")
[hair.data.materials.append(m) for m in MATS]
for p in hair.data.polygons: p.material_index = ZI["hair"]; p.use_smooth = True
parts = []
def piece(zone, at3, scale, rot=(0, 0, 0), lift=0.001, seg=12):   # une petite pièce posée sur la peau du visage
    co, no, _, _ = bvh.find_nearest(B(at3)); bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=8, radius=1.0, location=co + no * lift, rotation=rot); e = bpy.context.active_object; e.scale = scale
    [e.data.materials.append(m) for m in MATS]
    for p in e.data.polygons: p.material_index = ZI[zone]; p.use_smooth = True
    parts.append(e)
for s in (1, -1):
    piece("eyew", (s * 0.031, 1.706, 0.09), (0.0098, 0.0042, 0.0058), lift=0.0002)
    piece("eye", (s * 0.0305, 1.706, 0.09), (0.0046, 0.0032, 0.0048), lift=0.0026)
    piece("brow", (s * 0.032, 1.7235, 0.09), (0.0155, 0.0035, 0.0032), rot=(0, s * -0.16, 0))
piece("lip", (0, 1.649, 0.095), (0.019, 0.004, 0.0038))
select(hair, parts); bpy.ops.object.join(); rigid = bpy.context.active_object; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# ---- squelette : les articulations de avatar3d.js, plus une clavicule et des os d'appoint (épaule, hanche) qui tournent à mi-course
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0)); arm = bpy.context.active_object; arm.name = "rig"; eb = arm.data.edit_bones; eb.remove(eb[0])
def bone(name, a, b, parent=None, connect=False):
    x = eb.new(name); x.head = B(a); x.tail = B(b); x.parent = eb[parent] if parent else None; x.use_connect = connect; return x
bone("pelvis", (0, 0.99, 0), (0, 1.19, 0)); bone("spine", (0, 1.19, 0), (0, 1.59, 0), "pelvis", True); bone("head", (0, 1.59, 0), (0, 1.83, 0), "spine", True)
for i in J:
    j = J[i]
    bone("clav%d" % i, (j["s"] * 0.03, 1.505, 0.01), j["S"], "spine")
    bone("arm%d" % i, j["S"], j["E"], "clav%d" % i); bone("fore%d" % i, j["E"], j["W"], "arm%d" % i, True); bone("hand%d" % i, j["W"], j["T"], "fore%d" % i, True)
    bone("thigh%d" % i, j["H"], j["K"], "pelvis"); bone("shin%d" % i, j["K"], j["A"], "thigh%d" % i, True); bone("foot%d" % i, j["A"], j["toe"], "shin%d" % i, True)
    h1 = bone("sh%d" % i, j["S"], j["S"] + 0.07 * j["d"], "clav%d" % i); h2 = bone("hp%d" % i, j["H"], j["H"] + 0.07 * j["dl"], "pelvis"); h1.use_deform = False; h2.use_deform = False   # pas de poids automatiques : on les donne à la main
bpy.ops.object.mode_set(mode="OBJECT")

# ---- poids de peau automatiques pour le corps
select(arm, [body]); bpy.ops.object.parent_set(type="ARMATURE_AUTO")
def share(src, dst, origin, axis, reach):   # près de l'articulation, une part du poids du membre passe à l'os d'appoint
    gs = body.vertex_groups[src]; gd = body.vertex_groups.get(dst) or body.vertex_groups.new(name=dst); o = B(origin); a = B(axis); n = 0
    for v in body.data.vertices:
        w = next((g.weight for g in v.groups if g.group == gs.index), 0.0)
        if w <= 0: continue
        f = 1 - ss(0.0, reach, (v.co - o).dot(a))
        if f > 0.01: gs.add([v.index], w * (1 - 0.9 * f), "REPLACE"); gd.add([v.index], w * 0.9 * f, "REPLACE"); n += 1
    return n
for i in J:
    j = J[i]; share("arm%d" % i, "sh%d" % i, j["S"], j["d"], 0.17); share("thigh%d" % i, "hp%d" % i, j["H"], j["dl"], 0.2)
for n in ("sh0", "sh1", "hp0", "hp1"): arm.data.bones[n].use_deform = True
select(body)
try: bpy.ops.object.vertex_group_smooth(group_select_mode="ALL", factor=0.5, repeat=2, expand=0.0); print("poids lissés")
except Exception as e: print("lissage des poids impossible :", str(e)[:80])
# tête à 100 % pour les pièces rigides
g = rigid.vertex_groups.new(name="head"); g.add(list(range(len(rigid.data.vertices))), 1.0, "REPLACE")
select(body, [rigid]); bpy.ops.object.join()
select(body); bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
un = sum(1 for v in body.data.vertices if not v.groups); print("sommets sans poids :", un, "sur", len(body.data.vertices), "| facettes :", len(body.data.polygons))

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=DIR + OUT, export_format="GLB", export_yup=True, export_skins=True, export_animations=False, export_materials="EXPORT", use_selection=True, export_apply=False)
print(OUT, round(os.path.getsize(DIR + OUT) / 1024), "ko")
