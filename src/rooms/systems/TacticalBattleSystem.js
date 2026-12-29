/**
 * Server-Authoritative Tactical RPG Combat System (Digimon World PS1 Style + Real-Time Direct Control!)
 * Combines real-time 3D movement & positioning with Order Points (OP), Target Lock,
 * Named Role Techniques, Tactical Guard, Recovery Potion, and the iconic "FINISH!" Finisher.
 */

export const ROLE_TECHNIQUES = {
  ayah: {
    id: "tebasan_surya",
    name: "Tebasan Surya Agung",
    opCost: 25,
    range: 4.0,
    aoeRadius: 3.8,
    baseDamage: 34,
    color: "#f59e0b",
  },
  ibu: {
    id: "doa_zamrud",
    name: "Doa Cahaya Zamrud",
    opCost: 25,
    range: 5.0,
    aoeRadius: 4.6,
    baseDamage: 26,
    healAmount: 30,
    color: "#10b981",
  },
  tabib: {
    id: "doa_zamrud",
    name: "Doa Cahaya Zamrud",
    opCost: 25,
    range: 5.0,
    aoeRadius: 4.6,
    baseDamage: 26,
    healAmount: 30,
    color: "#10b981",
  },
  anak: {
    id: "tombak_bayang",
    name: "Tombak Bintang Bayang",
    opCost: 25,
    range: 8.5,
    aoeRadius: 2.6,
    baseDamage: 33,
    breaksBossShield: true,
    color: "#38bdf8",
  },
  kakak: {
    id: "hujan_panah",
    name: "Hujan Panah Elang",
    opCost: 25,
    range: 9.2,
    maxTargets: 3,
    baseDamage: 26,
    color: "#a855f7",
  },
  pemanah: {
    id: "hujan_panah",
    name: "Hujan Panah Elang",
    opCost: 25,
    range: 9.2,
    maxTargets: 3,
    baseDamage: 26,
    color: "#a855f7",
  },
};

export function getPlayerOpState(room, sessionId) {
  if (!room._tacticalOp) room._tacticalOp = new Map();
  if (!room._tacticalOp.has(sessionId)) {
    room._tacticalOp.set(sessionId, { op: 70, cooldown: 0, guardTimer: 0, syncAccum: 0 });
  }
  return room._tacticalOp.get(sessionId);
}

export function stepTacticalBattleSystem(room, dt) {
  if (!room._tacticalOp) room._tacticalOp = new Map();
  room.state.players.forEach((player, sid) => {
    if (player.downed) return;
    const st = getPlayerOpState(room, sid);
    st.cooldown = Math.max(0, st.cooldown - dt);
    if (st.guardTimer > 0) {
      st.guardTimer = Math.max(0, st.guardTimer - dt);
      player.blocking = true;
    }
    const prevOp = Math.round(st.op);
    st.op = Math.min(100, st.op + dt * 10.5);
    st.syncAccum += dt;
    if (st.syncAccum >= 0.5 && Math.round(st.op) !== prevOp) {
      st.syncAccum = 0;
      const client = room.bodies.get(sid)?.client;
      client?.send("tactical_op", { op: Math.round(st.op) });
    }
  });
}

function findTargetEnemy(room, player, preferredId, maxDist = 9.5) {
  if (preferredId && room.state.enemies.has(preferredId)) {
    const en = room.state.enemies.get(preferredId);
    const act = room.enemyActors.get(preferredId);
    if (en && act && !act.dying && Math.hypot(en.x - player.x, en.z - player.z) <= maxDist + 2.0) {
      return { id: preferredId, enemy: en, actor: act };
    }
  }
  let best = null;
  let bestD = maxDist;
  room.state.enemies.forEach((en, eid) => {
    const act = room.enemyActors.get(eid);
    if (!act || act.dying) return;
    const d = Math.hypot(en.x - player.x, en.z - player.z);
    if (d <= bestD) {
      bestD = d;
      best = { id: eid, enemy: en, actor: act };
    }
  });
  return best;
}

export function handleTacticalCommand(room, client, payload = {}) {
  const sessionId = client.sessionId;
  const player = room.state.players.get(sessionId);
  const phys = room.bodies.get(sessionId);
  if (!player || !phys || player.downed) return;

  const st = getPlayerOpState(room, sessionId);
  if (st.cooldown > 0.05) return;

  const cmd = String(payload.command || "strike");
  const target = findTargetEnemy(room, player, payload.targetId, 10.0);

  // Face locked enemy automatically for authentic RPG target focus
  if (target) {
    player.yaw = Math.atan2(target.enemy.x - player.x, target.enemy.z - player.z);
  }

  if (cmd === "strike") {
    st.cooldown = 0.28;
    st.op = Math.min(100, st.op + 12);
    // Close small gap safely using Rapier character controller if within 3.4m
    if (target) {
      const dx = target.enemy.x - player.x;
      const dz = target.enemy.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.55 && dist <= 3.8) {
        const step = Math.min(1.4, dist - 1.35);
        phys.controller.computeColliderMovement(
          phys.collider,
          { x: (dx / dist) * step, y: 0, z: (dz / dist) * step },
          undefined,
          (0x0002 << 16) | 0x0001
        );
        const corr = phys.controller.computedMovement();
        const cur = phys.body.translation();
        phys.body.setNextKinematicTranslation({ x: cur.x + corr.x, y: cur.y, z: cur.z + corr.z });
        player.x = cur.x + corr.x;
        player.z = cur.z + corr.z;
      }
    }
    const inp = room.inputs.get(sessionId);
    if (inp) {
      inp.attackQueued = true;
      inp.attackYaw = player.yaw;
    }
    client.send("tactical_op", { op: Math.round(st.op) });
    return;
  }

  if (cmd === "guard") {
    st.cooldown = 0.45;
    st.guardTimer = 1.65;
    st.op = Math.min(100, st.op + 18);
    player.blocking = true;
    room.broadcast("tactical_event", {
      type: "guard_stance",
      playerId: sessionId,
      playerName: player.name,
      label: "SIAGA BERTAHAN +18 OP",
      x: player.x,
      y: player.y + 1.5,
      z: player.z,
    });
    client.send("tactical_op", { op: Math.round(st.op) });
    return;
  }

  if (cmd === "potion") {
    if (st.op < 25) {
      client.send("puzzle_notice", { text: "Butuh 25 OP untuk memakai Ramuan Taktis!" });
      return;
    }
    st.op -= 25;
    st.cooldown = 0.55;
    const heal = 38;
    player.hp = Math.min(player.maxHp, player.hp + heal);
    phys.useItemTimer = 0.42;
    phys.actionAnim = "use_item";
    room.broadcast("tactical_event", {
      type: "potion_heal",
      playerId: sessionId,
      playerName: player.name,
      heal,
      label: `Ramuan Cahaya +${heal} HP`,
      x: player.x,
      y: player.y + 1.4,
      z: player.z,
    });
    client.send("tactical_op", { op: Math.round(st.op) });
    return;
  }

  if (cmd === "skill") {
    const tech = ROLE_TECHNIQUES[player.role] || ROLE_TECHNIQUES.ayah;
    if (st.op < tech.opCost) {
      client.send("puzzle_notice", { text: `Butuh ${tech.opCost} OP untuk ${tech.name}!` });
      return;
    }
    st.op -= tech.opCost;
    st.cooldown = 0.55;
    phys.coopTimer = 0.48;
    phys.actionAnim = "attack3";
    room.state.teamEnergy = Math.min(100, (room.state.teamEnergy || 0) + 18);

    const scale = 1 + (player.weaponUpgrade || 0) * 0.08 + (player.level || 1) * 0.02;
    const dmg = Math.round(tech.baseDamage * scale);

    if (tech.healAmount) {
      room.state.players.forEach((ally) => {
        if (!ally.downed && Math.hypot(ally.x - player.x, ally.z - player.z) <= 8.0) {
          ally.hp = Math.min(ally.maxHp, ally.hp + tech.healAmount);
        }
      });
    }

    if (tech.breaksBossShield && room.state.puzzle?.bossShield) {
      room.state.puzzle.bossShield = false;
    }

    let hitCount = 0;
    const cx = target ? target.enemy.x : player.x + Math.sin(player.yaw) * 2.2;
    const cz = target ? target.enemy.z : player.z + Math.cos(player.yaw) * 2.2;

    room.state.enemies.forEach((en, eid) => {
      const act = room.enemyActors.get(eid);
      if (!act || act.dying) return;
      if (tech.maxTargets && hitCount >= tech.maxTargets) return;
      const dCenter = Math.hypot(en.x - cx, en.z - cz);
      const dPlayer = Math.hypot(en.x - player.x, en.z - player.z);
      if (dCenter <= (tech.aoeRadius || 4.0) || (tech.maxTargets && dPlayer <= tech.range)) {
        hitCount++;
        act.stunTimer = Math.max(act.stunTimer || 0, 0.9);
        room.applyDamageToEnemy(
          eid,
          dmg,
          en.x - player.x || 0.1,
          en.z - player.z || 1,
          4.8,
          sessionId,
          3
        );
      }
    });

    room.broadcast("tactical_event", {
      type: "skill_cast",
      playerId: sessionId,
      role: player.role,
      skillName: tech.name,
      damage: dmg,
      heal: tech.healAmount || 0,
      color: tech.color,
      x: cx,
      y: player.y + 0.9,
      z: cz,
    });
    client.send("tactical_op", { op: Math.round(st.op) });
    return;
  }

  if (cmd === "finish") {
    const enemyLow = target && target.enemy.hp <= Math.max(30, target.enemy.maxHp * 0.42);
    const teamFull = (room.state.teamEnergy || 0) >= 100;
    if (!enemyLow && !teamFull && st.op < 50) {
      client.send("puzzle_notice", {
        text: "FINISH! aktif saat HP musuh <= 40%, Energi Tim 100%, atau 50 OP!",
      });
      return;
    }
    if (teamFull) room.state.teamEnergy = 0;
    else st.op = Math.max(0, st.op - (enemyLow ? 20 : 50));

    st.cooldown = 0.65;
    phys.coopTimer = 0.55;
    phys.invulnTimer = 0.9;
    phys.actionAnim = "coop_cast";

    if (room.state.puzzle?.bossShield) {
      room.state.puzzle.bossShield = false;
    }

    const finDmg = Math.round(62 * (1 + (player.weaponUpgrade || 0) * 0.08));
    const fx = target ? target.enemy.x : player.x;
    const fz = target ? target.enemy.z : player.z;

    room.state.enemies.forEach((en, eid) => {
      const act = room.enemyActors.get(eid);
      if (!act || act.dying) return;
      const dx = en.x - fx;
      const dz = en.z - fz;
      if (Math.hypot(dx, dz) <= 5.5) {
        act.stunTimer = 1.4;
        room.applyDamageToEnemy(eid, finDmg, dx || 0.1, dz || 1, 6.5, sessionId, 3);
      }
    });

    room.broadcast("tactical_event", {
      type: "finish_cast",
      playerId: sessionId,
      role: player.role,
      skillName: "★ FINISH! JURUS PAMUNGKAS",
      damage: finDmg,
      x: fx,
      y: player.y + 1.0,
      z: fz,
    });
    client.send("tactical_op", { op: Math.round(st.op) });
  }
}
