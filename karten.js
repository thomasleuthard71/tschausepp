// Eigene, einfache Zeichnungen im Stil der Deutschschweizer Jasskarten.
(function () {
  const S = window.Spiel;
  const SYM = {
    E: `<path d="M20 9q-1-5 4-7" stroke="#4d6b1f" stroke-width="3" fill="none"/><path d="M9 18h22q1 13-11 20Q8 31 9 18z" fill="#c98a2b" stroke="#5b3a10" stroke-width="1.5"/><path d="M6 19q0-11 14-11t14 11q-14 5-28 0z" fill="#5f8a2a" stroke="#2f4a10" stroke-width="1.5"/><path d="M12 13l5 6m1-9l6 9m1-9l5 7" stroke="#2f4a10"/>`,
    R: `<g fill="#3f7d2c">${[36, 108, 180, 252, 324].map((a) => `<path d="M20 1l4 9h-8z" transform="rotate(${a} 20 20)"/>`).join("")}</g><g fill="#d2262c" stroke="#7d0f14" stroke-width="1.2">${[0, 72, 144, 216, 288].map((a) => `<circle cx="20" cy="11.5" r="7.5" transform="rotate(${a} 20 20)"/>`).join("")}</g><circle cx="20" cy="20" r="5.5" fill="#f2c230" stroke="#7d0f14" stroke-width="1.2"/>`,
    S: `<path d="M16 7a4 4 0 118 0" fill="none" stroke="#7a5200" stroke-width="2.5"/><circle cx="20" cy="22" r="15" fill="#f4bf22" stroke="#7a5200" stroke-width="1.5"/><path d="M5.5 19q14.500 5 29 0v5q-14.500 5-29 0z" fill="#d2262c" stroke="#7a5200"/><path d="M20 29v6" stroke="#4a3200" stroke-width="2.500"/><circle cx="20" cy="29.500" r="2.200" fill="#4a3200"/>`,
    L: `<path d="M5 5q15 5 30 0v14q0 13-15 19Q5 32 5 19z" fill="#f7f3e6" stroke="#1d2f55" stroke-width="2"/><path d="M6 6q14 4.500 28 0L6 28q-1-4 0-22z" fill="#2c5aa8"/><circle cx="25" cy="25" r="4" fill="#2c5aa8"/><circle cx="14" cy="14" r="4" fill="#f4bf22"/>`,
  };
  const sym = (f, x, y, g) => `<svg x="${x - g / 2}" y="${y - g / 2}" width="${g}" height="${g}" viewBox="0 0 40 40">${SYM[f]}</svg>`;
  const POS = {
    6: [[30, 44], [70, 44], [30, 78], [70, 78], [30, 112], [70, 112]],
    7: [[30, 44], [70, 44], [50, 61], [30, 78], [70, 78], [30, 112], [70, 112]],
    8: [[30, 44], [70, 44], [50, 61], [30, 78], [70, 78], [50, 95], [30, 112], [70, 112]],
    9: [[28, 42], [72, 42], [28, 66], [72, 66], [50, 54], [28, 90], [72, 90], [28, 114], [72, 114]],
  };
  const KLEID = { E: "#5f8a2a", R: "#c22a2f", S: "#d99a14", L: "#2c5aa8" };
  const HUT = {
    K: `<path d="M34 50V32l8 8 8-12 8 12 8-8v18z" fill="#f4bf22" stroke="#5a4000" stroke-width="1.500"/>`,
    O: `<path d="M30 50q2-17 22-17 16 0 18 17z" fill="#333" /><path d="M64 38q12-12 14 2-7 0-14 5z" fill="#d2262c"/>`,
    U: `<path d="M33 50q1-13 17-13t17 13z" fill="#8a5a2b"/>`,
  };
  function figur(f, w) {
    const bart = w === "K" ? `<path d="M37 58q13 6 26 0-2 20-13 21-11-1-13-21z" fill="#ddd6c8" stroke="#555"/>` : w === "O" ? `<path d="M42 65q8-5 16 0" stroke="#4a2c12" stroke-width="3" fill="none"/>` : `<path d="M45 66q5 4 10 0" stroke="#7d0f14" stroke-width="1.500" fill="none"/>`;
    return `<path d="M22 128q-2-46 28-46t28 46z" fill="${KLEID[f]}" stroke="#222" stroke-width="1.500"/><path d="M50 84v44" stroke="#fff" stroke-width="3" opacity=".7"/><circle cx="50" cy="60" r="16" fill="#f3cfa8" stroke="#222"/><circle cx="44" cy="57" r="1.800"/><circle cx="56" cy="57" r="1.800"/>${bart}${HUT[w]}${w === "U" ? sym(f, 76, 112, 28) : sym(f, 20, 42, 26)}`;
  }
  const BILD = {
    A: (f) => sym(f, 50, 80, 66),
    B: (f) => `<path d="M24 32v98" stroke="#6b4a1e" stroke-width="5"/><path d="M26 36h56l-9 25 9 25H26z" fill="#fffdf4" stroke="${KLEID[f]}" stroke-width="4"/>${sym(f, 50, 61, 36)}`,
    K: (f) => figur(f, "K"), O: (f) => figur(f, "O"), U: (f) => figur(f, "U"),
  };
  const ECKE = { B: "10", A: "Ass", K: "K", O: "O", U: "U" };
  window.symbol = (f) => `<svg viewBox="0 0 40 40" class="sym" aria-hidden="true">${SYM[f]}</svg>`;
  window.kartenBild = (k) => {
    const f = S.farbe(k), w = S.wert(k);
    const mitte = POS[w] ? POS[w].map(([x, y]) => sym(f, x, y, w === "9" ? 23 : 26)).join("") : BILD[w](f);
    const ecke = `<text x="7" y="24" font-size="22" font-weight="800" fill="#1b1b1b">${ECKE[w] || w}</text>`;
    const fuss = POS[w] ? "" : `<text x="50" y="147" font-size="16" font-weight="700" text-anchor="middle" fill="#1b1b1b">${S.WERTE[w]}</text>`;
    return `<svg viewBox="0 0 100 154" role="img" aria-label="${S.name(k)}"><rect x="1" y="1" width="98" height="152" rx="9" fill="#fffaf0" stroke="#6d6250" stroke-width="1.500"/>${mitte}${ecke}${sym(f, 86, 15, 19)}${fuss}</svg>`;
  };
  window.rueckseite = `<svg viewBox="0 0 100 154" aria-hidden="true"><defs><pattern id="ru" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#a3262a"/><path d="M0 7h14M7 0v14" stroke="#f0d9b5" stroke-width="1.500"/></pattern></defs><rect x="1" y="1" width="98" height="152" rx="9" fill="#fffaf0" stroke="#6d6250" stroke-width="1.500"/><rect x="8" y="8" width="84" height="138" rx="5" fill="url(#ru)"/></svg>`;
})();
