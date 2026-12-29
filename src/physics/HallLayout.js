// Chained 4-Zone Temple Expedition Map (76m continuous 3D world: z = +28 to z = -42)
// Zona 1: Halaman Gerbang (z = +28 .. +10, y = 0) — Push/Pull Block & Drum -> Courtyard Gate
// Zona 2: Aula Pilar & Anjungan Cahaya (z = +10 .. -14, y = 0..4) — Hold Lever so Sunbeam reaches Mirror 2 -> Balcony Gate
// Zona 3: Jurang Jembatan Bayang (z = -14 .. -25, y = 4) — Shadow-only Bridge + Co-op Chat Guidance
// Zona 4: Pelataran Segel & Pintu Bos (z = -25 .. -40, y = 4) — Elite Guards + Dual-World 3-Digit Seal

export const HALL_BOUNDS = {
  minX: -11.4,
  maxX: 16.5,
  minZ: -60.5,
  maxZ: 27.2,
};

// Players now begin their expedition in Zona 1: Halaman Gerbang Kuil!
export const SPAWN_POINTS = {
  ayah: { x: -2.4, y: 0.15, z: 24.0, yaw: Math.PI },
  tabib: { x: -1.1, y: 0.15, z: 24.6, yaw: Math.PI },
  anak: { x: 0.2, y: 0.15, z: 24.8, yaw: Math.PI },
  barbarian: { x: -3.5, y: 0.15, z: 23.6, yaw: Math.PI },
  pemanah: { x: 2.2, y: 0.15, z: 24.0, yaw: Math.PI },
  pendekar: { x: 3.4, y: 0.15, z: 23.6, yaw: Math.PI },
};

export const PUZZLE_POS = {
  // --- ZONA 1 (Halaman Kuil): Push & Pull Heavy Block (Ayah) + Rolling Drum (Any Hero) ---
  blockStart: { x: -5.6, y: 0.0, z: 19.6 },
  blockHalfSize: 0.92,
  blockPlate: { x: -5.6, y: 0.0, z: 13.6, radius: 0.95 },

  drumStart: { x: 5.6, y: 0.0, z: 19.6 },
  drumRadius: 0.72,
  drumPlate: { x: 5.6, y: 0.0, z: 13.6, radius: 0.95 },

  // Courtyard Main Entrance Gate into Zona 2 Hall (at z = +10.0, x = -2.6..+2.6)
  courtyardGateCollider: { cx: 0.0, cy: 2.2, cz: 10.1, hx: 2.6, hy: 2.2, hz: 0.45 },

  // --- ZONA 2 (Aula Pilar): Lever opens East Portcullis so Light Beam reaches Mirror 2 ---
  lever: { x: 4.6, y: 0.0, z: 4.4, radius: 1.7 },
  eastGateCollider: { cx: 7.4, cy: 2.0, cz: 0.4, hx: 0.35, hy: 2.0, hz: 2.8 },
  eastLatchPlate: { x: 9.5, y: 0.0, z: -1.1, radius: 1.3 },

  lightSource: { x: -11.6, y: 1.45, z: 1.6 },
  mirror1: { x: -3.6, y: 0.0, z: 1.6, targetStep: 2 }, // Aims East through portcullis toward Mirror 2
  mirror2: { x: 9.2, y: 0.0, z: 1.6, targetStep: 7 }, // Aims North-West up to Balcony Focus Crystal
  focusCrystal: { x: 0.0, y: 4.9, z: -6.1 },

  // North Balcony Doorway Gate into Zona 3 Chasm (z = -14.1)
  northGateCollider: { cx: 0.0, cy: 6.0, cz: -14.1, hx: 2.4, hy: 2.2, hz: 0.45 },

  // --- ZONA 3 (Jurang Jembatan Bayang, y = 4.0) ---
  shadowBridgeSegments: [
    { cx: 0.0, cy: 3.75, cz: -15.7, hx: 1.4, hy: 0.25, hz: 1.95 },
    { cx: -1.45, cy: 3.75, cz: -17.6, hx: 2.85, hy: 0.25, hz: 1.3 },
    { cx: -4.0, cy: 3.75, cz: -19.6, hx: 1.4, hy: 0.25, hz: 2.05 },
    { cx: -1.2, cy: 3.75, cz: -21.6, hx: 2.9, hy: 0.25, hz: 1.3 },
    { cx: 1.4, cy: 3.75, cz: -23.3, hx: 1.4, hy: 0.25, hz: 1.85 },
  ],

  // --- ZONA 4 (Pelataran Segel & Gerbang Ruang Bos, z = -24.6 .. -40.0, y = 4.0) ---
  altarPlateLeft: { x: -2.4, y: 4.0, z: -26.4, radius: 1.4 },
  altarPlateRight: { x: 2.4, y: 4.0, z: -26.4, radius: 1.4 },

  runeLight: { x: -9.2, y: 5.5, z: -13.3 },
  runeShadow: { x: 9.2, y: 5.5, z: -13.3 },
  keypadAltar: { x: 0.0, y: 4.0, z: -36.2, radius: 3.2 },

  // Secret East Relic Chest (inside hidden East alcove niche at x = 10.2, z = -7.8, y = 0)
  secretRelic: { x: 10.2, y: 0.0, z: -7.8, radius: 1.8 },

  // Boss Gate Collider (at z = -39.8, opens when sealSolvedCount >= 2!)
  bossGateCollider: { cx: 0.0, cy: 6.0, cz: -39.8, hx: 2.8, hy: 2.4, hz: 0.45 },

  // Zona 6: Grand Boss Sanctum & Crystal of Light Pedestal (z = -40 .. -60, y = 4.0)
  bossSpawn: { x: 0.0, y: 4.15, z: -51.0 },
  greatCrystal: { x: 0.0, y: 5.8, z: -56.8 },
};

export const STATIC_COLLIDERS = [
  // ZONA 1: Courtyard Floor (x: -12..12, z: 10..28, top at y = 0)
  { cx: 0, cy: -0.5, cz: 19.0, hx: 12.2, hy: 0.5, hz: 9.2 },
  // Courtyard Outer Perimeter Walls (South z = 28, West x = -12, East x = +12)
  { cx: 0, cy: 3.0, cz: 28.0, hx: 12.5, hy: 3.5, hz: 0.5 },
  { cx: -12.2, cy: 3.0, cz: 19.0, hx: 0.5, hy: 3.5, hz: 9.5 },
  { cx: 12.2, cy: 3.0, cz: 19.0, hx: 0.5, hy: 3.5, hz: 9.5 },

  // Dividing Facade Wall between Zona 1 Courtyard & Zona 2 Hall at z = +10.1 (leaving central 4.8m gate opening!)
  { cx: -7.4, cy: 4.0, cz: 10.1, hx: 4.9, hy: 4.5, hz: 0.5 },
  { cx: 7.4, cy: 4.0, cz: 10.1, hx: 4.9, hy: 4.5, hz: 0.5 },

  // ZONA 2: Main Pillared Hall Floor (x: -12..12, z: -10..10, top at y = 0)
  { cx: 0, cy: -0.5, cz: 0, hx: 12.2, hy: 0.5, hz: 10.2 },

  // Elevated North Balcony floor (x: -12..12, z: -14..-6, top at y = 4.0)
  { cx: 0, cy: 3.75, cz: -10.0, hx: 12.2, hy: 0.25, hz: 4.0 },
  { cx: -7.35, cy: 2.0, cz: -10.0, hx: 4.65, hy: 2.0, hz: 4.0 },
  { cx: 7.35, cy: 2.0, cz: -10.0, hx: 4.65, hy: 2.0, hz: 4.0 },

  // North Balcony Wall Left & Right of Central Doorway (z = -14.2)
  { cx: -7.2, cy: 6.0, cz: -14.2, hx: 5.1, hy: 3.0, hz: 0.5 },
  { cx: 7.2, cy: 6.0, cz: -14.2, hx: 5.1, hy: 3.0, hz: 0.5 },

  // Hall West & East Perimeter Walls (z = -14..+10)
  { cx: -12.2, cy: 4.0, cz: -2.0, hx: 0.5, hy: 5.0, hz: 12.5 },
  { cx: 12.2, cy: 4.0, cz: -2.0, hx: 0.5, hy: 5.0, hz: 12.5 },

  // East Mirror Alcove Side Walls (boxing x = 7.4..12, z = -2.4..+3.2)
  { cx: 9.7, cy: 2.0, cz: -2.5, hx: 2.4, hy: 2.0, hz: 0.3 },
  { cx: 9.7, cy: 2.0, cz: 3.3, hx: 2.4, hy: 2.0, hz: 0.3 },

  // Balcony stone railings along z = -6.0
  { cx: -7.2, cy: 4.55, cz: -6.0, hx: 4.7, hy: 0.6, hz: 0.3 },
  { cx: 7.2, cy: 4.55, cz: -6.0, hx: 4.7, hy: 0.6, hz: 0.3 },

  // Giant Nave Pillars (4 main floor + 2 balcony)
  { cx: -6.0, cy: 4.0, cz: 2.0, hx: 0.95, hy: 4.0, hz: 0.85 },
  { cx: 6.0, cy: 4.0, cz: 2.0, hx: 0.95, hy: 4.0, hz: 0.85 },
  { cx: -6.0, cy: 4.0, cz: -3.0, hx: 0.95, hy: 4.0, hz: 0.85 },
  { cx: 6.0, cy: 4.0, cz: -3.0, hx: 0.95, hy: 4.0, hz: 0.85 },
  { cx: -8.0, cy: 6.0, cz: -10.0, hx: 0.95, hy: 2.2, hz: 0.85 },
  { cx: 8.0, cy: 6.0, cz: -10.0, hx: 0.95, hy: 2.2, hz: 0.85 },

  // ZONA 4 & 5: Upper Sanctuary Courtyard (x: -8..+8, z: -24.6..-40.0, top at y = 4.0)
  { cx: 0, cy: 3.75, cz: -32.3, hx: 8.2, hy: 0.25, hz: 7.7 },
  // Dividing Boss Wall Left & Right of Central Boss Gate (leaving x = -2.6..+2.6 open when Boss Door unlocks!)
  { cx: -5.6, cy: 5.8, cz: -39.8, hx: 3.0, hy: 2.2, hz: 0.45 },
  { cx: 5.6, cy: 5.8, cz: -39.8, hx: 3.0, hy: 2.2, hz: 0.45 },
  { cx: -8.2, cy: 5.2, cz: -32.3, hx: 0.4, hy: 1.5, hz: 7.7 },
  { cx: 8.2, cy: 5.2, cz: -32.3, hx: 0.4, hy: 1.5, hz: 7.7 },

  // ZONA 6: Grand Boss Sanctum Arena (x: -10..+10, z: -39.8..-60.5, top at y = 4.0)
  { cx: 0, cy: 3.75, cz: -50.2, hx: 10.2, hy: 0.25, hz: 10.4 },
  { cx: 0, cy: 5.8, cz: -60.6, hx: 10.4, hy: 2.2, hz: 0.5 },
  { cx: -10.2, cy: 5.8, cz: -50.2, hx: 0.5, hy: 2.2, hz: 10.4 },
  { cx: 10.2, cy: 5.8, cz: -50.2, hx: 0.5, hy: 2.2, hz: 10.4 },
];

export const STAIR_RAMP = {
  cx: 0,
  cy: 1.85,
  cz: -4.0,
  hx: 2.3,
  hy: 0.25,
  hz: 2.95,
  rotX: Math.PI / 4,
};

export const STAIR_WALLS = [
  { cx: -2.45, cy: 2.0, cz: -4.0, hx: 0.28, hy: 2.2, hz: 2.1 },
  { cx: 2.45, cy: 2.0, cz: -4.0, hx: 0.28, hy: 2.2, hz: 2.1 },
];
