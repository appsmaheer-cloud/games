// Crisp Vector Artwork Cards for Character Select Skins & 3D Accessories
// Replaces plain text buttons with real clickable visual thumbnail tiles!

const HEAD_SVGS = {
  none: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="18" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="5 5"/><line x1="20" y1="44" x2="44" y2="20" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/></svg>`,
  mahkota_emas: `<svg viewBox="0 0 64 64"><path d="M12 44 L16 20 L26 32 L32 14 L38 32 L48 20 L52 44 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/><rect x="12" y="42" width="40" height="8" rx="3" fill="#d97706"/><circle cx="32" cy="46" r="2.5" fill="#fef3c7"/><circle cx="22" cy="46" r="2" fill="#fef3c7"/><circle cx="42" cy="46" r="2" fill="#fef3c7"/></svg>`,
  tiara_zamrud: `<svg viewBox="0 0 64 64"><path d="M10 42 Q32 16 54 42" fill="none" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/><path d="M18 39 Q32 24 46 39" fill="none" stroke="#fde68a" stroke-width="2.2"/><polygon points="32,14 40,26 32,36 24,26" fill="#10b981" stroke="#047857" stroke-width="2"/><polygon points="32,18 36,26 32,31" fill="#6ee7b7"/></svg>`,
  topi_bintang: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="45" rx="24" ry="7" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/><path d="M18 44 L34 10 L46 44 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="2" stroke-linejoin="round"/><polygon points="34,21 36,27 42,27 37,30 39,36 34,32 29,36 31,30 26,27 32,27" fill="#fde047"/></svg>`,
  tanduk_ksatria: `<svg viewBox="0 0 64 64"><path d="M22 44 Q10 38 12 18 Q18 28 28 36 Z" fill="#e2e8f0" stroke="#475569" stroke-width="2.4" stroke-linejoin="round"/><path d="M42 44 Q54 38 52 18 Q46 28 36 36 Z" fill="#e2e8f0" stroke="#475569" stroke-width="2.4" stroke-linejoin="round"/><rect x="20" y="38" width="24" height="10" rx="5" fill="#94a3b8" stroke="#475569" stroke-width="2"/></svg>`,
  pita_cahaya: `<svg viewBox="0 0 64 64"><path d="M32 32 L12 18 Q8 32 12 46 Z" fill="#f472b6" stroke="#be185d" stroke-width="2.2" stroke-linejoin="round"/><path d="M32 32 L52 18 Q56 32 52 46 Z" fill="#f472b6" stroke="#be185d" stroke-width="2.2" stroke-linejoin="round"/><circle cx="32" cy="32" r="7" fill="#fef3c7" stroke="#be185d" stroke-width="2.2"/></svg>`,
  lingkar_surya: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#f59e0b" stroke-width="5"/><ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#fef08a" stroke-width="2.2"/><circle cx="32" cy="23" r="3" fill="#fffbeb"/></svg>`,
};

const BACK_SVGS = {
  none: HEAD_SVGS.none,
  jubah_merah: `<svg viewBox="0 0 64 64"><path d="M22 12 L42 12 L52 52 Q32 58 12 52 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 12 Q32 22 42 12" fill="#f59e0b" stroke="#991b1b" stroke-width="2"/></svg>`,
  jubah_biru: `<svg viewBox="0 0 64 64"><path d="M22 12 L42 12 L52 52 Q32 58 12 52 Z" fill="#2563eb" stroke="#1e40af" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 12 Q32 22 42 12" fill="#bae6fd" stroke="#1e40af" stroke-width="2"/></svg>`,
  syal_emas: `<svg viewBox="0 0 64 64"><rect x="14" y="16" width="36" height="12" rx="6" fill="#f59e0b" stroke="#b45309" stroke-width="2.2"/><path d="M18 28 L12 52 L22 50 L26 28 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2"/><path d="M38 28 L44 50 L54 46 L46 28 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2"/></svg>`,
  sayap_cahaya: `<svg viewBox="0 0 64 64"><path d="M31 36 Q18 12 6 20 Q10 34 18 38 Q12 42 14 48 Q26 46 31 38 Z" fill="#fef3c7" stroke="#d97706" stroke-width="2.2"/><path d="M33 36 Q46 12 58 20 Q54 34 46 38 Q52 42 50 48 Q38 46 33 38 Z" fill="#fef3c7" stroke="#d97706" stroke-width="2.2"/><circle cx="32" cy="36" r="4" fill="#fbbf24"/></svg>`,
  sayap_bayang: `<svg viewBox="0 0 64 64"><path d="M31 36 Q18 12 6 20 Q12 32 18 38 Q10 44 16 50 Q26 44 31 38 Z" fill="#6366f1" stroke="#312e81" stroke-width="2.2"/><path d="M33 36 Q46 12 58 20 Q52 32 46 38 Q54 44 48 50 Q38 44 33 38 Z" fill="#6366f1" stroke="#312e81" stroke-width="2.2"/><circle cx="32" cy="36" r="4" fill="#c7d2fe"/></svg>`,
};

export function getHeadAccSvg(id) {
  return HEAD_SVGS[id] || HEAD_SVGS.none;
}

export function getBackAccSvg(id) {
  return BACK_SVGS[id] || BACK_SVGS.none;
}

export function getAuraSvg(hexStr = "#fde68a", id = "aura_default") {
  if (id === "aura_default") return HEAD_SVGS.none;
  return `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="${hexStr}" fill-opacity="0.18" stroke="${hexStr}" stroke-width="3.5"/><circle cx="32" cy="32" r="14" fill="none" stroke="${hexStr}" stroke-width="2" stroke-dasharray="4 4"/><polygon points="32,12 35,28 52,32 35,36 32,52 29,36 12,32 29,28" fill="${hexStr}" fill-opacity="0.65"/></svg>`;
}

export function getWeaponSvg(hexStr = "#94a3b8") {
  return `<svg viewBox="0 0 64 64"><line x1="16" y1="48" x2="48" y2="16" stroke="#334155" stroke-width="4" stroke-linecap="round"/><polygon points="48,16 44,30 34,20" fill="${hexStr}" stroke="#1e293b" stroke-width="2"/><path d="M22 36 L28 42" stroke="#d97706" stroke-width="4.5" stroke-linecap="round"/><circle cx="15" cy="49" r="3.5" fill="#f59e0b"/></svg>`;
}

export function getSkinAvatarSvg(swatch = "#f59e0b", label = "") {
  const initial = (label || "S").slice(0, 1).toUpperCase();
  return `<svg viewBox="0 0 64 64"><circle cx="32" cy="24" r="11" fill="#fde68a" stroke="#78350f" stroke-width="2"/><path d="M16 54 Q16 36 32 36 Q48 36 48 54 Z" fill="${swatch}" stroke="#1e293b" stroke-width="2.2"/><text x="32" y="50" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff" font-family="Segoe UI, sans-serif">${initial}</text></svg>`;
}
