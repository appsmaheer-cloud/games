import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";

const DUNGEON_PATH = "/assets/kaykit/dungeon/";

const ASSETS = [
  "floor_tile_large.gltf.glb",
  "floor_tile_small_decorated.gltf.glb",
  "floor_foundation_allsides.gltf.glb",
  "wall_arched.gltf.glb",
  "wall_archedwindow_open.gltf.glb",
  "wall_doorway.glb",
  "wall_gated.gltf.glb",
  "wall_cracked.gltf.glb",
  "pillar_decorated.gltf.glb",
  "column.gltf.glb",
  "stairs_walled.gltf.glb",
  "barrier.gltf.glb",
  "barrier_column.gltf.glb",
  "torch_lit.gltf.glb",
  "torch_mounted.gltf.glb",
  "banner_patternA_blue.gltf.glb",
  "banner_patternA_yellow.gltf.glb",
  "chest_gold.glb",
  "rubble_half.gltf.glb",
  "crates_stacked.gltf.glb",
  "barrel_large.gltf.glb",
  "candle_triple.gltf.glb",
];

function enableShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m.roughness !== undefined) {
            m.roughness = Math.min(0.92, Math.max(0.45, m.roughness));
          }
          m.envMapIntensity = 0.85;
        }
      }
    }
  });
}

export async function buildTempleHall(scene, renderer, quality = "high") {
  const hallGroup = new THREE.Group();
  hallGroup.name = "AulaGerbangCahaya";
  scene.add(hallGroup);

  // 1. Poly Haven HDRI environment lighting
  const rgbeLoader = new RGBELoader();
  try {
    const hdrTex = await rgbeLoader.loadAsync("/assets/polyhaven/kloppenheim_06_puresky_1k.hdr");
    hdrTex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromEquirectangular(hdrTex);
    scene.environment = envRT.texture;
    scene.background = hdrTex;
    scene.backgroundBlurriness = 0.18;
    scene.backgroundIntensity = 0.62;
    pmrem.dispose();
  } catch (err) {
    console.warn("HDRI fallback:", err);
    scene.background = new THREE.Color(0x1f1c2d);
  }

  // Atmospheric twilight-gold mist
  scene.fog = new THREE.FogExp2(0x211d2e, 0.0155);

  // 2. Main Lighting Rig
  const hemi = new THREE.HemisphereLight(0xffdfb0, 0x2d2a42, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffcf8b, 2.35);
  sun.position.set(-14, 22, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === "high" ? 2048 : 1024, quality === "high" ? 2048 : 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 58;
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // Cool rim fill from the Shadow-world / sky side
  const rimLight = new THREE.DirectionalLight(0x7ca6e8, 0.65);
  rimLight.position.set(16, 12, -18);
  scene.add(rimLight);

  // 3. Load KayKit Dungeon Remastered modular assets in parallel
  const loader = new GLTFLoader();
  const lib = new Map();
  await Promise.all(
    ASSETS.map(async (file) => {
      const gltf = await loader.loadAsync(DUNGEON_PATH + file);
      lib.set(file, gltf.scene);
    })
  );

  const place = (file, x, y, z, rotY = 0, scale = 1, cast = true, receive = true) => {
    const proto = lib.get(file);
    if (!proto) return null;
    const obj = proto.clone(true);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    if (typeof scale === "number") {
      obj.scale.setScalar(scale);
    } else {
      obj.scale.set(scale[0], scale[1], scale[2]);
    }
    enableShadows(obj, cast, receive);
    hallGroup.add(obj);
    return obj;
  };

  // --- MAIN FLOOR (y = 0): 6 x 5 grid (x: -10..10, z: -8..8) ---
  for (let gx = -10; gx <= 10; gx += 4) {
    for (let gz = -8; gz <= 8; gz += 4) {
      place("floor_tile_large.gltf.glb", gx, 0, gz, 0, 1, false, true);
    }
  }

  // --- ELEVATED NORTH BALCONY (y = 4.0): 6 x 2 grid (z = -8, -12) ---
  for (let gx = -10; gx <= 10; gx += 4) {
    place("floor_tile_large.gltf.glb", gx, 4.0, -8, 0, 1, true, true);
    place("floor_tile_large.gltf.glb", gx, 4.0, -12, 0, 1, true, true);
  }

  // Under-balcony stone facade walls flanking the central staircase
  for (const gx of [-10, -6, 6, 10]) {
    place("wall_arched.gltf.glb", gx, 0, -6.0, 0, 1, true, true);
  }
  place("wall_cracked.gltf.glb", -3.4, 0, -6.0, 0, [0.55, 1, 1], true, true);
  place("wall_cracked.gltf.glb", 3.4, 0, -6.0, 0, [0.55, 1, 1], true, true);

  // Balcony railings along z = -6.0 (leaving central x = -2.5..2.5 open for stairs)
  for (const gx of [-10, -6, 6, 10]) {
    place("barrier.gltf.glb", gx, 4.0, -6.0, 0, 1, true, true);
  }
  for (const gx of [-8, -4, 4, 8]) {
    place("barrier_column.gltf.glb", gx, 4.0, -6.0, 0, 1, true, true);
  }

  // --- GRAND CENTRAL STAIRCASE (y = 0 -> 4.0, z = -2 -> -6) ---
  // In KayKit stairs_walled.gltf.glb, steps span z=0..4; placed at z=-6 with rotY=0 rises from z=-2 (y=0) to z=-6 (y=4)
  place("stairs_walled.gltf.glb", 0, 0, -6.0, 0, 1, true, true);

  // --- GIANT DOUBLE-HEIGHT NAVE PILLARS (y = 0..8) ---
  const navePillars = [
    [-6, 2],
    [6, 2],
    [-6, -3],
    [6, -3],
  ];
  for (const [px, pz] of navePillars) {
    place("pillar_decorated.gltf.glb", px, 0, pz, 0, 1, true, true);
    place("pillar_decorated.gltf.glb", px, 4, pz, 0, 1, true, true);
  }
  // Upper balcony pillars
  place("pillar_decorated.gltf.glb", -8, 4, -10, 0, 1, true, true);
  place("pillar_decorated.gltf.glb", 8, 4, -10, 0, 1, true, true);

  // --- NORTH BALCONY BACK WALL (z = -14, y = 4..8) ---
  // Grand central doorway (Gate of the Light Crystal — door swings open in Tahap 3!)
  const northDoorway = place("wall_doorway.glb", 0, 4, -14, 0, 1.15, true, true);
  let northDoorLeaf = null;
  if (northDoorway) {
    northDoorway.traverse((c) => {
      if (c.name === "wall_doorway_door") northDoorLeaf = c;
    });
  }
  place("wall_archedwindow_open.gltf.glb", -4.3, 4, -14, 0, 1, true, true);
  place("wall_archedwindow_open.gltf.glb", 4.3, 4, -14, 0, 1, true, true);
  place("wall_arched.gltf.glb", -8.3, 4, -14, 0, 1, true, true);
  place("wall_arched.gltf.glb", 8.3, 4, -14, 0, 1, true, true);
  place("wall_arched.gltf.glb", -11.4, 4, -14, 0, [0.5, 1, 1], true, true);
  place("wall_arched.gltf.glb", 11.4, 4, -14, 0, [0.5, 1, 1], true, true);

  // Banners framing the Crystal Gate
  place("banner_patternA_yellow.gltf.glb", -2.8, 5.2, -13.35, 0, 1.1, true, false);
  place("banner_patternA_blue.gltf.glb", 2.8, 5.2, -13.35, 0, 1.1, true, false);
  place("banner_patternA_blue.gltf.glb", -6, 4.9, -2.05, 0, 1.0, true, false);
  place("banner_patternA_yellow.gltf.glb", 6, 4.9, -2.05, 0, 1.0, true, false);

  // --- WEST WALL (x = -12, double-height with open sunlit arches) ---
  for (let gz = -12; gz <= 8; gz += 4) {
    const lower = gz === 0 ? "wall_archedwindow_open.gltf.glb" : "wall_arched.gltf.glb";
    place(lower, -12, 0, gz, Math.PI / 2, 1, true, true);
    place("wall_archedwindow_open.gltf.glb", -12, 4, gz, Math.PI / 2, 1, true, true);
  }

  // --- EAST WALL (x = +12, double-height + SECRET PATH TEASER at z = 0) ---
  for (let gz = -12; gz <= 8; gz += 4) {
    const lower =
      gz === 0
        ? "wall_gated.gltf.glb"
        : gz === 4
        ? "wall_cracked.gltf.glb"
        : "wall_arched.gltf.glb";
    place(lower, 12, 0, gz, -Math.PI / 2, 1, true, true);
    place("wall_archedwindow_open.gltf.glb", 12, 4, gz, -Math.PI / 2, 1, true, true);
  }

  // Soft mysterious cyan crystal glow behind the East secret gate (Jalan Rahasia)
  const secretGlowMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x38bdf8,
    emissiveIntensity: 3.2,
    roughness: 0.2,
  });
  const secretCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), secretGlowMat);
  secretCrystal.position.set(13.1, 1.55, 0);
  hallGroup.add(secretCrystal);

  const secretLight = new THREE.PointLight(0x5eead4, 4.5, 9, 1.8);
  secretLight.position.set(11.6, 1.8, 0);
  hallGroup.add(secretLight);

  // Glowing golden Crystal Seal emblem above the North Gate (Kristal Cahaya)
  const gateCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffb347,
    emissiveIntensity: 3.6,
    roughness: 0.15,
  });
  const gateCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), gateCrystalMat);
  gateCrystal.position.set(0, 6.4, -13.2);
  hallGroup.add(gateCrystal);

  const gateLight = new THREE.PointLight(0xffc966, 6.0, 14, 1.6);
  gateLight.position.set(0, 6.2, -12.6);
  hallGroup.add(gateLight);

  // --- DECORATIVE PROPS ---
  place("chest_gold.glb", -9.5, 4.0, -9.2, Math.PI * 0.22, 1.0, true, true);
  place("crates_stacked.gltf.glb", -10.4, 0, 7.2, 0.3, 1.0, true, true);
  place("barrel_large.gltf.glb", 9.8, 0, 5.8, -0.4, 1.05, true, true);
  place("rubble_half.gltf.glb", 9.6, 0, -4.4, 1.1, 1.0, true, true);
  place("rubble_half.gltf.glb", -9.8, 0, -4.6, -0.7, 0.95, true, true);
  place("candle_triple.gltf.glb", -3.8, 4.0, -6.2, 0, 1.1, true, true);
  place("candle_triple.gltf.glb", 3.8, 4.0, -6.2, 0, 1.1, true, true);

  // --- DISTANT TEMPLE BACKDROP (beyond North windows & East/West horizon) ---
  const distantSpires = [
    [-16, -2, -26, 2.2],
    [-6, 0, -32, 2.6],
    [8, -1, -30, 2.5],
    [18, -2, -25, 2.1],
    [-26, -3, -18, 2.0],
    [26, -3, -18, 2.0],
  ];
  for (const [dx, dy, dz, sc] of distantSpires) {
    place("column.gltf.glb", dx, dy, dz, 0, [sc, sc * 2.4, sc], false, false);
    place("pillar_decorated.gltf.glb", dx, dy + sc * 5.2, dz, 0, sc * 0.85, false, false);
  }

  // --- TORCHES WITH FLICKERING LIGHTS ---
  const torchPositions = [
    { pos: [-5.1, 2.7, 2.0], rotY: Math.PI / 2, mounted: true },
    { pos: [5.1, 2.7, 2.0], rotY: -Math.PI / 2, mounted: true },
    { pos: [-5.1, 2.7, -3.0], rotY: Math.PI / 2, mounted: true },
    { pos: [5.1, 2.7, -3.0], rotY: -Math.PI / 2, mounted: true },
    { pos: [-2.6, 4.5, -6.0], rotY: 0, mounted: false },
    { pos: [2.6, 4.5, -6.0], rotY: 0, mounted: false },
  ];

  const torchLights = [];
  const flameMeshes = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const flameGeo = new THREE.ConeGeometry(0.11, 0.28, 6);

  torchPositions.forEach((t, idx) => {
    const file = t.mounted ? "torch_mounted.gltf.glb" : "torch_lit.gltf.glb";
    place(file, t.pos[0], t.pos[1], t.pos[2], t.rotY, 1.15, false, false);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(t.pos[0], t.pos[1] + (t.mounted ? 0.42 : 0.65), t.pos[2]);
    hallGroup.add(flame);
    flameMeshes.push({ mesh: flame, phase: idx * 1.37 });

    // Keep point lights lean for mobile 30fps (all 6 in high, 3 key torches in low)
    const light = new THREE.PointLight(0xff9238, 6.5, 13.5, 1.7);
    light.position.set(t.pos[0], t.pos[1] + 0.55, t.pos[2]);
    light.castShadow = false;
    hallGroup.add(light);
    torchLights.push({ light, base: 6.5, phase: idx * 1.7, important: idx < 4 });
  });

  // --- FLOATING GOLDEN DUST & EMBER PARTICLES ---
  const particleCount = 150;
  const pPos = new Float32Array(particleCount * 3);
  const pSpeed = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 22;
    pPos[i * 3 + 1] = 0.5 + Math.random() * 8.5;
    pPos[i * 3 + 2] = -12 + Math.random() * 20;
    pSpeed[i] = 0.18 + Math.random() * 0.32;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xffd27d,
    size: 0.12,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  hallGroup.add(particles);

  function setQuality(mode) {
    const isHigh = mode === "high";
    sun.shadow.mapSize.set(isHigh ? 2048 : 1024, isHigh ? 2048 : 1024);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    particles.visible = true;
    pMat.size = isHigh ? 0.12 : 0.09;
    torchLights.forEach((tl) => {
      tl.light.visible = isHigh || tl.important;
    });
  }

  let shadowMode = false;
  let doorOpenTarget = 0;

  function setShadowMode(active) {
    shadowMode = Boolean(active);
    if (shadowMode) {
      scene.fog.color.setHex(0x0b162c);
      scene.fog.density = 0.019;
      sun.color.setHex(0x60a5fa);
      sun.intensity = 1.35;
      hemi.color.setHex(0x7dd3fc);
      hemi.groundColor.setHex(0x1e1b4b);
      pMat.color.setHex(0x67e8f9);
      scene.backgroundIntensity = 0.28;
    } else {
      scene.fog.color.setHex(0x211d2e);
      scene.fog.density = 0.0155;
      sun.color.setHex(0xffcf8b);
      sun.intensity = 2.35;
      hemi.color.setHex(0xffdfb0);
      hemi.groundColor.setHex(0x2d2a42);
      pMat.color.setHex(0xffd27d);
      scene.backgroundIntensity = 0.62;
    }
  }

  function setNorthGateOpen(isOpen) {
    doorOpenTarget = isOpen ? -Math.PI * 0.62 : 0;
  }

  function update(dt, elapsed) {
    if (northDoorLeaf) {
      northDoorLeaf.rotation.y += (doorOpenTarget - northDoorLeaf.rotation.y) * Math.min(1, dt * 4.5);
    }
    // Flicker torches gently
    for (const tl of torchLights) {
      if (!tl.light.visible) continue;
      const flicker =
        Math.sin(elapsed * 7.5 + tl.phase) * 0.45 +
        Math.sin(elapsed * 13.2 + tl.phase * 2.1) * 0.25;
      tl.light.intensity = tl.base + flicker;
    }
    for (const fm of flameMeshes) {
      const s = 0.9 + Math.sin(elapsed * 11 + fm.phase) * 0.16;
      fm.mesh.scale.set(1, s, 1);
    }

    // Float crystals
    gateCrystal.rotation.y = elapsed * 0.8;
    gateCrystal.position.y = 6.4 + Math.sin(elapsed * 1.8) * 0.14;
    secretCrystal.rotation.y = -elapsed * 1.1;
    secretCrystal.position.y = 1.55 + Math.sin(elapsed * 2.2) * 0.1;

    // Rise golden motes
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      arr[i * 3 + 1] += pSpeed[i] * dt;
      arr[i * 3] += Math.sin(elapsed * 0.7 + i) * 0.003;
      if (arr[i * 3 + 1] > 9.2) {
        arr[i * 3 + 1] = 0.4;
      }
    }
    pGeo.attributes.position.needsUpdate = true;
  }

  setQuality(quality);

  return { hallGroup, update, setQuality, setShadowMode, setNorthGateOpen, lib };
}
