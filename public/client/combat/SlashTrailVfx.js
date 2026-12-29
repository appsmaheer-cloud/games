import * as THREE from "three";

// Lightweight 3D Crescent Weapon Slash Trail & Finisher Shockwave for Fluid Action Combat
const ROLE_SLASH_COLORS = {
  ayah: 0xffc857,
  ibu: 0x34d399,
  anak: 0x38bdf8,
  kakak: 0xc084fc,
};

export class SlashTrailVfx {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
    this.arcGeo1 = new THREE.RingGeometry(0.75, 1.55, 22, 1, -Math.PI * 0.62, Math.PI * 1.24);
    this.arcGeo1.rotateX(-Math.PI / 2);
    this.arcGeo3 = new THREE.RingGeometry(0.85, 2.05, 28, 1, 0, Math.PI * 2);
    this.arcGeo3.rotateX(-Math.PI / 2);
  }

  spawnSlash(x, y, z, yaw, role = "ayah", comboStep = 1) {
    const color = ROLE_SLASH_COLORS[role] || 0xffc857;
    const isFinisher = comboStep >= 3;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: isFinisher ? 0.88 : 0.76,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(isFinisher ? this.arcGeo3 : this.arcGeo1, mat);
    mesh.position.set(x + Math.sin(yaw) * 0.45, y + 0.92, z + Math.cos(yaw) * 0.45);
    mesh.rotation.y = yaw;
    if (comboStep === 1) {
      mesh.rotation.z = 0.14;
    } else if (comboStep === 2) {
      mesh.rotation.z = -0.34;
    }
    const maxLife = isFinisher ? 0.28 : 0.2;
    this.scene.add(mesh);
    this.active.push({ mesh, mat, age: 0, maxLife, spinDir: comboStep === 2 ? -1 : 1, isFinisher });
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i];
      s.age += dt;
      const t = s.age / s.maxLife;
      if (t >= 1) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.active.splice(i, 1);
        continue;
      }
      s.mesh.rotation.y += s.spinDir * dt * (s.isFinisher ? 11.5 : 8.5);
      const sc = 0.86 + t * (s.isFinisher ? 0.55 : 0.32);
      s.mesh.scale.set(sc, 1, sc);
      s.mat.opacity = (1 - t) * (s.isFinisher ? 0.85 : 0.75);
    }
  }
}
