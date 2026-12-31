// Scene data: loads scene.json and validates it against the schema.
// scene.json is the single source of truth for the whole scene; every
// module consumes the parsed object passed down from main.js.

// Schema: section -> field -> [type, ...optional]
// Colors may be strings ("0xRRGGBB") or numbers.
const SCHEMA = {
  fog: { color: ['color'], near: ['number'], far: ['number'] },
  envIntensity: ['number'],
  hemi: { sky: ['color'], ground: ['color'], intensity: ['number'] },
  key: { color: ['color'], intensity: ['number'], position: ['vec3'] },
  rim: { color: ['color'], intensity: ['number'], position: ['vec3'] },
  sky: { radius: ['number'], top: ['color'], horizon: ['color'] },
  hills: { material: ['color'], items: ['hillArray'] },
  ground: { radius: ['number'], color: ['color'] },
  contact: { radius: ['number'], opacity: ['number', 'min1'] },
  grass: {
    blades: ['int', 'min1'], height: ['number'], width: ['number'],
    count: ['int', 'min1'], inner: ['number'], outer: ['number'],
    base: ['color'], tip: ['color'], swayX: ['number'], swayZ: ['number'],
    warmTint: ['number', 'min0'],
  },
  dust: {
    count: ['int', 'min1'], span: ['number'], color: ['color'],
    size: ['number'], opacity: ['number', 'min0'],
  },
  spin: { speed: ['number'], step: ['number'], max: ['number'] },
  physics: {
    gravity: ['vec3'],
    balls: {
      max: ['int', 'min1'], radius: ['number'], lifetime: ['number'],
      dropHeight: ['number'], restitution: ['number', 'min0'], color: ['color'],
    },
    throw: { speed: ['number', 'min0'], spawnAhead: ['number', 'min0'], minScale: ['number', 'min0'], powerGain: ['number', 'min0'], powerRange: ['number', 'min1'], holdDepth: ['number', 'min0'] },
    easterEgg: { throwCount: ['int', 'min1'], popupMs: ['number', 'min0'], message: ['string'] },
  },
  quality: {
    targetFps: ['number', 'min1'], slowFactor: ['number', 'min1'],
    slowRatio: ['number', 'min0'], window: ['int', 'min1'],
    maxTier: ['int', 'min0'], grassScaleDown: ['number', 'min0'],
  },
};

function isVec3(v) {
  return Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number');
}

function checkField(value, kinds, path, errors) {
  for (const kind of kinds) {
    switch (kind) {
      case 'number':
        if (typeof value === 'number' && Number.isFinite(value)) return;
        break;
      case 'int':
        if (Number.isInteger(value)) return;
        break;
      case 'color':
        if (typeof value === 'number' ||
            (typeof value === 'string' && /^0[xX][0-9a-fA-F]+$/.test(value))) return;
        break;
      case 'vec3':
        if (isVec3(value)) return;
        break;
      case 'string':
        if (typeof value === 'string' && value.length > 0) return;
        break;
      case 'min0':
        if (typeof value === 'number' && value >= 0) return;
        break;
      case 'min1':
        if (typeof value === 'number' && value >= 1) return;
        break;
      case 'hillArray':
        if (Array.isArray(value) && value.length > 0 &&
            value.every((h) => isVec3(h.position) &&
              typeof h.radius === 'number' && typeof h.scaleY === 'number')) return;
        break;
    }
  }
  errors.push(`${path}: expected ${kinds.join(' or ')}, got ${JSON.stringify(value)}`);
}

function validate(obj, schema, path, errors) {
  for (const [key, kinds] of Object.entries(schema)) {
    const value = obj?.[key];
    if (value === undefined) {
      errors.push(`${path}${key}: missing`);
      continue;
    }
    if (Array.isArray(kinds)) {
      checkField(value, kinds, `${path}${key}`, errors);
    } else {
      if (typeof value !== 'object' || value === null) {
        errors.push(`${path}${key}: expected object`);
        continue;
      }
      validate(value, kinds, `${path}${key}.`, errors);
    }
  }
}

// Color strings are normalized to numbers so consumers can pass them
// straight to THREE.Color / setScalar-style APIs.
function normalizeColors(obj) {
  const walk = (o) => {
    for (const [k, v] of Object.entries(o)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v);
      else if (typeof v === 'string' && /^0[xX]/.test(v)) o[k] = Number(v);
    }
  };
  walk(obj);
  return obj;
}

export async function loadScene() {
  const res = await fetch('./scene.json');
  if (!res.ok) throw new Error(`scene.json fetch failed: ${res.status}`);
  const obj = await res.json();
  const errors = [];
  validate(obj, SCHEMA, '', errors);
  if (errors.length) {
    throw new Error('scene.json is invalid:\n  ' + errors.join('\n  '));
  }
  return normalizeColors(obj);
}