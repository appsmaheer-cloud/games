import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Clean Visual-First 4-Zone Puzzles (ZERO floating 3D text clutter!)
const DUNGEON_PATH = "/assets/kaykit/dungeon/";
const EXTRA_PROPS = [
  "box_large.gltf.glb",
  "barrel_large.gltf.glb",
  "chest_gold.glb",
  "banner_patternA_yellow.gltf.glb",
  "banner_patternA_blue.gltf.glb",
  "floor_tile_small.gltf.glb",
  "floor_tile_large.gltf.glb",
  "wall_arched.gltf.glb",
  "wall_doorway.glb",
  "wall_gated.gltf.glb",
  "column.gltf.glb",
  "pillar_decorated.gltf.glb",
  "barrier.gltf.glb",
  "torch_lit.gltf.glb",
];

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

export async function buildPuzzleZone(scene) {
  const root = new THREE.Group();
  root.name = "PuzzleEmpatZona";
  scene.add(root);

  const loader = new GLTFLoader();
  const lib = new Map();
  await Promise.all(
    EXTRA_PROPS.map(async (f) => {
      const gltf = await loader.loadAsync(DUNGEON_PATH + f);
      lib.set(f, gltf.scene);
    })
  );

  const cloneProp = (file, scale = 1) => {
    const obj = lib.get(file).clone(true);
    if (typeof scale === "number") obj.scale.setScalar(scale);
    else obj.scale.set(scale[0], scale[1], scale[2]);
    obj.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return obj;
  };

  // =========================================================================
  // ZONA 1 (HALAMAN): PUSH/PULL HEAVY BLOCK (LEFT) + ROLLING DRUM (RIGHT)
  // =========================================================================
  const blockGroup = new THREE.Group();
  blockGroup.add(cloneProp("box_large.gltf.glb", 1.22));
  blockGroup.position.set(-5.6, 0, 19.6);
  root.add(blockGroup);

  const blockPlateGroup = new THREE.Group();
  blockPlateGroup.add(cloneProp("floor_tile_small.gltf.glb", 1.05));
  const blockPlateRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.12, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  blockPlateRing.position.y = 0.06;
  blockPlateGroup.add(blockPlateRing);
  blockPlateGroup.position.set(-5.6, 0.02, 13.6);
  root.add(blockPlateGroup);

  const drumGroup = new THREE.Group();
  const drumModel = cloneProp("barrel_large.gltf.glb", 1.08);
  drumGroup.add(drumModel);
  drumGroup.position.set(5.6, 0, 19.6);
  root.add(drumGroup);

  const drumPlateGroup = new THREE.Group();
  drumPlateGroup.add(cloneProp("floor_tile_small.gltf.glb", 1.05));
  const drumPlateRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.12, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  drumPlateRing.position.y = 0.06;
  drumPlateGroup.add(drumPlateRing);
  drumPlateGroup.position.set(5.6, 0.02, 13.6);
  root.add(drumPlateGroup);

  // =========================================================================
  // ZONA 2 (AULA PILAR): LEVER + PORTCULLIS + 2 MIRRORS + VOLUMETRIC SUNBEAM
  // =========================================================================
  const leverGroup = new THREE.Group();
  leverGroup.position.set(4.6, 0, 4.4);
  leverGroup.add(cloneProp("column.gltf.glb", [0.4, 0.22, 0.4]));
  const leverPivot = new THREE.Group();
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
  leverPivot.rotation.x = -0.45;
  leverGroup.add(leverPivot);

  const leverRing = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.48, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  leverRing.position.y = 0.04;
  leverGroup.add(leverRing);
  root.add(leverGroup);

  // East Mirror Alcove Walls & Sliding Portcullis (directly across the Mirror 1 -> Mirror 2 light path!)
  const alcoveSouthWall = cloneProp("wall_arched.gltf.glb", [1.15, 1, 0.7]);
  alcoveSouthWall.position.set(9.7, 0, 3.3);
  const alcoveNorthWall = cloneProp("wall_arched.gltf.glb", [1.15, 1, 0.7]);
  alcoveNorthWall.position.set(9.7, 0, -2.5);
  root.add(alcoveSouthWall, alcoveNorthWall);

  const eastGateGroup = new THREE.Group();
  const portcullis = cloneProp("wall_gated.gltf.glb", [1.4, 1, 0.75]);
  portcullis.rotation.y = Math.PI / 2;
  eastGateGroup.add(portcullis);
  eastGateGroup.position.set(7.4, 0, 0.4);
  root.add(eastGateGroup);

  const latchGroup = new THREE.Group();
  latchGroup.position.set(9.5, 0.03, -1.1);
  latchGroup.add(cloneProp("floor_tile_small.gltf.glb", 0.9));
  const latchRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.98, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
  );
  latchRing.position.y = 0.05;
  latchGroup.add(latchRing);
  root.add(latchGroup);

  function createMirrorRig(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(cloneProp("column.gltf.glb", [0.48, 0.35, 0.48]));

    const head = new THREE.Group();
    head.position.y = 1.45;
    const frame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 0.12, 22),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 })
    );
    frame.rotation.x = Math.PI / 2;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 0.14, 22),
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
    root.add(g);
    return { group: g, head };
  }

  const mirror1 = createMirrorRig(-3.6, 1.6);
  const mirror2 = createMirrorRig(9.2, 1.6);

  // Shadow-only floor guide arrow under Mirror 2
  const shadowMirrorGuide = new THREE.Group();
  shadowMirrorGuide.position.set(9.2, 0.05, 1.6);
  const guideRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.08, 24).rotateX(-Math.PI / 2),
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
  shadowMirrorGuide.visible = false;
  root.add(shadowMirrorGuide);

  const focusCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const focusCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), focusCrystalMat);
  focusCrystal.position.set(0, 4.95, -6.1);
  root.add(focusCrystal);

  // Volumetric Glowing Golden Sunbeam Cylinders + Blocked Spark Indicator!
  const beamGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.85,
  });
  const blockedSpark = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  blockedSpark.visible = false;
  root.add(beamGroup, blockedSpark);

  function rebuildVolumetricBeam(points, isBlockedAtGate) {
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
  // ZONA 3 & 4: SHADOW BRIDGE + EXPANDED UPPER SANCTUARY & BOSS GATE
  // =========================================================================
  const altarGroup = new THREE.Group();
  for (const gx of [-6, -2, 2, 6]) {
    for (const gz of [-26.6, -30.6, -34.6, -38.6]) {
      const tile = cloneProp("floor_tile_large.gltf.glb", 1);
      tile.position.set(gx, 4.0, gz);
      altarGroup.add(tile);
    }
  }
  for (const gz of [-28, -34, -39]) {
    const pL = cloneProp("pillar_decorated.gltf.glb", 1);
    pL.position.set(-7.4, 4.0, gz);
    const pR = cloneProp("pillar_decorated.gltf.glb", 1);
    pR.position.set(7.4, 4.0, gz);
    altarGroup.add(pL, pR);
  }
  // Secret East Relic Chest (hidden niche at x = 10.2, z = -7.8, y = 0)
  const secretChest = cloneProp("chest_gold.glb", 1.1);
  secretChest.position.set(10.2, 0.02, -7.8);
  const secretChestRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.1, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
  );
  secretChestRing.position.set(10.2, 0.05, -7.8);
  root.add(secretChest, secretChestRing);

  // Boss Seal Grand Gate at z = -39.8 (swings open & auto-cutaway when entering Zona 6 Boss Arena!)
  const bossDivideGroup = new THREE.Group();
  const bossDoor = cloneProp("wall_doorway.glb", 1.35);
  bossDoor.position.set(0, 4.0, -39.8);
  let bossDoorLeaf = null;
  bossDoor.traverse((c) => {
    if (c.name === "wall_doorway_door") bossDoorLeaf = c;
  });
  const bWallL = cloneProp("wall_arched.gltf.glb", 1.25);
  bWallL.position.set(-5.4, 4.0, -39.8);
  const bWallR = cloneProp("wall_arched.gltf.glb", 1.25);
  bWallR.position.set(5.4, 4.0, -39.8);
  const tL = cloneProp("torch_lit.gltf.glb", 1.2);
  tL.position.set(-3.2, 4.3, -38.6);
  const tR = cloneProp("torch_lit.gltf.glb", 1.2);
  tR.position.set(3.2, 4.3, -38.6);
  bossDivideGroup.add(bossDoor, bWallL, bWallR, tL, tR);
  altarGroup.add(bossDivideGroup);

  // =========================================================================
  // ZONA 6: SINGGASANA BOS & ALTAR AGUNG KRISTAL CAHAYA (z = -40 .. -60, y = 4.0)
  // =========================================================================
  const bossArenaGroup = new THREE.Group();
  for (const gx of [-8, -4, 0, 4, 8]) {
    for (const gz of [-42, -46, -50, -54, -58]) {
      const tile = cloneProp("floor_tile_large.gltf.glb", 1);
      tile.position.set(gx, 4.0, gz);
      bossArenaGroup.add(tile);
    }
  }
  for (const gz of [-44, -51, -58]) {
    const colL = cloneProp("pillar_decorated.gltf.glb", 1.25);
    colL.position.set(-9.6, 4.0, gz);
    const colR = cloneProp("pillar_decorated.gltf.glb", 1.25);
    colR.position.set(9.6, 4.0, gz);
    const trL = cloneProp("torch_lit.gltf.glb", 1.25);
    trL.position.set(-8.2, 4.3, gz);
    const trR = cloneProp("torch_lit.gltf.glb", 1.25);
    trR.position.set(8.2, 4.3, gz);
    bossArenaGroup.add(colL, colR, trL, trR);
  }
  // North Throne Back Wall & Banners
  for (const gx of [-8, -4, 0, 4, 8]) {
    const bw = cloneProp("wall_arched.gltf.glb", 1.05);
    bw.position.set(gx, 4.0, -60.4);
    bossArenaGroup.add(bw);
  }
  const banL = cloneProp("banner_patternA_yellow.gltf.glb", 1.35);
  banL.position.set(-3.5, 6.2, -59.7);
  const banR = cloneProp("banner_patternA_blue.gltf.glb", 1.35);
  banR.position.set(3.5, 6.2, -59.7);
  bossArenaGroup.add(banL, banR);

  // Pedestal & Great Crystal of Light (Kristal Cahaya Utama!)
  const crystalPedestal = cloneProp("column.gltf.glb", [0.95, 0.55, 0.95]);
  crystalPedestal.position.set(0, 4.0, -56.8);
  const greatCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.3,
  });
  const greatCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), greatCrystalMat);
  greatCrystal.position.set(0, 6.4, -56.8);
  const greatCrystalRing = new THREE.Mesh(
    new THREE.RingGeometry(1.8, 2.2, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
  );
  greatCrystalRing.position.set(0, 4.06, -56.8);
  bossArenaGroup.add(crystalPedestal, greatCrystal, greatCrystalRing);
  root.add(bossArenaGroup);

  // Twin Co-op Arrival Plates
  const altarPlateL = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.2, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  altarPlateL.position.set(-2.4, 4.06, -26.4);
  const altarPlateR = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.2, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  altarPlateR.position.set(2.4, 4.06, -26.4);

  // Keypad Seal Ring in front of Boss Gate (z = -36.2)
  const keypadRing = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.55, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
  );
  keypadRing.position.set(0, 4.06, -36.2);
  altarGroup.add(altarPlateL, altarPlateR, keypadRing);
  root.add(altarGroup);

  // SHADOW BRIDGE (only visible to Anak in Dunia Bayang!)
  const shadowBridgeGroup = new THREE.Group();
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
  const shadowTileMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.86,
    roughness: 0.25,
  });
  for (const [bx, bz] of bridgeTileCoords) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 2.05), shadowTileMat);
    slab.position.set(bx, 3.92, bz);
    shadowBridgeGroup.add(slab);
  }
  shadowBridgeGroup.visible = false;
  root.add(shadowBridgeGroup);

  // 3 Carved Rune Digit Tablets
  const lightTablet = makeRuneTablet("I · CAHAYA", "4", "light");
  lightTablet.group.position.set(-9.2, 5.7, -13.35);
  root.add(lightTablet.group);

  const shadowTablet = makeRuneTablet("II · BAYANG", "?", "shadow");
  shadowTablet.group.position.set(9.2, 5.7, -13.35);
  shadowTablet.group.visible = false;
  root.add(shadowTablet.group);

  const crystalTablet = makeRuneTablet("III · KRISTAL", "?", "crystal");
  crystalTablet.group.position.set(0, 6.2, -6.1);
  crystalTablet.group.scale.setScalar(0.62);
  crystalTablet.group.visible = false;
  root.add(crystalTablet.group);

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

  function setLocalShadowState(inShadow, shadowDigit) {
    localInShadow = Boolean(inShadow);
    if (shadowDigit != null) knownShadowDigit = shadowDigit;

    shadowBridgeGroup.visible = localInShadow;
    shadowMirrorGuide.visible = localInShadow;
    shadowTablet.group.visible = localInShadow && knownShadowDigit != null;
    if (knownShadowDigit != null) shadowTablet.setDigit(knownShadowDigit);
    lightTablet.group.visible = !localInShadow;
  }

  function syncPuzzleState(pz) {
    if (!pz) return;
    targetBlockPos.set(pz.blockX, 0, pz.blockZ);
    targetDrumPos.set(pz.drumX, 0, pz.drumZ);

    blockPlateRing.material.color.setHex(pz.blockSolved ? 0x4ade80 : 0xf59e0b);
    drumPlateRing.material.color.setHex(pz.drumSolved ? 0x4ade80 : 0x38bdf8);
    leverRing.material.color.setHex(pz.leverLatched || pz.leverHeld ? 0x4ade80 : 0x38bdf8);

    targetLeverRotX = pz.leverHeld || pz.leverLatched ? 0.48 : -0.45;
    targetEastGateY = pz.eastGateOpen ? -4.2 : 0;
    targetM1Rot = (pz.mirror1Step * Math.PI) / 4;
    targetM2Rot = (pz.mirror2Step * Math.PI) / 4;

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
        const a1 = (pz.mirror1Step * Math.PI) / 4;
        pts.push(new THREE.Vector3(-3.6 + Math.sin(a1) * 5.2, 1.45, 1.6 + Math.cos(a1) * 5.2));
      }
      rebuildVolumetricBeam(pts, blocked);
    }

    focusCrystalMat.emissiveIntensity = pz.mirrorSolved ? 3.8 : 0.75;
    lightTablet.setDigit(pz.lightDigit || 4);
    crystalTablet.group.visible = Boolean(pz.mirrorSolved);
    if (pz.mirrorSolved) crystalTablet.setDigit(pz.crystalDigit || 2);

    altarPlateL.material.color.setHex(pz.altarLeftOccupied || pz.bridgeSolved ? 0x4ade80 : 0xf59e0b);
    altarPlateR.material.color.setHex(pz.altarRightOccupied || pz.bridgeSolved ? 0x4ade80 : 0x38bdf8);
    keypadRing.material.color.setHex(pz.keypadSolved ? 0x4ade80 : 0xfde047);
    secretChestRing.material.color.setHex(pz.secretRelicFound ? 0x4ade80 : 0xfde047);
    targetBossDoorRot = pz.bossDoorOpen ? -Math.PI * 0.65 : 0;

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

  function update(dt, elapsed) {
    blockGroup.position.lerp(targetBlockPos, 1 - Math.exp(-16 * dt));

    const prevDrumZ = drumGroup.position.z;
    const prevDrumX = drumGroup.position.x;
    drumGroup.position.lerp(targetDrumPos, 1 - Math.exp(-16 * dt));
    const movedDist = Math.hypot(drumGroup.position.x - prevDrumX, drumGroup.position.z - prevDrumZ);
    if (movedDist > 0.001) {
      drumModel.rotation.y += movedDist * 1.4;
    }

    eastGateGroup.position.y += (targetEastGateY - eastGateGroup.position.y) * Math.min(1, dt * 6);
    leverPivot.rotation.x += (targetLeverRotX - leverPivot.rotation.x) * Math.min(1, dt * 10);
    mirror1.head.rotation.y += (targetM1Rot - mirror1.head.rotation.y) * Math.min(1, dt * 12);
    mirror2.head.rotation.y += (targetM2Rot - mirror2.head.rotation.y) * Math.min(1, dt * 12);

    focusCrystal.rotation.y = elapsed * 1.4;
    focusCrystal.position.y = 4.95 + Math.sin(elapsed * 2.2) * 0.12;
    greatCrystal.rotation.y = elapsed * 0.9;
    greatCrystal.position.y = 6.45 + Math.sin(elapsed * 1.8) * 0.2;
    if (bossDoorLeaf) {
      bossDoorLeaf.rotation.y += (targetBossDoorRot - bossDoorLeaf.rotation.y) * Math.min(1, dt * 4.5);
    }
    if (blockedSpark.visible) {
      blockedSpark.scale.setScalar(0.85 + Math.sin(elapsed * 14) * 0.25);
    }
    shadowTileMat.opacity = 0.74 + Math.sin(elapsed * 3.2) * 0.14;
  }

  function trackFocusZ(focusZ) {
    bossDivideGroup.visible = focusZ > -40.2;
  }

  return { root, syncPuzzleState, setLocalShadowState, trackFocusZ, update };
}
