import * as THREE from "three";

// 3D Golden Guiding Waypoint Arrow at Player's Feet + Floating 3D Target Beacon & Label
// Gives crystal-clear spatial direction so players always know WHERE to go and WHAT to read/do!

export class WaypointArrow3D {
  constructor(scene) {
    this.scene = scene;

    // 1. Orbiting Golden Direction Arrow near local player's feet
    this.footGroup = new THREE.Group();
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.34);
    arrowShape.lineTo(0.22, -0.18);
    arrowShape.lineTo(0, -0.06);
    arrowShape.lineTo(-0.22, -0.18);
    arrowShape.closePath();

    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(-Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.arrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
    this.footGroup.add(this.arrowMesh);
    this.footGroup.visible = false;
    scene.add(this.footGroup);

    // 2. Bobbing 3D Target Beacon + Floating Crisp Label above active puzzle object
    this.beaconGroup = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    this.beaconDiamond = cone;
    this.beaconGroup.add(cone);

    this.labelCanvas = document.createElement("canvas");
    this.labelCanvas.width = 360;
    this.labelCanvas.height = 68;
    this.labelCtx = this.labelCanvas.getContext("2d");
    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;
    this.labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.labelTex, transparent: true, depthTest: false })
    );
    this.labelSprite.scale.set(2.5, 0.48, 1);
    this.labelSprite.position.y = 0.56;
    this.labelSprite.renderOrder = 15;
    this.beaconGroup.add(this.labelSprite);
    this.beaconGroup.visible = false;
    this.lastLabelText = "";
    scene.add(this.beaconGroup);
  }

  setLabel(text) {
    if (text === this.lastLabelText) return;
    this.lastLabelText = text;
    const ctx = this.labelCtx;
    ctx.clearRect(0, 0, 360, 68);
    ctx.fillStyle = "rgba(23, 32, 51, 0.92)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 8, 340, 52, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 17px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text.slice(0, 34), 180, 34);
    this.labelTex.needsUpdate = true;
  }

  resolveGuidanceTarget(pz, hasReadCourtyardInscription) {
    if (!pz) return null;
    if (!pz.courtyardGateOpen) {
      if (!hasReadCourtyardInscription) {
        return { x: -7.6, y: 2.6, z: 21.8, label: "▼ 1. BACA PRASASTI PETUNJUK" };
      }
      if (!pz.blockSolved) {
        const onPlate = Math.hypot(pz.blockX - -5.6, pz.blockZ - 13.6) < 1.1;
        return {
          x: pz.blockX,
          y: 2.35,
          z: pz.blockZ,
          label: onPlate ? "▼ BALIK BALOK -> ☀ SURYA" : "▼ DORONG & BALIK BALOK KE PELAT",
        };
      }
      if (!pz.drumSolved) {
        return { x: pz.drumX, y: 2.2, z: pz.drumZ, label: "▼ GULIRKAN DRUM KE PELAT KANAN" };
      }
    }
    if (!pz.mirrorSolved) {
      if (pz.mirror1Step !== 2) {
        return { x: -3.6, y: 2.4, z: 1.6, label: "▼ PUTAR CERMIN 1 -> KE TIMUR" };
      }
      if (!pz.eastGateOpen) {
        return { x: 4.6, y: 2.1, z: 4.4, label: "▼ TAHAN TUAS / INJAK PENGATUR" };
      }
      return { x: 9.2, y: 2.4, z: 1.6, label: "▼ PUTAR CERMIN 2 -> KRISTAL ATAS" };
    }
    if (!pz.bridgeSolved) {
      return { x: 0, y: 5.5, z: -15.5, label: "▼ DUNIA BAYANG [Q] SEBERANGI JURANG" };
    }
    if (!pz.keypadSolved) {
      return { x: 0, y: 5.6, z: -36.2, label: "▼ BUKA KUNCI 3 ANGKA" };
    }
    if (!pz.bossDoorOpen) {
      return { x: 0, y: 6.2, z: -39.2, label: "▼ BUKA 2 SEGEL ILMU PINTU BOS" };
    }
    if (!pz.bossDefeated) {
      return { x: 0, y: 6.5, z: -51.0, label: "▼ KALAHKAN PANGLIMA KABUT" };
    }
    return null;
  }

  update(elapsed, playerPos, pz, hasReadCourtyardInscription) {
    const target = this.resolveGuidanceTarget(pz, hasReadCourtyardInscription);
    if (!playerPos || !target) {
      this.footGroup.visible = false;
      this.beaconGroup.visible = false;
      return target;
    }

    const dx = target.x - playerPos.x;
    const dz = target.z - playerPos.z;
    const dist = Math.hypot(dx, dz);

    // Hide foot arrow when already right next to target (< 2.2m)
    if (dist > 2.2) {
      const ang = Math.atan2(dx, dz);
      const pulse = 1.25 + Math.sin(elapsed * 5.0) * 0.1;
      this.footGroup.visible = true;
      this.footGroup.position.set(
        playerPos.x + Math.sin(ang) * pulse,
        playerPos.y + 0.08,
        playerPos.z + Math.cos(ang) * pulse
      );
      this.footGroup.rotation.y = ang + Math.PI;
    } else {
      this.footGroup.visible = false;
    }

    this.beaconGroup.visible = true;
    this.beaconGroup.position.set(target.x, target.y + Math.sin(elapsed * 3.5) * 0.14, target.z);
    this.beaconDiamond.rotation.y = elapsed * 2.2;
    this.setLabel(target.label);
    return target;
  }
}
