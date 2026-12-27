import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";

const DUNGEON_PATH = "/assets/kaykit/dungeon/";

const ASSETS = [
  "floor_tile_large.gltf.glb",
  "wall_arched.gltf.glb",
  "wall_archedwindow_open.gltf.glb",
  "wall_doorway.glb",
  "wall_doorway_sides.gltf.glb",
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
  hallGroup.name = "KuilEmpatZona";
  scene.add(hallGroup);

  // 1. Poly Haven HDRI environment (zero backgroundBlurriness for 60 FPS!)
  const rgbeLoader = new RGBELoader();
  try {
    const hdrTex = await rgbeLoader.loadAsync("/assets/polyhaven/kloppenheim_06_puresky_1k.hdr");
    hdrTex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromEquirectangular(hdrTex);
    scene.environment = envRT.texture;
    scene.background = hdrTex;
    scene.backgroundIntensity = 0.58;
    pmrem.dispose();
  } catch {
    scene.background = new THREE.Color(0x1f1c2d);
  }

  scene.fog = new THREE.FogExp2(0x211d2e, 0.0125);

  // 2. High-Performance Lighting Rig (1 shadow-casting directional sun + hemisphere + 2 accent lights)
  const hemi = new THREE.HemisphereLight(0xffdfb0, 0x2d2a42, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffcf8b, 2.4);
  sun.position.set(-14, 24, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === "high" ? 1024 : 512, quality === "high" ? 1024 : 512);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 64;
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const rimLight = new THREE.DirectionalLight(0x7ca6e8, 0.6);
  rimLight.position.set(16, 12, -18);
  scene.add(rimLight);

  // 3. Load KayKit Dungeon Remastered modular assets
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
    if (typeof scale === "number") obj.scale.setScalar(scale);
    else obj.scale.set(scale[0], scale[1], scale[2]);
    enableShadows(obj, cast, receive);
    hallGroup.add(obj);
    return obj;
  };

  // =========================================================================
  // ZONA 1: HALAMAN GERBANG KUIL (z = +10 .. +28, y = 0)
  // =========================================================================
  for (let gx = -10; gx <= 10; gx += 4) {
    for (let gz = 12; gz <= 26; gz += 4) {
      place("floor_tile_large.gltf.glb", gx, 0, gz, 0, 1, false, true);
    }
  }
  // Low open courtyard colonnade walls on West/East (x = ±12, z = 12..26)
  for (let gz = 12; gz <= 24; gz += 4) {
    place("barrier.gltf.glb", -12, 0, gz, Math.PI / 2, 1, true, true);
    place("barrier.gltf.glb", 12, 0, gz, -Math.PI / 2, 1, true, true);
  }
  for (const gz of [14, 22]) {
    place("pillar_decorated.gltf.glb", -11.5, 0, gz, Math.PI / 2, 0.9, true, true);
    place("pillar_decorated.gltf.glb", 11.5, 0, gz, -Math.PI / 2, 0.9, true, true);
  }
  // South entrance balustrade (low so camera looking North from +Z is completely clear!)
  for (const gx of [-10, -6, -2, 2, 6, 10]) {
    place("barrier.gltf.glb", gx, 0, 27.6, 0, 1, false, true);
  }

  // Dividing Facade Wall between Zona 1 Courtyard & Zona 2 Hall at z = +10.1
  // Auto-cutaway group when party enters Zona 2 so it never blocks the shared camera!
  const southDivideGroup = new THREE.Group();
  hallGroup.add(southDivideGroup);
  const placeIn = (grp, file, x, y, z, rotY = 0, scale = 1, cast = true, receive = true) => {
    const obj = place(file, x, y, z, rotY, scale, cast, receive);
    if (obj) grp.add(obj);
    return obj;
  };
  placeIn(southDivideGroup, "wall_doorway_sides.gltf.glb", 0, 0, 10.1, 0, 1.15, true, true);
  for (const gx of [-10, -6, 6, 10]) {
    placeIn(southDivideGroup, "wall_archedwindow_open.gltf.glb", gx, 0, 10.1, 0, 1, true, true);
  }
  placeIn(southDivideGroup, "banner_patternA_yellow.gltf.glb", -3.4, 2.5, 10.7, 0, 1.0, false, false);
  placeIn(southDivideGroup, "banner_patternA_blue.gltf.glb", 3.4, 2.5, 10.7, 0, 1.0, false, false);

  // Sliding Courtyard Iron Gate at z = +10.1
  const courtyardGate = placeIn(southDivideGroup, "wall_gated.gltf.glb", 0, 0, 10.1, 0, [1.28, 1, 0.8], true, true);

  // =========================================================================
  // ZONA 2: AULA PILAR & ANJUNGAN CAHAYA (z = +10 .. -14, y = 0 .. 4)
  // =========================================================================
  for (let gx = -10; gx <= 10; gx += 4) {
    for (let gz = -8; gz <= 8; gz += 4) {
      place("floor_tile_large.gltf.glb", gx, 0, gz, 0, 1, false, true);
    }
  }

  // Elevated North Balcony (y = 4.0)
  for (let gx = -10; gx <= 10; gx += 4) {
    place("floor_tile_large.gltf.glb", gx, 4.0, -8, 0, 1, true, true);
    place("floor_tile_large.gltf.glb", gx, 4.0, -12, 0, 1, true, true);
  }
  for (const gx of [-10, -6, 6, 10]) {
    place("wall_arched.gltf.glb", gx, 0, -6.0, 0, 1, true, true);
    place("barrier.gltf.glb", gx, 4.0, -6.0, 0, 1, true, true);
  }
  place("wall_cracked.gltf.glb", -3.4, 0, -6.0, 0, [0.55, 1, 1], true, true);
  place("wall_cracked.gltf.glb", 3.4, 0, -6.0, 0, [0.55, 1, 1], true, true);
  for (const gx of [-8, -4, 4, 8]) {
    place("barrier_column.gltf.glb", gx, 4.0, -6.0, 0, 1, true, true);
  }

  // Central Staircase (y = 0 -> 4.0)
  place("stairs_walled.gltf.glb", 0, 0, -6.0, 0, 1, true, true);

  // Giant Nave Pillars
  for (const [px, pz] of [
    [-6, 2],
    [6, 2],
    [-6, -3],
    [6, -3],
  ]) {
    place("pillar_decorated.gltf.glb", px, 0, pz, 0, 1, true, true);
    place("pillar_decorated.gltf.glb", px, 4, pz, 0, 1, true, true);
  }
  place("pillar_decorated.gltf.glb", -8, 4, -10, 0, 1, true, true);
  place("pillar_decorated.gltf.glb", 8, 4, -10, 0, 1, true, true);

  // North Balcony Wall & Swinging Doorway into Zona 3 Chasm (auto-cutaway when party enters Zona 3!)
  const northDivideGroup = new THREE.Group();
  hallGroup.add(northDivideGroup);
  const northDoorway = placeIn(northDivideGroup, "wall_doorway.glb", 0, 4, -14, 0, 1.15, true, true);
  let northDoorLeaf = null;
  northDoorway?.traverse((c) => {
    if (c.name === "wall_doorway_door") northDoorLeaf = c;
  });
  placeIn(northDivideGroup, "wall_archedwindow_open.gltf.glb", -4.3, 4, -14, 0, 1, true, true);
  placeIn(northDivideGroup, "wall_archedwindow_open.gltf.glb", 4.3, 4, -14, 0, 1, true, true);
  placeIn(northDivideGroup, "wall_arched.gltf.glb", -8.3, 4, -14, 0, 1, true, true);
  placeIn(northDivideGroup, "wall_arched.gltf.glb", 8.3, 4, -14, 0, 1, true, true);

  placeIn(northDivideGroup, "banner_patternA_yellow.gltf.glb", -2.8, 5.2, -13.35, 0, 1.1, false, false);
  placeIn(northDivideGroup, "banner_patternA_blue.gltf.glb", 2.8, 5.2, -13.35, 0, 1.1, false, false);

  // West & East Hall Walls
  for (let gz = -12; gz <= 8; gz += 4) {
    const wLow = gz === 0 ? "wall_archedwindow_open.gltf.glb" : "wall_arched.gltf.glb";
    place(wLow, -12, 0, gz, Math.PI / 2, 1, true, true);
    place("wall_archedwindow_open.gltf.glb", -12, 4, gz, Math.PI / 2, 1, true, true);

    const eLow = gz === 0 ? "wall_gated.gltf.glb" : "wall_arched.gltf.glb";
    place(eLow, 12, 0, gz, -Math.PI / 2, 1, true, true);
    place("wall_archedwindow_open.gltf.glb", 12, 4, gz, -Math.PI / 2, 1, true, true);
  }

  // Props
  place("chest_gold.glb", -9.5, 4.0, -9.2, Math.PI * 0.22, 1.0, true, true);
  place("crates_stacked.gltf.glb", -10.2, 0, 7.6, 0.3, 1.0, true, true);
  place("rubble_half.gltf.glb", -9.8, 0, -4.6, -0.7, 0.95, true, true);

  // Distant Backdrop Spires
  for (const [dx, dy, dz, sc] of [
    [-18, -2, -28, 2.2],
    [18, -2, -28, 2.2],
    [-26, -3, -12, 2.0],
    [26, -3, -12, 2.0],
    [-24, -3, 16, 1.9],
    [24, -3, 16, 1.9],
  ]) {
    place("column.gltf.glb", dx, dy, dz, 0, [sc, sc * 2.4, sc], false, false);
  }

  // Emissive Torches (zero heavy multi-PointLight lag -> steady 60 FPS!)
  const torchPositions = [
    { pos: [-3.3, 1.8, 10.6], rotY: 0, mounted: false },
    { pos: [3.3, 1.8, 10.6], rotY: 0, mounted: false },
    { pos: [-5.1, 2.7, 2.0], rotY: Math.PI / 2, mounted: true },
    { pos: [5.1, 2.7, 2.0], rotY: -Math.PI / 2, mounted: true },
    { pos: [-5.1, 2.7, -3.0], rotY: Math.PI / 2, mounted: true },
    { pos: [5.1, 2.7, -3.0], rotY: -Math.PI / 2, mounted: true },
    { pos: [-2.6, 4.5, -6.0], rotY: 0, mounted: false },
    { pos: [2.6, 4.5, -6.0], rotY: 0, mounted: false },
  ];

  const flameMeshes = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  const flameGeo = new THREE.ConeGeometry(0.12, 0.3, 6);

  torchPositions.forEach((t, idx) => {
    const file = t.mounted ? "torch_mounted.gltf.glb" : "torch_lit.gltf.glb";
    place(file, t.pos[0], t.pos[1], t.pos[2], t.rotY, 1.15, false, false);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(t.pos[0], t.pos[1] + (t.mounted ? 0.42 : 0.65), t.pos[2]);
    hallGroup.add(flame);
    flameMeshes.push({ mesh: flame, phase: idx * 1.37 });
  });

  // Just 2 warm fill PointLights for the whole interior -> 60 FPS!
  const warmFillHall = new THREE.PointLight(0xff9e44, 7.5, 22, 1.5);
  warmFillHall.position.set(0, 4.5, 0);
  hallGroup.add(warmFillHall);

  const warmFillBalcony = new THREE.PointLight(0xffb35c, 6.0, 18, 1.5);
  warmFillBalcony.position.set(0, 6.5, -11);
  hallGroup.add(warmFillBalcony);

  // Subtle Floating Golden Dust Motes (90 lightweight points)
  const particleCount = 90;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 22;
    pPos[i * 3 + 1] = 0.6 + Math.random() * 7.5;
    pPos[i * 3 + 2] = -36 + Math.random() * 62;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xffd27d,
    size: 0.11,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  hallGroup.add(particles);

  let doorOpenTarget = 0;
  let courtyardGateYTarget = 0;

  function setQuality(mode) {
    const isHigh = mode === "high";
    sun.shadow.mapSize.set(isHigh ? 1024 : 512, isHigh ? 1024 : 512);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    warmFillBalcony.visible = isHigh;
  }

  function setShadowMode(active) {
    if (active) {
      scene.fog.color.setHex(0x0b162c);
      scene.fog.density = 0.015;
      sun.color.setHex(0x60a5fa);
      sun.intensity = 1.4;
      hemi.color.setHex(0x7dd3fc);
      hemi.groundColor.setHex(0x1e1b4b);
      pMat.color.setHex(0x67e8f9);
      scene.backgroundIntensity = 0.26;
    } else {
      scene.fog.color.setHex(0x211d2e);
      scene.fog.density = 0.0125;
      sun.color.setHex(0xffcf8b);
      sun.intensity = 2.4;
      hemi.color.setHex(0xffdfb0);
      hemi.groundColor.setHex(0x2d2a42);
      pMat.color.setHex(0xffd27d);
      scene.backgroundIntensity = 0.58;
    }
  }

  function setNorthGateOpen(isOpen) {
    doorOpenTarget = isOpen ? -Math.PI * 0.62 : 0;
  }

  function setCourtyardGateOpen(isOpen) {
    courtyardGateYTarget = isOpen ? -4.3 : 0;
  }

  function trackFocusZ(focusZ) {
    // Keep directional shadow frustum centered on active party zone!
    sun.position.set(-14, 24, focusZ + 14);
    sun.target.position.set(0, 1, focusZ);
    sun.target.updateMatrixWorld();
    // Auto-cutaway dividing walls behind the party so the shared camera never stares at a wall's back!
    southDivideGroup.visible = focusZ > 8.8;
    northDivideGroup.visible = focusZ > -14.2;
  }

  function update(dt, elapsed) {
    if (northDoorLeaf) {
      northDoorLeaf.rotation.y += (doorOpenTarget - northDoorLeaf.rotation.y) * Math.min(1, dt * 5);
    }
    if (courtyardGate) {
      courtyardGate.position.y +=
        (courtyardGateYTarget - courtyardGate.position.y) * Math.min(1, dt * 5.5);
    }
    for (const fm of flameMeshes) {
      fm.mesh.scale.y = 0.88 + Math.sin(elapsed * 11 + fm.phase) * 0.16;
    }
  }

  setQuality(quality);

  return {
    hallGroup,
    update,
    setQuality,
    setShadowMode,
    setNorthGateOpen,
    setCourtyardGateOpen,
    trackFocusZ,
  };
}
