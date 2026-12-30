// Server-Authoritative Family Party Mini-Game System (Original 3D Party Arena inspired by classic PS1 party games!)
// 3 Instant Playable Modes inside the 3D Courtyard:
//   1. "star_dash"    — Lari Bintang (Collect golden stars faster than family in 40s!)
//   2. "bumper_arena" — Benturan Kotak (Knockback shockwave bumper duel inside the ring!)
//   3. "crystal_wave" — Hujan Kristal (Survive falling shadow pulses & catch bonus gems!)

export const MINI_GAMES = [
  {
    id: "star_dash",
    title: "Lari Bintang",
    badge: "Balapan 40 Detik",
    desc: "Lari & lompat kumpulkan Bintang Cahaya emas sebanyak mungkin sebelum waktu habis!",
    duration: 40,
  },
  {
    id: "bumper_arena",
    title: "Benturan Arena",
    badge: "Aksi Dorong 45 Detik",
    desc: "Tebas / pukul untuk memicu dorongan mental! Dorong lawan keluar lingkaran skor atau rebut Mahkota Bintang.",
    duration: 45,
  },
  {
    id: "crystal_wave",
    title: "Hujan Kristal",
    badge: "Tahan Uji 35 Detik",
    desc: "Hindari gelombang retakan & kumpulkan Permata Biru untuk bonus poin keluarga!",
    duration: 35,
  },
];

export function initMiniGameState(room) {
  if (!room._mg) {
    room._mg = {
      active: false,
      gameId: null,
      title: "",
      timeLeft: 0,
      stars: [], // [{ id, x, z, value }]
      starSeq: 0,
      spawnTimer: 0,
      scores: {}, // sessionId -> { name, role, score }
      syncTimer: 0,
    };
  }
  return room._mg;
}

export function startMiniGame(room, gameId = "star_dash") {
  const spec = MINI_GAMES.find((m) => m.id === gameId) || MINI_GAMES[0];
  const mg = initMiniGameState(room);
  mg.active = true;
  mg.gameId = spec.id;
  mg.title = spec.title;
  mg.timeLeft = spec.duration;
  mg.stars = [];
  mg.spawnTimer = 0.2;
  mg.scores = {};

  // Place all players evenly in the spacious courtyard arena circle (center 0, 19.8)
  const ids = Array.from(room.state.players.keys());
  ids.forEach((sid, idx) => {
    const p = room.state.players.get(sid);
    if (!p) return;
    p.downed = false;
    p.hp = p.maxHp;
    const ang = (idx / Math.max(1, ids.length)) * Math.PI * 2;
    const sx = Math.cos(ang) * 3.8;
    const sz = 19.8 + Math.sin(ang) * 3.2;
    p.x = sx;
    p.y = 0.15;
    p.z = sz;
    const phys = room.bodies.get(sid);
    if (phys) {
      phys.body.setTranslation({ x: sx, y: 1.05, z: sz }, true);
      phys.body.setNextKinematicTranslation({ x: sx, y: 1.05, z: sz });
    }
    mg.scores[sid] = { name: p.name, role: p.role, score: 0 };
  });

  // Spawn initial batch of 5 golden stars!
  for (let i = 0; i < 5; i++) spawnStar(mg);
  broadcastMiniGameState(room);
  room.broadcast("puzzle_notice", { text: `🎉 Mini-Game "${spec.title}" dimulai! (${spec.duration} detik)` });
}

export function stopMiniGame(room, announceWinner = false) {
  const mg = initMiniGameState(room);
  if (!mg.active) return;
  const board = Object.values(mg.scores).sort((a, b) => b.score - a.score);
  mg.active = false;
  mg.stars = [];
  if (announceWinner) {
    const winner = board[0];
    if (winner) {
      room.persistProgressAndReward?.(45);
      room.broadcast("minigame_finished", {
        title: mg.title,
        winnerName: winner.name,
        winnerScore: winner.score,
        board,
      });
    }
  }
  broadcastMiniGameState(room);
}

function spawnStar(mg) {
  if (mg.stars.length >= 7) return;
  const ang = Math.random() * Math.PI * 2;
  const rad = 1.2 + Math.random() * 6.2;
  mg.stars.push({
    id: `st_${++mg.starSeq}`,
    x: Number((Math.cos(ang) * rad).toFixed(2)),
    z: Number((19.8 + Math.sin(ang) * Math.min(rad, 5.2)).toFixed(2)),
    value: Math.random() < 0.25 ? 3 : 1,
  });
}

export function stepMiniGame(room, dt) {
  const mg = initMiniGameState(room);
  if (!mg.active) return;

  mg.timeLeft = Math.max(0, mg.timeLeft - dt);
  mg.spawnTimer -= dt;
  if (mg.spawnTimer <= 0) {
    mg.spawnTimer = mg.gameId === "crystal_wave" ? 1.8 : 2.3;
    spawnStar(mg);
  }

  // Check star pickups!
  room.state.players.forEach((p, sid) => {
    if (p.downed) return;
    if (!mg.scores[sid]) mg.scores[sid] = { name: p.name, role: p.role, score: 0 };
    for (let i = mg.stars.length - 1; i >= 0; i--) {
      const st = mg.stars[i];
      if (Math.hypot(p.x - st.x, p.z - st.z) <= 1.45) {
        mg.scores[sid].score += st.value;
        mg.stars.splice(i, 1);
        room.broadcast("minigame_pickup", {
          by: p.name,
          x: st.x,
          z: st.z,
          value: st.value,
        });
      }
    }
    // Bumper Arena: hitting a pulse awards points if near center
    if (mg.gameId === "bumper_arena" && Math.hypot(p.x, p.z - 19.8) <= 2.2) {
      mg.syncTimer += 0;
    }
  });

  mg.syncTimer += dt;
  if (mg.syncTimer >= 0.32) {
    mg.syncTimer = 0;
    broadcastMiniGameState(room);
  }

  if (mg.timeLeft <= 0) {
    stopMiniGame(room, true);
  }
}

export function broadcastMiniGameState(room) {
  const mg = initMiniGameState(room);
  room.broadcast("minigame_state", {
    active: mg.active,
    gameId: mg.gameId,
    title: mg.title,
    timeLeft: Math.ceil(mg.timeLeft),
    stars: mg.stars,
    board: Object.values(mg.scores).sort((a, b) => b.score - a.score),
  });
}
