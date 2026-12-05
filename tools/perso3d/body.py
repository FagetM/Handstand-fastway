# Usage : python body.py, puis python rig.py 14000 athlete.glb (environnement Python avec numpy, scikit-image et bpy), puis copier athlete.glb dans perso/.
# Sculpte un corps d'athlète par volumes (champs de distance fusionnés en douceur), aux mesures du squelette de avatar3d.js.
# Repère : celui de three.js (x à droite, y vers le haut, z vers l'avant), en mètres, sol à y = 0. Pose de repos : bras à 38°, jambes à 6°.
import numpy as np
from skimage import measure

VOX = 0.004
X0, X1, Y0, Y1, Z0, Z1 = -0.74, 0.74, -0.03, 1.88, -0.23, 0.25
xs = np.arange(X0, X1, VOX, dtype=np.float32); ys = np.arange(Y0, Y1, VOX, dtype=np.float32); zs = np.arange(Z0, Z1, VOX, dtype=np.float32)

def new(): return np.full((len(xs), len(ys), len(zs)), 9.0, dtype=np.float32)

def box(c, r):   # sous-grille autour d'une forme : on ne calcule que là
    lo = np.array(c) - r; hi = np.array(c) + r
    i0, i1 = np.searchsorted(xs, lo[0]), np.searchsorted(xs, hi[0]); j0, j1 = np.searchsorted(ys, lo[1]), np.searchsorted(ys, hi[1]); k0, k1 = np.searchsorted(zs, lo[2]), np.searchsorted(zs, hi[2])
    P = np.stack(np.meshgrid(xs[i0:i1], ys[j0:j1], zs[k0:k1], indexing="ij"), -1)
    return (slice(i0, i1), slice(j0, j1), slice(k0, k1)), P

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def add(D, sl, d, k=0.02):
    D[sl] = smin(D[sl], d.astype(np.float32), k)

def rc(D, a, b, r1, r2, k=0.02, flat=None):   # cône arrondi de a à b ; flat = (axe, facteur) pour l'aplatir
    a = np.array(a, dtype=np.float32); b = np.array(b, dtype=np.float32); m = max(r1, r2) + 0.06
    c = (a + b) / 2; sl, P = box(c, np.abs(b - a) / 2 + m)
    if flat is not None:
        ax = np.array(flat[0], dtype=np.float32); ax /= np.linalg.norm(ax); Q = P - a; comp = (Q * ax).sum(-1, keepdims=True); P = P + ax * comp * (1 / flat[1] - 1)   # étire l'espace le long de l'axe = aplatit la forme
    ab = b - a; t = np.clip(((P - a) * ab).sum(-1) / (ab * ab).sum(), 0, 1)
    d = np.linalg.norm(P - (a + t[..., None] * ab), axis=-1) - (r1 + (r2 - r1) * t)
    add(D, sl, d, k)

def ell(D, c, r, k=0.02, axes=None):   # ellipsoïde, éventuellement orienté (axes = 3 vecteurs orthonormés)
    c = np.array(c, dtype=np.float32); r = np.array(r, dtype=np.float32); sl, P = box(c, np.full(3, r.max() + 0.06))
    Q = P - c
    if axes is not None:
        A = np.array(axes, dtype=np.float32); Q = np.stack([(Q * A[i]).sum(-1) for i in range(3)], -1)
    q = np.linalg.norm(Q / r, axis=-1); d = (q - 1) * r.min() * 0.9
    g = np.linalg.norm(Q / (r * r), axis=-1) + 1e-6; d = np.where(q > 0.2, q * (q - 1) / g, d)   # meilleure approximation de la distance près de la surface
    add(D, sl, d, k)

D = new()
F = np.array([0, 0, 1], dtype=np.float32)   # l'avant
A_ARM, A_LEG = np.radians(38), np.radians(6)

# ---- tronc
ell(D, (0, 0.985, 0), (0.165, 0.10, 0.105), 0.03)                       # bassin
for s in (-1, 1): ell(D, (s * 0.08, 0.955, -0.055), (0.088, 0.095, 0.083), 0.03)   # fessiers
rc(D, (0, 1.03, 0.004), (0, 1.22, 0.0), 0.114, 0.12, 0.03, flat=(F, 0.82))            # taille et abdomen
ell(D, (0, 1.335, -0.005), (0.156, 0.19, 0.112), 0.03)                  # cage thoracique
for s in (-1, 1):
    ell(D, (s * 0.074, 1.392, 0.058), (0.08, 0.054, 0.032), 0.035)      # pectoraux
    ell(D, (s * 0.112, 1.33, -0.035), (0.042, 0.12, 0.065), 0.04)      # grands dorsaux
    rc(D, (0, 1.555, -0.02), (s * 0.145, 1.50, -0.01), 0.045, 0.043, 0.03)   # trapèzes
    ell(D, (s * 0.042, 1.14, 0.092), (0.036, 0.10, 0.016), 0.03)       # grands droits (abdominaux)
ell(D, (0, 1.47, -0.045), (0.125, 0.07, 0.06), 0.03)                   # haut du dos
rc(D, (0, 1.50, -0.005), (0, 1.635, 0.006), 0.06, 0.054, 0.025)        # cou

# ---- bras (pose en A)
for s in (-1, 1):
    S = np.array([s * 0.19, 1.49, 0.0], dtype=np.float32); d = np.array([s * np.sin(A_ARM), -np.cos(A_ARM), 0], dtype=np.float32); n = np.array([s * np.cos(A_ARM), np.sin(A_ARM), 0], dtype=np.float32)
    E = S + 0.30 * d; W = E + 0.235 * d; ax = (d, n, F)
    ell(D, S + np.array([s * 0.0, -0.006, 0]), (0.056, 0.064, 0.062), 0.03)                  # deltoïde
    rc(D, S, E, 0.05, 0.041, 0.02)
    ell(D, S + 0.16 * d + 0.013 * F, (0.10, 0.04, 0.044), 0.016, axes=ax)                    # biceps
    ell(D, S + 0.15 * d - 0.015 * F, (0.11, 0.04, 0.042), 0.016, axes=ax)                    # triceps
    ell(D, E, (0.04, 0.04, 0.04), 0.015)
    rc(D, E, W, 0.04, 0.027, 0.02)
    ell(D, E + 0.075 * d + 0.004 * F, (0.085, 0.042, 0.04), 0.016, axes=ax)                  # ventre de l'avant-bras
    ell(D, W + 0.052 * d, (0.054, 0.0165, 0.042), 0.014, axes=ax)                            # paume
    for fz, fl, fa in ((0.030, 0.074, 0.10), (0.010, 0.082, 0.03), (-0.010, 0.076, -0.04), (-0.030, 0.060, -0.12)):   # index, majeur, annulaire, auriculaire : écart sur la paume, longueur, éventail
        k0 = W + 0.094 * d + fz * F; dirf = d * np.cos(fa) + F * np.sin(fa); rc(D, k0, k0 + fl * dirf, 0.0082, 0.0066, 0.004)
    rc(D, W + 0.026 * d + 0.03 * F, W + 0.092 * d + 0.062 * F, 0.0125, 0.0085, 0.008)        # pouce

# ---- jambes
for s in (-1, 1):
    H = np.array([s * 0.095, 0.96, 0.0], dtype=np.float32); d = np.array([s * np.sin(A_LEG), -np.cos(A_LEG), 0], dtype=np.float32); n = np.array([s * np.cos(A_LEG), np.sin(A_LEG), 0], dtype=np.float32)
    K = H + 0.45 * d; A = K + 0.44 * d; ax = (d, n, F)
    rc(D, H, K, 0.088, 0.057, 0.025)
    ell(D, H + 0.20 * d + 0.024 * F, (0.17, 0.062, 0.06), 0.02, axes=ax)                     # quadriceps
    ell(D, H + 0.22 * d - 0.022 * F, (0.17, 0.06, 0.055), 0.02, axes=ax)                     # ischio-jambiers
    ell(D, K + 0.012 * F, (0.054, 0.054, 0.054), 0.018)                                      # genou
    rc(D, K, A, 0.051, 0.035, 0.02)
    ell(D, K + 0.135 * d - 0.024 * F, (0.115, 0.048, 0.05), 0.018, axes=ax)                  # mollet
    ell(D, A, (0.037, 0.037, 0.037), 0.015)
    rc(D, (A[0], 0.036, -0.045), (A[0] + s * 0.008, 0.029, 0.115), 0.036, 0.03, 0.018)       # pied
    rc(D, (A[0] + s * 0.008, 0.027, 0.115), (A[0] + s * 0.01, 0.02, 0.178), 0.027, 0.017, 0.014, flat=((0, 1, 0), 0.75))   # orteils
    rc(D, A, (A[0], 0.04, -0.01), 0.036, 0.04, 0.018)

# ---- tête
ell(D, (0, 1.727, -0.006), (0.077, 0.098, 0.094), 0.02)                # crâne
ell(D, (0, 1.672, 0.02), (0.063, 0.075, 0.077), 0.02)                  # visage
ell(D, (0, 1.628, 0.046), (0.034, 0.03, 0.034), 0.02)                  # menton
rc(D, (0, 1.708, 0.09), (0, 1.678, 0.107), 0.0105, 0.0135, 0.012)      # nez
ell(D, (0, 1.728, 0.074), (0.058, 0.012, 0.02), 0.014)                 # arcade
for s in (-1, 1): ell(D, (s * 0.078, 1.70, -0.004), (0.011, 0.03, 0.018), 0.008)   # oreilles

def mesh(Dv, name):
    v, f, _, _ = measure.marching_cubes(Dv, 0.0, spacing=(VOX, VOX, VOX)); v = v + np.array([X0, Y0, Z0], dtype=np.float32)
    print(name, len(v), "sommets", len(f), "faces", "x", v[:, 0].min().round(3), v[:, 0].max().round(3), "y", v[:, 1].min().round(3), v[:, 1].max().round(3), "z", v[:, 2].min().round(3), v[:, 2].max().round(3)); return v.astype(np.float32), f.astype(np.int32)

bv, bf = mesh(D, "corps")

# ---- cheveux : une calotte un peu plus large que le crâne, coupée à la ligne des cheveux
Hh = new(); ell(Hh, (0, 1.735, -0.014), (0.084, 0.104, 0.102), 0.012)
ell(Hh, (0.012, 1.803, 0.042), (0.06, 0.036, 0.056), 0.02)             # mèche du dessus, un peu de côté
ell(Hh, (-0.03, 1.812, -0.012), (0.05, 0.03, 0.062), 0.02)             # du volume à l'arrière
ell(Hh, (0.04, 1.79, -0.05), (0.04, 0.04, 0.05), 0.02)
for s in (-1, 1): ell(Hh, (s * 0.073, 1.714, 0.024), (0.014, 0.036, 0.022), 0.012)   # pattes
sl, P = box((0, 1.73, 0), np.array([0.13, 0.16, 0.16])); cut = (1.772 + 0.69 * (P[..., 2] - 0.085)) - P[..., 1]   # > 0 sous la ligne des cheveux
Hh[sl] = np.maximum(Hh[sl], cut.astype(np.float32))
hv, hf = mesh(Hh, "cheveux")

import os; np.savez(os.path.join(os.path.dirname(os.path.abspath(__file__)), "body.npz"), bv=bv, bf=bf, hv=hv, hf=hf)
