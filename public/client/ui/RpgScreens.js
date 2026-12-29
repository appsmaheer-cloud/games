// Modular RPG Screens:
// 1. Server Dropdown Sync (Server 1..4 with live player counts!)
// 2. RPG Paper-Doll + 64x64 Icon Slot Grid Bag Renderer
// 3. Illustrated Ancient Inscription Modal ("Baca Prasasti")

export const PRESET_SERVERS = [
  { code: "KUIL01", name: "Server 1 — Kastil Surya" },
  { code: "CAHAYA02", name: "Server 2 — Pelataran Cahaya" },
  { code: "KELUARGA03", name: "Server 3 — Aula Keluarga" },
  { code: "PRIVAT", name: "Server 4 — Ruang Privat Akun" },
];

export function populateServerDropdown(selectEl, inputRoomEl, liveRooms = [], familyCode = "") {
  if (!selectEl || !inputRoomEl) return;
  const counts = new Map();
  liveRooms.forEach((r) => counts.set(r.roomCode, r));

  const prevVal = selectEl.value || inputRoomEl.value || "KUIL01";
  selectEl.innerHTML = "";

  PRESET_SERVERS.forEach((srv) => {
    const actualCode = srv.code === "PRIVAT" ? (familyCode || "PRIVAT01").toUpperCase() : srv.code;
    const live = counts.get(actualCode);
    const opt = document.createElement("option");
    opt.value = actualCode;
    opt.textContent = live
      ? `${srv.name} (${live.playerCount}/${live.maxClients || 4} Online · Bab ${live.chapter})`
      : `${srv.name} (0/4 Online)`;
    selectEl.appendChild(opt);
  });

  // Also append any custom active room not in presets
  liveRooms.forEach((r) => {
    if (!Array.from(selectEl.options).some((o) => o.value === r.roomCode)) {
      const opt = document.createElement("option");
      opt.value = r.roomCode;
      opt.textContent = `Room ${r.roomCode} (${r.playerCount}/${r.maxClients || 4} Online · Bab ${r.chapter})`;
      selectEl.appendChild(opt);
    }
  });

  if (Array.from(selectEl.options).some((o) => o.value === prevVal)) {
    selectEl.value = prevVal;
  } else {
    selectEl.selectedIndex = 0;
  }
  inputRoomEl.value = selectEl.value;
}

let inspectedItemKey = "";

export function renderPaperDollAndBag({
  tab,
  me,
  room,
  hero,
  ARMOR_SETS,
  RARITY_META,
  COSMETIC_CLOAKS,
  ACHIEVEMENTS,
  MAX_UPGRADE_LEVEL,
  SVG_ICONS,
  shards,
  unlockedCosmetics,
  achievements,
  getAppearancesForRole,
  getUpgradeCost,
  colTabContent,
  paperDollLeftEl,
  paperDollRightEl,
}) {
  const curWeapon = hero.weapons.find((w) => w.id === me.weaponId) || hero.weapons[0];
  const curArmor = ARMOR_SETS[me.armorId] || Object.values(ARMOR_SETS)[0];
  const curAura = COSMETIC_CLOAKS.find((c) => c.id === me.cosmeticAuraId) || COSMETIC_CLOAKS[0];

  // Update 4 Paper-Doll Slots flanking the 3D Hero!
  if (paperDollLeftEl && paperDollRightEl) {
    paperDollLeftEl.innerHTML = `
      <div class="pd-slot rarity-${curWeapon.rarity || "biasa"}" title="Senjata: ${curWeapon.name}">
        ${SVG_ICONS.sword}
        <span class="pd-slot-lbl">Senjata</span>
        ${(me.weaponUpgrade || 0) > 0 ? `<span class="pd-slot-up">+${me.weaponUpgrade}</span>` : ""}
      </div>
      <div class="pd-slot rarity-${curArmor.rarity || "biasa"}" title="Zirah: ${curArmor.name}">
        ${SVG_ICONS.shield}
        <span class="pd-slot-lbl">Zirah</span>
        ${(me.armorUpgrade || 0) > 0 ? `<span class="pd-slot-up">+${me.armorUpgrade}</span>` : ""}
      </div>
    `;
    paperDollRightEl.innerHTML = `
      <div class="pd-slot" title="Kostum Peran">
        ${SVG_ICONS.fortress}
        <span class="pd-slot-lbl">Kostum</span>
      </div>
      <div class="pd-slot rarity-${curAura.rarity || "biasa"}" title="Aura: ${curAura.name}">
        ${SVG_ICONS.spark}
        <span class="pd-slot-lbl">Aura</span>
      </div>
    `;
  }

  if (tab === "inventory") {
    const items = [
      ...hero.weapons.map((w) => ({
        key: `w:${w.id}`,
        kind: "weapon",
        id: w.id,
        name: w.name,
        rarity: w.rarity || "biasa",
        desc: w.desc,
        source: w.source || "Kuil Kuno",
        iconHtml: SVG_ICONS.sword,
        equipped: me.weaponId === w.id,
        upLv: me.weaponId === w.id ? me.weaponUpgrade || 0 : 0,
      })),
      ...Object.values(ARMOR_SETS).map((a) => ({
        key: `a:${a.id}`,
        kind: "armor",
        id: a.id,
        name: a.name,
        rarity: a.rarity || "biasa",
        desc: a.desc,
        source: a.source || "Kuil Kuno",
        iconHtml: SVG_ICONS.shield,
        equipped: me.armorId === a.id,
        upLv: me.armorId === a.id ? me.armorUpgrade || 0 : 0,
      })),
    ];

    if (!items.some((it) => it.key === inspectedItemKey)) {
      inspectedItemKey = `w:${curWeapon.id}`;
    }
    const sel = items.find((it) => it.key === inspectedItemKey) || items[0];
    const rMeta = RARITY_META[sel.rarity] || RARITY_META.biasa;
    const cost = getUpgradeCost(sel.upLv);

    const ws = document.createElement("div");
    ws.className = "rpg-bag-workspace";

    const grid = document.createElement("div");
    grid.className = "rpg-slot-grid";
    items.forEach((it) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `rpg-item-tile rarity-${it.rarity}${it.key === sel.key ? " selected" : ""}`;
      tile.innerHTML = `
        ${it.equipped ? '<span class="rpg-tile-eq">✓</span>' : ""}
        ${it.upLv > 0 ? `<span class="rpg-tile-up">+${it.upLv}</span>` : ""}
        ${it.iconHtml}
        <span class="rpg-tile-name">${it.name}</span>
      `;
      tile.addEventListener("click", () => {
        inspectedItemKey = it.key;
        renderPaperDollAndBag({
          tab, me, room, hero, ARMOR_SETS, RARITY_META, COSMETIC_CLOAKS, ACHIEVEMENTS,
          MAX_UPGRADE_LEVEL, SVG_ICONS, shards, unlockedCosmetics, achievements,
          getAppearancesForRole, getUpgradeCost, colTabContent, paperDollLeftEl, paperDollRightEl,
        });
      });
      grid.appendChild(tile);
    });

    const insp = document.createElement("div");
    insp.className = "rpg-inspector-bar";
    insp.innerHTML = `
      <div class="rpg-insp-info">
        <div class="rpg-insp-title">
          <span>${sel.name}${sel.upLv > 0 ? ` +${sel.upLv}` : ""}</span>
          <span class="col-rarity ${sel.rarity}">${rMeta.label}</span>
        </div>
        <div class="rpg-insp-desc">${sel.desc}</div>
        <div class="rpg-insp-src">Sumber: ${sel.source}</div>
      </div>
      <div class="rpg-insp-actions">
        <button type="button" class="col-act-btn ${sel.equipped ? "active-state" : "primary"}" id="btn-insp-equip">
          ${sel.equipped ? "Dipakai" : "Pakai"}
        </button>
        ${
          sel.equipped
            ? `<button type="button" class="col-act-btn primary" id="btn-insp-up" ${
                sel.upLv >= MAX_UPGRADE_LEVEL || shards < cost ? "disabled" : ""
              }>${sel.upLv >= MAX_UPGRADE_LEVEL ? "Maks +5" : `Tempa +${sel.upLv + 1} (${cost})`}</button>`
            : ""
        }
      </div>
    `;

    colTabContent.innerHTML = "";
    ws.appendChild(grid);
    ws.appendChild(insp);
    colTabContent.appendChild(ws);

    insp.querySelector("#btn-insp-equip")?.addEventListener("click", () => {
      if (sel.kind === "weapon") room.send("change_loadout", { weaponId: sel.id });
      else room.send("change_loadout", { armorId: sel.id });
    });
    insp.querySelector("#btn-insp-up")?.addEventListener("click", () => {
      if (sel.kind === "weapon") room.send("upgrade_weapon", { weaponId: sel.id });
      else room.send("upgrade_armor", { armorId: sel.id });
    });
    return true;
  }

  if (tab === "cosmetics") {
    const items = [
      ...getAppearancesForRole(me.role).map((app) => ({
        key: `app:${app.id}`,
        kind: "appearance",
        id: app.id,
        name: app.name,
        rarity: "biasa",
        desc: "Mengubah pakaian, helm, dan jubah karakter (0% ubah stat).",
        source: "Koleksi Peran",
        owned: true,
        equipped: me.appearanceId === app.id,
        swatch: app.swatch,
      })),
      ...COSMETIC_CLOAKS.map((c) => ({
        key: `aura:${c.id}`,
        kind: "aura",
        id: c.id,
        name: c.name,
        rarity: c.rarity || "biasa",
        desc: "Efek pendaran cincin aura karakter (0% ubah stat).",
        source: c.source,
        owned: unlockedCosmetics.includes(c.id),
        equipped: me.cosmeticAuraId === c.id,
      })),
    ];

    if (!items.some((it) => it.key === inspectedItemKey)) {
      inspectedItemKey = items[0]?.key || "";
    }
    const sel = items.find((it) => it.key === inspectedItemKey) || items[0];
    const rMeta = RARITY_META[sel.rarity] || RARITY_META.biasa;

    const ws = document.createElement("div");
    ws.className = "rpg-bag-workspace";
    const grid = document.createElement("div");
    grid.className = "rpg-slot-grid";

    items.forEach((it) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `rpg-item-tile rarity-${it.rarity}${it.key === sel.key ? " selected" : ""}${!it.owned ? " locked" : ""}`;
      tile.innerHTML = `
        ${it.equipped ? '<span class="rpg-tile-eq">✓</span>' : ""}
        ${
          it.swatch
            ? `<span style="width:18px;height:18px;border-radius:50%;background:${it.swatch};border:1.5px solid #1e293b"></span>`
            : SVG_ICONS.spark
        }
        <span class="rpg-tile-name">${it.name}</span>
      `;
      tile.addEventListener("click", () => {
        inspectedItemKey = it.key;
        renderPaperDollAndBag({
          tab, me, room, hero, ARMOR_SETS, RARITY_META, COSMETIC_CLOAKS, ACHIEVEMENTS,
          MAX_UPGRADE_LEVEL, SVG_ICONS, shards, unlockedCosmetics, achievements,
          getAppearancesForRole, getUpgradeCost, colTabContent, paperDollLeftEl, paperDollRightEl,
        });
      });
      grid.appendChild(tile);
    });

    const insp = document.createElement("div");
    insp.className = "rpg-inspector-bar";
    insp.innerHTML = `
      <div class="rpg-insp-info">
        <div class="rpg-insp-title"><span>${sel.name}</span><span class="col-rarity ${sel.rarity}">${rMeta.label}</span></div>
        <div class="rpg-insp-desc">${sel.desc}</div>
        <div class="rpg-insp-src">Sumber: ${sel.source}</div>
      </div>
      <div class="rpg-insp-actions">
        <button type="button" class="col-act-btn ${sel.equipped ? "active-state" : sel.owned ? "primary" : ""}" id="btn-insp-cos" ${!sel.owned ? "disabled" : ""}>
          ${sel.equipped ? "Dipakai" : sel.owned ? "Pakai Kostum" : "Terkunci"}
        </button>
      </div>
    `;

    colTabContent.innerHTML = "";
    ws.appendChild(grid);
    ws.appendChild(insp);
    colTabContent.appendChild(ws);

    insp.querySelector("#btn-insp-cos")?.addEventListener("click", () => {
      if (sel.kind === "appearance") room.send("change_appearance", { appearanceId: sel.id });
      else room.send("equip_cosmetic", { cosmeticAuraId: sel.id });
    });
    return true;
  }

  return false;
}
