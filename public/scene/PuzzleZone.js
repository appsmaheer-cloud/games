import * as THREE from "three";
import { InstancedAreaBuilder, loadDungeonAsset, loadDungeonAssets } from "/scene/InstancedBuilder.js";

function makeRuneTablet(label, digitText, theme = "light") {
  const group = new THREE.Group();
  const isShadow = theme === "shadow";
  const accent = isShadow ? "#38bdf8" : theme === "crystal" ? "#fde047" : "#f59e0b";

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  const redraw = (digit) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = isShadow ? "rgba(8, 28, 52, 0.92)" : "rgba(32, 24, 18, 0.92)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(16, 16, 224, 224, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, 128, 60);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 116px Georgia, serif";
    ctx.fillText(String(digit), 128, 180);
  };

  redraw(digitText);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.65),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
  );
  group.add(board);

  return {
    group,
    setDigit(d) {
      redraw(d);
      tex.needsUpdate = true;
    },
  };
}

function clonePrepared(proto, scale = 1) {
  const obj = proto.clone(true);
  if (typeof scale === "number") obj.scale.setScalar(scale);
  else obj.scale.set(scale[0], scale[1], scale[2]);
  obj.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return obj;
}

export async function buildPuzzleZone(scene) {
  const root = new THREE.Group();
  root.name = "PuzzlePerArea";
  scene.add(root);

  // Per-Area Containers (Streaming + Culling!)
  const area1Group = new THREE.Group();
  area1Group.name = "Puzzle_Area1";
  const area2Group = new THREE.Group();
  area2Group.name = "Puzzle_Area2";
  const area3Group = new THREE.Group();
  area3Group.name = "Puzzle_Area3";
  const area4Group = new THREE.Group();
  area4Group.name = "Puzzle_Area4";
  const area5Group = new THREE.Group();
  area5Group.name = "Puzzle_Area5";
  root.add(area1Group, area2Group, area3Group, area4Group, area5Group);

  const loadedAreas = new Set();
  const loadingAreas = new Map();
  let totalInstancedMeshes = 0;

  // Dynamic references populated as each area loads
  let blockGroup = null;
  let blockPlateRing = null;
  let drumGroup = null;
  let drumModel = null;
  let drumPlateRing = null;

  let leverPivot = null;
  let leverRing = null;
  let eastGateGroup = null;
  let mirror1 = null;
  let mirror2 = null;
  let shadowMirrorGuide = null;
  let focusCrystal = null;
  let focusCrystalMat = null;
  let beamGroup = null;
  let blockedSpark = null;
  let lightTablet = null;
  let shadowTablet = null;
  let crystalTablet = null;
  let secretChestRing = null;

  let shadowBridgeGroup = null;
  let shadowTileMat = null;

  let bossDivideGroup = null;
  let bossDoorLeaf = null;
  let altarPlateL = null;
  let altarPlateR = null;
  let keypadRing = null;

  let greatCrystal = null;
  let greatCrystalMat = null;
  let greatCrystalRing = null;

  const targetBlockPos = new THREE.Vector3(-5.6, 0, 19.6);
  const targetDrumPos = new THREE.Vector3(5.6, 0, 19.6);
  let targetEastGateY = 0;
  let targetLeverRotX = -0.45;
  let targetM1Rot = 0;
  let targetM2Rot = (3 * Math.PI) / 4;
  let localInShadow = false;
  let knownShadowDigit = null;
  let lastBeamSig = "";
  let targetBossDoorRot = 0;
  let lastSyncedPz = null;

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.85,
  });

  function rebuildVolumetricBeam(points, isBlockedAtGate) {
    if (!beamGroup || !blockedSpark) return;
    while (beamGroup.children.length > 0) {
      const m = beamGroup.children.pop();
      m.geometry.dispose();
    }
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 8), beamMat);
      cyl.position.copy(a).add(b).multiplyScalar(0.5);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      beamGroup.add(cyl);
    }
    blockedSpark.visible = isBlockedAtGate;
    if (isBlockedAtGate) {
      blockedSpark.position.copy(points[points.length - 1]);
    }
  }

  // =========================================================================
  // AREA 1 LOADER: HALAMAN (Balok + Drum) — Loaded immediately at boot!
  // =========================================================================
  async function loadArea1() {
    if (loadedAreas.has(1)) return;
    await loadDungeonAssets(["box_large.gltf.glb", "barrel_large.gltf.glb", "floor_tile_small.gltf.glb"]);
    const [boxProto, barrelProto, plateProto] = await Promise.all([
      loadDungeonAsset("box_large.gltf.glb"),
      loadDungeonAsset("barrel_large.gltf.glb"),
      loadDungeonAsset("floor_tile_small.gltf.glb"),
    ]);

    blockGroup = new THREE.Group();
    const blockPivot = new THREE.Group();
    const blockMesh = clonePrepared(boxProto, 1.22);
    blockMesh.position.y = -0.82;
    blockPivot.position.y = 0.82;
    blockPivot.add(blockMesh);
    blockGroup.add(blockPivot);
    blockGroup.userData.pivot = blockPivot;

    // Top Rune Crest Sprite showing active Rune Face (☾ Bulan / ✦ Bintang / ☀ Surya / 〰 Kabut)
    const runeCanvas = document.createElement("canvas");
    runeCanvas.width = 160;
    runeCanvas.height = 160;
    const runeTex = new THREE.CanvasTexture(runeCanvas);
    runeTex.colorSpace = THREE.SRGBColorSpace;
    const runeCap = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, depthWrite: false })
    );
    runeCap.position.y = 1.69;
    blockGroup.add(runeCap);
    blockGroup.userData.runeCanvas = runeCanvas;
    blockGroup.userData.runeTex = runeTex;
    blockGroup.userData.lastFace = -1;
    blockGroup.userData.targetRollX = 0;

    blockGroup.position.copy(targetBlockPos);
    area1Group.add(blockGroup);

    const blockPlateGroup = new THREE.Group();
    blockPlateGroup.add(clonePrepared(plateProto, 1.05));
    blockPlateRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    blockPlateRing.position.y = 0.06;
    blockPlateGroup.add(blockPlateRing);
    {
      const sc = document.createElement("canvas");
      sc.width = 128;
      sc.height = 128;
      const sctx = sc.getContext("2d");
      sctx.fillStyle = "rgba(245, 158, 11, 0.28)";
      sctx.beginPath();
      sctx.arc(64, 64, 52, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = "#fef3c7";
      sctx.font = "bold 56px Segoe UI, sans-serif";
      sctx.textAlign = "center";
      sctx.textBaseline = "middle";
      sctx.fillText("☀", 64, 66);
      const stex = new THREE.CanvasTexture(sc);
      stex.colorSpace = THREE.SRGBColorSpace;
      const sigil = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.45).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false })
      );
      sigil.position.y = 0.07;
      blockPlateGroup.add(sigil);
    }
    blockPlateGroup.position.set(-5.6, 0.02, 13.6);
    area1Group.add(blockPlateGroup);

    drumGroup = new THREE.Group();
    drumModel = clonePrepared(barrelProto, 1.08);
    drumGroup.add(drumModel);
    drumGroup.position.copy(targetDrumPos);
    area1Group.add(drumGroup);

    const drumPlateGroup = new THREE.Group();
    drumPlateGroup.add(clonePrepared(plateProto, 1.05));
    drumPlateRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    drumPlateRing.position.y = 0.06;
    drumPlateGroup.add(drumPlateRing);
    {
      const dc = document.createElement("canvas");
      dc.width = 128;
      dc.height = 128;
      const dctx = dc.getContext("2d");
      dctx.fillStyle = "rgba(56, 189, 248, 0.28)";
      dctx.beginPath();
      dctx.arc(64, 64, 52, 0, Math.PI * 2);
      dctx.fill();
      dctx.fillStyle = "#e0f2fe";
      dctx.font = "bold 50px Segoe UI, sans-serif";
      dctx.textAlign = "center";
      dctx.textBaseline = "middle";
      dctx.fillText("◎", 64, 66);
      const dtex = new THREE.CanvasTexture(dc);
      dtex.colorSpace = THREE.SRGBColorSpace;
      const dsig = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.45).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: dtex, transparent: true, depthWrite: false })
      );
      dsig.position.y = 0.07;
      drumPlateGroup.add(dsig);
    }
    drumPlateGroup.position.set(5.6, 0.02, 13.6);
    area1Group.add(drumPlateGroup);

    // Langkah 6 (SIMPAN): Prasasti Cahaya 3D Save Shrine in Courtyard (x: -7.6, z: 21.8, clear of Character Select)
    const shrineGroup = new THREE.Group();
    shrineGroup.position.set(-7.6, 0.02, 21.8);
    const steleBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.85, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: 0x5c5569, roughness: 0.7, metalness: 0.15 })
    );
    steleBase.position.y = 0.12;
    steleBase.receiveShadow = true;
    shrineGroup.add(steleBase);

    const stelePillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.55, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x70687d, roughness: 0.62, metalness: 0.18 })
    );
    stelePillar.position.y = 1.0;
    stelePillar.castShadow = true;
    stelePillar.receiveShadow = true;
    shrineGroup.add(stelePillar);

    const shrineCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.3,
      })
    );
    shrineCrystal.position.y = 2.22;
    shrineGroup.add(shrineCrystal);
    shrineGroup.userData.crystal = shrineCrystal;

    const shrineRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.16, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    shrineRing.position.y = 0.06;
    shrineGroup.add(shrineRing);
    area1Group.add(shrineGroup);
    area1Group.userData.saveShrine = shrineGroup;

    // Langkah 7 (KASTIL TUA): Api Unggun Keluarga 3D (Campfire) at (7.4, 0.02, 21.8)
    const campGroup = new THREE.Group();
    campGroup.position.set(7.4, 0.02, 21.8);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
      rock.position.set(Math.cos(ang) * 0.78, 0.14, Math.sin(ang) * 0.78);
      rock.scale.set(1.1, 0.72, 1.0);
      campGroup.add(rock);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.05, 8), logMat);
      log.rotation.z = Math.PI / 2 - 0.18;
      log.rotation.y = (i / 3) * Math.PI;
      log.position.y = 0.16;
      campGroup.add(log);
    }
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.92, 7),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 })
    );
    flameOuter.position.y = 0.56;
    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.62, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
    );
    flameInner.position.y = 0.48;
    const campRing = new THREE.Mesh(
      new THREE.RingGeometry(1.12, 1.32, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    campRing.position.y = 0.05;
    campGroup.add(flameOuter, flameInner, campRing);
    campGroup.userData.flameOuter = flameOuter;
    campGroup.userData.flameInner = flameInner;
    area1Group.add(campGroup);
    area1Group.userData.campfire = campGroup;

    loadedAreas.add(1);
    if (lastSyncedPz) syncPuzzleState(lastSyncedPz);
  }

  // =========================================================================
  // AREA 2 LOADER: AULA PILAR (Tuas, Jeruji Timur, Cermin, Kristal, Relik)
  // =========================================================================
  async function loadArea2() {
    if (loadedAreas.has(2)) return;
    if (loadingAreas.has(2)) return loadingAreas.get(2);

    const job = (async () => {
      const [colProto, wallProto, gateProto, plateProto, chestProto] = await Promise.all([
        loadDungeonAsset("column.gltf.glb"),
        loadDungeonAsset("wall_arched.gltf.glb"),
        loadDungeonAsset("wall_gated.gltf.glb"),
        loadDungeonAsset("floor_tile_small.gltf.glb"),
        loadDungeonAsset("chest_gold.glb"),
      ]);

      // Static alcove walls instanced
      const b2 = new InstancedAreaBuilder(area2Group, "P2");
      b2.add("wall_arched.gltf.glb", 9.7, 0, 3.3, 0, [1.15, 1, 0.7], true, true);
      b2.add("wall_arched.gltf.glb", 9.7, 0, -2.5, 0, [1.15, 1, 0.7], true, true);
      totalInstancedMeshes += await b2.flush();

      const leverGroup = new THREE.Group();
      leverGroup.position.set(4.6, 0, 4.4);
      leverGroup.add(clonePrepared(colProto, [0.4, 0.22, 0.4]));
      leverPivot = new THREE.Group();
      leverPivot.position.set(0, 0.85, 0);
      const handleRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.15, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 })
      );
      handleRod.position.y = 0.5;
      const handleKnob = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 1.0 })
      );
      handleKnob.position.y = 1.08;
      leverPivot.add(handleRod, handleKnob);
      leverPivot.rotation.x = targetLeverRotX;
      leverGroup.add(leverPivot);

      leverRing = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.48, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      leverRing.position.y = 0.04;
      leverGroup.add(leverRing);
      area2Group.add(leverGroup);

      eastGateGroup = new THREE.Group();
      const portcullis = clonePrepared(gateProto, [1.4, 1, 0.75]);
      portcullis.rotation.y = Math.PI / 2;
      eastGateGroup.add(portcullis);
      eastGateGroup.position.set(7.4, targetEastGateY, 0.4);
      area2Group.add(eastGateGroup);

      const latchGroup = new THREE.Group();
      latchGroup.position.set(9.5, 0.03, -1.1);
      latchGroup.add(clonePrepared(plateProto, 0.9));
      const latchRing = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.98, 22).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
      );
      latchRing.position.y = 0.05;
      latchGroup.add(latchRing);
      area2Group.add(latchGroup);

      const createMirrorRig = (x, z) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.add(clonePrepared(colProto, [0.48, 0.35, 0.48]));
        const head = new THREE.Group();
        head.position.y = 1.45;
        const frame = new THREE.Mesh(
          new THREE.CylinderGeometry(0.6, 0.6, 0.12, 20),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 })
        );
        frame.rotation.x = Math.PI / 2;
        const glass = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 0.14, 20),
          new THREE.MeshStandardMaterial({
            color: 0xe0f2fe,
            emissive: 0x7dd3fc,
            emissiveIntensity: 0.6,
            metalness: 0.95,
            roughness: 0.06,
          })
        );
        glass.rotation.x = Math.PI / 2;
        head.add(frame, glass);
        g.add(head);
        area2Group.add(g);
        return { group: g, head };
      };

      mirror1 = createMirrorRig(-3.6, 1.6);
      mirror2 = createMirrorRig(9.2, 1.6);

      shadowMirrorGuide = new THREE.Group();
      shadowMirrorGuide.position.set(9.2, 0.05, 1.6);
      const guideRing = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.08, 22).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      const guideArrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.72, 4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
      );
      const targetAngle = (7 * Math.PI) / 4;
      guideArrow.position.set(Math.sin(targetAngle) * 1.3, 0.05, Math.cos(targetAngle) * 1.3);
      guideArrow.rotation.y = targetAngle;
      shadowMirrorGuide.add(guideRing, guideArrow);
      shadowMirrorGuide.visible = localInShadow;
      area2Group.add(shadowMirrorGuide);

      focusCrystalMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.15,
      });
      focusCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), focusCrystalMat);
      focusCrystal.position.set(0, 4.95, -6.1);
      area2Group.add(focusCrystal);

      beamGroup = new THREE.Group();
      blockedSpark = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      blockedSpark.visible = false;
      area2Group.add(beamGroup, blockedSpark);

      const secretChest = clonePrepared(chestProto, 1.1);
      secretChest.position.set(10.2, 0.02, -7.8);
      secretChestRing = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.1, 22).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
      );
      secretChestRing.position.set(10.2, 0.05, -7.8);
      area2Group.add(secretChest, secretChestRing);

      lightTablet = makeRuneTablet("I · CAHAYA", "4", "light");
      lightTablet.group.position.set(-9.2, 5.7, -13.35);
      lightTablet.group.visible = !localInShadow;
      area2Group.add(lightTablet.group);

      shadowTablet = makeRuneTablet("II · BAYANG", "?", "shadow");
      shadowTablet.group.position.set(9.2, 5.7, -13.35);
      shadowTablet.group.visible = localInShadow && knownShadowDigit != null;
      area2Group.add(shadowTablet.group);

      crystalTablet = makeRuneTablet("III · KRISTAL", "?", "crystal");
      crystalTablet.group.position.set(0, 6.2, -6.1);
      crystalTablet.group.scale.setScalar(0.62);
      crystalTablet.group.visible = false;
      area2Group.add(crystalTablet.group);

      loadedAreas.add(2);
      lastBeamSig = "";
      if (lastSyncedPz) syncPuzzleState(lastSyncedPz);
    })();

    loadingAreas.set(2, job);
    await job;
    loadingAreas.delete(2);
  }

  // =========================================================================
  // AREA 3 LOADER: JURANG JEMBATAN BAYANG (Single InstancedMesh!)
  // =========================================================================
  async function loadArea3() {
    if (loadedAreas.has(3)) return;
    shadowBridgeGroup = new THREE.Group();
    const bridgeTileCoords = [
      [0, -14.8],
      [0, -16.4],
      [0, -17.6],
      [-2.0, -17.6],
      [-4.0, -17.6],
      [-4.0, -19.6],
      [-4.0, -21.6],
      [-2.0, -21.6],
      [0.0, -21.6],
      [1.4, -21.6],
      [1.4, -23.4],
    ];
    shadowTileMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.86,
      roughness: 0.25,
    });
    const slabInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.15, 0.24, 2.05),
      shadowTileMat,
      bridgeTileCoords.length
    );
    const dummy = new THREE.Object3D();
    bridgeTileCoords.forEach(([bx, bz], idx) => {
      dummy.position.set(bx, 3.92, bz);
      dummy.updateMatrix();
      slabInst.setMatrixAt(idx, dummy.matrix);
    });
    slabInst.instanceMatrix.needsUpdate = true;
    slabInst.computeBoundingSphere();
    shadowBridgeGroup.add(slabInst);
    shadowBridgeGroup.visible = localInShadow;
    area3Group.add(shadowBridgeGroup);
    totalInstancedMeshes += 1;
    loadedAreas.add(3);
  }

  // =========================================================================
  // AREA 4 LOADER: PELATARAN SEGEL & PINTU BOS (InstancedMesh!)
  // =========================================================================
  async function loadArea4() {
    if (loadedAreas.has(4)) return;
    if (loadingAreas.has(4)) return loadingAreas.get(4);

    const job = (async () => {
      const b4 = new InstancedAreaBuilder(area4Group, "P4");
      for (const gx of [-6, -2, 2, 6]) {
        for (const gz of [-26.6, -30.6, -34.6, -38.6]) {
          b4.add("floor_tile_large.gltf.glb", gx, 4.0, gz, 0, 1, false, true);
        }
      }
      for (const gz of [-28, -34, -39]) {
        b4.add("pillar_decorated.gltf.glb", -7.4, 4.0, gz, 0, 1, true, true);
        b4.add("pillar_decorated.gltf.glb", 7.4, 4.0, gz, 0, 1, true, true);
      }

      bossDivideGroup = new THREE.Group();
      area4Group.add(bossDivideGroup);
      const b4Div = new InstancedAreaBuilder(bossDivideGroup, "P4Div");
      b4Div.add("wall_arched.gltf.glb", -5.4, 4.0, -39.8, 0, 1.25, true, true);
      b4Div.add("wall_arched.gltf.glb", 5.4, 4.0, -39.8, 0, 1.25, true, true);
      b4Div.add("torch_lit.gltf.glb", -3.2, 4.3, -38.6, 0, 1.2, false, false);
      b4Div.add("torch_lit.gltf.glb", 3.2, 4.3, -38.6, 0, 1.2, false, false);

      const [c1, c2, doorProto] = await Promise.all([
        b4.flush(),
        b4Div.flush(),
        loadDungeonAsset("wall_doorway.glb"),
      ]);
      totalInstancedMeshes += c1 + c2;

      const bossDoor = clonePrepared(doorProto, 1.35);
      bossDoor.position.set(0, 4.0, -39.8);
      bossDoor.traverse((c) => {
        if (c.name === "wall_doorway_door") bossDoorLeaf = c;
      });
      bossDivideGroup.add(bossDoor);

      altarPlateL = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.2, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
      );
      altarPlateL.position.set(-2.4, 4.06, -26.4);
      altarPlateR = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.2, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      altarPlateR.position.set(2.4, 4.06, -26.4);
      keypadRing = new THREE.Mesh(
        new THREE.RingGeometry(1.3, 1.55, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
      );
      keypadRing.position.set(0, 4.06, -36.2);
      area4Group.add(altarPlateL, altarPlateR, keypadRing);

      loadedAreas.add(4);
      if (lastSyncedPz) syncPuzzleState(lastSyncedPz);
    })();

    loadingAreas.set(4, job);
    await job;
    loadingAreas.delete(4);
  }

  // =========================================================================
  // AREA 5 LOADER: SINGGASANA BOS & KRISTAL CAHAYA (All InstancedMesh!)
  // =========================================================================
  async function loadArea5() {
    if (loadedAreas.has(5)) return;
    if (loadingAreas.has(5)) return loadingAreas.get(5);

    const job = (async () => {
      const b5 = new InstancedAreaBuilder(area5Group, "P5Boss");
      for (const gx of [-8, -4, 0, 4, 8]) {
        for (const gz of [-42, -46, -50, -54, -58]) {
          b5.add("floor_tile_large.gltf.glb", gx, 4.0, gz, 0, 1, false, true);
        }
        b5.add("wall_arched.gltf.glb", gx, 4.0, -60.4, 0, 1.05, true, true);
      }
      for (const gz of [-44, -51, -58]) {
        b5.add("pillar_decorated.gltf.glb", -9.6, 4.0, gz, 0, 1.25, true, true);
        b5.add("pillar_decorated.gltf.glb", 9.6, 4.0, gz, 0, 1.25, true, true);
        b5.add("torch_lit.gltf.glb", -8.2, 4.3, gz, 0, 1.25, false, false);
        b5.add("torch_lit.gltf.glb", 8.2, 4.3, gz, 0, 1.25, false, false);
      }
      b5.add("banner_patternA_yellow.gltf.glb", -3.5, 6.2, -59.7, 0, 1.35, false, false);
      b5.add("banner_patternA_blue.gltf.glb", 3.5, 6.2, -59.7, 0, 1.35, false, false);
      b5.add("column.gltf.glb", 0, 4.0, -56.8, 0, [0.95, 0.55, 0.95], true, true);

      totalInstancedMeshes += await b5.flush();

      greatCrystalMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.45,
        roughness: 0.12,
        metalness: 0.3,
      });
      greatCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), greatCrystalMat);
      greatCrystal.position.set(0, 6.4, -56.8);
      greatCrystalRing = new THREE.Mesh(
        new THREE.RingGeometry(1.8, 2.2, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
      );
      greatCrystalRing.position.set(0, 4.06, -56.8);
      area5Group.add(greatCrystal, greatCrystalRing);

      loadedAreas.add(5);
      if (lastSyncedPz) syncPuzzleState(lastSyncedPz);
    })();

    loadingAreas.set(5, job);
    await job;
    loadingAreas.delete(5);
  }

  // Boot loads Area 1 immediately; Areas 2–5 stream on demand as players approach!
  await loadArea1();

  function ensureAreaLoaded(areaId) {
    if (areaId === 1) return loadArea1();
    if (areaId === 2) return loadArea2();
    if (areaId === 3) return loadArea3();
    if (areaId === 4) return loadArea4();
    if (areaId === 5) return loadArea5();
    return Promise.resolve();
  }

  function setLocalShadowState(inShadow, shadowDigit) {
    localInShadow = Boolean(inShadow);
    if (shadowDigit != null) knownShadowDigit = shadowDigit;

    if (shadowBridgeGroup) shadowBridgeGroup.visible = localInShadow;
    if (shadowMirrorGuide) shadowMirrorGuide.visible = localInShadow;
    if (shadowTablet) {
      shadowTablet.group.visible = localInShadow && knownShadowDigit != null;
      if (knownShadowDigit != null) shadowTablet.setDigit(knownShadowDigit);
    }
    if (lightTablet) lightTablet.group.visible = !localInShadow;
  }

  function drawBlockRuneFace(faceIdx, solved) {
    if (!blockGroup?.userData?.runeCanvas) return;
    const faces = [
      { sym: "☾", lbl: "BULAN", col: "#60a5fa" },
      { sym: "✦", lbl: "BINTANG", col: "#c084fc" },
      { sym: "☀", lbl: "SURYA", col: "#f59e0b" },
      { sym: "〰", lbl: "KABUT", col: "#94a3b8" },
    ];
    const f = faces[faceIdx % 4] || faces[0];
    const c = blockGroup.userData.runeCanvas;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 160, 160);
    ctx.fillStyle = solved ? "rgba(6, 78, 59, 0.88)" : "rgba(23, 32, 51, 0.88)";
    ctx.strokeStyle = solved ? "#34d399" : f.col;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(80, 80, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = solved ? "#6ee7b7" : f.col;
    ctx.font = "bold 56px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(f.sym, 80, 66);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 18px Segoe UI, sans-serif";
    ctx.fillText(f.lbl, 80, 118);
    blockGroup.userData.runeTex.needsUpdate = true;
  }

  function syncPuzzleState(pz) {
    if (!pz) return;
    lastSyncedPz = pz;
    targetBlockPos.set(pz.blockX, 0, pz.blockZ);
    if (blockGroup) {
      const fIdx = pz.blockFace ?? 0;
      if (blockGroup.userData.lastFace !== fIdx || blockGroup.userData.lastSolved !== Boolean(pz.blockSolved)) {
        if (blockGroup.userData.lastFace !== -1 && blockGroup.userData.lastFace !== fIdx) {
          blockGroup.userData.targetRollX += Math.PI / 2;
        }
        blockGroup.userData.lastFace = fIdx;
        blockGroup.userData.lastSolved = Boolean(pz.blockSolved);
        drawBlockRuneFace(fIdx, Boolean(pz.blockSolved));
      }
    }
    targetDrumPos.set(pz.drumX, 0, pz.drumZ);

    if (blockPlateRing) blockPlateRing.material.color.setHex(pz.blockSolved ? 0x4ade80 : 0xf59e0b);
    if (drumPlateRing) drumPlateRing.material.color.setHex(pz.drumSolved ? 0x4ade80 : 0x38bdf8);
    if (leverRing) leverRing.material.color.setHex(pz.leverLatched || pz.leverHeld ? 0x4ade80 : 0x38bdf8);
    if (mirror1?.base) {
      if (!mirror1.alignRing) {
        mirror1.alignRing = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 0.96, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
        );
        mirror1.alignRing.position.y = 0.05;
        mirror1.base.add(mirror1.alignRing);
      }
      mirror1.alignRing.material.color.setHex(pz.mirror1Step === 2 ? 0x4ade80 : 0xfbbf24);
    }
    if (mirror2?.base) {
      if (!mirror2.alignRing) {
        mirror2.alignRing = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 0.96, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
        );
        mirror2.alignRing.position.y = 0.05;
        mirror2.base.add(mirror2.alignRing);
      }
      mirror2.alignRing.material.color.setHex(pz.mirror2Step === 7 ? 0x4ade80 : 0xfbbf24);
    }

    targetLeverRotX = pz.leverHeld || pz.leverLatched ? 0.48 : -0.45;
    targetEastGateY = pz.eastGateOpen ? -4.2 : 0;
    targetM1Rot = ((pz.mirror1Step || 0) * Math.PI) / 4;
    targetM2Rot = ((pz.mirror2Step || 0) * Math.PI) / 4;

    if (loadedAreas.has(2)) {
      const beamSig = `${pz.mirror1Step}/${pz.mirror2Step}/${pz.eastGateOpen}`;
      if (beamSig !== lastBeamSig) {
        lastBeamSig = beamSig;
        const pts = [new THREE.Vector3(-11.6, 1.45, 1.6), new THREE.Vector3(-3.6, 1.45, 1.6)];
        let blocked = false;
        if (pz.mirror1Step === 2) {
          if (!pz.eastGateOpen) {
            pts.push(new THREE.Vector3(7.35, 1.45, 1.6));
            blocked = true;
          } else {
            pts.push(new THREE.Vector3(9.2, 1.45, 1.6));
            if (pz.mirror2Step === 7) {
              pts.push(new THREE.Vector3(0, 4.95, -6.1));
            } else {
              const a2 = (pz.mirror2Step * Math.PI) / 4;
              pts.push(new THREE.Vector3(9.2 + Math.sin(a2) * 4.8, 1.45, 1.6 + Math.cos(a2) * 4.8));
            }
          }
        } else {
          const a1 = ((pz.mirror1Step || 0) * Math.PI) / 4;
          pts.push(new THREE.Vector3(-3.6 + Math.sin(a1) * 5.2, 1.45, 1.6 + Math.cos(a1) * 5.2));
        }
        rebuildVolumetricBeam(pts, blocked);
      }

      if (focusCrystalMat) focusCrystalMat.emissiveIntensity = pz.mirrorSolved ? 3.8 : 0.75;
      if (lightTablet) lightTablet.setDigit(pz.lightDigit || 4);
      if (crystalTablet) {
        crystalTablet.group.visible = Boolean(pz.mirrorSolved);
        if (pz.mirrorSolved) crystalTablet.setDigit(pz.crystalDigit || 2);
      }
      if (secretChestRing) secretChestRing.material.color.setHex(pz.secretRelicFound ? 0x4ade80 : 0xfde047);
    }

    if (altarPlateL) altarPlateL.material.color.setHex(pz.altarLeftOccupied || pz.bridgeSolved ? 0x4ade80 : 0xf59e0b);
    if (altarPlateR) altarPlateR.material.color.setHex(pz.altarRightOccupied || pz.bridgeSolved ? 0x4ade80 : 0x38bdf8);
    if (keypadRing) keypadRing.material.color.setHex(pz.keypadSolved ? 0x4ade80 : 0xfde047);
    targetBossDoorRot = pz.bossDoorOpen ? -Math.PI * 0.65 : 0;

    if (greatCrystalMat && greatCrystalRing) {
      if (pz.bossDefeated) {
        greatCrystalMat.color.setHex(0xfffbeb);
        greatCrystalMat.emissive.setHex(0xfbbf24);
        greatCrystalMat.emissiveIntensity = 4.2;
        greatCrystalRing.material.color.setHex(0x4ade80);
      } else {
        greatCrystalMat.color.setHex(0x64748b);
        greatCrystalMat.emissive.setHex(0x6366f1);
        greatCrystalMat.emissiveIntensity = 0.55;
      }
    }
  }

  function update(dt, elapsed) {
    if (blockGroup && area1Group.visible) {
      blockGroup.position.lerp(targetBlockPos, 1 - Math.exp(-16 * dt));
      const piv = blockGroup.userData.pivot;
      if (piv) {
        piv.rotation.x += ((blockGroup.userData.targetRollX || 0) - piv.rotation.x) * Math.min(1, dt * 11);
      }
    }
    const shrine = area1Group.userData.saveShrine;
    if (shrine?.userData?.crystal && area1Group.visible) {
      shrine.userData.crystal.rotation.y = elapsed * 1.3;
      shrine.userData.crystal.position.y = 2.22 + Math.sin(elapsed * 2.4) * 0.1;
    }
    const camp = area1Group.userData.campfire;
    if (camp?.userData?.flameOuter && area1Group.visible) {
      const f = 1 + Math.sin(elapsed * 9.5) * 0.12;
      camp.userData.flameOuter.scale.set(1, f, 1);
      camp.userData.flameOuter.rotation.y = elapsed * 1.8;
      camp.userData.flameInner.scale.set(1, 1 + Math.cos(elapsed * 12.2) * 0.15, 1);
    }
    if (drumGroup && drumModel && area1Group.visible) {
      const prevDrumZ = drumGroup.position.z;
      const prevDrumX = drumGroup.position.x;
      drumGroup.position.lerp(targetDrumPos, 1 - Math.exp(-16 * dt));
      const movedDist = Math.hypot(drumGroup.position.x - prevDrumX, drumGroup.position.z - prevDrumZ);
      if (movedDist > 0.001) drumModel.rotation.y += movedDist * 1.4;
    }

    if (area2Group.visible && loadedAreas.has(2)) {
      if (eastGateGroup) eastGateGroup.position.y += (targetEastGateY - eastGateGroup.position.y) * Math.min(1, dt * 6);
      if (leverPivot) leverPivot.rotation.x += (targetLeverRotX - leverPivot.rotation.x) * Math.min(1, dt * 10);
      if (mirror1) mirror1.head.rotation.y += (targetM1Rot - mirror1.head.rotation.y) * Math.min(1, dt * 12);
      if (mirror2) mirror2.head.rotation.y += (targetM2Rot - mirror2.head.rotation.y) * Math.min(1, dt * 12);
      if (focusCrystal) {
        focusCrystal.rotation.y = elapsed * 1.4;
        focusCrystal.position.y = 4.95 + Math.sin(elapsed * 2.2) * 0.12;
      }
      if (blockedSpark?.visible) {
        blockedSpark.scale.setScalar(0.85 + Math.sin(elapsed * 14) * 0.25);
      }
    }

    if (shadowTileMat && area3Group.visible) {
      shadowTileMat.opacity = 0.74 + Math.sin(elapsed * 3.2) * 0.14;
    }
    if (bossDoorLeaf && area4Group.visible) {
      bossDoorLeaf.rotation.y += (targetBossDoorRot - bossDoorLeaf.rotation.y) * Math.min(1, dt * 4.5);
    }
    if (greatCrystal && area5Group.visible) {
      greatCrystal.rotation.y = elapsed * 0.9;
      greatCrystal.position.y = 6.45 + Math.sin(elapsed * 1.8) * 0.2;
    }
  }

  function trackFocusZ(focusZ) {
    // Stream areas progressively on demand as party advances!
    if (focusZ < 19.5 && !loadedAreas.has(2)) loadArea2();
    if (focusZ < 2.0 && !loadedAreas.has(3)) loadArea3();
    if (focusZ < -4.0 && !loadedAreas.has(4)) loadArea4();
    if (focusZ < -18.0 && !loadedAreas.has(5)) loadArea5();

    // Cull distant areas so only active + adjacent zones are submitted to GPU!
    area1Group.visible = focusZ > -16.0;
    area2Group.visible = focusZ < 24.5 && focusZ > -30.0;
    area3Group.visible = focusZ < 4.0 && focusZ > -42.0;
    area4Group.visible = focusZ < -4.0;
    area5Group.visible = focusZ < -18.0;

    if (bossDivideGroup) bossDivideGroup.visible = focusZ > -40.2;
  }

  function getPerfInfo() {
    const visible = [];
    if (area1Group.visible && loadedAreas.has(1)) visible.push(1);
    if (area2Group.visible && loadedAreas.has(2)) visible.push(2);
    if (area3Group.visible && loadedAreas.has(3)) visible.push(3);
    if (area4Group.visible && loadedAreas.has(4)) visible.push(4);
    if (area5Group.visible && loadedAreas.has(5)) visible.push(5);
    return {
      loadedAreas: Array.from(loadedAreas).sort((a, b) => a - b),
      visibleAreas: visible,
      instancedMeshes: totalInstancedMeshes,
    };
  }

  return {
    root,
    syncPuzzleState,
    setLocalShadowState,
    trackFocusZ,
    ensureAreaLoaded,
    getPerfInfo,
    update,
  };
}
