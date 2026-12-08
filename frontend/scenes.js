// Hand-drawn SVG scenes used until real photos are added.
// Each tour has a "theme" in the catalog: north, south, city, island, dolphin, catamaran (anything else gets "beach").
(() => {
  "use strict";
  let n = 0;

  const sky = (id, top = "#7FD3F0", bottom = "#FFE7C2") =>
    `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
  const sea = id =>
    `<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1FB5B8"/><stop offset=".55" stop-color="#0A8F9C"/><stop offset="1" stop-color="#086B7A"/></linearGradient>`;
  const sun = (x, y, r = 22) => `<circle cx="${x}" cy="${y}" r="${r + 10}" fill="#FFF3D1" opacity=".55"/><circle cx="${x}" cy="${y}" r="${r}" fill="#FFD36B"/>`;
  const glints = y => [0, 1, 2, 3].map(i => `<path d="M${40 + i * 95} ${y + 18 + (i % 2) * 14} h${28 + (i % 3) * 10}" stroke="#E9FBFB" stroke-width="2" stroke-linecap="round" opacity=".6"/>`).join("");
  const palm = (x, y, s = 1) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0 C 4 -20 6 -40 2 -60" stroke="#7A5233" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M2 -60 C -14 -66 -28 -60 -36 -48 C -22 -56 -10 -56 2 -60 Z" fill="#2E8B57"/>
      <path d="M2 -60 C 18 -68 32 -62 40 -50 C 26 -58 14 -58 2 -60 Z" fill="#279150"/>
      <path d="M2 -60 C -4 -76 -18 -82 -30 -78 C -16 -74 -6 -68 2 -60 Z" fill="#36A060"/>
      <path d="M2 -60 C 8 -78 22 -82 32 -76 C 20 -74 10 -68 2 -60 Z" fill="#2E8B57"/>
    </g>`;

  const scenes = {
    island: id => `
      <rect width="400" height="200" fill="url(#${id}s)"/>${sun(320, 48)}
      <rect y="105" width="400" height="95" fill="url(#${id}w)"/>${glints(110)}
      <ellipse cx="150" cy="118" rx="110" ry="16" fill="#F4E2B8"/>
      <ellipse cx="150" cy="114" rx="80" ry="12" fill="#5DBB6B"/>
      ${palm(120, 112, .9)}${palm(175, 110, .75)}
      <path d="M255 158 l60 0 l-8 10 l-46 0 z" fill="#FFFFFF"/><path d="M270 158 l10 -12 l14 0 l-4 12 z" fill="#E1563F"/>
      <path d="M200 166 C 225 162 240 164 255 164" stroke="#E9FBFB" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    dolphin: id => `
      <rect width="400" height="200" fill="url(#${id}s)"/>${sun(80, 50)}
      <path d="M250 112 L300 40 L318 48 L345 112 Z" fill="#3E6B66"/><path d="M300 40 L318 48 L330 80 L306 70 Z" fill="#4F837C"/>
      <rect y="108" width="400" height="92" fill="url(#${id}w)"/>${glints(112)}
      <path d="M120 150 C 135 112 175 104 200 128 C 186 124 176 126 168 132 C 160 124 140 128 128 150 Z" fill="#5B7C8C"/>
      <path d="M168 120 l6 -12 l4 14 z" fill="#5B7C8C"/>
      <path d="M215 162 C 228 134 258 128 278 146 C 266 143 258 145 252 150 C 246 144 230 146 222 162 Z" fill="#6E8E9C"/>
      <path d="M118 152 C 130 156 140 156 150 152 M210 164 C 222 168 232 168 242 164" stroke="#E9FBFB" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    catamaran: id => `
      <rect width="400" height="200" fill="url(#${id}s)"/>${sun(70, 46)}
      <path d="M270 112 L300 70 L340 112 Z" fill="#47705F"/>
      <rect y="108" width="400" height="92" fill="url(#${id}w)"/>${glints(114)}
      <path d="M150 52 L150 140 L104 140 Z" fill="#FFFFFF"/><path d="M156 62 L156 140 L196 140 Z" fill="#F7F1E3"/>
      <path d="M152 46 V146" stroke="#4D6268" stroke-width="3"/>
      <path d="M96 146 h116 l-8 10 h-100 z" fill="#FFFFFF"/><path d="M96 156 h116" stroke="#9FB4B8" stroke-width="2"/>
      <path d="M80 164 C 120 160 180 160 230 164" stroke="#E9FBFB" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    north: id => `
      <rect width="400" height="200" fill="url(#${id}s)"/>${sun(330, 44)}
      <rect y="100" width="400" height="50" fill="url(#${id}w)"/>${glints(98)}
      <path d="M0 140 C 120 128 280 128 400 140 V200 H0 Z" fill="#F4E2B8"/>
      <rect x="150" y="96" width="70" height="44" fill="#FFFFFF"/><path d="M144 98 L185 70 L226 98 Z" fill="#D9402B"/>
      <rect x="210" y="74" width="16" height="40" fill="#FFFFFF"/><path d="M206 76 L218 58 L230 76 Z" fill="#D9402B"/>
      <rect x="178" y="114" width="14" height="26" rx="7" fill="#7A5233"/>
      ${palm(90, 150, 1)}${palm(290, 152, .85)}`,
    south: id => `
      <rect width="400" height="200" fill="url(#${id}s)" />${sun(80, 40, 18)}
      <path d="M0 110 C 60 70 120 80 170 96 C 220 60 300 60 400 100 V200 H0 Z" fill="#3E8E57"/>
      <path d="M300 74 h10 v70 h-10 z" fill="#CFEFF5"/><path d="M296 144 h18 v6 h-18z" fill="#E9FBFB"/>
      <path d="M0 150 C 80 120 160 124 230 140 C 300 118 360 124 400 136 V200 H0 Z" fill="#B5523B"/>
      <path d="M0 162 C 80 136 160 140 230 154 C 300 134 360 140 400 150 V200 H0 Z" fill="#8E4A7A"/>
      <path d="M0 174 C 80 152 160 156 230 168 C 300 150 360 156 400 164 V200 H0 Z" fill="#C98A3D"/>
      <path d="M0 186 C 80 168 160 172 230 182 C 300 168 360 172 400 178 V200 H0 Z" fill="#6E3B2E"/>`,
    city: id => `
      <rect width="400" height="200" fill="url(#${id}s)"/>${sun(70, 44, 18)}
      <path d="M0 120 C 60 70 110 60 160 86 C 210 40 280 50 330 80 C 360 70 380 76 400 84 V200 H0 Z" fill="#4C8A63"/>
      <g fill="#F7FAFA">
        <rect x="60" y="112" width="26" height="40"/><rect x="92" y="98" width="20" height="54"/><rect x="118" y="120" width="34" height="32"/>
        <rect x="160" y="90" width="18" height="62"/><rect x="184" y="108" width="30" height="44"/><rect x="250" y="116" width="40" height="36"/>
      </g>
      <path d="M296 84 h44 v14 h-44z M300 76 h8 v8 h-8z M314 76 h8 v8 h-8z M328 76 h8 v8 h-8z" fill="#B9A27E"/>
      <path d="M218 152 V100 l8 -14 l8 14 V152z" fill="#F2B23B"/>
      <rect y="150" width="400" height="50" fill="url(#${id}w)"/>${glints(150)}`,
    beach: id => `
      <rect width="400" height="200" fill="url(#${id}s)"/>${sun(300, 50)}
      <rect y="100" width="400" height="60" fill="url(#${id}w)"/>${glints(100)}
      <path d="M0 150 C 120 136 280 140 400 152 V200 H0 Z" fill="#F4E2B8"/>${palm(80, 160, 1)}`
  };

  window.tourScene = (theme, label) => {
    const id = `sc${++n}`;
    const draw = scenes[theme] || scenes.beach;
    return `<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label || "Illustration"}"><defs>${sky(id)}${sea(id)}</defs>${draw(id)}</svg>`;
  };
})();
