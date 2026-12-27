// Shared geometric layout for Tahap 1-3:
// "Aula Gerbang Cahaya" + "Anjungan Cermin Timur" + "Jurang Jembatan Bayang & Altar Segel Utara"

export const HALL_BOUNDS = {
  minX: -11.4,
  maxX: 11.4,
  minZ: -30.2,
  maxZ: 9.4,
};

export const SPAWN_POINTS = {
  ayah: { x: -2.4, y: 0.15, z: 4.8, yaw: Math.PI },
  anak: { x: 0.0, y: 0.15, z: 5.4, yaw: Math.PI },
  pemanah: { x: 2.4, y: 0.15, z: 4.8, yaw: Math.PI },
};

// Puzzle coordinates (shared between server physics & client 3D visuals)
export const PUZZLE_POS = {
  // Puzzle 1: Heavy Block & Pressure Plate (West nave floor)
  blockStart: { x: -8.4, y: 0.0, z: 4.6 },
  blockHalfSize: 1.05,
  blockPlate: { x: -8.4, y: 0.0, z: -1.2, radius: 1.15 },

  // Puzzle 2: Hold Lever & East Mirror Alcove Gate (East nave floor)
  lever: { x: 5.0, y: 0.0, z: 4.2, radius: 1.75 },
  eastGateCollider: { cx: 7.4, cy: 2.0, cz: 0.0, hx: 0.35, hy: 2.0, hz: 2.6 },
  eastLatchPlate: { x: 9.5, y: 0.0, z: 1.6, radius: 1.35 },

  // Puzzle 4: Light Beam & 2 Rotating Mirrors -> Focus Crystal
  lightSource: { x: -11.6, y: 1.35, z: 1.6 },
  mirror1: { x: -3.6, y: 0.0, z: 1.6, targetStep: 2 }, // East-ish toward Mirror 2
  mirror2: { x: 9.2, y: 0.0, z: 1.6, targetStep: 7 }, // Up-North-West toward Balcony Focus Crystal
  focusCrystal: { x: 0.0, y: 4.9, z: -6.1 },

  // North Balcony Gate (opens when Puzzle 1 + 2 + 4 are solved!)
  northGateCollider: { cx: 0.0, cy: 6.0, cz: -14.1, hx: 2.4, hy: 2.2, hz: 0.45 },

  // Puzzle 3: Invisible Shadow Bridge zig-zag segments across the North Chasm (y = 4.0)
  shadowBridgeSegments: [
    // Seg 1: straight North from gate (x = 0, z = -13.8..-17.6)
    { cx: 0.0, cy: 3.75, cz: -15.7, hx: 1.35, hy: 0.25, hz: 1.95 },
    // Seg 2: turn West (x = -4.2..+1.3, z = -17.6)
    { cx: -1.45, cy: 3.75, cz: -17.6, hx: 2.85, hy: 0.25, hz: 1.25 },
    // Seg 3: advance North along West lane (x = -4.0, z = -17.6..-21.6)
    { cx: -4.0, cy: 3.75, cz: -19.6, hx: 1.35, hy: 0.25, hz: 2.05 },
    // Seg 4: shift East across chasm (x = -4.0..+1.6, z = -21.6)
    { cx: -1.2, cy: 3.75, cz: -21.6, hx: 2.9, hy: 0.25, hz: 1.25 },
    // Seg 5: final approach into North Altar (x = +1.4, z = -21.6..-24.8)
    { cx: 1.4, cy: 3.75, cz: -23.2, hx: 1.35, hy: 0.25, hz: 1.75 },
  ],

  // Twin co-op arrival plates on the North Chasm Altar
  altarPlateLeft: { x: -2.2, y: 4.0, z: -26.2, radius: 1.4 },
  altarPlateRight: { x: 2.2, y: 4.0, z: -26.2, radius: 1.4 },

  // Puzzle 5: 3-Digit Dual-World Runes & Altar Keypad
  runeLight: { x: -9.2, y: 5.5, z: -13.3 }, // Digit 1: visible in Light World
  runeShadow: { x: 9.2, y: 5.5, z: -13.3 }, // Digit 2: visible ONLY in Shadow World
  keypadAltar: { x: 0.0, y: 4.0, z: -28.4, radius: 2.8 },
};

// Static always-on world colliders
export const STATIC_COLLIDERS = [
  // Main floor (x: -12..12, z: -10..10, top at y = 0)
  { cx: 0, cy: -0.5, cz: 0, hx: 12.2, hy: 0.5, hz: 10.5 },

  // Elevated North Balcony floor (x: -12..12, z: -14..-6, top at y = 4.0)
  { cx: 0, cy: 3.75, cz: -10.0, hx: 12.2, hy: 0.25, hz: 4.0 },

  // Under-balcony solid stone plinths flanking the central stairs
  { cx: -7.35, cy: 2.0, cz: -10.0, hx: 4.65, hy: 2.0, hz: 4.0 },
  { cx: 7.35, cy: 2.0, cz: -10.0, hx: 4.65, hy: 2.0, hz: 4.0 },

  // North Balcony Wall Left & Right of the Central Doorway (leaving x = -2.1..+2.1 open when gate opens!)
  { cx: -7.2, cy: 6.0, cz: -14.2, hx: 5.1, hy: 3.0, hz: 0.5 },
  { cx: 7.2, cy: 6.0, cz: -14.2, hx: 5.1, hy: 3.0, hz: 0.5 },

  // North Chasm Sanctuary Altar platform across the abyss (x: -6..+6, z: -24.6..-30.6, top at y = 4.0)
  { cx: 0, cy: 3.75, cz: -27.6, hx: 6.2, hy: 0.25, hz: 3.0 },
  // Altar back & side low railings so players don't walk off the far North edge
  { cx: 0, cy: 5.0, cz: -30.6, hx: 6.4, hy: 1.5, hz: 0.4 },
  { cx: -6.2, cy: 5.0, cz: -27.6, hx: 0.4, hy: 1.5, hz: 3.0 },
  { cx: 6.2, cy: 5.0, cz: -27.6, hx: 0.4, hy: 1.5, hz: 3.0 },

  // South entrance wall (z = 10)
  { cx: 0, cy: 4.0, cz: 10.2, hx: 12.5, hy: 5.0, hz: 0.5 },
  // West wall (x = -12)
  { cx: -12.2, cy: 4.0, cz: -2.0, hx: 0.5, hy: 5.0, hz: 13.0 },
  // East wall (x = +12)
  { cx: 12.2, cy: 4.0, cz: -2.0, hx: 0.5, hy: 5.0, hz: 13.0 },

  // East Mirror Alcove permanent side walls (boxing x = 7.4..12, z = -2.6..+2.6 so only the front gate at x = 7.4 enters!)
  { cx: 9.7, cy: 2.0, cz: -2.7, hx: 2.4, hy: 2.0, hz: 0.3 },
  { cx: 9.7, cy: 2.0, cz: 2.7, hx: 2.4, hy: 2.0, hz: 0.3 },

  // Balcony stone railings along z = -6.0 (leaving central opening x = -2.4..2.4 for stairs)
  { cx: -7.2, cy: 4.55, cz: -6.0, hx: 4.7, hy: 0.6, hz: 0.3 },
  { cx: 7.2, cy: 4.55, cz: -6.0, hx: 4.7, hy: 0.6, hz: 0.3 },

  // Giant Nave Pillars (4 main floor pillars)
  { cx: -6.0, cy: 4.0, cz: 2.0, hx: 1.05, hy: 4.0, hz: 0.9 },
  { cx: 6.0, cy: 4.0, cz: 2.0, hx: 1.05, hy: 4.0, hz: 0.9 },
  { cx: -6.0, cy: 4.0, cz: -3.0, hx: 1.05, hy: 4.0, hz: 0.9 },
  { cx: 6.0, cy: 4.0, cz: -3.0, hx: 1.05, hy: 4.0, hz: 0.9 },

  // Upper Balcony Pillars (2)
  { cx: -8.0, cy: 6.0, cz: -10.0, hx: 1.0, hy: 2.2, hz: 0.9 },
  { cx: 8.0, cy: 6.0, cz: -10.0, hx: 1.0, hy: 2.2, hz: 0.9 },

  // Decorative crates/barrels clusters
  { cx: -10.4, cy: 0.8, cz: 7.2, hx: 0.9, hy: 0.8, hz: 0.9 },
  { cx: 9.8, cy: 0.8, cz: 5.8, hx: 1.0, hy: 0.8, hz: 1.0 },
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
