// Shared geometric layout for Tahap 1: "Aula Gerbang Cahaya"
// Used by Rapier3D server colliders so physics matches KayKit Dungeon visuals 1:1.

export const HALL_BOUNDS = {
  minX: -11.4,
  maxX: 11.4,
  minZ: -13.2,
  maxZ: 9.4,
};

export const SPAWN_POINTS = {
  ayah: { x: -2.4, y: 0.15, z: 4.8, yaw: Math.PI },
  anak: { x: 0.0, y: 0.15, z: 5.4, yaw: Math.PI },
  pemanah: { x: 2.4, y: 0.15, z: 4.8, yaw: Math.PI },
};

// Static box colliders: { cx, cy, cz, hx, hy, hz, rotX? }
export const STATIC_COLLIDERS = [
  // Main floor (x: -12..12, z: -10..10, top at y = 0)
  { cx: 0, cy: -0.5, cz: 0, hx: 12.2, hy: 0.5, hz: 10.5 },

  // Elevated North Balcony floor (x: -12..12, z: -14..-6, top at y = 4.0)
  { cx: 0, cy: 3.75, cz: -10.0, hx: 12.2, hy: 0.25, hz: 4.0 },

  // Under-balcony solid stone plinths flanking the central stairs (x: -12..-2.7 and 2.7..12, z: -14..-6)
  { cx: -7.35, cy: 2.0, cz: -10.0, hx: 4.65, hy: 2.0, hz: 4.0 },
  { cx: 7.35, cy: 2.0, cz: -10.0, hx: 4.65, hy: 2.0, hz: 4.0 },

  // Outer Perimeter Walls
  // North balcony back wall (z = -14)
  { cx: 0, cy: 4.0, cz: -14.2, hx: 12.5, hy: 5.0, hz: 0.5 },
  // South entrance wall (z = 10)
  { cx: 0, cy: 4.0, cz: 10.2, hx: 12.5, hy: 5.0, hz: 0.5 },
  // West wall (x = -12)
  { cx: -12.2, cy: 4.0, cz: -2.0, hx: 0.5, hy: 5.0, hz: 13.0 },
  // East wall (x = +12)
  { cx: 12.2, cy: 4.0, cz: -2.0, hx: 0.5, hy: 5.0, hz: 13.0 },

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

  // Decorative crates/barrels clusters on the sides
  { cx: -9.8, cy: 0.8, cz: 5.5, hx: 1.0, hy: 0.8, hz: 1.0 },
  { cx: 9.8, cy: 0.8, cz: 5.2, hx: 1.0, hy: 0.8, hz: 1.0 },
];

// Grand staircase ramp: rises from z = -2.0 (y = 0.0) to z = -6.0 (y = 4.0)
// Width: x = -2.3..2.3, length = 4.0, height = 4.0 -> 45 deg incline
export const STAIR_RAMP = {
  cx: 0,
  cy: 1.85,
  cz: -4.0,
  hx: 2.3,
  hy: 0.25,
  hz: 2.95, // slightly longer than sqrt(4^2+4^2)/2 = 2.83 for seamless entry/exit
  rotX: Math.PI / 4, // +45 deg around X so -Z goes up (+Y)
};

// Side walls flanking the staircase
export const STAIR_WALLS = [
  { cx: -2.45, cy: 2.0, cz: -4.0, hx: 0.28, hy: 2.2, hz: 2.1 },
  { cx: 2.45, cy: 2.0, cz: -4.0, hx: 0.28, hy: 2.2, hz: 2.1 },
];
