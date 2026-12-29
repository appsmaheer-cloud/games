import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { InstancedAreaBuilder, loadDungeonAsset } from "/scene/InstancedBuilder.js";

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
  hallGroup.name = "KuilPerArea";
  scene.add(hallGroup);

  // 1. Poly Haven HDRI environment + Bright Golden-Hour Sky (Prince of Persia / JRPG bright vibe!)
  scene.background = new THREE.Color(0xcce0f5);
  scene.fog = new THREE.FogExp2(0xd4e4f4, 0.0055);

  const rgbeLoader = new RGBELoader();
  const loadHdriPromise = rgbeLoader
    .loadAsync("/assets/polyhaven/kloppenheim_06_puresky_1k.hdr")
    .then((hdrTex) => {
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromEquirectangular(hdrTex);
      scene.environment = envRT.texture;
      scene.background = hdrTex;
      scene.backgroundIntensity = 0.96;
      pmrem.dispose();
    })
    .catch(() => {});

  // 2. Crisp Sunlit Sandstone Temple Lighting Rig + Soft Rim Light
  const hemi = new THREE.HemisphereLight(0xfff7e6, 0x8a7968, 1.38);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe4ad, 2.85);
  sun.position.set(-14, 24, 14);
  sun.castShadow = quality === "high";
  sun.shadow.mapSize.set(2048, 2048);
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

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.78);
  rimLight.position.set(16, 13, -18);
  scene.add(rimLight);

  // Per-Area Containers (Streaming & Culling!)
  const area1Group = new THREE.Group();
  area1Group.name = "Area1_Halaman";
  const southDivideGroup = new THREE.Group();
  southDivideGroup.name = "Area1_SouthDivide";
  area1Group.add(southDivideGroup);

  const area2Group = new THREE.Group();
  area2Group.name = "Area2_AulaPilar";
  const northDivideGroup = new THREE.Group();
  northDivideGroup.name = "Area2_NorthDivide";
  area2Group.add(northDivideGroup);

  const backdropGroup = new THREE.Group();
  backdropGroup.name = "BackdropSpires";

  hallGroup.add(area1Group, area2Group, backdropGroup);

  const loadedAreas = new Set();
  const loadingAreas = new Map();
  let totalInstancedMeshes = 0;

  let courtyardGate = null;
  let northDoorLeaf = null;
  let warmFillHall = null;
  let warmFillBalcony = null;
  const flameInstances = []; // { inst, indices: [{ idx, pos, baseScale, phase }] }

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  const flameGeo = new THREE.ConeGeometry(0.12, 0.3, 6);

  function addInstancedFlames(group, torchList) {
    if (!torchList.length) return;
    const inst = new THREE.InstancedMesh(flameGeo, flameMat, torchList.length);
    const dummy = new THREE.Object3D();
    const entries = [];
    torchList.forEach((t, idx) => {
      const fy = t.pos[1] + (t.mounted ? 0.42 : 0.65);
      dummy.position.set(t.pos[0], fy, t.pos[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      entries.push({ idx, x: t.pos[0], y: fy, z: t.pos[2], phase: idx * 1.37 });
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    totalInstancedMeshes += 1;
    flameInstances.push({ inst, entries, group });
  }

  // =========================================================================
  // AREA 1 LOADER: HALAMAN GERBANG KUIL (z = +10 .. +28, y = 0) — Immediate Boot!
  // =========================================================================
  async function loadArea1() {
    if (loadedAreas.has(1)) return;
    const b = new InstancedAreaBuilder(area1Group, "A1");
    for (let gx = -10; gx <= 10; gx += 4) {
      for (let gz = 12; gz <= 26; gz += 4) {
        b.add("floor_tile_large.gltf.glb", gx, 0, gz, 0, 1, false, true);
      }
    }
    for (let gz = 12; gz <= 24; gz += 4) {
      b.add("barrier.gltf.glb", -12, 0, gz, Math.PI / 2, 1, true, true);
      b.add("barrier.gltf.glb", 12, 0, gz, -Math.PI / 2, 1, true, true);
    }
    for (const gz of [14, 22]) {
      b.add("pillar_decorated.gltf.glb", -11.5, 0, gz, Math.PI / 2, 0.9, true, true);
      b.add("pillar_decorated.gltf.glb", 11.5, 0, gz, -Math.PI / 2, 0.9, true, true);
    }
    for (const gx of [-10, -6, -2, 2, 6, 10]) {
      b.add("barrier.gltf.glb", gx, 0, 27.6, 0, 1, false, true);
    }
    // Enriched ancient courtyard details: wooden barrels, stacked crates, stone rubble & side torches!
    b.add("barrel_large.gltf.glb", 9.6, 0, 14.4, 0.4, 1.05, true, true);
    b.add("crates_stacked.gltf.glb", -9.6, 0, 14.5, -0.25, 1.05, true, true);
    b.add("rubble_half.gltf.glb", -10.3, 0, 23.6, 0.6, 0.9, false, true);
    b.add("rubble_half.gltf.glb", 10.3, 0, 23.4, -0.8, 0.9, false, true);
    b.add("chest_gold.glb", 10.1, 0, 11.8, -Math.PI * 0.25, 0.95, true, true);

    // Subtle mossy ground accent patches along ancient courtyard edges (1 lightweight InstancedMesh!)
    const mossSpots = [
      [-10.6, 12.2, 1.4],
      [10.5, 12.4, 1.3],
      [-10.8, 18.2, 1.2],
      [10.8, 18.5, 1.3],
      [-9.2, 25.8, 1.1],
      [9.4, 25.6, 1.2],
    ];
    const mossInst = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.95, 10).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x5c7c47, roughness: 0.92, metalness: 0.0 }),
      mossSpots.length
    );
    const md = new THREE.Object3D();
    mossSpots.forEach(([mx, mz, ms], i) => {
      md.position.set(mx, 0.018, mz);
      md.scale.set(ms, 1, ms * 0.8);
      md.rotation.set(0, i * 1.1, 0);
      md.updateMatrix();
      mossInst.setMatrixAt(i, md.matrix);
    });
    mossInst.instanceMatrix.needsUpdate = true;
    mossInst.receiveShadow = true;
    area1Group.add(mossInst);
    totalInstancedMeshes += 1;

    // Dividing Facade Wall between Area 1 & Area 2 at z = +10.1 (auto-cutaway)
    const bd = new InstancedAreaBuilder(southDivideGroup, "A1Div");
    bd.add("wall_doorway_sides.gltf.glb", 0, 0, 10.1, 0, 1.15, true, true);
    for (const gx of [-10, -6, 6, 10]) {
      bd.add("wall_archedwindow_open.gltf.glb", gx, 0, 10.1, 0, 1, true, true);
    }
    bd.add("banner_patternA_yellow.gltf.glb", -3.4, 2.5, 10.7, 0, 1.0, false, false);
    bd.add("banner_patternA_blue.gltf.glb", 3.4, 2.5, 10.7, 0, 1.0, false, false);
    const a1Torches = [
      { pos: [-3.3, 1.8, 10.6], rotY: 0, mounted: false },
      { pos: [3.3, 1.8, 10.6], rotY: 0, mounted: false },
    ];
    for (const t of a1Torches) {
      bd.add("torch_lit.gltf.glb", t.pos[0], t.pos[1], t.pos[2], t.rotY, 1.15, false, false);
    }

    // Distant Backdrop Spires (single InstancedMesh!)
    const bBg = new InstancedAreaBuilder(backdropGroup, "BgSpires");
    for (const [dx, dy, dz, sc] of [
      [-18, -2, -28, 2.2],
      [18, -2, -28, 2.2],
      [-26, -3, -12, 2.0],
      [26, -3, -12, 2.0],
      [-24, -3, 16, 1.9],
      [24, -3, 16, 1.9],
    ]) {
      bBg.add("column.gltf.glb", dx, dy, dz, 0, [sc, sc * 2.4, sc], false, false);
    }

    const [c1, c2, c3, gateProto] = await Promise.all([
      b.flush(),
      bd.flush(),
      bBg.flush(),
      loadDungeonAsset("wall_gated.gltf.glb"),
    ]);
    totalInstancedMeshes += c1 + c2 + c3;
    addInstancedFlames(southDivideGroup, a1Torches);

    // Dynamic sliding courtyard gate (needs animation, so single clone)
    courtyardGate = gateProto.clone(true);
    courtyardGate.position.set(0, courtyardGateYTarget, 10.1);
    courtyardGate.scale.set(1.28, 1, 0.8);
    enableShadows(courtyardGate, true, true);
    southDivideGroup.add(courtyardGate);

    loadedAreas.add(1);
  }

  // =========================================================================
  // AREA 2 LOADER: AULA PILAR & ANJUNGAN CAHAYA (z = +10 .. -14, y = 0..4)
  // Lazy-loaded per area!
  // =========================================================================
  async function loadArea2() {
    if (loadedAreas.has(2)) return;
    if (loadingAreas.has(2)) return loadingAreas.get(2);

    const job = (async () => {
      const b = new InstancedAreaBuilder(area2Group, "A2");

      for (let gx = -10; gx <= 10; gx += 4) {
        for (let gz = -8; gz <= 8; gz += 4) {
          b.add("floor_tile_large.gltf.glb", gx, 0, gz, 0, 1, false, true);
        }
        b.add("floor_tile_large.gltf.glb", gx, 4.0, -8, 0, 1, true, true);
        b.add("floor_tile_large.gltf.glb", gx, 4.0, -12, 0, 1, true, true);
      }

      for (const gx of [-10, -6, 6, 10]) {
        b.add("wall_arched.gltf.glb", gx, 0, -6.0, 0, 1, true, true);
        b.add("barrier.gltf.glb", gx, 4.0, -6.0, 0, 1, true, true);
      }
      b.add("wall_cracked.gltf.glb", -3.4, 0, -6.0, 0, [0.55, 1, 1], true, true);
      b.add("wall_cracked.gltf.glb", 3.4, 0, -6.0, 0, [0.55, 1, 1], true, true);
      for (const gx of [-8, -4, 4, 8]) {
        b.add("barrier_column.gltf.glb", gx, 4.0, -6.0, 0, 1, true, true);
      }
      b.add("stairs_walled.gltf.glb", 0, 0, -6.0, 0, 1, true, true);

      for (const [px, pz] of [
        [-6, 2],
        [6, 2],
        [-6, -3],
        [6, -3],
      ]) {
        b.add("pillar_decorated.gltf.glb", px, 0, pz, 0, 1, true, true);
        b.add("pillar_decorated.gltf.glb", px, 4, pz, 0, 1, true, true);
      }
      b.add("pillar_decorated.gltf.glb", -8, 4, -10, 0, 1, true, true);
      b.add("pillar_decorated.gltf.glb", 8, 4, -10, 0, 1, true, true);

      for (let gz = -12; gz <= 8; gz += 4) {
        const wLow = gz === 0 ? "wall_archedwindow_open.gltf.glb" : "wall_arched.gltf.glb";
        b.add(wLow, -12, 0, gz, Math.PI / 2, 1, true, true);
        b.add("wall_archedwindow_open.gltf.glb", -12, 4, gz, Math.PI / 2, 1, true, true);

        const eLow = gz === 0 ? "wall_gated.gltf.glb" : "wall_arched.gltf.glb";
        b.add(eLow, 12, 0, gz, -Math.PI / 2, 1, true, true);
        b.add("wall_archedwindow_open.gltf.glb", 12, 4, gz, -Math.PI / 2, 1, true, true);
      }

      b.add("chest_gold.glb", -9.5, 4.0, -9.2, Math.PI * 0.22, 1.0, true, true);
      b.add("crates_stacked.gltf.glb", -10.2, 0, 7.6, 0.3, 1.0, true, true);
      b.add("rubble_half.gltf.glb", -9.8, 0, -4.6, -0.7, 0.95, true, true);

      const a2Torches = [
        { pos: [-5.1, 2.7, 2.0], rotY: Math.PI / 2, mounted: true },
        { pos: [5.1, 2.7, 2.0], rotY: -Math.PI / 2, mounted: true },
        { pos: [-5.1, 2.7, -3.0], rotY: Math.PI / 2, mounted: true },
        { pos: [5.1, 2.7, -3.0], rotY: -Math.PI / 2, mounted: true },
        { pos: [-2.6, 4.5, -6.0], rotY: 0, mounted: false },
        { pos: [2.6, 4.5, -6.0], rotY: 0, mounted: false },
      ];
      for (const t of a2Torches) {
        b.add(
          t.mounted ? "torch_mounted.gltf.glb" : "torch_lit.gltf.glb",
          t.pos[0],
          t.pos[1],
          t.pos[2],
          t.rotY,
          1.15,
          false,
          false
        );
      }

      // North Balcony Dividing Wall (auto-cutaway into Area 3 Chasm)
      const bn = new InstancedAreaBuilder(northDivideGroup, "A2Div");
      bn.add("wall_archedwindow_open.gltf.glb", -4.3, 4, -14, 0, 1, true, true);
      bn.add("wall_archedwindow_open.gltf.glb", 4.3, 4, -14, 0, 1, true, true);
      bn.add("wall_arched.gltf.glb", -8.3, 4, -14, 0, 1, true, true);
      bn.add("wall_arched.gltf.glb", 8.3, 4, -14, 0, 1, true, true);
      bn.add("banner_patternA_yellow.gltf.glb", -2.8, 5.2, -13.35, 0, 1.1, false, false);
      bn.add("banner_patternA_blue.gltf.glb", 2.8, 5.2, -13.35, 0, 1.1, false, false);

      const [c1, c2, doorProto] = await Promise.all([
        b.flush(),
        bn.flush(),
        loadDungeonAsset("wall_doorway.glb"),
      ]);
      totalInstancedMeshes += c1 + c2;
      addInstancedFlames(area2Group, a2Torches);

      const northDoorway = doorProto.clone(true);
      northDoorway.position.set(0, 4, -14);
      northDoorway.scale.setScalar(1.15);
      enableShadows(northDoorway, true, true);
      northDoorway.traverse((c) => {
        if (c.name === "wall_doorway_door") northDoorLeaf = c;
      });
      northDivideGroup.add(northDoorway);

      warmFillHall = new THREE.PointLight(0xff9e44, 7.2, 22, 1.5);
      warmFillHall.position.set(0, 4.5, 0);
      area2Group.add(warmFillHall);

      warmFillBalcony = new THREE.PointLight(0xffb35c, 5.8, 18, 1.5);
      warmFillBalcony.position.set(0, 6.5, -11);
      warmFillBalcony.visible = currentQuality === "high";
      area2Group.add(warmFillBalcony);

      loadedAreas.add(2);
    })();

    loadingAreas.set(2, job);
    await job;
    loadingAreas.delete(2);
  }

  // Subtle Floating Golden Dust Motes (auto-scaled in low mode)
  const particleCount = 72;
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
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  hallGroup.add(particles);

  let doorOpenTarget = 0;
  let courtyardGateYTarget = 0;
  let currentQuality = quality;
  const dummyFlame = new THREE.Object3D();

  // Boot loads Area 1 immediately (fast startup!), Area 2 streams on demand!
  await Promise.all([loadArea1(), loadHdriPromise]);

  function ensureAreaLoaded(areaId) {
    if (areaId === 1) return loadArea1();
    if (areaId === 2) return loadArea2();
    return Promise.resolve();
  }

  function setQuality(mode) {
    currentQuality = mode;
    const isHigh = mode === "high";
    renderer.shadowMap.enabled = isHigh;
    sun.castShadow = isHigh;
    if (isHigh) {
      sun.shadow.mapSize.set(2048, 2048);
    }
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    particles.visible = isHigh;
    if (warmFillBalcony) warmFillBalcony.visible = isHigh;
  }

  function setShadowMode(active) {
    if (active) {
      scene.fog.color.setHex(0x132347);
      scene.fog.density = 0.012;
      sun.color.setHex(0x60a5fa);
      sun.intensity = 1.55;
      hemi.color.setHex(0x93c5fd);
      hemi.groundColor.setHex(0x1e1b4b);
      pMat.color.setHex(0x67e8f9);
      scene.backgroundIntensity = 0.34;
    } else {
      scene.fog.color.setHex(0xd4e4f4);
      scene.fog.density = 0.0055;
      sun.color.setHex(0xffe4ad);
      sun.intensity = 2.85;
      hemi.color.setHex(0xfff7e6);
      hemi.groundColor.setHex(0x8a7968);
      pMat.color.setHex(0xffd27d);
      scene.backgroundIntensity = 0.96;
    }
  }

  function setNorthGateOpen(isOpen) {
    doorOpenTarget = isOpen ? -Math.PI * 0.62 : 0;
  }

  function setCourtyardGateOpen(isOpen) {
    courtyardGateYTarget = isOpen ? -4.3 : 0;
  }

  function trackFocusZ(focusZ) {
    sun.position.set(-14, 24, focusZ + 14);
    sun.target.position.set(0, 1, focusZ);
    sun.target.updateMatrixWorld();

    // Per-Area Streaming & Distance Culling!
    if (focusZ < 19.5 && !loadedAreas.has(2)) {
      loadArea2();
    }
    area1Group.visible = focusZ > -18.0;
    area2Group.visible = focusZ < 24.5 && focusZ > -31.0;

    southDivideGroup.visible = focusZ > 8.8;
    northDivideGroup.visible = focusZ > -14.2;
  }

  let flameTick = 0;
  function update(dt, elapsed) {
    if (northDoorLeaf) {
      northDoorLeaf.rotation.y += (doorOpenTarget - northDoorLeaf.rotation.y) * Math.min(1, dt * 5);
    }
    if (courtyardGate) {
      courtyardGate.position.y +=
        (courtyardGateYTarget - courtyardGate.position.y) * Math.min(1, dt * 5.5);
    }
    flameTick++;
    if (currentQuality === "high" || flameTick % 3 === 0) {
      for (const batch of flameInstances) {
        if (!batch.group.visible) continue;
        for (const e of batch.entries) {
          dummyFlame.position.set(e.x, e.y, e.z);
          dummyFlame.rotation.set(0, 0, 0);
          dummyFlame.scale.set(1, 0.88 + Math.sin(elapsed * 11 + e.phase) * 0.16, 1);
          dummyFlame.updateMatrix();
          batch.inst.setMatrixAt(e.idx, dummyFlame.matrix);
        }
        batch.inst.instanceMatrix.needsUpdate = true;
      }
    }
  }

  function getPerfInfo() {
    const visible = [];
    if (area1Group.visible && loadedAreas.has(1)) visible.push(1);
    if (area2Group.visible && loadedAreas.has(2)) visible.push(2);
    return {
      loadedAreas: Array.from(loadedAreas),
      visibleAreas: visible,
      instancedMeshes: totalInstancedMeshes,
    };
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
    ensureAreaLoaded,
    getPerfInfo,
  };
}
