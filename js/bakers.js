// Three chibi baker options in the flat retro house style:
// big head, flat colour, one thick warm-brown outline, dot eyes, tiny limbs.
const Bakers = (() => {
  const O = '#7a4e32'; // house-style outline
  const f = (n) => Math.round(n * 10) / 10;
  const st = (w = 5) => `stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  // one smooth outline around several soft-blended shapes
  function blob(parts, k = 5) {
    const sdf = (x, y) => parts.reduce((d, p) => Art.smin(d, p(x, y), k), 1e9);
    return Art.contours(sdf, 0, 1, -112, 112).map((l) => 'M' + l.filter((_, i) => i % 2 === 0).map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z').join('');
  }
  const E = Art.ellipse, C = Art.circ, K = Art.capsule;
  const wrap = (body, size) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -150 200 272" width="${size}" height="${f(size * 272 / 200)}">
    <ellipse cx="0" cy="114" rx="52" ry="7" fill="${O}" opacity=".12"/>${body}</svg>`;
  const face = (ex, ey, by, mouthY, opts = {}) =>
    `<ellipse cx="${-ex - 14}" cy="${by}" rx="9.5" ry="5.8" fill="#ffadc0"/><ellipse cx="${ex + 14}" cy="${by}" rx="9.5" ry="5.8" fill="#ffadc0"/>` +
    (opts.happy
      ? `<path d="M${-ex - 6} ${ey + 2} q6 -8 12 0 M${ex - 6} ${ey + 2} q6 -8 12 0" fill="none" ${st(4)}/>`
      : `<circle cx="${-ex}" cy="${ey}" r="5.6" fill="${O}"/><circle cx="${ex}" cy="${ey}" r="5.6" fill="${O}"/>`) +
    `<path d="M-7 ${mouthY} q3.5 4.5 7 0 q3.5 4.5 7 0" fill="none" ${st(3.2)}/>`;
  const chefHat = (y, w = 36) => `
    <path d="M${-w} ${y} C${-w - 20} ${y - 4} ${-w - 18} ${y - 34} ${-w + 6} ${y - 30} C${-w + 10} ${y - 52} ${-2} ${y - 56} ${6} ${y - 40} C${20} ${y - 56} ${w + 12} ${y - 44} ${w + 4} ${y - 24} C${w + 18} ${y - 16} ${w + 10} ${y} ${w} ${y} Z" fill="#fffdf8" ${st()}/>
    <path d="M${-w - 2} ${y - 2} C${-w + 20} ${y - 8} ${w - 20} ${y - 8} ${w + 2} ${y - 2} L${w} ${y + 14} C${w - 20} ${y + 9} ${-w + 20} ${y + 9} ${-w} ${y + 14} Z" fill="#fffdf8" ${st()}/>
    <path d="M${-w + 4} ${y + 6} C${-w + 22} ${y + 2} ${w - 22} ${y + 2} ${w - 4} ${y + 6}" fill="none" stroke="#f0675c" stroke-width="4" stroke-linecap="round"/>`;
  const heartCookie = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${Art.design('pinkLace-heart', 120).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`;

  // 1. a chibi girl baker with a bob and a chef hat
  function girl(size = 240) {
    const hair = '#a2633f', skin = '#ffe3cf';
    return wrap(`
      <path d="${blob([E(0, -24, 66, 58), E(-44, 14, 22, 22), E(44, 14, 22, 22)], 8)}" fill="${hair}" ${st()}/>
      <rect x="-19" y="84" width="13" height="20" rx="6" fill="${skin}" ${st(4.5)}/><rect x="6" y="84" width="13" height="20" rx="6" fill="${skin}" ${st(4.5)}/>
      <path d="M-27 108 C-27 98 -3 98 -3 108 C-3 113 -27 113 -27 108Z M3 108 C3 98 27 98 27 108 C27 113 3 113 3 108Z" fill="#f0727e" ${st(4.5)}/>
      <path d="M-24 18 C-30 44 -38 68 -41 82 C-42 92 42 92 41 82 C38 68 30 44 24 18 Z" fill="#f6a9b9" ${st()}/>
      <path d="M-17 34 H17 L23 80 C10 86 -10 86 -23 80 Z" fill="#fffaf2" ${st(4.5)}/>
      <path d="M0 64 C-8 58 -8 51 -3.5 51 C-1.5 51 0 52.5 0 54 C0 52.5 1.5 51 3.5 51 C8 51 8 58 0 64Z" fill="#f0727e"/>
      <path d="M-24 26 C-38 34 -44 46 -40 54 C-36 60 -27 56 -25 46 Z" fill="${skin}" ${st(4.5)}/>
      <path d="M24 26 C36 30 44 38 44 46 C44 54 34 54 30 46 Z" fill="${skin}" ${st(4.5)}/>
      ${heartCookie(42, 38, 0.3)}
      <ellipse cx="0" cy="-18" rx="50" ry="42" fill="${skin}" ${st()}/>
      <path d="M-52 -26 C-54 -62 -26 -80 0 -80 C26 -80 54 -62 52 -26 Q44 -40 34 -34 Q27 -50 14 -40 Q5 -54 -6 -40 Q-18 -52 -27 -36 Q-38 -46 -52 -26 Z" fill="${hair}" ${st()}/>
      ${chefHat(-84, 36)}
      ${face(20, -8, 6, 6)}`, size);
  }

  // 2. a bear cub baker (a nod to the teddy cookies)
  function bear(size = 240) {
    const fur = '#e8ad75', light = '#fbe2c2';
    return wrap(`
      <path d="${blob([E(0, 60, 34, 32), E(-17, 96, 14, 10), E(17, 96, 14, 10)], 6)}" fill="${fur}" ${st()}/>
      <path d="M-18 32 H18 V48 C28 52 32 68 28 82 C10 90 -10 90 -28 82 C-32 68 -28 52 -18 48 Z" fill="#fffaf2" ${st(4.5)}/>
      <path d="M-28 82 C-10 90 10 90 28 82" fill="none" stroke="#6fd0a8" stroke-width="4"/>
      <path d="M-12 56 h24 v10 a6 6 0 0 1 -6 6 h-12 a6 6 0 0 1 -6 -6z" fill="#fffaf2" ${st(3.5)}/>
      <g transform="translate(66 40) scale(.32)">${Art.design('sprinkle-teddy', 120).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>
      <path d="M-24 46 C-34 52 -42 62 -43 72 C-44 81 -33 82 -31 74 C-30 68 -27 63 -21 59 Z" fill="${fur}" ${st(4.5)}/>
      <path d="M23 50 C33 50 44 48 52 44 C59 40 67 47 61 53 C53 60 39 62 26 62 Z" fill="${fur}" ${st(4.5)}/>
      <g transform="translate(0 18)">
      <path d="${blob([E(0, -26, 62, 52), C(-47, -66, 18), C(47, -66, 18)], 5)}" fill="${fur}" ${st()}/>
      <circle cx="-47" cy="-66" r="9" fill="${light}"/><circle cx="47" cy="-66" r="9" fill="${light}"/>
      ${chefHat(-84, 30)}
      <ellipse cx="0" cy="2" rx="22" ry="15" fill="${light}"/>
      <ellipse cx="0" cy="-5" rx="7" ry="5" fill="${O}"/>
      ${face(24, -20, -6, 3)}</g>`, size);
  }

  // 3. a fluffy lamb baker in a polka-dot kerchief
  function lamb(size = 240) {
    const wool = '#fffaf2', fc = '#ffe1d0';
    const woolHead = (x, y) => Math.hypot(x, y + 30) - (54 + 7 * Math.pow(Math.abs(Math.cos(Math.atan2(x, -(y + 30)) * 6)), 0.6));
    const woolBody = (x, y) => Math.hypot(x, y - 58) - (31 + 5 * Math.pow(Math.abs(Math.cos(Math.atan2(x, -(y - 58)) * 6)), 0.6));
    return wrap(`
      <rect x="-21" y="80" width="14" height="24" rx="6" fill="#9c6a56" ${st(4.5)}/><rect x="7" y="80" width="14" height="24" rx="6" fill="#9c6a56" ${st(4.5)}/>
      <path d="${blob([woolBody], 1)}" fill="${wool}" ${st()}/>
      <path d="M-20 40 H20 L26 82 C10 88 -10 88 -26 82 Z" fill="#a6e5c7" ${st(4.5)}/>
      <circle cx="-8" cy="60" r="3" fill="#fffaf2"/><circle cx="8" cy="60" r="3" fill="#fffaf2"/><circle cx="0" cy="70" r="3" fill="#fffaf2"/>
      <path d="${blob([K(-28, 44, -40, 58, 9.5)], 2)}" fill="${wool}" ${st(4.5)}/>
      <path d="${blob([K(28, 44, 38, 38, 9.5)], 2)}" fill="${wool}" ${st(4.5)}/>
      <g transform="translate(44 26) rotate(-20)">
        <path d="M0 0 C-12 -12 -11 -32 0 -38 C11 -32 12 -12 0 0Z M0 0 C-4 -12 -4 -30 0 -38 C4 -30 4 -12 0 0Z" fill="#e8eef5" ${st(3.5)}/>
        <rect x="-4" y="-2" width="8" height="18" rx="4" fill="#f6a9b9" ${st(3.5)}/></g>
      <path d="M-46 -38 C-68 -42 -84 -24 -80 -10 C-76 -2 -60 -8 -48 -22 Z" fill="${fc}" ${st(4.5)}/>
      <path d="M46 -38 C68 -42 84 -24 80 -10 C76 -2 60 -8 48 -22 Z" fill="${fc}" ${st(4.5)}/>
      <path d="${blob([woolHead], 1)}" fill="${wool}" ${st()}/>
      <ellipse cx="0" cy="-12" rx="38" ry="33" fill="${fc}" ${st(4.5)}/>
      <path d="M-48 -56 C-34 -92 34 -92 48 -56 C30 -66 -30 -66 -48 -56 Z" fill="#f6a9b9" ${st(4.5)}/>
      <circle cx="-22" cy="-72" r="3" fill="#fffaf2"/><circle cx="0" cy="-80" r="3" fill="#fffaf2"/><circle cx="22" cy="-72" r="3" fill="#fffaf2"/><circle cx="-10" cy="-64" r="2.6" fill="#fffaf2"/><circle cx="12" cy="-64" r="2.6" fill="#fffaf2"/>
      <path d="M46 -58 C58 -70 66 -60 58 -52 C66 -46 58 -36 48 -50 Z" fill="#f6a9b9" ${st(4)}/>
      <path d="M-5 0 h10 l-5 5 Z" fill="#ff7f9c" stroke="#ff7f9c" stroke-width="2.5" stroke-linejoin="round"/>
      ${face(17, -12, 2, 8)}`, size);
  }

  return { girl, bear, lamb };
})();
