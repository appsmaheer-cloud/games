import * as THREE from "three";

// Family-friendly Combat VFX:
// - ZERO blood!
// - Golden/cyan hit sparks & shockwave rings
// - Swirling white-lavender smoke clouds when skeletons vanish
// - Radiant Co-op Synergy shockwave & hero link beams
// - Projectiles (shadow_orb, light_bolt, arrow_dart)

export class CombatVfxManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = "CombatVFX";
    this.scene.add(this.group);

    this.effects = [];
    this.projectileMeshes = new Map();

    // Shared geometries
    this.puffGeo = new THREE.SphereGeometry(0.32, 10, 8);
    this.sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.ringGeo = new THREE.RingGeometry(0.35, 0.55, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.slashGeo = new THREE.RingGeometry(0.9, 1.55, 20, 1, -Math.PI * 0.42, Math.PI * 0.84);
    this.slashGeo.rotateX(-Math.PI / 2);
    this.orbGeo = new THREE.SphereGeometry(0.22, 10, 8);
  }

  // Instant 0ms crescent slash arc when pressing attack!
  spawnSlashArc(x, y, z, yaw, role = "ayah", comboStep = 1) {
    const color =
      role === "anak" ? 0x38bdf8 : role === "pemanah" ? 0x34d399 : comboStep >= 3 ? 0xfde047 : 0xfbbf24;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(this.slashGeo, mat);
    arc.position.set(x + Math.sin(yaw) * 0.45, y + 0.95, z + Math.cos(yaw) * 0.45);
    arc.rotation.y = yaw - Math.PI / 2;
    arc.rotation.z = comboStep === 2 ? -0.35 : comboStep === 3 ? 0 : 0.28;
    this.group.add(arc);
    this.effects.push({
      kind: "ring",
      mesh: arc,
      maxScale: comboStep >= 3 ? 0.55 : 0.28,
      age: 0,
      maxAge: 0.18,
    });
  }

  spawnHitSpark(x, y, z, comboStep = 1) {
    const color = comboStep >= 3 ? 0xffe066 : 0x7dd3fc;
    const count = comboStep >= 3 ? 12 : 7;

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
      });
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.set(x, y, z);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.6 + Math.random() * 2.8;
      this.group.add(m);
      this.effects.push({
        kind: "spark",
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 1.4 + Math.random() * 2.2,
        vz: Math.sin(angle) * spd,
        age: 0,
        maxAge: 0.34,
      });
    }

    // Impact ring
    const rMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, rMat);
    ring.position.set(x, y - 0.5, z);
    this.group.add(ring);
    this.effects.push({
      kind: "ring",
      mesh: ring,
      maxScale: comboStep >= 3 ? 3.2 : 1.9,
      age: 0,
      maxAge: 0.28,
    });
  }

  spawnSmokeCloud(x, y, z) {
    // Lush billowing smoke puffs ("musuh jadi asap, tanpa darah")
    const palette = [0xe2e8f0, 0xcbd5e1, 0xd8b4fe, 0xf8fafc];
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        emissive: 0x4c1d95,
        emissiveIntensity: 0.18,
        roughness: 0.95,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const puff = new THREE.Mesh(this.puffGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.55;
      puff.position.set(
        x + Math.cos(angle) * rad,
        y - 0.4 + Math.random() * 1.1,
        z + Math.sin(angle) * rad
      );
      const baseScale = 0.65 + Math.random() * 0.75;
      puff.scale.setScalar(baseScale);
      this.group.add(puff);

      this.effects.push({
        kind: "smoke",
        mesh: puff,
        vx: Math.cos(angle) * (0.6 + Math.random() * 1.1),
        vy: 1.1 + Math.random() * 1.6,
        vz: Math.sin(angle) * (0.6 + Math.random() * 1.1),
        baseScale,
        age: 0,
        maxAge: 0.85 + Math.random() * 0.4,
      });
    }
  }

  spawnCoopBlast(x, y, z, rigPositions = []) {
    // Big golden-cyan expanding shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(x, y - 0.35, z);
    this.group.add(ring);
    this.effects.push({
      kind: "ring",
      mesh: ring,
      maxScale: 13.5,
      age: 0,
      maxAge: 0.65,
    });

    // Link beams between teammates
    if (rigPositions.length >= 2) {
      const pts = [...rigPositions, rigPositions[0]].map(
        (p) => new THREE.Vector3(p.x, p.y + 1.1, p.z)
      );
      const beamGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const beamMat = new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 1,
      });
      const line = new THREE.Line(beamGeo, beamMat);
      this.group.add(line);
      this.effects.push({
        kind: "beam",
        mesh: line,
        disposeGeo: true,
        age: 0,
        maxAge: 0.7,
      });
    }

    // Golden rising stars
    this.spawnHitSpark(x, y + 0.6, z, 3);
  }

  spawnReviveBurst(x, y, z) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(x, y + 0.1, z);
    this.group.add(ring);
    this.effects.push({
      kind: "ring",
      mesh: ring,
      maxScale: 5.5,
      age: 0,
      maxAge: 0.6,
    });
  }

  spawnBossTelegraph(x, y, z, radius = 4.1) {
    const geo = new THREE.RingGeometry(radius - 0.25, radius, 40).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(x, y + 0.08, z);
    this.group.add(ring);
    this.effects.push({
      kind: "beam",
      mesh: ring,
      disposeGeo: true,
      age: 0,
      maxAge: 1.1,
    });
  }

  spawnBossSlamWave(x, y, z) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(x, y + 0.08, z);
    this.group.add(ring);
    this.effects.push({
      kind: "ring",
      mesh: ring,
      maxScale: 9.2,
      age: 0,
      maxAge: 0.45,
    });
  }

  // Radiant Emerald-Gold Healing Wave for Bunda (Healer) & Healing Potions!
  spawnHealWave(x, y, z, radiusScale = 7.2) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, rMat);
    ring.position.set(x, y + 0.08, z);
    this.group.add(ring);
    this.effects.push({
      kind: "ring",
      mesh: ring,
      maxScale: radiusScale,
      age: 0,
      maxAge: 0.65,
    });

    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x6ee7b7 : 0xfde68a,
        transparent: true,
        opacity: 0.95,
      });
      const m = new THREE.Mesh(this.sparkGeo, mat);
      const angle = (i / 14) * Math.PI * 2;
      const rad = 0.4 + Math.random() * 1.4;
      m.position.set(x + Math.cos(angle) * rad, y + 0.3, z + Math.sin(angle) * rad);
      this.group.add(m);
      this.effects.push({
        kind: "spark",
        mesh: m,
        vx: Math.cos(angle) * 0.9,
        vy: 3.4 + Math.random() * 1.8,
        vz: Math.sin(angle) * 0.9,
        age: 0,
        maxAge: 0.6,
      });
    }
  }

  syncProjectile(st) {
    let mesh = this.projectileMeshes.get(st.id);
    if (!mesh) {
      const color =
        st.kind === "heal_bolt"
          ? 0x34d399
          : st.kind === "light_bolt"
          ? 0x38bdf8
          : st.kind === "arrow_dart"
          ? 0xa78bfa
          : 0xc084fc;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 2.8,
        roughness: 0.2,
      });
      mesh = new THREE.Mesh(this.orbGeo, mat);
      if (st.kind === "arrow_dart") mesh.scale.set(0.55, 0.55, 1.3);
      this.group.add(mesh);
      this.projectileMeshes.set(st.id, mesh);
    }
    mesh.position.set(st.x, st.y, st.z);
  }

  removeProjectile(id) {
    const mesh = this.projectileMeshes.get(id);
    if (mesh) {
      this.group.remove(mesh);
      mesh.material.dispose();
      this.projectileMeshes.delete(id);
    }
  }

  update(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.age += dt;
      const t = Math.min(1, ef.age / ef.maxAge);

      if (ef.kind === "spark") {
        ef.mesh.position.x += ef.vx * dt;
        ef.mesh.position.y += ef.vy * dt;
        ef.mesh.position.z += ef.vz * dt;
        ef.vy -= 9.5 * dt;
        ef.mesh.rotation.x += 8 * dt;
        ef.mesh.rotation.y += 8 * dt;
        ef.mesh.material.opacity = 1 - t;
        ef.mesh.scale.setScalar(1 - t * 0.6);
      } else if (ef.kind === "smoke") {
        ef.mesh.position.x += ef.vx * dt;
        ef.mesh.position.y += ef.vy * dt;
        ef.mesh.position.z += ef.vz * dt;
        ef.vx *= 0.94;
        ef.vz *= 0.94;
        ef.mesh.scale.setScalar(ef.baseScale * (1 + t * 1.45));
        ef.mesh.material.opacity = (1 - t) * 0.82;
      } else if (ef.kind === "ring") {
        const sc = 1 + t * ef.maxScale;
        ef.mesh.scale.setScalar(sc);
        ef.mesh.material.opacity = (1 - t) * 0.85;
      } else if (ef.kind === "beam") {
        ef.mesh.material.opacity = 1 - t;
      }

      if (ef.age >= ef.maxAge) {
        this.group.remove(ef.mesh);
        if (ef.disposeGeo) ef.mesh.geometry.dispose();
        ef.mesh.material.dispose();
        this.effects.splice(i, 1);
      }
    }
  }
}
