import type { FighterDefinition } from '../types/combat';

const portraitCache = new Map<string, string>();

// Generates a crisp stylized SVG data URI portrait for any fighter without a bitmap portrait
export function getFighterPortraitUrl(def: FighterDefinition): string {
  if (def.visual.portraitImageUrl) {
    return def.visual.portraitImageUrl;
  }
  const cached = portraitCache.get(def.id);
  if (cached) return cached;

  const v = def.visual;
  const initials = def.shortName.slice(0, 2).toUpperCase();

  let motif = '';
  if (v.isClawd) {
    // Iconic Claude Code pixel mascot Clawd!
    motif = `
      <rect x="44" y="64" width="112" height="78" fill="#d97757" stroke="#1f1612" stroke-width="5"/>
      <rect x="26" y="88" width="20" height="28" fill="#d97757" stroke="#1f1612" stroke-width="5"/>
      <rect x="154" y="88" width="20" height="28" fill="#d97757" stroke="#1f1612" stroke-width="5"/>
      <rect x="54" y="142" width="14" height="32" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="82" y="142" width="14" height="32" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="108" y="142" width="14" height="32" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="134" y="142" width="14" height="32" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="70" y="86" width="15" height="28" fill="#181412"/>
      <rect x="115" y="86" width="15" height="28" fill="#181412"/>
      <text x="100" y="48" text-anchor="middle" fill="#fef3c7" font-size="34" font-weight="900" font-family="sans-serif">✳</text>
    `;
  } else if (v.isVehicle) {
    motif = `
      <path d="M22 130 L42 82 L148 82 L176 116 L176 138 L22 138 Z" fill="${v.primaryColor}" stroke="#111" stroke-width="5"/>
      <polygon points="62,88 130,88 150,112 56,112" fill="#e3f2fd" stroke="#111" stroke-width="3"/>
      <circle cx="88" cy="100" r="7" fill="#1565c0"/><circle cx="118" cy="100" r="7" fill="#1565c0"/>
      <text x="100" y="132" text-anchor="middle" fill="#ffea00" font-size="26" font-weight="900" font-family="sans-serif">⚡95</text>
    `;
  } else {
    const ears =
      v.headStyle === 'fox'
        ? `<polygon points="56,74 70,22 92,66" fill="${v.hairColor}" stroke="#111" stroke-width="4"/><polygon points="144,74 130,22 108,66" fill="${v.hairColor}" stroke="#111" stroke-width="4"/>`
        : v.headStyle === 'rabbit'
          ? `<ellipse cx="78" cy="36" rx="13" ry="32" fill="${v.hairColor}" stroke="#111" stroke-width="4"/><ellipse cx="122" cy="36" rx="13" ry="32" fill="${v.hairColor}" stroke="#111" stroke-width="4"/>`
          : v.headStyle === 'cat'
            ? `<polygon points="60,72 72,34 94,64" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><polygon points="140,72 128,34 106,64" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
            : v.headStyle === 'spiky'
              ? `<polygon points="46,84 36,42 68,54 78,16 102,46 128,16 134,54 166,44 154,84" fill="${v.hairColor}" stroke="#111" stroke-width="4"/>`
              : v.headStyle === 'hedgehog'
                ? `<polygon points="50,74 22,52 56,56 32,26 84,48 118,24 148,54 176,56 150,86" fill="${v.primaryColor}" stroke="#111" stroke-width="4"/>`
                : v.headStyle === 'cap'
                  ? `<path d="M52 76 A48 42 0 0 1 148 76 Z" fill="${v.primaryColor}" stroke="#111" stroke-width="4"/><circle cx="100" cy="54" r="14" fill="#fff"/><text x="100" y="60" text-anchor="middle" fill="${v.primaryColor}" font-size="16" font-weight="900" font-family="sans-serif">M</text>`
                  : v.headStyle === 'bearHat'
                    ? `<circle cx="64" cy="48" r="14" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="136" cy="48" r="14" fill="#fff" stroke="#111" stroke-width="4"/>`
                    : v.headStyle === 'cowboyHat'
                      ? `<ellipse cx="100" cy="58" rx="64" ry="14" fill="#92400e" stroke="#111" stroke-width="4"/><rect x="68" y="24" width="64" height="34" rx="12" fill="#92400e" stroke="#111" stroke-width="4"/><rect x="68" y="46" width="64" height="8" fill="#fbbf24"/>`
                      : v.headStyle === 'igorWig'
                        ? `<path d="M48 92 Q50 32 100 32 Q150 32 152 92 L144 96 L56 96 Z" fill="#fde047" stroke="#111" stroke-width="4"/>`
                        : v.headStyle === 'bearTopHat'
                          ? `<circle cx="60" cy="54" r="16" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><circle cx="140" cy="54" r="16" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><rect x="72" y="42" width="56" height="8" fill="#111"/><rect x="82" y="14" width="36" height="30" fill="#111" stroke="#333" stroke-width="2"/>`
                          : v.headStyle === 'animatronicRabbit'
                            ? `<rect x="68" y="12" width="18" height="50" rx="6" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><rect x="114" y="12" width="18" height="50" rx="6" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                            : v.headStyle === 'pirateFox'
                              ? `<polygon points="56,64 68,18 90,54" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><polygon points="144,64 132,18 110,54" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                              : v.headStyle === 'springtrap'
                                ? `<rect x="68" y="12" width="18" height="52" rx="5" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><rect x="114" y="34" width="18" height="28" rx="5" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                                : v.headStyle === 'animatronicChicken'
                                  ? `<polygon points="90,48 100,20 110,48" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                                  : '';

    const headFill =
      v.headStyle === 'bearHat'
        ? '#ffffff'
        : v.headStyle === 'doomMask'
          ? '#78909c'
          : v.headStyle === 'squidMask'
            ? '#141418'
            : v.skinColor;

    const eyes =
      v.headStyle === 'mask' || v.headStyle === 'ironMask'
        ? `<ellipse cx="82" cy="86" rx="14" ry="9" transform="rotate(18 82 86)" fill="${v.headStyle === 'ironMask' ? '#00e5ff' : '#fff'}" stroke="#111" stroke-width="4"/><ellipse cx="118" cy="86" rx="14" ry="9" transform="rotate(-18 118 86)" fill="${v.headStyle === 'ironMask' ? '#00e5ff' : '#fff'}" stroke="#111" stroke-width="4"/>`
        : v.headStyle === 'sunglasses' || v.headStyle === 'igorWig'
          ? `<rect x="64" y="76" width="32" height="16" rx="4" fill="#111" stroke="${v.accentColor}" stroke-width="2"/><rect x="104" y="76" width="32" height="16" rx="4" fill="#111" stroke="${v.accentColor}" stroke-width="2"/>`
          : v.headStyle === 'doomMask'
            ? `<rect x="72" y="80" width="18" height="7" fill="#76ff03"/><rect x="110" y="80" width="18" height="7" fill="#76ff03"/>`
            : v.headStyle === 'squidMask'
              ? `<polygon points="100,66 122,106 78,106" fill="none" stroke="#ffffff" stroke-width="6"/>`
              : v.headStyle === 'heroMask'
                ? `<rect x="64" y="76" width="72" height="18" rx="8" fill="#111"/><ellipse cx="83" cy="85" rx="8" ry="4" fill="#fff"/><ellipse cx="117" cy="85" rx="8" ry="4" fill="#fff"/>`
                : v.headStyle === 'visor'
                  ? `<rect x="62" y="74" width="76" height="20" rx="10" fill="#38bdf8" stroke="#0c2338" stroke-width="3"/>`
                  : v.headStyle === 'bearTopHat'
                    ? `<circle cx="82" cy="84" r="10" fill="#09090d"/><circle cx="118" cy="84" r="10" fill="#09090d"/><circle cx="82" cy="84" r="4" fill="${def.id === 'golden-freddy' ? '#fff' : '#38bdf8'}"/><circle cx="118" cy="84" r="4" fill="${def.id === 'golden-freddy' ? '#fff' : '#38bdf8'}"/><ellipse cx="100" cy="106" rx="22" ry="13" fill="${v.secondaryColor}"/><ellipse cx="100" cy="100" rx="9" ry="6" fill="#111"/>`
                    : v.headStyle === 'pirateFox'
                      ? `<line x1="60" y1="74" x2="140" y2="88" stroke="#111" stroke-width="6"/><circle cx="82" cy="82" r="11" fill="#111"/><circle cx="118" cy="84" r="9" fill="#09090d"/><circle cx="118" cy="84" r="4.5" fill="#facc15"/>`
                      : v.headStyle === 'animatronicChicken'
                        ? `<circle cx="82" cy="82" r="8" fill="#ec4899" stroke="#111" stroke-width="2"/><circle cx="118" cy="82" r="8" fill="#ec4899" stroke="#111" stroke-width="2"/><polygon points="88,96 112,96 100,118" fill="#f97316" stroke="#111" stroke-width="3"/>`
                        : v.headStyle === 'animatronicRabbit'
                          ? `<circle cx="82" cy="84" r="9" fill="#09090d"/><circle cx="118" cy="84" r="9" fill="#09090d"/><circle cx="82" cy="84" r="4" fill="#f43f5e"/><circle cx="118" cy="84" r="4" fill="#f43f5e"/>`
                          : v.headStyle === 'springtrap'
                            ? `<circle cx="82" cy="84" r="10" fill="#09090d"/><circle cx="118" cy="84" r="10" fill="#09090d"/><circle cx="82" cy="84" r="3.5" fill="#e5e7eb"/><circle cx="118" cy="84" r="3.5" fill="#e5e7eb"/><rect x="78" y="106" width="44" height="10" rx="3" fill="#d6d3d1" stroke="#111" stroke-width="2"/>`
                            : `<circle cx="84" cy="86" r="6" fill="#111"/><circle cx="116" cy="86" r="6" fill="#111"/>`;

    const faceInner =
      v.headStyle === 'bearHat'
        ? `<ellipse cx="100" cy="88" rx="30" ry="24" fill="${v.skinColor}"/>`
        : v.headStyle === 'spaceHelmet'
          ? `<circle cx="100" cy="88" r="52" fill="rgba(186,230,253,0.22)" stroke="#e0f2fe" stroke-width="4"/>`
          : '';

    const wings =
      v.accessory === 'phoenixWings'
        ? `<path d="M100 130 Q35 60 12 85 Q42 125 100 148 Q158 125 188 85 Q165 60 100 130 Z" fill="#ff6d00" opacity="0.7"/>`
        : '';

    motif = `
      ${wings}
      <path d="M40 198 Q46 132 100 128 Q154 132 160 198 Z" fill="${v.primaryColor}" stroke="#111" stroke-width="5"/>
      ${ears}
      <circle cx="100" cy="88" r="42" fill="${headFill}" stroke="#111" stroke-width="5"/>
      ${faceInner}
      ${eyes}
      <text x="100" y="172" text-anchor="middle" fill="${v.accentColor}" font-size="24" font-weight="900" font-family="sans-serif">${v.emblem || initials}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${v.primaryColor}"/>
        <stop offset="55%" stop-color="#171722"/>
        <stop offset="100%" stop-color="${v.auraColor}"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#bg)"/>
    <circle cx="100" cy="95" r="78" fill="${v.auraColor}" opacity="0.22"/>
    ${motif}
  </svg>`;

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  portraitCache.set(def.id, url);
  return url;
}
