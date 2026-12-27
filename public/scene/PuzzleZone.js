import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const DUNGEON_PATH = "/assets/kaykit/dungeon/";
const EXTRA_PROPS = [
  "box_large.gltf.glb",
  "floor_tile_small.gltf.glb",
  "floor_tile_large.gltf.glb",
  "wall_arched.gltf.glb",
  "wall_gated.gltf.glb",
  "column.gltf.glb",
  "pillar_decorated.gltf.glb",
  "barrier.gltf.glb",
  "torch_lit.gltf.glb",
];

function makeSignSprite(title, subtitle, borderColor = "#f0be67", scaleW = 2.2) {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");

  const draw = (t1, t2, color) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(14, 12, 24, 0.86)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 340, 76, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8f4ea";
    ctx.font = "bold 22px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(t1, 180, 39);

    ctx.fillStyle = color;
    ctx.font = "600 16px Segoe UI, sans-serif";
    ctx.fillText(t2, 180, 66);
  };

  draw(title, subtitle, borderColor);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleW, scaleW * (96 / 360), 1);
  sprite.renderOrder = 8;

  return {
    sprite,
    updateText(t1, t2, color = borderColor) {
      draw(t1, t2, color);
      tex.needsUpdate = true;
    },
  };
}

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
    ctx.fillText(label, 128, 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 112px Georgia, serif";
    ctx.fillText(String(digit), 128, 178);
  };

  redraw(digitText);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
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
  root.name = "PuzzleZoneTahap3";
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
  // 1. PUZZLE 1: HEAVY BLOCK & GOLDEN PRESSURE PLATE (West Nave)
  // =========================================================================
  const blockGroup = new THREE.Group();
  const boxMesh = cloneProp("box_large.gltf.glb", 1.38);
  blockGroup.add(boxMesh);
  const blockLabel = makeSignSprite("Balok Raksasa", "Dorong oleh Ayah", "#f59e0b", 1.9);
  blockLabel.sprite.position.set(0, 2.55, 0);
  blockGroup.add(blockLabel.sprite);
  blockGroup.position.set(-8.4, 0, 4.6);
  root.add(blockGroup);

  const blockPlateGroup = new THREE.Group();
  const plateTile = cloneProp("floor_tile_small.gltf.glb", 1.12);
  blockPlateGroup.add(plateTile);
  const blockPlateRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.2, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  blockPlateRing.position.y = 0.06;
  blockPlateGroup.add(blockPlateRing);
  blockPlateGroup.position.set(-8.4, 0.02, -1.2);
  root.add(blockPlateGroup);

  // =========================================================================
  // 2. PUZZLE 2: HOLD LEVER & EAST MIRROR ALCOVE PORTCULLIS
  // =========================================================================
  const leverGroup = new THREE.Group();
  leverGroup.position.set(5.0, 0, 4.2);
  const leverBase = cloneProp("column.gltf.glb", [0.42, 0.22, 0.42]);
  leverGroup.add(leverBase);
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, 0.85, 0);
  const handleRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 1.15, 10),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 })
  );
  handleRod.position.y = 0.5;
  const handleKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.8,
    })
  );
  handleKnob.position.y = 1.08;
  leverPivot.add(handleRod, handleKnob);
  leverPivot.rotation.x = -0.45;
  leverGroup.add(leverPivot);

  const leverRing = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 1.55, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    })
  );
  leverRing.position.y = 0.04;
  leverGroup.add(leverRing);
  const leverSign = makeSignSprite("Tuas Gerbang Timur", "Tahan oleh 1 Pemain", "#38bdf8", 2.0);
  leverSign.sprite.position.set(0, 2.4, 0);
  leverGroup.add(leverSign.sprite);
  root.add(leverGroup);

  // East Mirror Alcove Side Walls + Sliding Portcullis Gate
  const alcoveSouthWall = cloneProp("wall_arched.gltf.glb", [1.15, 1, 0.7]);
  alcoveSouthWall.position.set(9.7, 0, 2.7);
  const alcoveNorthWall = cloneProp("wall_arched.gltf.glb", [1.15, 1, 0.7]);
  alcoveNorthWall.position.set(9.7, 0, -2.7);
  root.add(alcoveSouthWall, alcoveNorthWall);

  const eastGateGroup = new THREE.Group();
  const portcullisA = cloneProp("wall_gated.gltf.glb", [1.3, 1, 0.75]);
  portcullisA.rotation.y = Math.PI / 2;
  eastGateGroup.add(portcullisA);
  eastGateGroup.position.set(7.4, 0, 0);
  root.add(eastGateGroup);

  // Inner East Latch Plate
  const latchGroup = new THREE.Group();
  latchGroup.position.set(9.5, 0.03, 1.6);
  latchGroup.add(cloneProp("floor_tile_small.gltf.glb", 0.9));
  const latchRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.0, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
  );
  latchRing.position.y = 0.05;
  latchGroup.add(latchRing);
  root.add(latchGroup);

  // =========================================================================
  // 3. PUZZLE 4: TWO ROTATING MIRRORS & GOLDEN LIGHT BEAM -> FOCUS CRYSTAL
  // =========================================================================
  function createMirrorRig(label, x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(cloneProp("column.gltf.glb", [0.5, 0.35, 0.5]));

    const head = new THREE.Group();
    head.position.y = 1.45;
    const frame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.25 })
    );
    frame.rotation.x = Math.PI / 2;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.14, 24),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.55,
        metalness: 0.95,
        roughness: 0.06,
      })
    );
    glass.rotation.x = Math.PI / 2;
    head.add(frame, glass);
    g.add(head);

    const sign = makeSignSprite(label, "Putar Cermin (G)", "#fde047", 1.85);
    sign.sprite.position.set(0, 2.55, 0);
    g.add(sign.sprite);
    root.add(g);
    return { group: g, head, sign };
  }

  const mirror1 = createMirrorRig("Cermin Cahaya 1", -3.6, 1.6);
  const mirror2 = createMirrorRig("Cermin Timur 2", 9.2, 1.6);

  // Shadow-only floor guide arrow under Mirror 2 showing Anak the exact target angle!
  const shadowMirrorGuide = new THREE.Group();
  shadowMirrorGuide.position.set(9.2, 0.06, 1.6);
  const guideRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.12, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  const guideArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.75, 4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
  );
  // Target step 7 = 315 deg (pointing North-West toward Balcony Focus Crystal)
  const targetAngle = (7 * Math.PI) / 4;
  guideArrow.position.set(Math.sin(targetAngle) * 1.35, 0.05, Math.cos(targetAngle) * 1.35);
  guideArrow.rotation.y = targetAngle;
  shadowMirrorGuide.add(guideRing, guideArrow);
  shadowMirrorGuide.visible = false;
  root.add(shadowMirrorGuide);

  // Balcony Focus Crystal
  const focusCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const focusCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), focusCrystalMat);
  focusCrystal.position.set(0, 4.95, -6.1);
  root.add(focusCrystal);

  // Golden Light Beam Line segments
  const beamMat = new THREE.LineBasicMaterial({ color: 0xffe066, linewidth: 3 });
  const beamGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-11.6, 1.45, 1.6),
    new THREE.Vector3(-3.6, 1.45, 1.6),
  ]);
  const lightBeam = new THREE.Line(beamGeo, beamMat);
  root.add(lightBeam);

  // =========================================================================
  // 4. PUZZLE 3: NORTH CHASM ALTAR & SHADOW-ONLY INVISIBLE BRIDGE
  // =========================================================================
  const altarGroup = new THREE.Group();
  for (const gx of [-4, 0, 4]) {
    for (const gz of [-26.2, -29.2]) {
      const tile = cloneProp("floor_tile_large.gltf.glb", 1);
      tile.position.set(gx, 4.0, gz);
      altarGroup.add(tile);
    }
  }
  const pLeft = cloneProp("pillar_decorated.gltf.glb", 1);
  pLeft.position.set(-5.4, 4.0, -29.5);
  const pRight = cloneProp("pillar_decorated.gltf.glb", 1);
  pRight.position.set(5.4, 4.0, -29.5);
  const tLeft = cloneProp("torch_lit.gltf.glb", 1.15);
  tLeft.position.set(-3.6, 4.4, -29.4);
  const tRight = cloneProp("torch_lit.gltf.glb", 1.15);
  tRight.position.set(3.6, 4.4, -29.4);
  altarGroup.add(pLeft, pRight, tLeft, tRight);

  // Twin Co-op Arrival Plates on the North Altar
  const altarPlateL = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.2, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  altarPlateL.position.set(-2.2, 4.06, -26.2);
  const altarPlateR = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.2, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  altarPlateR.position.set(2.2, 4.06, -26.2);
  altarGroup.add(altarPlateL, altarPlateR);

  // Keypad Seal Monolith at North end of Altar
  const monolith = cloneProp("pillar_decorated.gltf.glb", [0.85, 0.78, 0.85]);
  monolith.position.set(0, 4.0, -28.6);
  altarGroup.add(monolith);
  const keypadSign = makeSignSprite("Segel 3 Angka Dua Dunia", "Injak 2 Pelat Altar Dulu", "#fde047", 2.4);
  keypadSign.sprite.position.set(0, 7.3, -28.6);
  altarGroup.add(keypadSign.sprite);
  root.add(altarGroup);

  // SHADOW BRIDGE (ONLY visible when local player is Anak in Dunia Bayang!)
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
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 2.0), shadowTileMat);
    slab.position.set(bx, 3.92, bz);
    shadowBridgeGroup.add(slab);
  }
  shadowBridgeGroup.visible = false;
  root.add(shadowBridgeGroup);

  // =========================================================================
  // 5. PUZZLE 5: DUAL-WORLD 3-DIGIT RUNE TABLETS
  // =========================================================================
  const lightTablet = makeRuneTablet("ANGKA I · CAHAYA", "4", "light");
  lightTablet.group.position.set(-9.2, 5.7, -13.35);
  root.add(lightTablet.group);

  const shadowTablet = makeRuneTablet("ANGKA II · BAYANG", "?", "shadow");
  shadowTablet.group.position.set(9.2, 5.7, -13.35);
  shadowTablet.group.visible = false;
  root.add(shadowTablet.group);

  const crystalTablet = makeRuneTablet("ANGKA III · KRISTAL", "?", "crystal");
  crystalTablet.group.position.set(0, 6.2, -6.1);
  crystalTablet.group.scale.setScalar(0.65);
  crystalTablet.group.visible = false;
  root.add(crystalTablet.group);

  // Runtime state targets
  const targetBlockPos = new THREE.Vector3(-8.4, 0, 4.6);
  let targetEastGateY = 0;
  let targetLeverRotX = -0.45;
  let targetM1Rot = 0;
  let targetM2Rot = (3 * Math.PI) / 4;
  let localInShadow = false;
  let knownShadowDigit = null;

  function setLocalShadowState(inShadow, shadowDigit) {
    localInShadow = Boolean(inShadow);
    if (shadowDigit != null) knownShadowDigit = shadowDigit;

    // Shadow-exclusive secrets!
    shadowBridgeGroup.visible = localInShadow;
    shadowMirrorGuide.visible = localInShadow;
    shadowTablet.group.visible = localInShadow && knownShadowDigit != null;
    if (knownShadowDigit != null) {
      shadowTablet.setDigit(knownShadowDigit);
    }

    // Light-world tablet dims while in Shadow World
    lightTablet.group.visible = !localInShadow;
  }

  function syncPuzzleState(pz) {
    if (!pz) return;
    targetBlockPos.set(pz.blockX, 0, pz.blockZ);
    blockPlateRing.material.color.setHex(pz.blockSolved ? 0x4ade80 : 0xf59e0b);
    blockLabel.updateText(
      pz.blockSolved ? "Pelat Aktif ✓" : "Balok Raksasa",
      pz.blockSolved ? "Segel 1 Terbuka" : "Dorong oleh Ayah",
      pz.blockSolved ? "#4ade80" : "#f59e0b"
    );

    targetLeverRotX = pz.leverHeld || pz.leverLatched ? 0.48 : -0.45;
    targetEastGateY = pz.eastGateOpen ? -4.2 : 0;
    leverSign.updateText(
      pz.leverLatched ? "Gerbang Terkunci ✓" : "Tuas Gerbang Timur",
      pz.leverLatched ? "Terbuka Permanen" : pz.leverHeld ? "Sedang Ditahan!" : "Tahan oleh 1 Pemain",
      pz.leverLatched ? "#4ade80" : "#38bdf8"
    );

    targetM1Rot = (pz.mirror1Step * Math.PI) / 4;
    targetM2Rot = (pz.mirror2Step * Math.PI) / 4;
    mirror1.sign.updateText(
      "Cermin Cahaya 1",
      pz.mirror1Step === 2 ? "Arah Tepat ✓" : `Sudut ${pz.mirror1Step * 45}° (G)`,
      pz.mirror1Step === 2 ? "#4ade80" : "#fde047"
    );
    mirror2.sign.updateText(
      "Cermin Timur 2",
      pz.mirror2Step === 7 ? "Arah Tepat ✓" : `Sudut ${pz.mirror2Step * 45}° (G)`,
      pz.mirror2Step === 7 ? "#4ade80" : "#fde047"
    );

    // Update 3D Light Beam path based on mirror angles & East Gate!
    const pts = [
      new THREE.Vector3(-11.6, 1.45, 1.6),
      new THREE.Vector3(-3.6, 1.45, 1.6),
    ];
    if (pz.mirror1Step === 2) {
      if (!pz.eastGateOpen) {
        pts.push(new THREE.Vector3(7.35, 1.45, 1.6));
      } else {
        pts.push(new THREE.Vector3(9.2, 1.45, 1.6));
        if (pz.mirror2Step === 7) {
          pts.push(new THREE.Vector3(0, 4.95, -6.1));
        } else {
          const a2 = (pz.mirror2Step * Math.PI) / 4;
          pts.push(
            new THREE.Vector3(9.2 + Math.sin(a2) * 5.0, 1.45, 1.6 + Math.cos(a2) * 5.0)
          );
        }
      }
    } else {
      const a1 = (pz.mirror1Step * Math.PI) / 4;
      pts.push(new THREE.Vector3(-3.6 + Math.sin(a1) * 5.5, 1.45, 1.6 + Math.cos(a1) * 5.5));
    }
    lightBeam.geometry.dispose();
    lightBeam.geometry = new THREE.BufferGeometry().setFromPoints(pts);

    focusCrystalMat.emissiveIntensity = pz.mirrorSolved ? 3.8 : 0.75;
    lightTablet.setDigit(pz.lightDigit || 4);
    crystalTablet.group.visible = Boolean(pz.mirrorSolved);
    if (pz.mirrorSolved) {
      crystalTablet.setDigit(pz.crystalDigit || 2);
    }

    altarPlateL.material.color.setHex(pz.altarLeftOccupied || pz.bridgeSolved ? 0x4ade80 : 0xf59e0b);
    altarPlateR.material.color.setHex(pz.altarRightOccupied || pz.bridgeSolved ? 0x4ade80 : 0x38bdf8);

    if (pz.keypadSolved) {
      keypadSign.updateText("✦ SEGEL TERBUKA! ✦", "Tahap 3 Selesai!", "#4ade80");
    } else if (pz.bridgeSolved) {
      keypadSign.updateText("Segel 3 Angka Aktif", "Tekan G untuk Buka Kunci", "#4ade80");
    } else {
      keypadSign.updateText("Segel 3 Angka Dua Dunia", "2 Pemain Injak Pelat Altar", "#fde047");
    }
  }

  function update(dt, elapsed) {
    blockGroup.position.lerp(targetBlockPos, 1 - Math.exp(-14 * dt));
    eastGateGroup.position.y += (targetEastGateY - eastGateGroup.position.y) * Math.min(1, dt * 6);
    leverPivot.rotation.x += (targetLeverRotX - leverPivot.rotation.x) * Math.min(1, dt * 10);
    mirror1.head.rotation.y += (targetM1Rot - mirror1.head.rotation.y) * Math.min(1, dt * 10);
    mirror2.head.rotation.y += (targetM2Rot - mirror2.head.rotation.y) * Math.min(1, dt * 10);

    focusCrystal.rotation.y = elapsed * 1.4;
    focusCrystal.position.y = 4.95 + Math.sin(elapsed * 2.2) * 0.12;
    shadowTileMat.opacity = 0.72 + Math.sin(elapsed * 3.2) * 0.16;
  }

  return {
    root,
    syncPuzzleState,
    setLocalShadowState,
    update,
  };
}
