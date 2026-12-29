import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const DUNGEON_PATH = "/assets/kaykit/dungeon/";
const sharedLoader = new GLTFLoader();
const glbCache = new Map();
const glbPending = new Map();

/**
 * Shared deduplicated GLB loader so TempleHall & PuzzleZone never fetch the same asset twice.
 */
export async function loadDungeonAsset(file) {
  if (glbCache.has(file)) return glbCache.get(file);
  if (glbPending.has(file)) return glbPending.get(file);

  const p = (async () => {
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const url = attempt === 1 ? DUNGEON_PATH + file : `${DUNGEON_PATH}${file}?r=${attempt}_${Date.now()}`;
        const gltf = await sharedLoader.loadAsync(url);
        glbCache.set(file, gltf.scene);
        glbPending.delete(file);
        return gltf.scene;
      } catch (err) {
        lastErr = err;
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
    glbPending.delete(file);
    throw lastErr;
  })();
  glbPending.set(file, p);
  return p;
}

export async function loadDungeonAssets(files) {
  const unique = Array.from(new Set(files));
  await Promise.all(unique.map((f) => loadDungeonAsset(f)));
}

/**
 * Collects static placements per GLB file and flushes each repeated model into
 * THREE.InstancedMesh batches (drastically reducing WebGL draw calls on mobile).
 */
export class InstancedAreaBuilder {
  constructor(targetGroup, namePrefix = "Area") {
    this.targetGroup = targetGroup;
    this.namePrefix = namePrefix;
    this.buckets = new Map(); // key -> { file, cast, receive, transforms: [] }
    this.instancedMeshes = [];
  }

  add(file, x, y, z, rotY = 0, scale = 1, cast = true, receive = true) {
    const key = `${file}|${cast ? 1 : 0}|${receive ? 1 : 0}`;
    if (!this.buckets.has(key)) {
      this.buckets.set(key, { file, cast, receive, transforms: [] });
    }
    const sx = typeof scale === "number" ? scale : scale[0];
    const sy = typeof scale === "number" ? scale : scale[1];
    const sz = typeof scale === "number" ? scale : scale[2];
    this.buckets.get(key).transforms.push({ x, y, z, rotY, sx, sy, sz });
  }

  async flush() {
    const files = Array.from(new Set(Array.from(this.buckets.values()).map((b) => b.file)));
    await loadDungeonAssets(files);

    const dummy = new THREE.Object3D();
    const finalMatrix = new THREE.Matrix4();

    for (const bucket of this.buckets.values()) {
      const proto = glbCache.get(bucket.file);
      if (!proto || bucket.transforms.length === 0) continue;

      proto.updateMatrixWorld(true);
      const subMeshes = [];
      proto.traverse((child) => {
        if (child.isMesh && child.geometry) {
          subMeshes.push({
            geometry: child.geometry,
            material: child.material,
            localMatrix: child.matrixWorld.clone(),
          });
        }
      });

      const count = bucket.transforms.length;
      for (const sub of subMeshes) {
        const mat = Array.isArray(sub.material)
          ? sub.material.map((m) => tuneMaterial(m))
          : tuneMaterial(sub.material);

        const inst = new THREE.InstancedMesh(sub.geometry, mat, count);
        inst.name = `${this.namePrefix}_${bucket.file}`;
        inst.castShadow = bucket.cast;
        inst.receiveShadow = bucket.receive;
        inst.frustumCulled = true;

        for (let i = 0; i < count; i++) {
          const t = bucket.transforms[i];
          dummy.position.set(t.x, t.y, t.z);
          dummy.rotation.set(0, t.rotY, 0);
          dummy.scale.set(t.sx, t.sy, t.sz);
          dummy.updateMatrix();
          finalMatrix.multiplyMatrices(dummy.matrix, sub.localMatrix);
          inst.setMatrixAt(i, finalMatrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        this.targetGroup.add(inst);
        this.instancedMeshes.push(inst);
      }
    }

    this.buckets.clear();
    return this.instancedMeshes.length;
  }
}

function tuneMaterial(mat) {
  if (!mat) return mat;
  if (mat.roughness !== undefined) {
    mat.roughness = Math.min(0.92, Math.max(0.45, mat.roughness));
  }
  mat.envMapIntensity = 0.85;
  return mat;
}
