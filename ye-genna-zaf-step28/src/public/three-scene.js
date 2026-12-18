import * as THREE from '/vendor/three/three.module.js';
import { OrbitControls } from '/vendor/three/OrbitControls.js';

export const GLAZE_COLORS = {
  ivory: '#f3e8d2',
  emerald: '#12a85a',
  ruby: '#e32645',
  sapphire: '#1688e8',
  candy: '#f04b9b',
  mint: '#65d6a3',
  lavender: '#a779e8',
  rose: '#ff7896',
  gold: '#e6b83f'
};

export const BOX_COLORS = {
  crimson: '#f3263f',
  forest: '#12a765',
  midnight: '#303b58',
  gold: '#ffc928',
  ivory: '#fff4dc',
  navy: '#2478f2',
  plum: '#a83bd4',
  turquoise: '#08c8d8',
  magenta: '#f12b9b',
  orange: '#ff7a24'
};

export const RIBBON_COLORS = {
  cream: '#fff7e8',
  gold: '#ffd447',
  crimson: '#ff4058',
  emerald: '#18c77a',
  blush: '#ff9fc9',
  silver: '#dce8f5',
  cyan: '#3ce8f2'
};

const LIGHT_PALETTES = { warm: ['#ffbd35', '#ffd04a', '#ff9f1c', '#ffe06b'], colorful: ['#ff1738', '#ffd000', '#087cff', '#00d978', '#ff168c', '#8b35ff'], multicolor: ['#ff1738', '#ffd000', '#087cff', '#00d978', '#ff168c', '#8b35ff'], tibeb: ['#00b94b', '#ffc400', '#f01828'], pastel: ['#ff4b70', '#20d99a', '#ffd329', '#368dff'] };

const ORNAMENT_PALETTES = {
  classic: ['#d8ae4e', '#76917c', '#cf7b5c', '#ede8dd'],
  gold: ['#dfba5a', '#b6892d', '#24583f', '#f4ebd7'],
  berry: ['#ad2831', '#df9ca3', '#efe8dc', '#8f5966']
};

const TIERS = [
  { y: 0.38, rBottom: 1.36, rTop: 0.84, h: 0.56 },
  { y: 0.78, rBottom: 1.18, rTop: 0.72, h: 0.52 },
  { y: 1.15, rBottom: 1.0, rTop: 0.6, h: 0.48 },
  { y: 1.5, rBottom: 0.82, rTop: 0.47, h: 0.45 },
  { y: 1.82, rBottom: 0.64, rTop: 0.35, h: 0.42 },
  { y: 2.12, rBottom: 0.46, rTop: 0.22, h: 0.38 },
  { y: 2.4, rBottom: 0.29, rTop: 0.08, h: 0.34 }
];

const patternTextureCache = new Map();

function getPatternTexture(colorKey, pattern) {
  const cacheKey = `${colorKey}:${pattern}`;
  if (patternTextureCache.has(cacheKey)) {
    return patternTextureCache.get(cacheKey);
  }

  const baseHex = BOX_COLORS[colorKey] || BOX_COLORS.crimson;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'dots') {
    ctx.fillStyle = colorKey === 'ivory' ? 'rgba(181, 40, 49, 0.75)' : 'rgba(247, 243, 234, 0.88)';
    const step = 34;
    for (let y = 18; y < size; y += step) {
      const offset = Math.floor(y / step) % 2 === 0 ? 0 : step / 2;
      for (let x = 18; x < size; x += step) {
        ctx.beginPath();
        ctx.arc((x + offset) % size, y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'stripes') {
    ctx.fillStyle = colorKey === 'ivory' ? 'rgba(181, 40, 49, 0.42)' : 'rgba(255, 255, 255, 0.24)';
    for (let x = 0; x < size; x += 36) {
      ctx.fillRect(x, 0, 14, size);
    }
  } else if (pattern === 'tibeb') {
    const bandY = size * 0.72;
    ctx.fillStyle = '#f7f3ea';
    ctx.fillRect(0, bandY - 18, size, 36);
    ctx.fillStyle = '#159947';
    ctx.fillRect(0, bandY - 12, size, 6);
    ctx.fillStyle = '#f4c55b';
    ctx.fillRect(0, bandY - 3, size, 6);
    ctx.fillStyle = '#d64045';
    ctx.fillRect(0, bandY + 6, size, 6);

    ctx.fillStyle = '#202624';
    for (let x = 8; x < size; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, bandY - 18);
      ctx.lineTo(x + 6, bandY - 24);
      ctx.lineTo(x + 12, bandY - 18);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  patternTextureCache.set(cacheKey, tex);
  return tex;
}

function createSnowFloorTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f0eee6';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = 0.03 + Math.random() * 0.05;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${a * 2})` : `rgba(170,165,152,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTierGeometry(rBottom, rTop, height) {
  const lipRadius = 0.055;
  const pts = [
    new THREE.Vector2(0, 0.02),
    new THREE.Vector2(rBottom - lipRadius, 0.01),
    new THREE.Vector2(rBottom - lipRadius * 0.3, 0.02),
    new THREE.Vector2(rBottom, 0.055),
    new THREE.Vector2(rBottom - 0.02, 0.1),
    new THREE.Vector2(rTop + 0.04, height - 0.04),
    new THREE.Vector2(rTop, height),
    new THREE.Vector2(0, height)
  ];
  const geometry = new THREE.LatheGeometry(pts, 96);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(z, x);
    const edgeWeight = Math.max(0, 1 - Math.abs(y - 0.055) / 0.11);
    const serration = Math.sin(angle * 11 + y * 9) * 0.052 * edgeWeight;
    const radius = Math.hypot(x, z);
    if (radius > 0.001) {
      const scale = (radius + serration) / radius;
      position.setXYZ(i, x * scale, y, z * scale);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildTopperMesh(topperType, goldMat) {
  const group = new THREE.Group();
  // Keep every topper finish consistent with the illuminated golden star.
  const topperGoldMat = new THREE.MeshPhysicalMaterial({ color: 0xffdf83, emissive: 0x9b6500, emissiveIntensity: 0.42, metalness: 0.72, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.14, 14), topperGoldMat);
  pin.position.y = -0.06;
  group.add(pin);

  if (topperType === 'heart') {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.06);
    shape.bezierCurveTo(0, 0.16, -0.16, 0.18, -0.16, 0.05);
    shape.bezierCurveTo(-0.16, -0.07, -0.04, -0.14, 0, -0.2);
    shape.bezierCurveTo(0.04, -0.14, 0.16, -0.07, 0.16, 0.05);
    shape.bezierCurveTo(0.16, 0.18, 0, 0.16, 0, 0.06);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.028,
      bevelSegments: 4,
      curveSegments: 20
    });
    geom.center();
    const mesh = new THREE.Mesh(geom, topperGoldMat);
    mesh.position.y = 0.14;
    mesh.scale.set(0.78, 1.0, 0.82);
    mesh.castShadow = true;
    group.add(mesh);
    return group;
  }

  if (topperType === 'diamond') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.255, 0), topperGoldMat);
    gem.position.y = 0.16; gem.scale.set(0.78, 1.12, 0.5); gem.castShadow = true; group.add(gem); return group;
  }
  if (topperType === 'moon') {
    const shape = new THREE.Shape(); shape.absarc(0, 0, 0.27, -Math.PI / 2, Math.PI * 1.5, false);
    const cut = new THREE.Path(); cut.absarc(0.13, 0.055, 0.235, -Math.PI / 2, Math.PI * 1.5, true); shape.holes.push(cut);
    const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3 }), topperGoldMat);
    moon.position.y = 0.14; moon.rotation.z = -0.18; moon.castShadow = true; group.add(moon); return group;
  }
  if (topperType === 'clover') {
    const petalMat = topperGoldMat;
    for (let i = 0; i < 4; i += 1) { const a = i * Math.PI / 2; const petal = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), petalMat); petal.position.set(Math.cos(a) * 0.085, 0.19 + Math.sin(a) * 0.085, 0); petal.scale.set(1, 1.12, 0.48); group.add(petal); }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), topperGoldMat); center.position.y = 0.19; group.add(center);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.17, 8), topperGoldMat); stem.position.set(0.04, 0.015, 0); stem.rotation.z = -0.25; group.add(stem); return group;
  }

  if (topperType === 'meskel') {
    const shape = new THREE.Shape();
    const arm = 0.048;
    const len = 0.19;
    const flare = 0.08;
    shape.moveTo(-flare, len);
    shape.lineTo(flare, len);
    shape.lineTo(arm, arm);
    shape.lineTo(len, flare);
    shape.lineTo(len, -flare);
    shape.lineTo(arm, -arm);
    shape.lineTo(flare, -len);
    shape.lineTo(-flare, -len);
    shape.lineTo(-arm, -arm);
    shape.lineTo(-len, -flare);
    shape.lineTo(-len, flare);
    shape.lineTo(-arm, arm);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 3
    });
    geom.center();
    const mesh = new THREE.Mesh(geom, topperGoldMat);
    mesh.position.y = 0.16;
    mesh.castShadow = true;
    group.add(mesh);
    return group;
  }

  if (topperType === 'jebena') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), topperGoldMat);
    body.position.y = 0.11;
    body.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.16, 16), topperGoldMat);
    neck.position.y = 0.27;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.06, 16), topperGoldMat);
    cap.position.y = 0.37;
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.016, 10, 22, Math.PI * 1.15),
      topperGoldMat
    );
    handle.position.set(0.11, 0.17, 0);
    handle.rotation.z = -Math.PI * 0.45;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.024, 0.14, 12), topperGoldMat);
    spout.position.set(-0.12, 0.18, 0);
    spout.rotation.z = Math.PI * 0.32;
    group.add(body, neck, cap, handle, spout);
    return group;
  }

  // Illuminated five-point 3D star inspired by the supplied golden infinity-light topper.
  const shape = new THREE.Shape();
  const outer = 0.34;
  const inner = 0.145;
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = -Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const starMat = new THREE.MeshPhysicalMaterial({ color: 0xffdf83, emissive: 0xffa900, emissiveIntensity: 2.8, metalness: 0.68, roughness: 0.16, clearcoat: 1 });
  const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.105, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 5 });
  geom.center();
  const mesh = new THREE.Mesh(geom, starMat);
  mesh.position.y = 0.18;
  mesh.castShadow = true;
  group.add(mesh);
  const rayMat = new THREE.MeshBasicMaterial({ color: 0xfff0b5 });
  // Fine radial filaments create the dense illuminated, faceted look of the reference star.
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 === 0 ? 0.30 : 0.135;
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.006, radius, 6), rayMat);
    ray.position.set(Math.cos(angle) * radius * 0.5, 0.18 + Math.sin(angle) * radius * 0.5, 0.067);
    ray.rotation.z = -angle + Math.PI / 2;
    group.add(ray);
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.006, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffd978 }));
  halo.position.set(0, 0.18, 0.058);
  group.add(halo);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  core.position.set(0, 0.18, 0.09);
  group.add(core);
  return group;
}

function buildGiftBoxMesh(gift) {
  const group = new THREE.Group();
  const tex = getPatternTexture(gift.boxColor || 'crimson', gift.pattern || 'solid');
  const wrapMat = new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.27,
    metalness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16
  });
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: RIBBON_COLORS[gift.ribbonColor] || RIBBON_COLORS.cream,
    roughness: 0.2,
    metalness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.12
  });

  const shape = gift.boxShape || 'square';
  let topY = 0.36;

  if (shape === 'round') {
    const radius = 0.22;
    const height = 0.3;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 32), wrapMat);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;

    const lidH = 0.08;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.07, radius * 1.07, lidH, 32),
      wrapMat
    );
    lid.position.y = height - lidH * 0.35;
    lid.castShadow = true;

    const band1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, height + 0.03, radius * 2.18),
      ribbonMat
    );
    band1.position.y = height / 2 + 0.01;
    const band2 = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.18, height + 0.03, 0.055),
      ribbonMat
    );
    band2.position.y = height / 2 + 0.01;

    group.add(body, lid, band1, band2);
    topY = height + lidH * 0.2;
  } else {
    const dims =
      shape === 'tall'
        ? { w: 0.31, h: 0.52, d: 0.31 }
        : shape === 'wide'
          ? { w: 0.52, h: 0.2, d: 0.38 }
          : { w: 0.39, h: 0.33, d: 0.39 };

    const body = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.d), wrapMat);
    body.position.y = dims.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;

    const lidH = Math.max(0.065, dims.h * 0.22);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 1.06, lidH, dims.d * 1.06),
      wrapMat
    );
    lid.position.y = dims.h - lidH * 0.35;
    lid.castShadow = true;

    const ribThickness = 0.055;
    const bandX = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 1.08, dims.h + 0.035, ribThickness),
      ribbonMat
    );
    bandX.position.y = dims.h / 2 + 0.01;
    const bandZ = new THREE.Mesh(
      new THREE.BoxGeometry(ribThickness, dims.h + 0.035, dims.d * 1.08),
      ribbonMat
    );
    bandZ.position.y = dims.h / 2 + 0.01;

    group.add(body, lid, bandX, bandZ);
    topY = dims.h + lidH * 0.22;
  }

  const bowGroup = new THREE.Group();
  bowGroup.position.y = topY;

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), ribbonMat);
  bowGroup.add(knot);

  const loopGeom = new THREE.TorusGeometry(0.055, 0.017, 10, 20);
  for (let i = 0; i < 4; i += 1) {
    const loop = new THREE.Mesh(loopGeom, ribbonMat);
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    loop.position.set(Math.cos(angle) * 0.05, 0.025, Math.sin(angle) * 0.05);
    loop.rotation.y = -angle;
    loop.rotation.x = Math.PI * 0.28;
    loop.scale.set(1.15, 0.72, 0.85);
    loop.castShadow = true;
    bowGroup.add(loop);
  }

  group.add(bowGroup);
  return group;
}

function getGiftPlacement(index) {
  const ringCapacities = [9, 13, 16];
  // Keep every gift clearly outside the tree silhouette while staying on the display surface.
  const ringRadii = [1.78, 2.08, 2.30];
  let rem = index;
  let ring = 0;
  while (ring < ringCapacities.length - 1 && rem >= ringCapacities[ring]) {
    rem -= ringCapacities[ring];
    ring += 1;
  }
  const cap = ringCapacities[ring] || 16;
  const rBase = ringRadii[ring] || 2.06;
  const angleOffset = ring * 0.42 + 0.28;
  const angle = (rem / cap) * Math.PI * 2 + angleOffset;
  const rJitter = ((index * 37) % 10) * 0.015 - 0.06;
  const radius = Math.min(2.36, Math.max(1.68, rBase + rJitter));

  return {
    x: Math.cos(angle) * radius,
    z: Math.sin(angle) * radius,
    rotY: angle + ((index % 3) - 1) * 0.4
  };
}

// ---------------------------------------------------------------------------
// Snow: heavy snow on every tier, drifts on the ground and falling snowflakes.
// All of it is built from a handful of meshes / instanced meshes so it stays cheap on phones.
// ---------------------------------------------------------------------------
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function smoothstep01(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const SNOW_MATERIAL_SETTINGS = {
  color: 0xffffff,
  emissive: 0x2a3441,
  emissiveIntensity: 0.2,
  roughness: 0.94,
  metalness: 0
};

let sharedLumpGeometry = null;
function getLumpGeometry() {
  if (!sharedLumpGeometry) sharedLumpGeometry = new THREE.SphereGeometry(1, 12, 9);
  return sharedLumpGeometry;
}

function makeInstanced(material, entries) {
  const mesh = new THREE.InstancedMesh(getLumpGeometry(), material, Math.max(1, entries.length));
  const dummy = new THREE.Object3D();
  entries.forEach((e, i) => {
    dummy.position.set(e.x, e.y, e.z);
    dummy.rotation.set(0, e.rotY || 0, 0);
    dummy.scale.set(e.sx, e.sy, e.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.count = entries.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

// A thick snow mantle that follows the upper slope of one tier, with a scalloped hem,
// a bumpy rolled rim of snow lumps along the lip, and small drips hanging below it.
// It is dense on the outer lip because that is the part the camera sees from the front.
function buildTierSnow(tier, tierIndex, material) {
  const rand = seededRandom(9100 + tierIndex * 131);
  const group = new THREE.Group();
  group.position.y = tier.y;
  group.userData.snowTier = tierIndex;

  const { rBottom, rTop, h } = tier;
  const isTop = tierIndex === TIERS.length - 1;
  const path = [
    new THREE.Vector2(isTop ? 0 : rTop, h),
    new THREE.Vector2(rTop + 0.04, h - 0.04),
    new THREE.Vector2(rBottom - 0.02, 0.1),
    new THREE.Vector2(rBottom, 0.055)
  ];
  const lens = [0];
  for (let i = 1; i < path.length; i += 1) lens.push(lens[i - 1] + path[i].distanceTo(path[i - 1]));
  const total = lens[lens.length - 1];

  const sample = (distance) => {
    const d = Math.min(total, Math.max(0, distance));
    let i = 1;
    while (i < lens.length - 1 && lens[i] < d) i += 1;
    const a = path[i - 1];
    const b = path[i];
    const f = (d - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const l = Math.hypot(tx, ty) || 1;
    return {
      x: a.x + tx * f,
      y: a.y + ty * f,
      nx: -ty / l,
      ny: tx / l
    };
  };

  const phase1 = rand() * Math.PI * 2;
  const phase2 = rand() * Math.PI * 2;
  const phase3 = rand() * Math.PI * 2;

  const angSeg = 96;
  const ringSeg = 12;
  const positions = [];
  for (let a = 0; a <= angSeg; a += 1) {
    const theta = (a / angSeg) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.sin(theta * 6 + phase1);
    const wave2 = 0.5 + 0.5 * Math.sin(theta * 13 + phase2);
    const coverEnd = 0.58 + 0.2 * Math.min(1, wave * 0.7 + wave2 * 0.45);
    const thickJitter = 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(theta * 17 + phase3));
    for (let r = 0; r <= ringSeg; r += 1) {
      const q = r / ringSeg;
      const p = sample(q * coverEnd * total);
      const body = 0.018 + 0.028 * Math.pow(q, 1.4);
      const taper = 1 - smoothstep01(0.9, 1.0, q) * 0.75;
      const thick = body * taper * thickJitter;
      let radius = p.x + p.nx * thick;
      const y = p.y + p.ny * thick;
      const edgeWeight = Math.max(0, 1 - Math.abs(p.y - 0.055) / 0.11);
      radius += Math.sin(theta * 11 + p.y * 9) * 0.052 * edgeWeight;
      positions.push(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
    }
  }
  const indices = [];
  for (let a = 0; a < angSeg; a += 1) {
    for (let r = 0; r < ringSeg; r += 1) {
      const i0 = a * (ringSeg + 1) + r;
      const i1 = i0 + 1;
      const i2 = i0 + (ringSeg + 1);
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const mantleGeo = new THREE.BufferGeometry();
  mantleGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mantleGeo.setIndex(indices);
  mantleGeo.computeVertexNormals();
  const mantleMat = material.clone();
  mantleMat.side = THREE.DoubleSide;
  const mantle = new THREE.Mesh(mantleGeo, mantleMat);
  mantle.receiveShadow = true;
  group.add(mantle);

  const circumference = Math.PI * 2 * rBottom;
  const lipRadius = (theta) => rBottom + Math.sin(theta * 11 + 0.055 * 9) * 0.052;

  const lumps = [];
  const lumpCount = Math.round(circumference / 0.125);
  for (let k = 0; k < lumpCount; k += 1) {
    const theta = ((k + rand() * 0.8) / lumpCount) * Math.PI * 2;
    const gap = Math.sin(theta * 5 + phase1) * Math.sin(theta * 9 + phase2);
    if (gap < -0.35 && rand() < 0.8) continue;
    const big = rand() < 0.16;
    const a = (big ? 0.07 : 0.04) + rand() * 0.03;
    const rr = lipRadius(theta) - 0.02 - rand() * 0.04;
    lumps.push({
      x: Math.cos(theta) * rr,
      y: 0.085 + rand() * 0.05 + (big ? 0.02 : 0),
      z: Math.sin(theta) * rr,
      sx: a * 1.25,
      sy: a * 0.85,
      sz: a * 1.1,
      rotY: -theta + (rand() - 0.5) * 0.6
    });
  }
  group.add(makeInstanced(material, lumps));

  const drips = [];
  const dripCount = Math.round(circumference / 0.4);
  for (let k = 0; k < dripCount; k += 1) {
    if (rand() < 0.4) continue;
    const theta = ((k + rand()) / dripCount) * Math.PI * 2;
    const length = 0.07 + rand() * 0.11;
    const width = 0.032 + rand() * 0.03;
    const rr = lipRadius(theta) - 0.03;
    drips.push({
      x: Math.cos(theta) * rr,
      y: 0.045 - length * 0.6,
      z: Math.sin(theta) * rr,
      sx: width,
      sy: length,
      sz: width,
      rotY: -theta
    });
  }
  group.add(makeInstanced(material, drips));

  return group;
}

// Low drifts under the tree's skirt and a rolling snow bank around the edge of the stage,
// so the ground reads as snowy from the front, not only from above.
function buildGroundSnow(material) {
  const rand = seededRandom(4242);
  const entries = [];

  for (let i = 0; i < 28; i += 1) {
    const angle = rand() * Math.PI * 2;
    const r = 0.3 + rand() * 1.05;
    const s = 0.12 + rand() * 0.2;
    entries.push({
      x: Math.cos(angle) * r, y: 0, z: Math.sin(angle) * r,
      sx: s * 1.5, sy: s * 0.55, sz: s * 1.2, rotY: rand() * Math.PI
    });
  }

  const bankCount = 72;
  for (let i = 0; i < bankCount; i += 1) {
    const angle = (i / bankCount) * Math.PI * 2 + (rand() - 0.5) * 0.05;
    const r = 2.5 + rand() * 0.25;
    const s = 0.1 + rand() * 0.16;
    entries.push({
      x: Math.cos(angle) * r, y: 0.01, z: Math.sin(angle) * r,
      sx: s * 1.35, sy: s * (0.55 + rand() * 0.5), sz: s * 1.1, rotY: -angle
    });
  }

  for (let i = 0; i < 40; i += 1) {
    const angle = rand() * Math.PI * 2;
    const r = 1.55 + rand() * 0.95;
    const s = 0.04 + rand() * 0.05;
    entries.push({
      x: Math.cos(angle) * r, y: 0, z: Math.sin(angle) * r,
      sx: s * 1.4, sy: s * 0.4, sz: s, rotY: rand() * Math.PI
    });
  }

  return makeInstanced(material, entries);
}

function createFlakeTexture(kind) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  if (kind === 'crystal') {
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass += 1) {
      // Soft blue-grey outline first, white core on top, so flakes read on a light background.
      ctx.strokeStyle = pass === 0 ? 'rgba(120, 150, 185, 0.6)' : 'rgba(255, 255, 255, 1)';
      ctx.lineWidth = pass === 0 ? 11 : 6;
      for (let arm = 0; arm < 6; arm += 1) {
        ctx.save();
        ctx.rotate((arm * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -48);
        ctx.moveTo(0, -28);
        ctx.lineTo(-13, -41);
        ctx.moveTo(0, -28);
        ctx.lineTo(13, -41);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 56);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.96)');
    g.addColorStop(0.8, 'rgba(150, 175, 205, 0.5)');
    g.addColorStop(1, 'rgba(150, 175, 205, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowfall(scene, { scale = 1 } = {}) {
  const TOP = 6.6;
  const RADIUS = 4.6;
  const rand = Math.random;
  const layerDefs = [
    { count: Math.round(520 * scale), size: 0.15, kind: 'dot', fall: [0.3, 0.8], sway: [0.08, 0.32] },
    { count: Math.round(130 * scale), size: 0.27, kind: 'crystal', fall: [0.22, 0.52], sway: [0.14, 0.42] }
  ];

  const layers = layerDefs.map((def) => {
    const positions = new Float32Array(def.count * 3);
    const flakes = [];
    const spawn = (i, anywhere) => {
      const angle = rand() * Math.PI * 2;
      const radius = Math.sqrt(rand()) * RADIUS;
      const f = flakes[i] || (flakes[i] = {});
      f.baseX = Math.cos(angle) * radius;
      f.baseZ = Math.sin(angle) * radius;
      f.y = anywhere ? rand() * TOP : TOP + rand() * 0.6;
      f.speed = def.fall[0] + rand() * (def.fall[1] - def.fall[0]);
      f.amp = def.sway[0] + rand() * (def.sway[1] - def.sway[0]);
      f.freq = 0.5 + rand() * 1.1;
      f.phase = rand() * Math.PI * 2;
    };
    for (let i = 0; i < def.count; i += 1) spawn(i, true);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      map: createFlakeTexture(def.kind),
      size: def.size,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      alphaTest: 0.02
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    return { def, positions, flakes, spawn, geometry, points };
  });

  return {
    update(delta, elapsed) {
      for (const layer of layers) {
        const { flakes, positions } = layer;
        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          f.y -= f.speed * delta;
          if (f.y < 0) layer.spawn(i, false);
          positions[i * 3] = f.baseX + Math.sin(elapsed * f.freq + f.phase) * f.amp;
          positions[i * 3 + 1] = f.y;
          positions[i * 3 + 2] = f.baseZ + Math.cos(elapsed * f.freq * 0.8 + f.phase) * f.amp;
        }
        layer.geometry.attributes.position.needsUpdate = true;
      }
    }
  };
}

function disposeGeometries(root) {
  root.traverse((o) => {
    if (o.geometry && o.geometry !== sharedLumpGeometry) o.geometry.dispose();
  });
}

export function createGennaScene(container, { onGiftSelect } = {}) {
  const scene = new THREE.Scene();

  const initialW = Math.max(container.clientWidth, 320);
  const initialH = Math.max(container.clientHeight, 280);

  const camera = new THREE.PerspectiveCamera(37, initialW / initialH, 0.1, 50);
  camera.position.set(0, 2.35, 6.45);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initialW, initialH);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.38, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 4.2;
  controls.maxDistance = 8.6;
  controls.minPolarAngle = Math.PI * 0.16;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.75;

  const hemi = new THREE.HemisphereLight(0xfffdf8, 0xc9c6bc, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff8eb, 1.85);
  keyLight.position.set(4.5, 7.2, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -3.4;
  keyLight.shadow.camera.right = 3.4;
  keyLight.shadow.camera.top = 4.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xe0ebf5, 0.72);
  fillLight.position.set(-4.8, 3.6, -2.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xfff0d4, 0.52);
  rimLight.position.set(0, 3.8, -5.0);
  scene.add(rimLight);

  const treeStageGroup = new THREE.Group();
  const giftStudioGroup = new THREE.Group();
  giftStudioGroup.visible = false;
  scene.add(treeStageGroup, giftStudioGroup);

  const floorTex = createSnowFloorTexture();
  const baseMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xf8f3e8,
    roughness: 0.78,
    metalness: 0.02
  });
  const baseDisk = new THREE.Mesh(new THREE.CylinderGeometry(2.74, 2.80, 0.2, 72), baseMat);
  baseDisk.position.y = -0.1;
  baseDisk.receiveShadow = true;
  treeStageGroup.add(baseDisk);

  const baseRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.74, 0.025, 10, 72),
    new THREE.MeshStandardMaterial({ color: 0xe8d8bd, roughness: 0.6 })
  );
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.y = -0.005;
  treeStageGroup.add(baseRim);

  // Drifts on the ground and a snow bank around the stage edge (visible from the front).
  treeStageGroup.add(buildGroundSnow(new THREE.MeshStandardMaterial(SNOW_MATERIAL_SETTINGS)));

  // Falling snowflakes live in the scene itself so they keep falling in every view.
  const snowfall = createSnowfall(scene, { scale: window.innerWidth < 700 ? 0.7 : 1 });

  const treeMat = new THREE.MeshPhysicalMaterial({
    color: GLAZE_COLORS.ivory,
    roughness: 0.26,
    metalness: 0.03,
    clearcoat: 0.76,
    clearcoatRoughness: 0.16
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xdab048,
    roughness: 0.26,
    metalness: 0.68,
    clearcoat: 0.4
  });

  const treeAssembly = new THREE.Group();
  treeStageGroup.add(treeAssembly);
  const tierParts = [];

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.44, 24),
    new THREE.MeshStandardMaterial({ color: 0x3f271a, roughness: 0.75 })
  );
  trunk.position.y = 0.22;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeAssembly.add(trunk);

  for (const tier of TIERS) {
    const geom = buildTierGeometry(tier.rBottom, tier.rTop, tier.h);
    const mesh = new THREE.Mesh(geom, treeMat);
    mesh.position.y = tier.y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    treeAssembly.add(mesh);
    tierParts.push({ mesh, targetY: tier.y, delay: tierParts.length * 0.18 });
  }

  const topperHost = new THREE.Group();
  topperHost.position.y = 2.74;
  treeAssembly.add(topperHost);

  const lightsHost = new THREE.Group();
  treeAssembly.add(lightsHost);

  const ornamentsHost = new THREE.Group();
  treeAssembly.add(ornamentsHost);
  // Snow is a separate additive layer so it never replaces ornaments, candy canes, or garlands.
  const snowHost = new THREE.Group();
  treeAssembly.add(snowHost);

  const giftsHost = new THREE.Group();
  treeStageGroup.add(giftsHost);

  const lightBulbs = [];
  let spiralLightString = null;
  let spiralLightMaterial = null;
  const animatedDrops = [];
  let introState = null;
  let introPlayed = false;
  let introSkipButton = null;
  const giftGroups = new Map();
  const builtStyle = { topper: undefined, lights: undefined, ornaments: undefined };
  const baubleGlintMats = [];
  const giftHitboxes = [];
  let hoveredGiftGroup = null;
  let currentMode = 'tree';
  let viewportOffsetY = 0;
  let currentTreeStyle = {
    glaze: 'ivory',
    topper: 'none',
    lights: 'off',
    ornaments: 'none',
    snow: false,
    candy: false,
    lightPattern: 'mixed'
  };

  function rebuildTopper(topperKey) {
    topperHost.clear();
    if (!topperKey || topperKey === 'none') return;
    topperHost.add(buildTopperMesh(topperKey, goldMat));
    const sparklePositions = [];
    for (let i = 0; i < 34; i += 1) {
      const angle = i * 2.399;
      const radius = 0.16 + (i % 4) * 0.045;
      sparklePositions.push(Math.cos(angle) * radius, 0.20 + (i % 7) * 0.065, Math.sin(angle) * radius);
    }
    const sparkleGeometry = new THREE.BufferGeometry();
    sparkleGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sparklePositions, 3));
    const sparkleMaterial = new THREE.PointsMaterial({ color: 0xffe58a, size: 0.065, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const sparkles = new THREE.Points(sparkleGeometry, sparkleMaterial);
    sparkles.userData.isTopperSparkle = true;
    topperHost.add(sparkles);
  }

  let haloTexture = null;
  function getHaloTexture() {
    if (haloTexture) return haloTexture;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    haloTexture = new THREE.CanvasTexture(c);
    return haloTexture;
  }

  // Outer silhouette of the stacked tiers at height y: the widest tier surface there.
  function treeRadiusAt(y) {
    let r = 0;
    for (const t of TIERS) {
      if (y >= t.y && y <= t.y + t.h) {
        r = Math.max(r, THREE.MathUtils.lerp(t.rBottom, t.rTop, (y - t.y) / t.h));
      }
    }
    return r;
  }

  function rebuildLights(lightsKey, lightPattern = 'mixed') {
    for (const bulb of lightBulbs) {
      bulb.material.dispose();
      bulb.userData.halo?.material.dispose();
    }
    lightsHost.clear();
    spiralLightString = null;
    spiralLightMaterial = null;
    lightBulbs.length = 0;
    if (lightsKey === 'off') return;

    // The strand follows the real outside of the tiers (not a straight cone), so every bulb
    // sits ON the visible surface instead of disappearing behind a tier's overhanging lip.
    const samples = 520;
    const turns = 5.6;
    const yMin = 0.5;
    const yMax = 2.5;
    const raw = [];
    for (let i = 0; i <= samples; i += 1) {
      const y = yMin + (i / samples) * (yMax - yMin);
      raw.push(Math.max(0.18, treeRadiusAt(y) || 0.18));
    }
    // Smooth the steps between tiers so the wire glides over each ledge.
    const radii = raw.map((_, i) => {
      let sum = 0; let n = 0;
      for (let k = -9; k <= 9; k += 1) {
        const v = raw[i + k];
        if (v !== undefined) { sum += v; n += 1; }
      }
      return Math.max(sum / n, raw[i] * 0.97);
    });
    const curvePoints = [];
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      const y = yMin + t * (yMax - yMin);
      const r = radii[i] + 0.11;
      const angle = t * turns * Math.PI * 2;
      curvePoints.push(new THREE.Vector3(Math.cos(angle) * r, y + 0.03, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(curvePoints);
    const wireGeom = new THREE.TubeGeometry(curve, 700, 0.011, 6, false);
    // Visible black insulated cable carries the bulbs around the tree.
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0x090909, emissive: 0x000000, emissiveIntensity: 0,
      roughness: 0.82, metalness: 0.02
    });
    const lightString = new THREE.Mesh(wireGeom, wireMat);
    lightString.userData.isLightString = true;
    spiralLightString = lightString;
    spiralLightMaterial = wireMat;
    lightsHost.add(lightString);

    const palette = LIGHT_PALETTES[lightsKey] || LIGHT_PALETTES.warm;
    const bulbCount = 150;
    const bulbGeomSmall = new THREE.SphereGeometry(0.034, 14, 12);
    const bulbGeomBig = new THREE.SphereGeometry(0.046, 14, 12);
    const modePattern = { twinkle: 1, fade: 0, chase: 2, steady: 3 }[lightPattern];
    for (let i = 0; i < bulbCount; i += 1) {
      const t = (i + 0.4) / bulbCount;
      const pt = curve.getPointAt(t);
      const col = palette[i % palette.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 5,
        roughness: 0.12, metalness: 0.06
      });
      const bulb = new THREE.Mesh(i % 5 === 0 ? bulbGeomBig : bulbGeomSmall, mat);
      bulb.position.copy(pt);
      bulb.userData.phase = i * 2.399 + (i % 7) * 0.83;
      bulb.userData.pattern = modePattern ?? (i % 3); // mixed: fade / flicker / chase together
      bulb.userData.index = i / (bulbCount - 1);
      // Soft additive glow so the bulbs read as lit from far away and on small screens.
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: getHaloTexture(), color: col, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.scale.setScalar(0.26);
      bulb.add(halo);
      bulb.userData.halo = halo;
      lightsHost.add(bulb);
      lightBulbs.push(bulb);
    }
  }

  function normalizeBaubleKey(key) {
    if (key === 'glass' || key === 'vintage' || key === 'ceramic') return key;
    if (!key || key === 'none' || key === 'minimal' || key === 'candy' || key === 'snow') return 'none';
    return 'glass'; // legacy 'festive-*', 'classic', 'gold', 'berry'
  }

  // Baubles, candy canes and snow are three independent layers.
  function rebuildOrnaments(rawKey, wantSnow, wantCandy) {
    const ornamentsKey = normalizeBaubleKey(rawKey);
    disposeGeometries(ornamentsHost);
    disposeGeometries(snowHost);
    ornamentsHost.clear();
    snowHost.clear();
    baubleGlintMats.length = 0;

    if (ornamentsKey !== 'none') {
    const palette = ORNAMENT_PALETTES.classic;
    const isVintage = ornamentsKey === 'vintage';
    const isGlass = ornamentsKey === 'glass';
    const ballGeom = new THREE.SphereGeometry(0.082, 22, 18);
    const coneGeom = new THREE.ConeGeometry(0.082, 0.19, 18, 1);
    const capGeom = new THREE.CylinderGeometry(0.022, 0.024, 0.035, 10);

    // One shared sparkle geometry; four shared materials that twinkle out of phase.
    const glintGeo = new THREE.BufferGeometry();
    const glintPoints = [];
    for (let g = 0; g < 9; g += 1) {
      const a = g * 2.399;
      glintPoints.push(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.025);
    }
    glintGeo.setAttribute('position', new THREE.Float32BufferAttribute(glintPoints, 3));
    for (let m = 0; m < 4; m += 1) {
      const mat = new THREE.PointsMaterial({
        color: 0xfff3b0, size: 0.035, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      mat.userData.phase = m * 1.7;
      baubleGlintMats.push(mat);
    }

    const baubleMats = palette.map((color) => new THREE.MeshPhysicalMaterial({
      color,
      roughness: ornamentsKey === 'ceramic' ? 0.88 : (isGlass ? 0.035 : 0.24),
      metalness: ornamentsKey === 'ceramic' ? 0.02 : (isGlass ? 0.28 : 0.16),
      clearcoat: ornamentsKey === 'ceramic' ? 0.0 : 1.0,
      clearcoatRoughness: isGlass ? 0.025 : 0.12,
      reflectivity: isGlass ? 1 : 0.55
    }));
    const stripeMats = [
      new THREE.MeshStandardMaterial({ color: 0x9e202b, roughness: 0.42 }),
      new THREE.MeshStandardMaterial({ color: 0xffe9c2, roughness: 0.42 })
    ];

    // Every tier is now fully dressed: 64 baubles in varied sizes and hanging heights.
    const spots = [
      { tier: 0, count: 16 },
      { tier: 1, count: 13 },
      { tier: 2, count: 11 },
      { tier: 3, count: 9 },
      { tier: 4, count: 7 },
      { tier: 5, count: 5 },
      { tier: 6, count: 3 }
    ];

    let idx = 0;
    for (const s of spots) {
      const tInfo = TIERS[s.tier];
      for (let k = 0; k < s.count; k += 1) {
        const jitter = ((idx * 7919) % 100) / 100 - 0.5;
        const angle = (k / s.count) * Math.PI * 2 + s.tier * 0.62 + jitter * 0.12;
        const drop = (k % 2) * 0.045 + (k % 3 === 0 ? 0.02 : 0);
        const sizeScale = [1, 0.86, 1.14, 0.94][idx % 4];
        const useCone = isVintage && idx % 2 === 0;
        const y = tInfo.y + 0.09;
        const baubleRadius = tInfo.rBottom * 1.075 * 1.035;
        const bx = Math.cos(angle) * baubleRadius;
        const bz = Math.sin(angle) * baubleRadius;
        const by = y - (isVintage ? 0.105 : 0.125) - drop;
        const capLocalY = (isVintage ? 0.088 : 0.066) * sizeScale;
        const capTopLocalY = (isVintage ? 0.105 : 0.082) * sizeScale;

        // Each bauble is its own little group centred on the bauble, so it pops in place.
        const unit = new THREE.Group();
        unit.position.set(bx, by, bz);

        const bauble = new THREE.Mesh(useCone ? coneGeom : ballGeom, baubleMats[idx % baubleMats.length]);
        bauble.scale.setScalar(sizeScale);
        if (useCone) bauble.rotation.z = Math.PI;
        bauble.castShadow = true;

        const cap = new THREE.Mesh(capGeom, goldMat);
        cap.position.y = capLocalY;

        // Loose gold loop from the branch to the cap, expressed in the unit's local space.
        const branchRadius = tInfo.rBottom * 0.82;
        const local = (wx, wy, wz) => new THREE.Vector3(wx - bx, wy - by, wz - bz);
        const hangerCurve = new THREE.CatmullRomCurve3([
          local(Math.cos(angle) * branchRadius, y + 0.105, Math.sin(angle) * branchRadius),
          local(Math.cos(angle) * (branchRadius + 0.075), y + 0.075, Math.sin(angle) * (branchRadius + 0.075)),
          local(Math.cos(angle) * (branchRadius + 0.13), y - 0.005 - drop * 0.4, Math.sin(angle) * (branchRadius + 0.13)),
          new THREE.Vector3(0, capTopLocalY + 0.045, 0),
          new THREE.Vector3(0, capTopLocalY, 0)
        ]);
        const hanger = new THREE.Mesh(new THREE.TubeGeometry(hangerCurve, 10, 0.0038, 5, false), goldMat);

        const glints = new THREE.Points(glintGeo, baubleGlintMats[idx % baubleGlintMats.length]);
        glints.scale.setScalar(sizeScale);

        unit.add(bauble, cap, hanger, glints);
        if (isVintage) {
          for (let b = 0; b < 3; b += 1) {
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 6, 20), stripeMats[idx % 2]);
            band.position.y = (b - 1) * 0.045 * sizeScale;
            band.rotation.x = Math.PI / 2;
            band.scale.setScalar(sizeScale);
            unit.add(band);
          }
        }
        ornamentsHost.add(unit);
        idx += 1;
      }
    }

    }

    if (wantCandy) {
    // Glossy J-shaped candy canes with alternating diagonal red-and-white bands.
    const canePath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.15, 0),
      new THREE.Vector3(0, 0.30, 0), new THREE.Vector3(0.015, 0.38, 0),
      new THREE.Vector3(0.075, 0.425, 0), new THREE.Vector3(0.145, 0.405, 0),
      new THREE.Vector3(0.18, 0.345, 0), new THREE.Vector3(0.17, 0.29, 0)
    ]);
    const canePositions = [0, 1, 2, 3, 4, 5].map((tier) => {
      const t = TIERS[tier];
      const a = tier * 1.72 + 0.38;
      return { x: Math.cos(a) * t.rBottom * 0.80, y: t.y + 0.025, z: Math.sin(a) * t.rBottom * 0.80, a };
    });
    const redMat = new THREE.MeshPhysicalMaterial({ color: 0xe3132d, roughness: 0.12, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 });
    const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.04, clearcoat: 1, clearcoatRoughness: 0.06 });
    const frames = canePath.computeFrenetFrames(180, false);
    const helixPoints = [];
    for (let i = 0; i <= 180; i += 1) {
      const t = i / 180;
      const center = canePath.getPointAt(t);
      const angle = t * Math.PI * 2 * 8;
      const radial = frames.normals[i].clone().multiplyScalar(Math.cos(angle))
        .add(frames.binormals[i].clone().multiplyScalar(Math.sin(angle)));
      helixPoints.push(center.add(radial.multiplyScalar(0.040)));
    }
    const redStripeCurve = new THREE.CatmullRomCurve3(helixPoints);
    const whiteBodyGeo = new THREE.TubeGeometry(canePath, 180, 0.039, 14, false);
    const redStripeGeo = new THREE.TubeGeometry(redStripeCurve, 240, 0.010, 8, false);
    for (const pos of canePositions) {
      const cane = new THREE.Group();
      const whiteBody = new THREE.Mesh(whiteBodyGeo, whiteMat);
      const redStripe = new THREE.Mesh(redStripeGeo, redMat);
      whiteBody.castShadow = true;
      redStripe.castShadow = true;
      cane.add(whiteBody, redStripe);
      cane.position.set(pos.x, pos.y, pos.z);
      cane.rotation.y = -pos.a;
      ornamentsHost.add(cane);
    }

    }

    if (wantSnow) {
      // Light snow: a thin mantle + small rolled rim + a few drips per tier, visible from every angle.
      const snowMat = new THREE.MeshStandardMaterial(SNOW_MATERIAL_SETTINGS);
      TIERS.forEach((tier, tierIndex) => snowHost.add(buildTierSnow(tier, tierIndex, snowMat)));
    }
  }

  function finishIntro(skipped = false) {
    introState = null;
    if (skipped) {
      // The tree is done early, so gifts that were waiting for it should start dropping now.
      for (const drop of animatedDrops) {
        drop.delay = Math.max(0, drop.delay - (drop.introWait || 0));
        drop.introWait = 0;
        drop.elapsed = 0;
      }
    }
    trunk.scale.set(1, 1, 1);
    for (const part of tierParts) {
      part.mesh.position.y = part.targetY;
      part.mesh.scale.y = 1;
    }
    topperHost.scale.set(1, 1, 1);
    ornamentsHost.scale.set(1, 1, 1);
    for (const child of ornamentsHost.children) {
      if (child.userData.introBaseScale) child.scale.copy(child.userData.introBaseScale);
      child.visible = true;
    }
    for (const child of snowHost.children) {
      if (child.userData.introBaseScale) child.scale.copy(child.userData.introBaseScale);
      if (child.userData.introBaseY !== undefined) child.position.y = child.userData.introBaseY;
      child.visible = true;
    }
    for (const bulb of lightBulbs) bulb.visible = true;
    if (spiralLightString) spiralLightString.visible = true;
    if (introSkipButton) {
      introSkipButton.remove();
      introSkipButton = null;
    }
  }

  function playIntro() {
    // If an intro is already running, settle it first so scales are restored before we reset.
    if (introState) finishIntro(true);
    if (introSkipButton) introSkipButton.remove();
    introPlayed = true;
    introState = null;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      finishIntro();
      return;
    }

    trunk.scale.set(1, 0.001, 1);
    for (const part of tierParts) {
      part.mesh.position.y = part.targetY - 0.72;
      part.mesh.scale.y = 0.001;
    }
    topperHost.scale.set(0.001, 0.001, 0.001);
    for (const child of ornamentsHost.children) {
      child.userData.introBaseScale = child.scale.clone();
      child.scale.setScalar(0.001);
      child.visible = false;
    }
    for (const child of snowHost.children) {
      child.userData.introBaseScale = child.scale.clone();
      child.userData.introBaseY = child.position.y;
      child.scale.setScalar(0.001);
      child.visible = false;
    }
    for (const bulb of lightBulbs) bulb.visible = false;
    if (spiralLightString) spiralLightString.visible = false;

    introState = { elapsed: 0, duration: 10.2 };
    introSkipButton = document.createElement('button');
    introSkipButton.type = 'button';
    introSkipButton.className = 'genna-intro-skip';
    introSkipButton.textContent = 'Skip animation';
    introSkipButton.setAttribute('aria-label', 'Skip tree assembly animation');
    introSkipButton.addEventListener('click', () => finishIntro(true), { once: true });
    container.appendChild(introSkipButton);
  }

  function easeOutCubic(value) {
    return 1 - Math.pow(1 - THREE.MathUtils.clamp(value, 0, 1), 3);
  }

  function updateIntro(delta) {
    if (!introState) return;
    introState.elapsed += delta;
    const time = introState.elapsed;

    const trunkProgress = easeOutCubic(time / 0.26);
    trunk.scale.y = Math.max(0.001, trunkProgress);

    for (const part of tierParts) {
      const progress = easeOutCubic((time - 0.24 - part.delay) / 0.36);
      part.mesh.scale.y = Math.max(0.001, progress);
      part.mesh.position.y = part.targetY - 0.72 * (1 - progress);
    }

    // First wind the light strand visibly from the base to the top; then place the topper.
    const lightsProgress = THREE.MathUtils.clamp((time - 2.75) / 3.55, 0, 1);
    const litCount = Math.floor(lightsProgress * lightBulbs.length);
    if (spiralLightString) spiralLightString.visible = lightsProgress > 0.015;
    lightBulbs.forEach((bulb, index) => { bulb.visible = index < litCount; });

    const topperProgress = easeOutCubic((time - 6.48) / 0.72);
    topperHost.scale.setScalar(Math.max(0.001, topperProgress));

    // After the topper lands, baubles appear one by one (all finished within ~2s),
    // then the snow settles tier by tier from the bottom up.
    const ornamentStart = 7.35;
    const ornamentCount = Math.max(1, ornamentsHost.children.length);
    const ornamentStep = Math.min(0.02, 1.9 / ornamentCount);
    const ornamentDuration = 0.15;
    ornamentsHost.children.forEach((child, index) => {
      const progress = easeOutCubic((time - ornamentStart - index * ornamentStep) / ornamentDuration);
      if (progress > 0) child.visible = true;
      const base = child.userData.introBaseScale;
      if (base) child.scale.copy(base).multiplyScalar(Math.max(0.001, progress));
    });
    snowHost.children.forEach((child) => {
      const order = child.userData.snowTier ?? 0;
      const progress = easeOutCubic((time - 7.7 - order * 0.28) / 0.55);
      if (progress > 0) child.visible = true;
      const base = child.userData.introBaseScale;
      if (base) {
        child.scale.set(
          base.x * (0.85 + 0.15 * progress),
          base.y * Math.max(0.001, progress),
          base.z * (0.85 + 0.15 * progress)
        );
      }
      if (child.userData.introBaseY !== undefined) {
        child.position.y = child.userData.introBaseY + (1 - progress) * 0.35;
      }
    });

    if (time >= introState.duration) finishIntro(false);
  }

  function setTreeStyle(style) {
    currentTreeStyle = { ...currentTreeStyle, ...style };
    treeMat.color.set(GLAZE_COLORS[currentTreeStyle.glaze] || GLAZE_COLORS.ivory);
    // Only rebuild the parts that actually changed. Placing a gift re-renders the tree with an
    // identical style, and rebuilding here is what used to make the whole tree flash and re-assemble.
    if (builtStyle.topper !== currentTreeStyle.topper) {
      rebuildTopper(currentTreeStyle.topper);
      builtStyle.topper = currentTreeStyle.topper;
    }
    if (builtStyle.lights !== `${currentTreeStyle.lights}|${currentTreeStyle.lightPattern || 'mixed'}`) {
      rebuildLights(currentTreeStyle.lights, currentTreeStyle.lightPattern || 'mixed');
      builtStyle.lights = `${currentTreeStyle.lights}|${currentTreeStyle.lightPattern || 'mixed'}`;
    }
    const decorKey = `${currentTreeStyle.ornaments}|${currentTreeStyle.snow ? 1 : 0}|${currentTreeStyle.candy ? 1 : 0}`;
    if (builtStyle.ornaments !== decorKey) {
      rebuildOrnaments(currentTreeStyle.ornaments, Boolean(currentTreeStyle.snow), Boolean(currentTreeStyle.candy));
      builtStyle.ornaments = decorKey;
    }
  }

  function giftSignature(gift) {
    return [gift.boxShape, gift.boxColor, gift.pattern, gift.ribbonColor].join('|');
  }

  // Diff-based: gifts that are already under the tree stay put. Only gifts that are new
  // (or visually changed) are built, and only the gift you just placed drops in.
  function setGifts(gifts, { animateNewestId = null } = {}) {
    const incoming = gifts || [];
    const firstFill = giftGroups.size === 0;

    for (const [id, entry] of [...giftGroups]) {
      const gift = incoming.find((g) => g.id === id);
      if (!gift || entry.signature !== giftSignature(gift)) {
        giftsHost.remove(entry.group);
        disposeGeometries(entry.group);
        giftGroups.delete(id);
      }
    }
    for (let i = animatedDrops.length - 1; i >= 0; i -= 1) {
      if (!giftsHost.children.includes(animatedDrops[i].group)) animatedDrops.splice(i, 1);
    }

    // If the tree is still assembling, let the gifts wait until it is finished.
    const introWait = introState ? Math.max(0, introState.duration - introState.elapsed) : 0;
    let dropOrder = 0;

    incoming.forEach((gift, index) => {
      const pos = getGiftPlacement(gift.slotIndex ?? index);
      const existing = giftGroups.get(gift.id);
      if (existing) {
        existing.group.userData.gift = gift;
        existing.group.position.x = pos.x;
        existing.group.position.z = pos.z;
        existing.group.rotation.y = pos.rotY;
        return;
      }

      const boxGroup = buildGiftBoxMesh(gift);
      boxGroup.position.set(pos.x, 0, pos.z);
      boxGroup.rotation.y = pos.rotY;
      boxGroup.userData = { gift, baseY: 0 };

      const shouldDrop = animateNewestId ? gift.id === animateNewestId : firstFill;
      if (shouldDrop) {
        boxGroup.position.y = 2.25;
        boxGroup.visible = false;
        animatedDrops.push({
          group: boxGroup,
          elapsed: 0,
          delay: animateNewestId ? 0 : dropOrder * 0.16 + introWait,
          introWait: animateNewestId ? 0 : introWait,
          duration: 0.48,
          startY: 2.25,
          targetY: 0
        });
        dropOrder += 1;
      }

      giftsHost.add(boxGroup);
      giftGroups.set(gift.id, { group: boxGroup, signature: giftSignature(gift) });
    });

    giftHitboxes.length = 0;
    for (const group of giftsHost.children) {
      group.traverse((child) => {
        if (child.isMesh) {
          child.userData.giftGroup = group;
          giftHitboxes.push(child);
        }
      });
    }
    if (hoveredGiftGroup && !giftsHost.children.includes(hoveredGiftGroup)) hoveredGiftGroup = null;
  }

  function setGiftPreview(giftConfig) {
    giftStudioGroup.clear();
    const previewMesh = buildGiftBoxMesh(giftConfig);
    previewMesh.scale.setScalar(1.75);
    previewMesh.position.set(0, 0.72, 0);
    giftStudioGroup.add(previewMesh);
  }

  function setMode(mode) {
    // Re-entering the mode we are already in must not reset the camera or restart auto-rotate.
    if (mode === currentMode) return;
    currentMode = mode;
    if (mode === 'giftPreview') {
      // Keep the recipient's tree visible as the gift-customization backdrop.
      // Shift it slightly left and back so the live gift preview has its own space.
      treeStageGroup.visible = true;
      treeStageGroup.position.set(-0.72, 0, -0.42);
      treeStageGroup.scale.setScalar(0.78);
      giftStudioGroup.visible = true;
      giftStudioGroup.position.set(0.95, 0, 0.72);
      controls.target.set(0.05, 1.12, 0.05);
      camera.position.set(0.05, 2.15, 5.9);
      controls.enableRotate = false;
      controls.autoRotate = false;
      controls.update();
    } else {
      treeStageGroup.visible = true;
      treeStageGroup.position.set(0, 0, 0);
      treeStageGroup.scale.setScalar(1);
      giftStudioGroup.visible = false;
      giftStudioGroup.position.set(0, 0, 0);
      controls.target.set(0, 1.38, 0);
      camera.position.set(0, 2.35, 6.45);
      controls.enableRotate = true;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 1.75;
      controls.update();
    }
  }

  function applyViewOffset() {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    if (viewportOffsetY === 0) {
      camera.clearViewOffset();
    } else {
      camera.setViewOffset(w, h, 0, viewportOffsetY, w, h);
    }
    camera.updateProjectionMatrix();
  }

  function setViewportOffset(offsetY) {
    viewportOffsetY = Number(offsetY) || 0;
    applyViewOffset();
  }

  // Reframe the tree into the upper, unobstructed part of the viewport while
  // the customization sheet is open. The larger pull-back and lower look-at
  // point are intentional: a small zoom change alone still leaves the lower
  // tiers hidden behind the sheet on desktop-sized viewports.
  function setSheetView(active) {
    if (currentMode === 'giftPreview') return;
    if (active) {
      controls.target.set(0, 0.82, 0);
      camera.position.set(0, 2.55, 10.6);
    } else {
      controls.target.set(0, 1.38, 0);
      camera.position.set(0, 2.35, 6.45);
    }
    controls.update();
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPos = null;

  function updatePointer(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY };
    controls.autoRotate = false;
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (currentMode !== 'tree' || giftHitboxes.length === 0) return;
    updatePointer(e.clientX, e.clientY);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(giftHitboxes, false);
    const nextGroup = hits.length > 0 ? hits[0].object.userData.giftGroup : null;
    hoveredGiftGroup = nextGroup;
    renderer.domElement.style.cursor = nextGroup ? 'pointer' : 'grab';
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downPos || currentMode !== 'tree') return;
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (dist > 7) return;

    updatePointer(e.clientX, e.clientY);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(giftHitboxes, false);
    if (hits.length > 0) {
      const hitGroup = hits[0].object.userData.giftGroup;
      if (hitGroup?.userData?.gift && typeof onGiftSelect === 'function') {
        onGiftSelect(hitGroup.userData.gift);
      }
    }
  });

  function handleResize() {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    applyViewOffset();
    renderer.setSize(w, h);
  }

  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  setTreeStyle(currentTreeStyle);

  let rafId = null;
  const clock = new THREE.Clock();

  function animate() {
    rafId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    updateIntro(delta);

    if (currentMode === 'giftPreview' && giftStudioGroup.children.length) {
      giftStudioGroup.rotation.y += delta * 0.48;
    }

    const goldenTwinkle = 3.4 + 2.8 * (0.5 + 0.5 * Math.sin(elapsed * 15.5));
    if (spiralLightMaterial) spiralLightMaterial.emissiveIntensity = 0.0;
    for (const sparkle of topperHost.children) {
      if (sparkle.userData.isTopperSparkle) sparkle.material.opacity = 0.48 + 0.5 * (0.5 + 0.5 * Math.sin(elapsed * 15.8));
      if (sparkle.material?.emissiveIntensity !== undefined) sparkle.material.emissiveIntensity = 2.2 + 1.5 * (0.5 + 0.5 * Math.sin(elapsed * 14.2));
    }
    for (const glintMat of baubleGlintMats) {
      glintMat.opacity = 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(elapsed * 13.5 + glintMat.userData.phase));
    }
    snowfall.update(delta, elapsed);
    for (const bulb of lightBulbs) {
      const phase = bulb.userData.phase;
      const pattern = bulb.userData.pattern;
      let level;
      if (pattern === 0) {
        // Slow, smooth fade up and down.
        level = 1.0 + 5.0 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + phase));
      } else if (pattern === 1) {
        // Twinkle: pseudo-random on/off with staggered intervals.
        const tick = Math.floor((elapsed + phase * 0.37) * (2.6 + (bulb.userData.index % 4) * 0.85));
        const noise = Math.abs(Math.sin(tick * 127.1 + phase * 311.7));
        level = noise > 0.34 ? 6.5 : 0.3;
      } else if (pattern === 2) {
        // Chase: three bright bands run up the tree together.
        const wave = (elapsed * 0.4 + bulb.userData.index * 3) % 1;
        const distance = Math.min(Math.abs(wave - 0.5), 1 - Math.abs(wave - 0.5));
        level = 1.0 + Math.max(0, 1 - distance * 4.5) * 6;
      } else {
        level = 5.2; // steady glow
      }
      bulb.material.emissiveIntensity = level;
      if (bulb.userData.halo) bulb.userData.halo.material.opacity = Math.min(1, level / 6.5) * 0.9;
    }

    for (const child of giftsHost.children) {
      const isDrop = animatedDrops.some((d) => d.group === child);
      if (isDrop) continue;
      const targetY = child === hoveredGiftGroup ? 0.12 : 0;
      child.position.y += (targetY - child.position.y) * 0.18;
    }

    for (let i = animatedDrops.length - 1; i >= 0; i -= 1) {
      const d = animatedDrops[i];
      d.elapsed += delta;
      const t = THREE.MathUtils.clamp((d.elapsed - d.delay) / d.duration, 0, 1);
      if (t <= 0) continue;
      d.group.visible = true;
      // Fast gravity-like fall followed by a restrained, quick settling bounce.
      const fall = 1 - Math.pow(1 - t, 3);
      const bounce = t > 0.82 ? Math.sin(((t - 0.82) / 0.18) * Math.PI) * 0.055 : 0;
      d.group.position.y = d.startY * (1 - fall) + d.targetY + bounce;
      if (t >= 1) {
        d.group.position.y = d.targetY;
        animatedDrops.splice(i, 1);
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }

  animate();

  return {
    setTreeStyle,
    setGifts,
    playIntro,
    setGiftPreview,
    setMode,
    setViewportOffset,
    setSheetView,
    setAutoRotate: (enabled) => {
      controls.autoRotate = Boolean(enabled);
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      introSkipButton?.remove();
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
