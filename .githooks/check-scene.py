import json, re, sys
from pathlib import Path

path = Path(sys.argv[1])
try:
    scene = json.loads(path.read_text())
except Exception as e:
    print(f"pre-push: scene.json is not valid JSON: {e}", file=sys.stderr)
    sys.exit(1)

COLOR = re.compile(r"^0[xX][0-9a-fA-F]+$")

def is_color(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) or \
        (isinstance(v, str) and bool(COLOR.match(v)))

def is_vec3(v):
    return isinstance(v, list) and len(v) == 3 and all(isinstance(n, (int, float)) for n in v)

def err(msg):
    print(f"pre-push: scene.json: {msg}", file=sys.stderr)
    sys.exit(1)

def num(d, key, path, minimum=None, integer=False):
    v = d.get(key)
    if v is None: err(f"{path}{key} missing")
    if integer and not isinstance(v, int): err(f"{path}{key} must be an integer")
    if not isinstance(v, (int, float)) or isinstance(v, bool): err(f"{path}{key} must be a number")
    if minimum is not None and v < minimum: err(f"{path}{key} must be >= {minimum}")
    return v

def color(d, key, path):
    v = d.get(key)
    if not is_color(v): err(f"{path}{key} must be a color (0xRRGGBB or number)")
    return v

fog = scene.get("fog")
if not isinstance(fog, dict): err("fog missing")
color(fog, "color", "fog."); num(fog, "near", "fog."); num(fog, "far", "fog.")
num(scene, "envIntensity", "")
hemi = scene.get("hemi")
if not isinstance(hemi, dict): err("hemi missing")
color(hemi, "sky", "hemi."); color(hemi, "ground", "hemi."); num(hemi, "intensity", "hemi.")
for name in ("key", "rim"):
    light = scene.get(name)
    if not isinstance(light, dict): err(f"{name} missing")
    color(light, "color", f"{name}."); num(light, "intensity", f"{name}.")
    if not is_vec3(light.get("position")): err(f"{name}.position must be [x, y, z]")
sky = scene.get("sky")
if not isinstance(sky, dict): err("sky missing")
num(sky, "radius", "sky."); color(sky, "top", "sky."); color(sky, "horizon", "sky.")
hills = scene.get("hills")
if not isinstance(hills, dict): err("hills missing")
color(hills, "material", "hills.")
items = hills.get("items")
if not isinstance(items, list) or not items: err("hills.items must be a non-empty array")
for i, h in enumerate(items):
    if not isinstance(h, dict): err(f"hills.items[{i}] must be an object")
    if not is_vec3(h.get("position")): err(f"hills.items[{i}].position must be [x, y, z]")
    num(h, "radius", f"hills.items[{i}].")
    num(h, "scaleY", f"hills.items[{i}].")
ground = scene.get("ground")
if not isinstance(ground, dict): err("ground missing")
num(ground, "radius", "ground."); color(ground, "color", "ground.")
contact = scene.get("contact")
if not isinstance(contact, dict): err("contact missing")
num(contact, "radius", "contact."); num(contact, "opacity", "contact.", minimum=0)
grass = scene.get("grass")
if not isinstance(grass, dict): err("grass missing")
for k in ("blades", "count"): num(grass, k, "grass.", minimum=1, integer=True)
for k in ("height", "width", "inner", "outer", "swayX", "swayZ"): num(grass, k, "grass.")
color(grass, "base", "grass."); color(grass, "tip", "grass.")
num(grass, "warmTint", "grass.", minimum=0)
dust = scene.get("dust")
if not isinstance(dust, dict): err("dust missing")
num(dust, "count", "dust.", minimum=1, integer=True)
for k in ("span", "size"): num(dust, k, "dust.")
color(dust, "color", "dust."); num(dust, "opacity", "dust.", minimum=0)
spin = scene.get("spin")
if not isinstance(spin, dict): err("spin missing")
for k in ("speed", "step", "max"): num(spin, k, "spin.")
phys = scene.get("physics")
if not isinstance(phys, dict): err("physics missing")
if not is_vec3(phys.get("gravity")): err("physics.gravity must be [x, y, z]")
balls = phys.get("balls")
if not isinstance(balls, dict): err("physics.balls missing")
num(balls, "max", "physics.balls.", minimum=1, integer=True)
for k in ("radius", "lifetime", "dropHeight"): num(balls, k, "physics.balls.")
num(balls, "restitution", "physics.balls.", minimum=0)
color(balls, "color", "physics.balls.")
thr = phys.get("throw")
if not isinstance(thr, dict): err("physics.throw missing")
for k in ("speed", "spawnAhead", "minScale", "powerGain", "holdDepth"): num(thr, k, "physics.throw.", minimum=0)
num(thr, "powerRange", "physics.throw.", minimum=1)
egg = phys.get("easterEgg")
if not isinstance(egg, dict): err("physics.easterEgg missing")
num(egg, "throwCount", "physics.easterEgg.", minimum=1, integer=True)
num(egg, "popupMs", "physics.easterEgg.", minimum=0)
if not isinstance(egg.get("message"), str) or not egg["message"]: err("physics.easterEgg.message must be a non-empty string")
qual = scene.get("quality")
if not isinstance(qual, dict): err("quality missing")
for k in ("targetFps",): num(qual, k, "quality.", minimum=1)
for k in ("slowFactor",): num(qual, k, "quality.", minimum=1)
num(qual, "slowRatio", "quality.", minimum=0)
num(qual, "window", "quality.", minimum=1, integer=True)
num(qual, "maxTier", "quality.", minimum=0, integer=True)
num(qual, "grassScaleDown", "quality.", minimum=0)

print("scene.json: valid")
