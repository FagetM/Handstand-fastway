# Sculpture du personnage par volumes (champs de distance fusionnés), aux mesures du squelette de avatar3d.js.
# Méthode : les grandes formes d'abord, une silhouette lisible, une tête un peu plus grande, des vêtements qui sont de vraies coques.
# Repère three.js (x à droite, y vers le haut, z vers l'avant), en mètres, sol à y = 0. Pose de repos : bras à 38°, jambes à 6°.
import numpy as np, os
from skimage import measure
from scipy import ndimage

DIR = os.path.dirname(os.path.abspath(__file__)) + "/"
VOX = 0.004
X0, X1, Y0, Y1, Z0, Z1 = -0.76, 0.76, -0.03, 1.97, -0.25, 0.27
xs = np.arange(X0, X1, VOX, dtype=np.float32); ys = np.arange(Y0, Y1, VOX, dtype=np.float32); zs = np.arange(Z0, Z1, VOX, dtype=np.float32)
def new(): return np.full((len(xs), len(ys), len(zs)), 9.0, dtype=np.float32)
def box(c, r):
    lo = np.array(c) - r; hi = np.array(c) + r
    i0, i1 = np.searchsorted(xs, lo[0]), np.searchsorted(xs, hi[0]); j0, j1 = np.searchsorted(ys, lo[1]), np.searchsorted(ys, hi[1]); k0, k1 = np.searchsorted(zs, lo[2]), np.searchsorted(zs, hi[2])
    P = np.stack(np.meshgrid(xs[i0:i1], ys[j0:j1], zs[k0:k1], indexing="ij"), -1)
    return (slice(i0, i1), slice(j0, j1), slice(k0, k1)), P
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def add(D, sl, d, k=0.02): D[sl] = smin(D[sl], d.astype(np.float32), k)
def sub(D, sl, d, k=0.01): D[sl] = -smin(-D[sl], d.astype(np.float32), k)   # creuse en douceur
def d_rc(P, a, b, r1, r2, flat=None):
    a = np.array(a, dtype=np.float32); b = np.array(b, dtype=np.float32)
    if flat is not None:
        ax = np.array(flat[0], dtype=np.float32); ax /= np.linalg.norm(ax); Q = P - a; comp = (Q * ax).sum(-1, keepdims=True); P = P + ax * comp * (1 / flat[1] - 1)
    ab = b - a; t = np.clip(((P - a) * ab).sum(-1) / (ab * ab).sum(), 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * ab), axis=-1) - (r1 + (r2 - r1) * t)
def rc(D, a, b, r1, r2, k=0.02, flat=None):
    a = np.array(a, dtype=np.float32); b = np.array(b, dtype=np.float32); m = max(r1, r2) + 0.07
    sl, P = box((a + b) / 2, np.abs(b - a) / 2 + m); add(D, sl, d_rc(P, a, b, r1, r2, flat), k)
def d_ell(P, c, r, axes=None):
    c = np.array(c, dtype=np.float32); r = np.array(r, dtype=np.float32); Q = P - c
    if axes is not None:
        A = np.array(axes, dtype=np.float32); Q = np.stack([(Q * A[i]).sum(-1) for i in range(3)], -1)
    q = np.linalg.norm(Q / r, axis=-1); d = (q - 1) * r.min() * 0.9
    g = np.linalg.norm(Q / (r * r), axis=-1) + 1e-6; return np.where(q > 0.2, q * (q - 1) / g, d)
def ell(D, c, r, k=0.02, axes=None, cut=False):
    c = np.array(c, dtype=np.float32); r = np.array(r, dtype=np.float32); sl, P = box(c, np.full(3, r.max() + 0.07))
    (sub if cut else add)(D, sl, d_ell(P, c, r, axes), k)

D = new(); F = np.array([0, 0, 1], dtype=np.float32)
A_ARM, A_LEG = np.radians(38), np.radians(6)

# ---- tronc : un V de gymnaste, fondu en grandes formes
ell(D, (0, 0.985, 0), (0.158, 0.10, 0.104), 0.03)                                   # bassin
for s in (-1, 1): ell(D, (s * 0.078, 0.952, -0.056), (0.088, 0.095, 0.084), 0.03)   # fessiers
rc(D, (0, 1.03, 0.004), (0, 1.22, 0.0), 0.112, 0.118, 0.035, flat=(F, 0.80))        # taille
ell(D, (0, 1.325, -0.004), (0.156, 0.19, 0.106), 0.04)                              # cage thoracique
ell(D, (0, 1.445, -0.014), (0.19, 0.078, 0.09), 0.045)                              # ceinture des épaules : elle porte les deltoïdes, plus d'épaules en boule
ell(D, (0, 1.46, -0.05), (0.13, 0.08, 0.056), 0.04)                                 # haut du dos
for s in (-1, 1):
    ell(D, (s * 0.076, 1.392, 0.058), (0.086, 0.058, 0.03), 0.04)                   # pectoraux
    ell(D, (s * 0.118, 1.31, -0.03), (0.04, 0.13, 0.068), 0.05)                     # grands dorsaux
    rc(D, (0, 1.565, -0.026), (s * 0.155, 1.505, -0.012), 0.05, 0.04, 0.04)         # trapèzes
    ell(D, (s * 0.04, 1.14, 0.09), (0.035, 0.10, 0.013), 0.035)                     # abdominaux, à peine dessinés
rc(D, (0, 1.50, -0.01), (0, 1.645, 0.002), 0.063, 0.057, 0.03)                      # cou, court et solide

# ---- bras
for s in (-1, 1):
    S = np.array([s * 0.19, 1.49, 0.0], dtype=np.float32); d = np.array([s * np.sin(A_ARM), -np.cos(A_ARM), 0], dtype=np.float32); n = np.array([s * np.cos(A_ARM), np.sin(A_ARM), 0], dtype=np.float32)
    E = S + 0.30 * d; W = E + 0.235 * d; ax = (d, n, F)
    ell(D, S + 0.03 * d + 0.004 * n, (0.088, 0.06, 0.064), 0.04, axes=ax)                   # deltoïde en goutte, allongé le long du bras
    rc(D, S, E, 0.051, 0.043, 0.025)
    ell(D, S + 0.165 * d + 0.014 * F, (0.10, 0.043, 0.045), 0.02, axes=ax)                  # biceps
    ell(D, S + 0.15 * d - 0.016 * F, (0.11, 0.042, 0.043), 0.02, axes=ax)                   # triceps
    ell(D, E, (0.042, 0.042, 0.042), 0.018)
    rc(D, E, W, 0.042, 0.03, 0.02)
    ell(D, E + 0.078 * d + 0.004 * F, (0.088, 0.045, 0.042), 0.018, axes=ax)                # ventre de l'avant-bras
    ell(D, W + 0.055 * d, (0.058, 0.019, 0.047), 0.014, axes=ax)                            # paume
    for fz, fl, fa in ((0.033, 0.078, 0.10), (0.011, 0.086, 0.03), (-0.011, 0.080, -0.04), (-0.033, 0.064, -0.12)):
        k0 = W + 0.10 * d + fz * F; dirf = d * np.cos(fa) + F * np.sin(fa); rc(D, k0, k0 + fl * dirf, 0.0096, 0.0078, 0.004)
    rc(D, W + 0.028 * d + 0.033 * F, W + 0.096 * d + 0.067 * F, 0.014, 0.0098, 0.008)       # pouce

# ---- jambes
for s in (-1, 1):
    H = np.array([s * 0.095, 0.96, 0.0], dtype=np.float32); d = np.array([s * np.sin(A_LEG), -np.cos(A_LEG), 0], dtype=np.float32); n = np.array([s * np.cos(A_LEG), np.sin(A_LEG), 0], dtype=np.float32)
    K = H + 0.45 * d; A = K + 0.44 * d; ax = (d, n, F)
    rc(D, H, K, 0.094, 0.061, 0.03)
    ell(D, H + 0.20 * d + 0.026 * F, (0.17, 0.066, 0.062), 0.025, axes=ax)                  # quadriceps
    ell(D, H + 0.22 * d - 0.024 * F, (0.17, 0.062, 0.057), 0.025, axes=ax)                  # ischio-jambiers
    ell(D, K + 0.008 * F, (0.051, 0.054, 0.052), 0.022)                                     # genou
    rc(D, K, A, 0.05, 0.036, 0.022)
    ell(D, K + 0.14 * d - 0.026 * F, (0.12, 0.053, 0.056), 0.02, axes=ax)                    # mollet
    ell(D, A, (0.038, 0.038, 0.038), 0.015)
    rc(D, (A[0], 0.038, -0.047), (A[0] + s * 0.008, 0.03, 0.118), 0.038, 0.031, 0.018)      # pied
    rc(D, (A[0] + s * 0.008, 0.028, 0.118), (A[0] + s * 0.01, 0.021, 0.184), 0.028, 0.018, 0.014, flat=((0, 1, 0), 0.75))
    rc(D, A, (A[0], 0.042, -0.01), 0.037, 0.041, 0.018)

# ---- tête : plus grande (environ 7 têtes de haut), formes douces
ell(D, (0, 1.768, -0.012), (0.094, 0.112, 0.108), 0.025)               # crâne
ell(D, (0, 1.708, 0.02), (0.076, 0.092, 0.087), 0.03)                  # visage
ell(D, (0, 1.648, 0.05), (0.04, 0.036, 0.04), 0.03)                 # menton
for s in (-1, 1):
    ell(D, (s * 0.042, 1.695, 0.056), (0.026, 0.03, 0.024), 0.03)      # pommettes
    ell(D, (s * 0.058, 1.668, 0.008), (0.02, 0.028, 0.038), 0.03)        # angle de la mâchoire
    ell(D, (s * 0.096, 1.728, -0.006), (0.011, 0.033, 0.02), 0.008)    # oreilles
    ell(D, (s * 0.039, 1.74, 0.112), (0.022, 0.016, 0.02), 0.014, cut=True)   # orbites, à peine creusées
rc(D, (0, 1.738, 0.097), (0, 1.708, 0.117), 0.0095, 0.013, 0.014)      # nez
ell(D, (0, 1.762, 0.086), (0.064, 0.012, 0.018), 0.016)                # arcade

def mesh(Dv, name, origin=(X0, Y0, Z0), level=0.0):
    v, f, _, _ = measure.marching_cubes(Dv, level, spacing=(VOX, VOX, VOX)); v = v + np.array(origin, dtype=np.float32)
    print(name, len(v), "sommets", len(f), "faces", "x", v[:, 0].min().round(3), v[:, 0].max().round(3), "y", v[:, 1].min().round(3), v[:, 1].max().round(3), "z", v[:, 2].min().round(3), v[:, 2].max().round(3)); return v.astype(np.float32), f.astype(np.int32)
bv, bf = mesh(D, "corps")

# ---- cheveux : une calotte courte sur les côtés, du volume balayé vers l'avant sur le dessus, en grandes mèches
Hh = new(); ell(Hh, (0, 1.772, -0.016), (0.1, 0.117, 0.114), 0.012)
ell(Hh, (0.004, 1.86, -0.004), (0.088, 0.04, 0.106), 0.025)             # le volume du dessus
ell(Hh, (0.016, 1.85, 0.078), (0.064, 0.026, 0.034), 0.022)             # la mèche, portée sur le côté
ell(Hh, (-0.03, 1.80, -0.1), (0.06, 0.06, 0.03), 0.03)                  # l'arrière, un peu fourni
for x in (-0.05, -0.018, 0.022, 0.056):                                 # quelques sillons dans le sens du coiffage
    sl, P = box((x, 1.875, 0.01), np.array([0.05, 0.06, 0.14])); sub(Hh, sl, d_rc(P, (x, 1.905, -0.085), (x + 0.022, 1.868, 0.115), 0.0065, 0.0065), 0.012)
for s in (-1, 1): ell(Hh, (s * 0.09, 1.742, 0.03), (0.012, 0.04, 0.02), 0.012)     # pattes
sl, P = box((0, 1.78, 0), np.array([0.16, 0.2, 0.2])); X, Y, Zc = P[..., 0], P[..., 1], P[..., 2]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
line = 1.662 + 0.085 * ss(-0.035, 0.03, Zc) + (0.062 - 0.55 * np.maximum(0, np.abs(X) - 0.035)) * ss(0.03, 0.085, Zc)   # la ligne des cheveux : nuque, tour d'oreille, front
Hh[sl] = np.maximum(Hh[sl], ((line - Y) * 0.7).astype(np.float32))
hv, hf = mesh(Hh, "cheveux")

# ---- vêtements : le corps lissé (les muscles s'effacent, les creux se comblent) et gonflé d'un peu de mou : de vraies coques, coupées ensuite aux ourlets
def cloth(name, ylo, yhi, xmax, sigma, off, D=D):
    j0, j1 = np.searchsorted(ys, ylo), np.searchsorted(ys, yhi); i0, i1 = np.searchsorted(xs, -xmax), np.searchsorted(xs, xmax)
    G = ndimage.gaussian_filter(np.minimum(D[i0:i1, j0:j1, :], 0.06), sigma / VOX, mode="nearest")
    G = G - off(ys[j0:j1])[None, :, None]
    return mesh(G, name, origin=(xs[i0], ys[j0], Z0))
Dt = D.copy(); rc(Dt, (0, 1.0, 0.0), (0, 1.33, -0.002), 0.15, 0.158, 0.05, flat=(F, 0.69))   # le tee-shirt ne suit pas le creux de la taille : il tombe droit des côtes aux hanches
tv, tf = cloth("tee", 0.93, 1.62, 0.46, 0.012, lambda y: (0.0085 + 0.005 * ss(1.3, 1.0, y)).astype(np.float32), Dt)        # le tee-shirt tombe plus large vers le bas
sv, sf = cloth("short", 0.62, 1.12, 0.36, 0.010, lambda y: (0.0085 + 0.009 * ss(0.95, 0.74, y)).astype(np.float32))    # le short s'évase vers l'ourlet
np.savez(DIR + "body.npz", bv=bv, bf=bf, hv=hv, hf=hf, tv=tv, tf=tf, sv=sv, sf=sf)
