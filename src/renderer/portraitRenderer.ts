import type { FighterDefinition } from '../types/combat';

const portraitCache = new Map<string, string>();

// Generates a richly shaded comic/anime hero bust portrait for every fighter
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
    motif = `
      <rect x="40" y="64" width="120" height="80" rx="6" fill="url(#clawdGrad)" stroke="#1f1612" stroke-width="5"/>
      <rect x="22" y="88" width="22" height="28" rx="4" fill="#d97757" stroke="#1f1612" stroke-width="5"/>
      <rect x="156" y="88" width="22" height="28" rx="4" fill="#d97757" stroke="#1f1612" stroke-width="5"/>
      <rect x="48" y="68" width="104" height="14" fill="rgba(255,245,230,0.28)"/>
      <rect x="52" y="144" width="15" height="34" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="80" y="144" width="15" height="34" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="108" y="144" width="15" height="34" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="134" y="144" width="15" height="34" fill="#b85a3b" stroke="#1f1612" stroke-width="4"/>
      <rect x="68" y="86" width="16" height="29" rx="2" fill="#181412"/>
      <rect x="116" y="86" width="16" height="29" rx="2" fill="#181412"/>
      <text x="100" y="46" text-anchor="middle" fill="#fef3c7" font-size="38" font-weight="900" font-family="sans-serif">✳</text>
    `;
  } else if (v.isVehicle) {
    motif = `
      <ellipse cx="100" cy="148" rx="76" ry="12" fill="rgba(0,0,0,0.45)"/>
      <path d="M18 134 L40 78 L148 78 L180 116 L180 142 L18 142 Z" fill="url(#bodyGrad)" stroke="#140808" stroke-width="5"/>
      <path d="M44 82 L144 82 L166 104 L36 104 Z" fill="rgba(255,255,255,0.16)"/>
      <polygon points="60,86 132,86 154,114 54,114" fill="#e0f2fe" stroke="#111" stroke-width="3.5"/>
      <circle cx="86" cy="100" r="8" fill="#1d4ed8"/><circle cx="118" cy="100" r="8" fill="#1d4ed8"/>
      <circle cx="88" cy="98" r="3" fill="#fff"/><circle cx="120" cy="98" r="3" fill="#fff"/>
      <text x="100" y="135" text-anchor="middle" fill="#ffea00" font-size="27" font-weight="900" font-family="sans-serif">⚡95</text>
    `;
  } else {
    const ears =
      v.headStyle === 'fox'
        ? `<polygon points="54,74 68,18 92,66" fill="${v.hairColor}" stroke="#111" stroke-width="4"/><polygon points="146,74 132,18 108,66" fill="${v.hairColor}" stroke="#111" stroke-width="4"/>`
        : v.headStyle === 'rabbit'
          ? `<ellipse cx="78" cy="36" rx="13" ry="34" fill="${v.hairColor}" stroke="#111" stroke-width="4"/><ellipse cx="122" cy="36" rx="13" ry="34" fill="${v.hairColor}" stroke="#111" stroke-width="4"/>`
          : v.headStyle === 'cat'
            ? `<polygon points="58,72 72,30 94,64" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><polygon points="142,72 128,30 106,64" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
            : v.headStyle === 'spiky'
              ? `<polygon points="44,86 30,42 66,54 78,12 102,44 128,12 136,54 170,42 156,86" fill="${v.hairColor}" stroke="#111" stroke-width="4"/>`
              : v.headStyle === 'hedgehog'
                ? `<polygon points="48,74 18,52 54,56 28,24 84,48 118,22 148,54 182,56 152,86" fill="${v.primaryColor}" stroke="#111" stroke-width="4"/>`
                : v.headStyle === 'cap'
                  ? `<path d="M50 76 A50 44 0 0 1 150 76 Z" fill="${v.primaryColor}" stroke="#111" stroke-width="4"/><circle cx="100" cy="54" r="14" fill="#fff"/><text x="100" y="60" text-anchor="middle" fill="${v.primaryColor}" font-size="16" font-weight="900" font-family="sans-serif">M</text>`
                  : v.headStyle === 'bearHat'
                    ? `<circle cx="62" cy="48" r="15" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="138" cy="48" r="15" fill="#fff" stroke="#111" stroke-width="4"/>`
                    : v.headStyle === 'cowboyHat'
                      ? `<ellipse cx="100" cy="58" rx="68" ry="15" fill="#92400e" stroke="#111" stroke-width="4"/><rect x="66" y="22" width="68" height="36" rx="12" fill="#92400e" stroke="#111" stroke-width="4"/><rect x="66" y="46" width="68" height="8" fill="#fbbf24"/>`
                      : v.headStyle === 'igorWig'
                        ? `<path d="M46 94 Q48 28 100 28 Q152 28 154 94 L146 98 L54 98 Z" fill="#fde047" stroke="#111" stroke-width="4"/>`
                        : v.headStyle === 'bearTopHat'
                          ? `<circle cx="58" cy="54" r="17" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><circle cx="142" cy="54" r="17" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><rect x="70" y="42" width="60" height="8" fill="#111"/><rect x="80" y="12" width="40" height="32" fill="#111" stroke="#333" stroke-width="2"/>`
                          : v.headStyle === 'animatronicRabbit'
                            ? `<rect x="66" y="10" width="20" height="52" rx="6" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><rect x="114" y="10" width="20" height="52" rx="6" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                            : v.headStyle === 'pirateFox'
                              ? `<polygon points="54,66 66,16 90,54" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><polygon points="146,66 134,16 110,54" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                              : v.headStyle === 'springtrap'
                                ? `<rect x="66" y="10" width="20" height="54" rx="5" fill="${v.skinColor}" stroke="#111" stroke-width="4"/><rect x="114" y="34" width="20" height="28" rx="5" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                                : v.headStyle === 'animatronicChicken'
                                  ? `<polygon points="88,48 100,18 112,48" fill="${v.skinColor}" stroke="#111" stroke-width="4"/>`
                                  : v.headStyle === 'batmanCowl'
                                    ? `<polygon points="56,64 64,14 86,52" fill="#111827" stroke="#000" stroke-width="4"/><polygon points="144,64 136,14 114,52" fill="#111827" stroke="#000" stroke-width="4"/>`
                                    : v.headStyle === 'jokerHair'
                                      ? `<circle cx="76" cy="48" r="24" fill="#22c55e" stroke="#111" stroke-width="4"/><circle cx="124" cy="48" r="24" fill="#22c55e" stroke="#111" stroke-width="4"/><circle cx="100" cy="40" r="24" fill="#22c55e" stroke="#111" stroke-width="4"/>`
                                      : v.headStyle === 'motomamiHelmet'
                                        ? `<polygon points="58,56 68,20 88,48" fill="#dc2626" stroke="#111" stroke-width="4"/><polygon points="142,56 132,20 112,48" fill="#dc2626" stroke="#111" stroke-width="4"/>`
                                        : v.headStyle === 'bacteria'
                                          ? `<path d="M58 64 Q44 26 84 44 Q100 12 116 44 Q156 26 142 64" fill="none" stroke="#09090d" stroke-width="10"/>`
                                          : '';

    const headFill =
      v.headStyle === 'bearHat' || v.headStyle === 'motomamiHelmet'
        ? '#f8fafc'
        : v.headStyle === 'doomMask'
          ? '#78909c'
          : v.headStyle === 'squidMask' || v.headStyle === 'bacteria'
            ? '#101016'
            : v.headStyle === 'batmanCowl'
              ? '#111827'
              : v.skinColor;

    const eyes =
      v.headStyle === 'mask' || v.headStyle === 'ironMask'
        ? `<ellipse cx="80" cy="86" rx="15" ry="9.5" transform="rotate(18 80 86)" fill="${v.headStyle === 'ironMask' ? '#00e5ff' : '#fff'}" stroke="#111" stroke-width="4"/><ellipse cx="120" cy="86" rx="15" ry="9.5" transform="rotate(-18 120 86)" fill="${v.headStyle === 'ironMask' ? '#00e5ff' : '#fff'}" stroke="#111" stroke-width="4"/>`
        : v.headStyle === 'sunglasses' || v.headStyle === 'igorWig'
          ? `<rect x="62" y="75" width="34" height="17" rx="4" fill="#0d0d12" stroke="${v.accentColor}" stroke-width="2.5"/><rect x="104" y="75" width="34" height="17" rx="4" fill="#0d0d12" stroke="${v.accentColor}" stroke-width="2.5"/><line x1="68" y1="88" x2="78" y2="78" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>`
          : v.headStyle === 'doomMask'
            ? `<rect x="70" y="80" width="20" height="8" fill="#76ff03"/><rect x="110" y="80" width="20" height="8" fill="#76ff03"/>`
            : v.headStyle === 'squidMask'
              ? `<polygon points="100,64 124,108 76,108" fill="none" stroke="#ffffff" stroke-width="6.5"/>`
              : v.headStyle === 'heroMask'
                ? `<rect x="62" y="75" width="76" height="19" rx="9" fill="#111"/><ellipse cx="82" cy="84" rx="8.5" ry="4.5" fill="#fff"/><ellipse cx="118" cy="84" rx="8.5" ry="4.5" fill="#fff"/>`
                : v.headStyle === 'visor'
                  ? `<rect x="60" y="73" width="80" height="21" rx="10" fill="#38bdf8" stroke="#0c2338" stroke-width="3.5"/><line x1="70" y1="78" x2="112" y2="78" stroke="#e0f2fe" stroke-width="3"/>`
                  : v.headStyle === 'bearTopHat'
                    ? `<circle cx="82" cy="84" r="10.5" fill="#09090d"/><circle cx="118" cy="84" r="10.5" fill="#09090d"/><circle cx="82" cy="84" r="4.2" fill="${def.id === 'golden-freddy' ? '#fff' : '#38bdf8'}"/><circle cx="118" cy="84" r="4.2" fill="${def.id === 'golden-freddy' ? '#fff' : '#38bdf8'}"/><ellipse cx="100" cy="107" rx="23" ry="13.5" fill="${v.secondaryColor}"/><ellipse cx="100" cy="101" rx="9.5" ry="6" fill="#111"/>`
                    : v.headStyle === 'pirateFox'
                      ? `<line x1="58" y1="74" x2="142" y2="88" stroke="#111" stroke-width="6.5"/><circle cx="82" cy="82" r="11.5" fill="#111"/><circle cx="118" cy="84" r="9.5" fill="#09090d"/><circle cx="118" cy="84" r="4.5" fill="#facc15"/>`
                      : v.headStyle === 'animatronicChicken'
                        ? `<circle cx="82" cy="82" r="8.5" fill="#ec4899" stroke="#111" stroke-width="2.5"/><circle cx="118" cy="82" r="8.5" fill="#ec4899" stroke="#111" stroke-width="2.5"/><polygon points="86,96 114,96 100,120" fill="#f97316" stroke="#111" stroke-width="3"/>`
                        : v.headStyle === 'animatronicRabbit'
                          ? `<circle cx="82" cy="84" r="9.5" fill="#09090d"/><circle cx="118" cy="84" r="9.5" fill="#09090d"/><circle cx="82" cy="84" r="4.2" fill="#f43f5e"/><circle cx="118" cy="84" r="4.2" fill="#f43f5e"/>`
                          : v.headStyle === 'springtrap'
                            ? `<circle cx="82" cy="84" r="10.5" fill="#09090d"/><circle cx="118" cy="84" r="10.5" fill="#09090d"/><circle cx="82" cy="84" r="3.8" fill="#e5e7eb"/><circle cx="118" cy="84" r="3.8" fill="#e5e7eb"/><rect x="76" y="106" width="48" height="11" rx="3" fill="#d6d3d1" stroke="#111" stroke-width="2.5"/>`
                            : v.headStyle === 'batmanCowl'
                              ? `<polygon points="72,82 92,86 76,90" fill="#fff"/><polygon points="128,82 108,86 124,90" fill="#fff"/><path d="M74 106 Q100 128 126 106 Z" fill="${v.skinColor}"/>`
                              : v.headStyle === 'partygoer'
                                ? `<rect x="80" y="70" width="9" height="18" fill="#dc2626"/><rect x="111" y="70" width="9" height="18" fill="#dc2626"/><path d="M74 100 Q100 126 126 100" fill="none" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>`
                                : v.headStyle === 'bacteria'
                                  ? `<circle cx="86" cy="86" r="4" fill="#fef08a"/><circle cx="114" cy="86" r="4" fill="#fef08a"/>`
                                  : v.headStyle === 'motomamiHelmet'
                                    ? `<rect x="64" y="74" width="72" height="28" rx="12" fill="#09090d" stroke="#ef4444" stroke-width="4"/><line x1="74" y1="84" x2="108" y2="84" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>`
                                    : v.headStyle === 'jokerHair'
                                      ? `<circle cx="82" cy="82" r="6" fill="#111"/><circle cx="118" cy="82" r="6" fill="#111"/><path d="M72 102 Q100 126 128 102" fill="none" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>`
                                      : v.headStyle === 'gordonGlasses'
                                        ? `<rect x="65" y="76" width="30" height="16" rx="3" fill="rgba(255,255,255,0.22)" stroke="#111" stroke-width="3.5"/><rect x="105" y="76" width="30" height="16" rx="3" fill="rgba(255,255,255,0.22)" stroke="#111" stroke-width="3.5"/><circle cx="80" cy="84" r="4" fill="#111"/><circle cx="120" cy="84" r="4" fill="#111"/><path d="M84 108 Q100 124 116 108" fill="#5c3317"/>`
                                        : `<ellipse cx="82" cy="86" rx="8" ry="7" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="84" cy="86" r="4" fill="#111"/><circle cx="86" cy="84" r="1.6" fill="#fff"/><ellipse cx="118" cy="86" rx="8" ry="7" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="116" cy="86" r="4" fill="#111"/><circle cx="118" cy="84" r="1.6" fill="#fff"/><path d="M88 108 Q100 115 112 108" fill="none" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>`;

    const faceInner =
      v.headStyle === 'bearHat'
        ? `<ellipse cx="100" cy="88" rx="31" ry="25" fill="${v.skinColor}"/>`
        : v.headStyle === 'spaceHelmet'
          ? `<circle cx="100" cy="88" r="53" fill="rgba(186,230,253,0.22)" stroke="#e0f2fe" stroke-width="4.5"/>`
          : '';

    const wings =
      v.accessory === 'phoenixWings'
        ? `<path d="M100 132 Q32 52 8 82 Q42 128 100 152 Q158 128 192 82 Q168 52 100 132 Z" fill="url(#phoenixGrad)" opacity="0.82"/>`
        : '';

    motif = `
      ${wings}
      <path d="M32 200 Q42 130 100 126 Q158 130 168 200 Z" fill="url(#bodyGrad)" stroke="#111" stroke-width="5"/>
      <path d="M84 128 L100 148 L116 128 Z" fill="${v.secondaryColor}" opacity="0.85"/>
      <rect x="88" y="114" width="24" height="20" rx="6" fill="${v.skinColor}" stroke="#111" stroke-width="3.5"/>
      ${ears}
      <circle cx="100" cy="88" r="43" fill="${headFill}" stroke="#111" stroke-width="5"/>
      <ellipse cx="86" cy="64" rx="18" ry="8" transform="rotate(-18 86 64)" fill="rgba(255,255,255,0.2)"/>
      ${faceInner}
      ${eyes}
      <text x="100" y="178" text-anchor="middle" fill="${v.accentColor}" stroke="#090910" stroke-width="3" paint-order="stroke" font-size="25" font-weight="900" font-family="sans-serif">${v.emblem || initials}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${v.primaryColor}"/>
        <stop offset="52%" stop-color="#141628"/>
        <stop offset="100%" stop-color="${v.auraColor}"/>
      </linearGradient>
      <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${v.primaryColor}"/>
        <stop offset="100%" stop-color="#11131f"/>
      </linearGradient>
      <linearGradient id="clawdGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#e88a6a"/>
        <stop offset="100%" stop-color="#be5b3b"/>
      </linearGradient>
      <linearGradient id="phoenixGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff59d"/>
        <stop offset="50%" stop-color="#ff6d00"/>
        <stop offset="100%" stop-color="#d50000"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#bg)"/>
    <g opacity="0.22" stroke="${v.accentColor}" stroke-width="3">
      <line x1="100" y1="100" x2="0" y2="0"/>
      <line x1="100" y1="100" x2="200" y2="0"/>
      <line x1="100" y1="100" x2="0" y2="200"/>
      <line x1="100" y1="100" x2="200" y2="200"/>
      <line x1="100" y1="100" x2="100" y2="0"/>
    </g>
    <circle cx="100" cy="96" r="82" fill="${v.auraColor}" opacity="0.26"/>
    ${motif}
    <polygon points="0,0 75,0 0,75" fill="rgba(255,255,255,0.08)"/>
  </svg>`;

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  portraitCache.set(def.id, url);
  return url;
}
