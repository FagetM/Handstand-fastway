# Allège un GLB : couleurs de sommets et poids d'os passent de flottants à des octets normalisés (même rendu, moins de données).
import sys, json, struct, numpy as np
src, dst = sys.argv[1], sys.argv[2]
raw = open(src, "rb").read(); n = struct.unpack_from("<I", raw, 12)[0]; J = json.loads(raw[20:20 + n]); B = raw[20 + n + 8:]
CT = {5120:np.int8, 5121:np.uint8, 5122:np.int16, 5123:np.uint16, 5125:np.uint32, 5126:np.float32}; NC = {"SCALAR":1, "VEC2":2, "VEC3":3, "VEC4":4, "MAT4":16}
conv = {}
for m in J["meshes"]:
    for p in m["primitives"]:
        for k, a in p["attributes"].items():
            if k in ("COLOR_0", "WEIGHTS_0"): conv[a] = k
out = bytearray(); views = []
for i, a in enumerate(J["accessors"]):
    v = J["bufferViews"][a["bufferView"]]; dt = np.dtype(CT[a["componentType"]]); nc = NC[a["type"]]; off = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", 0)
    if st and st != dt.itemsize * nc: arr = np.stack([np.frombuffer(B, dt, nc, off + st * r) for r in range(a["count"])])
    else: arr = np.frombuffer(B, dt, a["count"] * nc, off).reshape(a["count"], nc)
    if i in conv and a["componentType"] == 5126:
        f = np.clip(arr.astype(np.float64), 0, 1)
        if conv[i] == "WEIGHTS_0":   # les quatre poids d'un sommet doivent toujours faire 255 au total
            f = f / np.maximum(f.sum(1, keepdims=True), 1e-9); q = np.floor(f * 255).astype(np.int64); rest = 255 - q.sum(1); order = np.argsort(-(f * 255 - q), axis=1)
            for r in range(len(q)): q[r, order[r, :rest[r]]] += 1
            arr = q.astype(np.uint8)
        else: arr = np.round(f * 255).astype(np.uint8)
        a["componentType"] = 5121; a["normalized"] = True; a.pop("min", None); a.pop("max", None)
    while len(out) % 4: out.append(0)
    nv = {"buffer":0, "byteOffset":len(out), "byteLength":arr.nbytes}
    if "target" in v: nv["target"] = v["target"]
    out += np.ascontiguousarray(arr).tobytes(); a["bufferView"] = len(views); a.pop("byteOffset", None); views.append(nv)
while len(out) % 4: out.append(0)
J["bufferViews"] = views; J["buffers"] = [{"byteLength":len(out)}]
js = json.dumps(J, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
open(dst, "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + bytes(out))
print(dst, round((28 + len(js) + len(out)) / 1024), "Ko")
