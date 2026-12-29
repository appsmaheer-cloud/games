// Modular Server System: Legacy of Kain 90° Rune Block Flip/Tumble & Ancient Inscriptions
// Face 0: Bulan (Moon) | Face 1: Bintang (Star) | Face 2: Surya (Sun - TARGET!) | Face 3: Kabut (Mist)

export const RUNE_FACES = [
  { id: 0, name: "Bulan", symbol: "☾", color: "#60a5fa" },
  { id: 1, name: "Bintang", symbol: "✦", color: "#c084fc" },
  { id: 2, name: "Surya", symbol: "☀", color: "#f59e0b" },
  { id: 3, name: "Kabut", symbol: "〰", color: "#94a3b8" },
];

export const TARGET_BLOCK_FACE = 2; // Surya (Sun) must face UP on Left Plate!

export const ANCIENT_INSCRIPTIONS = {
  1: {
    id: "prasasti_gerbang",
    title: "Prasasti Gerbang Pelataran",
    subtitle: "Petunjuk Membuka Gerbang Utama Kastil",
    symbol: "☀",
    body: "Dua penjaga membuka jalan ke Aula Pilar:\n1. Di sisi KIRI, dorong Balok Rune ke Pelat Emas lalu GULINGKAN (Balik 90°) hingga lambang SURYA (☀) menghadap langit.\n2. Di sisi KANAN, gulirkan Drum Kayu hingga mengunci Pelat Biru.",
    objectiveShort: "Balik Balok ke lambang ☀ SURYA di Pelat Kiri & Drum di Pelat Kanan",
  },
  2: {
    id: "prasasti_cermin",
    title: "Prasasti Sinar & Cermin",
    subtitle: "Petunjuk Aula Pilar Cahaya",
    symbol: "✧",
    body: "Cahaya fajar memantul lurus:\n1. Injak & tahan Tuas Timur agar jeruji besi turun.\n2. Putar Cermin Kiri menembus jeruji menuju Cermin Kanan.\n3. Arahkan pantulan Cermin Kanan naik ke Kristal Fokus di atas tangga!",
    objectiveShort: "Injak Tuas Timur & putar 2 Cermin menuju Kristal Fokus",
  },
  3: {
    id: "prasasti_bayang",
    title: "Prasasti Jurang Dua Dunia",
    subtitle: "Petunjuk Jembatan Tak Kasatmata",
    symbol: "☾",
    body: "Mata biasa hanya melihat jurang kosong, namun di Dunia Bayang [Q] pijakan batu kuno masih utuh.\nBiarkan Anak masuk Dunia Bayang untuk menuntun langkah menuju Dua Pelat Kembar di seberang utara.",
    objectiveShort: "Masuk Dunia Bayang [Q] untuk melihat jembatan & injak Pelat Kembar",
  },
  4: {
    id: "prasasti_angka",
    title: "Prasasti Segel Tiga Angka",
    subtitle: "Petunjuk Pintu Pelataran Utara",
    symbol: "❖",
    body: "Tiga angka rahasia menjaga gerbang dalam:\n• Angka Pertama terukir di Dinding Cahaya Barat.\n• Angka Kedua hanya tampak di Dinding Timur saat masuk Dunia Bayang [Q].\n• Angka Ketiga bersinar pada Kristal Fokus.",
    objectiveShort: "Masukkan 3 Angka (Cahaya - Bayang - Kristal) di Altar Segel",
  },
  5: {
    id: "prasasti_bos",
    title: "Prasasti Segel Ilmu & Singgasana",
    subtitle: "Petunjuk Pintu Panglima Kabut Kuno",
    symbol: "♛",
    body: "Pintu Singgasana terbuka bagi keluarga yang saling bekerja sama menjawab 2 Segel Ilmu.\nDi dalam, gunakan Tangkis dan Jurus Gabungan saat Panglima Kabut Kuno mengangkat Perisai Bayang!",
    objectiveShort: "Buka 2 Segel Ilmu di Pintu Utara lalu kalahkan Panglima Kabut",
  },
};

export function tryFlipRuneBlock(room, sessionId, PUZZLE_POS, setKinematicPos) {
  const pz = room.state.puzzle;
  const player = room.state.players.get(sessionId);
  if (!player || player.downed) return false;

  const dist = Math.hypot(player.x - pz.blockX, player.z - pz.blockZ);
  if (dist > 2.75) {
    room.bodies.get(sessionId)?.client?.send("puzzle_notice", {
      text: "Dekati Balok Rune di sisi kiri halaman dulu untuk membalik balok 90°!",
    });
    return false;
  }

  // Flip/Tumble 90° along the direction from player -> block (Legacy of Kain style!),
  // unless the block is already centered on the plate (then tumble-rotate in place so it stays on plate!)
  const onPlate = Math.hypot(pz.blockX - PUZZLE_POS.blockPlate.x, pz.blockZ - PUZZLE_POS.blockPlate.z) <= PUZZLE_POS.blockPlate.radius + 0.15;
  if (!onPlate) {
    const dx = pz.blockX - player.x;
    const dz = pz.blockZ - player.z;
    let stepX = 0;
    let stepZ = 0;
    if (Math.abs(dx) > Math.abs(dz)) {
      stepX = Math.sign(dx || 1) * 1.15;
    } else {
      stepZ = Math.sign(dz || -1) * 1.15;
    }
    pz.blockX = Math.min(-1.5, Math.max(-10.4, pz.blockX + stepX));
    pz.blockZ = Math.min(26.2, Math.max(11.6, pz.blockZ + stepZ));

    // Snap onto plate if tumble lands close to plate!
    if (Math.hypot(pz.blockX - PUZZLE_POS.blockPlate.x, pz.blockZ - PUZZLE_POS.blockPlate.z) <= PUZZLE_POS.blockPlate.radius + 0.35) {
      pz.blockX = PUZZLE_POS.blockPlate.x;
      pz.blockZ = PUZZLE_POS.blockPlate.z;
    }
    setKinematicPos(room.blockBody, pz.blockX, 0.92, pz.blockZ);
  }

  pz.blockFace = ((pz.blockFace || 0) + 1) % 4;
  const faceMeta = RUNE_FACES[pz.blockFace];
  const nowOnPlate =
    Math.hypot(pz.blockX - PUZZLE_POS.blockPlate.x, pz.blockZ - PUZZLE_POS.blockPlate.z) <=
    PUZZLE_POS.blockPlate.radius + 0.15;

  pz.blockSolved = nowOnPlate && pz.blockFace === TARGET_BLOCK_FACE;

  room.broadcast("block_flipped", {
    by: player.name,
    blockFace: pz.blockFace,
    faceName: faceMeta.name,
    faceSymbol: faceMeta.symbol,
    onPlate: nowOnPlate,
    solved: pz.blockSolved,
    x: pz.blockX,
    z: pz.blockZ,
  });

  if (pz.blockSolved) {
    room.broadcast("combat_event", {
      type: "puzzle_solved",
      puzzle: "blockSolved",
      text: "Lambang ☀ SURYA aktif di Pelat Kiri! Balok Rune terkunci sempurna!",
    });
  } else {
    room.bodies.get(sessionId)?.client?.send("puzzle_notice", {
      text: nowOnPlate
        ? `Sisi atas sekarang: ${faceMeta.symbol} ${faceMeta.name}. Balik lagi sampai lambang ☀ SURYA menghadap atas!`
        : `Balok digulingkan 90° -> Sisi atas: ${faceMeta.symbol} ${faceMeta.name} (Target: ☀ SURYA di Pelat Kiri).`,
    });
  }
  return true;
}
