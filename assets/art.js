/* Illustrations SVG dessinées par code (aucune image). viewBox 800x360. */
(function () {
  'use strict';
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (a, b) => a + rnd() * (b - a);
  const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const rect = (x, y, w, h, f, x2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${x2 || ''}/>`;
  const circ = (x, y, r, f, x2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${x2 || ''}/>`;
  const path = (d, f, x2) => `<path d="${d}" fill="${f}" ${x2 || ''}/>`;
  const line = (d, c, w, x2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x2 || ''}/>`;

  const sky = (a, b) => `<defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#ffb254" stop-opacity=".75"/><stop offset="1" stop-color="#ffb254" stop-opacity="0"/></radialGradient></defs>` + rect(0, 0, 800, 360, 'url(#ciel)');
  const stars = n => each(n, () => circ(R(0, 800), R(0, 170), R(.4, 1.4), '#e9e2d0', `class="scint" style="animation-delay:${R(0, 5).toFixed(1)}s"`));
  const astre = (x, y, r) => circ(x, y, r * 3.2, 'url(#halo)', 'opacity=".45"') + circ(x, y, r, '#b9532b') + path(`M${x - r * .8} ${y - r * .2}q${r * .7} ${r * .3} ${r} -${r * .1}t${r * .7} ${r * .4}`, 'none', 'stroke="#5d2115" stroke-width="3"');
  const halo = (x, y, r) => circ(x, y, r, 'url(#halo)', `class="vacille"`);
  const flamme = (x, y, s) => halo(x, y - 6 * s, 46 * s) + `<g class="flamme" style="transform-origin:${x}px ${y}px">` +
    path(`M${x} ${y - 18 * s}C${x + 8 * s} ${y - 8 * s} ${x + 7 * s} ${y} ${x} ${y}S${x - 8 * s} ${y - 8 * s} ${x} ${y - 18 * s}Z`, '#f29a2e') +
    path(`M${x} ${y - 10 * s}q${4 * s} ${6 * s} 0 ${9 * s}q-${4 * s} -${3 * s} 0 -${9 * s}Z`, '#ffe9ad') + '</g>';
  const bougie = (x, y, s) => rect(x - 3 * s, y, 6 * s, 16 * s, '#d9cdb4') + flamme(x, y, s * .8);
  const brume = (y, o, d) => `<g class="derive" style="animation-duration:${d}s">` + each(9, i => `<ellipse cx="${i * 130 - 120 + R(-30, 30)}" cy="${y + R(-8, 8)}" rx="${R(90, 150)}" ry="${R(10, 22)}" fill="#aaa1a8" opacity="${o}"/>`) + '</g>';
  const braises = (n, x, w, y) => each(n, () => circ(R(x, x + w), y, R(.8, 2), '#ffb254', `class="braise" style="animation-delay:${R(0, 6).toFixed(1)}s;animation-duration:${R(4, 9).toFixed(1)}s"`));
  const colline = (y, a, f) => { let d = `M0 360V${y}`; for (let x = 0; x <= 800; x += 100) d += `Q${x + 50} ${y + R(-a, a)} ${x + 100} ${y + R(-a / 2, a / 2)}`; return path(d + 'V360Z', f); };
  const arbre = (x, y, h, c) => {
    const br = (x1, y1, a, l, w) => { if (l < 9) return ''; const x2 = x1 + Math.sin(a) * l, y2 = y1 - Math.cos(a) * l;
      return line(`M${x1} ${y1}Q${(x1 + x2) / 2 + R(-6, 6)} ${(y1 + y2) / 2} ${x2} ${y2}`, c, w) + br(x2, y2, a - R(.3, .9), l * R(.6, .78), w * .65) + br(x2, y2, a + R(.3, .9), l * R(.6, .78), w * .65); };
    return br(x, y, R(-.15, .15), h * .4, h / 14);
  };
  const tombe = (x, y, s) => { const t = R(-9, 9); return `<g transform="rotate(${t} ${x} ${y})">` + (rnd() < .5 ?
    path(`M${x - 11 * s} ${y}v-${24 * s}a${11 * s} ${11 * s} 0 0 1 ${22 * s} 0v${24 * s}Z`, '#3a353d') + line(`M${x - 5 * s} ${y - 22 * s}h${10 * s}M${x - 6 * s} ${y - 16 * s}h${12 * s}`, '#1b181d', 1.5 * s) :
    line(`M${x} ${y}v-${32 * s}M${x - 10 * s} ${y - 23 * s}h${20 * s}`, '#4a4048', 5 * s)) + '</g>'; };
  const maison = (x, y, w, h, lit) => rect(x, y - h, w, h, '#1d181d') + path(`M${x - 6} ${y - h}L${x + w / 2} ${y - h - w * .65}L${x + w + 6} ${y - h}Z`, '#120e12') +
    line(`M${x} ${y - h * .5}h${w}M${x + w * .5} ${y - h}v${h * .5}`, '#0d0a0d', 3) +
    each(Math.floor(w / 26), i => rect(x + 8 + i * 26, y - h + 12, 10, 14, rnd() < lit ? '#e8902f' : '#0a080a', rnd() < .5 ? 'class="vacille"' : ''));
  const personnage = (x, y, s, c, extra) => path(`M${x} ${y - 62 * s}c${9 * s} 0 ${11 * s} ${12 * s} ${7 * s} ${17 * s}c${11 * s} ${6 * s} ${14 * s} ${30 * s} ${17 * s} ${45 * s}h-${48 * s}c${3 * s} -${15 * s} ${6 * s} -${39 * s} ${17 * s} -${45 * s}c-${4 * s} -${5 * s} -${2 * s} -${17 * s} ${7 * s} -${17 * s}Z`, c) + (extra || '');
  const corbeau = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="respire">` + path('M-22 4C-12-14 8-16 14-8c3-8 12-9 16-3l12 3-12 3c-2 12-14 18-26 14l-20 8 7-11Z', '#050406') +
    path('M-10-4c8-4 18 0 20 8-9 5-20 2-20-8Z', '#17131c') + circ(22, -9, 2, '#ffb254') + line('M-2 16v9M7 15v10', '#050406', 2) + '</g></g>';
  const arche = (x, w, top, c) => path(`M${x} 360V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2}V360Z`, c);
  const pierres = (y0, y1, c) => { let o = ''; for (let y = y0, r = 0; y < y1; y += 26, r++) for (let x = (r % 2) * -30; x < 800; x += 60) o += rect(x + 1, y + 1, 58, 24, c, `opacity="${R(.25, .9).toFixed(2)}" rx="3"`); return o; };
  const livres = (x, y, w) => { let o = rect(x - 4, y, w + 8, 6, '#33231a'), cx = x; while (cx < x + w - 6) { const bw = R(6, 14), bh = R(28, 48); o += rect(cx, y - bh, bw, bh, ['#4a1f1b', '#2d3326', '#3b2c1c', '#23243a', '#5a4a30'][Math.floor(R(0, 5))]) + line(`M${cx + 2} ${y - bh + 8}h${bw - 4}`, '#b59a62', 1); cx += bw + 1; } return o; };
  const cloche = (x, y, s, anim) => `<g ${anim ? `class="balance" style="transform-origin:${x}px ${y}px"` : ''}>` + rect(x - 8 * s, y, 16 * s, 8 * s, '#2a2024') +
    path(`M${x - 22 * s} ${y + 8 * s}h${44 * s}c${2 * s} ${28 * s} ${8 * s} ${38 * s} ${18 * s} ${48 * s}h-${80 * s}c${10 * s} -${10 * s} ${16 * s} -${20 * s} ${18 * s} -${48 * s}Z`, '#6b5233') +
    line(`M${x - 32 * s} ${y + 48 * s}h${64 * s}`, '#a98750', 3 * s) + circ(x, y + 62 * s, 7 * s, '#2a2024') + '</g>';

  const scenes = {
    fosse: () => sky('#0d0a12', '#2a1a22') + stars(50) + astre(640, 80, 26) + colline(200, 24, '#171218') + arbre(90, 215, 150, '#0a080b') + arbre(730, 208, 120, '#0a080b') +
      path('M0 250Q180 225 300 260T520 262T800 240V360H0Z', '#231a17') + path('M170 275Q400 240 640 278Q560 350 400 356Q240 350 170 275Z', '#0b0807') +
      each(14, () => line(`M${R(240, 560)} ${R(295, 340)}l${R(-30, 30)} ${R(-10, 10)}`, '#8f8577', R(2, 5))) + circ(330, 312, 9, '#a99f8c') + circ(327, 311, 2.5, '#111') + circ(334, 311, 2.5, '#111') + brume(285, .09, 26) + corbeau(610, 250, .9),
    route: () => sky('#141018', '#4a2a2a') + stars(25) + astre(400, 150, 40) + colline(205, 30, '#22191f') + colline(245, 18, '#171116') + path('M370 232Q420 270 340 300T300 360H520Q430 320 470 290T392 232Z', '#3a2d2a') +
      arbre(120, 290, 190, '#0b080a') + arbre(690, 275, 160, '#0b080a') + arbre(250, 245, 70, '#0e0a0d') + line('M560 300v-70M548 242h46', '#1c1412', 6) + brume(240, .08, 34),
    ville: () => sky('#120e18', '#3c2229') + stars(30) + astre(150, 90, 24) + colline(230, 16, '#1a131a') + rect(455, 70, 46, 190, '#110d12') + path('M445 70L478 22L511 70Z', '#0b080c') + arche(466, 24, 84, '#3a2418') + cloche(478, 92, .28, true) +
      each(11, i => maison(i * 72 + R(-12, 12), 285 + R(-12, 14), R(48, 72), R(48, 92), .35)) + rect(0, 285, 800, 75, '#0e0b0e') + line('M0 310Q400 292 800 318', '#2b2227', 14) + brume(300, .07, 30),
    taverne: () => rect(0, 0, 800, 360, '#1c120e') + each(9, i => line(`M${i * 100} 0V260`, '#2b1a12', 14)) + line('M0 46H800M0 14H800', '#2b1a12', 18) +
      path('M560 250V130q0-44 70-44t70 44v120Z', '#3a2a24') + path('M578 250v-92q0-34 52-34t52 34v92Z', '#0c0706') + flamme(605, 248, 2.2) + flamme(640, 250, 3) + flamme(668, 246, 1.8) + braises(14, 590, 80, 225) +
      livres(60, 110, 0) + each(9, i => path(`M${70 + i * 34} 120c-6 0-9 8-9 16s3 12 9 12 9-4 9-12-3-16-9-16Zm-3-10h6v10h-6Z`, ['#3d5142', '#5a3a22', '#4a2d3a'][i % 3])) + line('M55 150h320', '#4a3020', 8) +
      personnage(200, 268, 1.7, '#0d0908') + rect(40, 262, 380, 98, '#3b2416') + rect(30, 252, 400, 14, '#5a3821') + bougie(90, 232, 1) + bougie(372, 232, 1) + personnage(505, 340, 1.5, '#120c0a') + rect(0, 345, 800, 15, '#0d0806'),
    forge: () => rect(0, 0, 800, 360, '#141011') + pierres(0, 260, '#2a2224') + path('M80 270V120L150 60h80l70 60v150Z', '#3b302e') + arche(120, 140, 130, '#120806') + flamme(160, 268, 3.2) + flamme(195, 270, 4) + flamme(228, 266, 2.6) + braises(34, 130, 130, 240) +
      rect(0, 270, 800, 90, '#1d1614') + path('M420 250h140l40-8-26 24h-40l-8 34 22 14h-108l22-14-8-34h-34Z', '#4d4a52') + line('M430 252h120', '#8a8792', 3) + personnage(630, 310, 2, '#0b0809', line('M655 225l52-58', '#4a3526', 8) + rect(688, 150, 40, 24, '#5d5a63', 'transform="rotate(42 708 162)"')) +
      each(5, i => line(`M${380 + i * 34} 40v${R(60, 110)}`, '#77737d', 4) + line(`M${372 + i * 34} 60h16`, '#4a3526', 5)),
    chapelle: () => rect(0, 0, 800, 360, '#0f0c14') + pierres(0, 300, '#221d2b') + arche(330, 140, 30, '#3a1d28') + each(5, i => each(7, j => circ(352 + i * 24, 80 + j * 28, 9, ['#8c2f2a', '#c47a2c', '#2f4a63', '#5a2f63'][(i + j) % 4], 'opacity=".75"'))) + line('M400 40V300M332 160h136', '#0f0c14', 5) +
      arche(90, 90, 80, '#06050a') + arche(620, 90, 80, '#06050a') + path('M330 300h140l90 60H240Z', '#2a1418') + rect(300, 265, 200, 36, '#3d3540') + rect(290, 255, 220, 12, '#5a5060') + each(6, i => bougie(312 + i * 35, 232 + (i % 2) * 6, .9)) + personnage(400, 345, 1.4, '#08060a') + braises(10, 320, 160, 220),
    archives: () => rect(0, 0, 800, 360, '#15100d') + each(4, i => livres(20, 70 + i * 62, 230) + livres(550, 70 + i * 62, 230)) + arche(330, 140, 40, '#0a0707') + livres(348, 130, 100) + livres(348, 190, 100) +
      rect(260, 270, 280, 14, '#4a2f1d') + rect(280, 284, 14, 76, '#2f1d12') + rect(506, 284, 14, 76, '#2f1d12') + path('M340 270q30-20 60-6q30-14 60 6Z', '#d9cdb4') + line('M400 264v6M355 262h30M415 262h32', '#5d4a38', 1.5) + bougie(500, 238, 1.3) + bougie(295, 246, 1) + corbeau(275, 240, .8),
    cimetiere: () => sky('#0e0c14', '#2e2230') + stars(40) + astre(660, 70, 20) + colline(215, 18, '#1a151d') + arbre(130, 250, 180, '#08070a') + each(16, () => tombe(R(200, 780), R(245, 275), R(.6, .9))) + path('M0 265Q400 250 800 270V360H0Z', '#141016') + each(9, i => tombe(60 + i * 88 + R(-20, 20), R(310, 345), R(1.1, 1.6))) + brume(270, .1, 28) + brume(320, .06, 40),
    cabane: () => rect(0, 0, 800, 360, '#17110e') + each(21, i => line(`M${i * 40} 0V300`, '#261a13', 3)) + rect(90, 60, 130, 100, '#0e1420') + circ(185, 90, 14, '#b9532b') + line('M155 60v100M90 110h130', '#3a281c', 6) +
      line('M640 60L610 270', '#6b4a2e', 9) + path('M610 262c-28 4-32 34-20 52 20 6 40-10 36-48Z', '#55525a') + each(14, i => line(`M${628 - i * 1} ${110 + i * 9}l10 ${2}`, '#d9cdb4', 1.5)) +
      rect(0, 300, 800, 60, '#100b09') + rect(270, 245, 220, 12, '#4a3020') + line('M285 257v55M475 257v55', '#2f1d12', 10) + bougie(330, 218, 1.4) + path('M410 245q0-13 14-13t20 6q6 7-2 7Z', '#7a2a2a') + circ(430, 237, 2, '#d9cdb4'),
    nuit: () => sky('#05050b', '#17121f') + stars(70) + rect(300, 40, 200, 320, '#100c12') + path('M285 40L400-30L515 40Z', '#080609') + arche(345, 110, 70, '#2a1a12') + halo(400, 140, 90) + cloche(400, 78, 1.2, true) +
      maison(20, 340, 110, 130, .08) + maison(150, 345, 90, 100, .08) + maison(560, 342, 100, 115, .08) + maison(680, 340, 100, 140, .08) + brume(330, .1, 22),
    egouts: () => rect(0, 0, 800, 360, '#0a0f0d') + pierres(0, 270, '#1a2621') + arche(230, 340, 60, '#040706') + arche(300, 200, 120, '#070d0b') + arche(350, 100, 170, '#010202') + rect(0, 280, 800, 80, '#10201c') +
      each(22, () => line(`M${R(0, 780)} ${R(288, 354)}q15-4 ${R(20, 60)} 0`, '#3f6a58', 1.5, `class="scint"`)) + line('M0 278H240M560 278H800', '#31463d', 10) + each(8, () => circ(R(60, 740), R(60, 250), 1.8, '#8fd1a8', `class="goutte" style="animation-delay:${R(0, 4).toFixed(1)}s"`)) + circ(385, 240, 3, '#d8462f', 'class="scint"') + circ(398, 240, 3, '#d8462f', 'class="scint"') + flamme(130, 190, 1.4),
    crypte: () => rect(0, 0, 800, 360, '#110e11') + pierres(0, 290, '#262026') + each(4, i => arche(30 + i * 200, 140, 70, '#08060a') + rect(55 + i * 200, 220, 90, 34, '#3a333c') + line(`M${70 + i * 200} 228h60M${100 + i * 200} 222v28`, '#19151b', 3)) +
      rect(0, 290, 800, 70, '#161116') + each(30, () => { const x = R(20, 780), y = R(300, 350); return circ(x, y, 6, '#9c937f') + circ(x - 2, y - 1, 1.5, '#111') + circ(x + 2, y - 1, 1.5, '#111'); }) + bougie(215, 200, 1) + bougie(585, 200, 1) + brume(310, .07, 36),
    clocher: () => rect(0, 0, 800, 360, '#0b0910') + each(12, i => line(`M${i % 2 ? 120 : 680} ${360 - i * 30}L${i % 2 ? 680 : 120} ${330 - i * 30}`, '#2e1f18', 9)) + line('M120 0V360M680 0V360', '#3a2820', 18) +
      arche(350, 100, 60, '#1b2038') + stars(18) + cloche(400, 20, 2.1, true) + line('M400 160V360', '#8a744e', 4, 'class="balance" style="transform-origin:400px 160px"'),
    scriptorium: () => rect(0, 0, 800, 360, '#0d0910') + each(3, i => arche(40 + i * 270, 180, 20, '#171019')) + each(26, () => { const x = R(20, 760), y = R(20, 220), a = R(-25, 25); return `<g class="flotte" style="animation-delay:${R(0, 5).toFixed(1)}s"><g transform="rotate(${a} ${x} ${y})">` + rect(x, y, 26, 34, '#cbbd9c', `opacity="${R(.3, .85).toFixed(2)}"`) + line(`M${x + 4} ${y + 8}h18M${x + 4} ${y + 15}h15M${x + 4} ${y + 22}h18`, '#4a3b33', 1) + (rnd() < .4 ? line(`M${x + 2} ${y + 15}h22`, '#8c1f1f', 3) : '') + '</g></g>'; }) +
      path('M250 300h300l30 60H220Z', '#2a1a14') + path('M280 296q60-34 120-6q60-28 120 6Z', '#e2d6ba') + line('M400 290v8', '#5d4a38', 2) + line('M520 280l60-90', '#d9cdb4', 3) + path('M580 190c22-30 40-34 52-30-8 20-24 38-52 30Z', '#e8e0cf') + bougie(245, 260, 1.5) + bougie(560, 268, 1.2),
    gouffre: () => rect(0, 0, 800, 360, '#030205') + each(6, i => `<ellipse cx="400" cy="200" rx="${330 - i * 48}" ry="${170 - i * 25}" fill="none" stroke="#3b1726" stroke-width="${7 - i}" class="respire" style="animation-delay:${i * .4}s;transform-origin:400px 200px"/>`) +
      each(46, i => { const a = i / 46 * Math.PI * 2; const x = 400 + Math.cos(a) * 190, y = 200 + Math.sin(a) * 96; return path(`M${x - 5} ${y}L${400 + Math.cos(a) * R(120, 165)} ${200 + Math.sin(a) * R(55, 80)}L${x + 5} ${y}Z`, '#bdb29b', 'opacity=".75"'); }) + each(14, () => circ(R(300, 500), R(150, 250), R(1, 3), '#d8462f', 'class="scint"')) + path('M0 330L190 300L250 360H0ZM800 320L600 305L540 360H800Z', '#14101a') + personnage(150, 312, 1.1, '#000'),
    aube: () => sky('#2b2540', '#e8a15a') + circ(400, 235, 120, 'url(#halo)') + circ(400, 240, 48, '#ffd27a') + colline(245, 26, '#4a2f3a') + each(10, i => maison(i * 82 + R(-10, 10), 320, R(46, 66), R(40, 70), .1)) + colline(318, 10, '#1d1418') + corbeau(140, 110, .7) + corbeau(200, 80, .45),
    prevote: () => rect(0, 0, 800, 360, '#1a1311') + each(12, i => line(`M${i * 72} 0V270`, '#2a1c16', 4)) + rect(560, 50, 120, 140, '#111a2a') + line('M620 50v140M560 120h120', '#3a281c', 7) + circ(655, 80, 13, '#b9532b') +
      livres(60, 120, 180) + livres(60, 190, 180) + rect(0, 290, 800, 70, '#0f0a08') + rect(250, 250, 320, 16, '#4a2b1a') + rect(270, 266, 16, 80, '#2d1a10') + rect(534, 266, 16, 80, '#2d1a10') +
      `<ellipse cx="370" cy="248" rx="62" ry="22" fill="#1c1416"/>` + circ(318, 240, 19, '#8a6a58') + path('M420 250q30-18 56-4q26-14 52 4Z', '#d9cdb4') + bougie(540, 224, 1.3) + `<ellipse cx="330" cy="326" rx="70" ry="11" fill="#4a0f0f"/>`,
    ecole: () => rect(0, 0, 800, 360, '#1d1914') + rect(160, 40, 480, 190, '#18221c', 'stroke="#5a3c24" stroke-width="10"') + each(7, i => line(`M${200} ${70 + i * 22}q${R(30, 60)} -8 ${R(70, 90)} 0t${R(40, 80)} 0`, '#d6d8cf', 2.5)) + line('M470 90q50-20 90 0M515 90v80M480 170q35 30 70 0', '#d6d8cf', 2) +
      personnage(700, 300, 1.8, '#4a464c') + rect(0, 290, 800, 70, '#120e0b') + each(5, i => rect(90 + i * 125, 300, 80, 9, '#5a3c24') + line(`M${100 + i * 125} 309v40M${160 + i * 125} 309v40`, '#3a2616', 6) + rect(112 + i * 125, 288, 34, 12, '#22282a')) + bougie(120, 216, 1.4) + each(6, i => circ(660 + i * 14, 344, 6, '#a89f92')),
    campement: () => rect(0, 0, 800, 360, '#0d0b0d') + pierres(0, 270, '#201b20') + arche(560, 130, 80, '#050406') + rect(0, 270, 800, 90, '#171214') + halo(380, 290, 220) + line('M340 312l90-18M340 296l90 20', '#4a2f1d', 11) + flamme(365, 300, 2) + flamme(390, 304, 2.8) + flamme(412, 300, 1.6) + braises(28, 340, 90, 270) +
      personnage(220, 335, 1.7, '#0a0708') + personnage(560, 340, 1.9, '#0a0708') + rect(150, 318, 140, 20, '#2b252a') + corbeau(470, 290, 1),
    tribunal: () => rect(0, 0, 800, 360, '#09080d') + each(5, r => `<path d="M${40 - r * 10} ${250 - r * 46}Q400 ${150 - r * 52} ${760 + r * 10} ${250 - r * 46}" fill="none" stroke="#241f2b" stroke-width="12"/>` + each(17, i => { const t = i / 16, x = (1 - t) * (1 - t) * (40 - r * 10) + 2 * t * (1 - t) * 400 + t * t * (760 + r * 10), y = (1 - t) * (1 - t) * (250 - r * 46) + 2 * t * (1 - t) * (150 - r * 52) + t * t * (250 - r * 46); return circ(x, y - 22, 8, '#8f8798', `opacity="${(.8 - r * .13).toFixed(2)}"`) + path(`M${x - 12} ${y}q12-30 24 0Z`, '#575062', `opacity="${(.85 - r * .13).toFixed(2)}"`); })) +
      rect(0, 290, 800, 70, '#120f16') + path('M340 330v-80h70v80M340 300h70', '#2c2530') + personnage(590, 345, 2.6, '#d3c6a8') + each(6, i => line(`M${568 + i * 2} ${240 + i * 14}h${36 + i * 2}`, '#5d4a3c', 2)) + bougie(280, 296, 1.3) + bougie(500, 296, 1.3),
    atelier: () => rect(0, 0, 800, 360, '#1b1512') + each(3, i => rect(70 + i * 250, 50 + (i % 2) * 20, 140, 180, '#8a7a5e', 'stroke="#5a3c24" stroke-width="9"') + path(`M${95 + i * 250} ${230 + (i % 2) * 20}q45-130 90 0Z`, ['#2f5a3a', '#6a2a2a', '#2a3a5a'][i]) + `<ellipse cx="${140 + i * 250}" cy="${115 + (i % 2) * 20}" rx="24" ry="30" fill="#e3dccb"/>` + line(`M${100 + i * 250} 250l-20 100M${180 + i * 250} 250l20 100`, '#3a2616', 7)) + rect(0, 320, 800, 40, '#110d0a') + each(7, i => bougie(40 + i * 120, 290 + (i % 3) * 6, 1)) + each(20, () => circ(R(20, 780), R(322, 354), R(3, 8), ['#8c2f2a', '#c47a2c', '#2f4a63', '#3d5142'][Math.floor(R(0, 4))])),
    jardin: () => sky('#14111c', '#3a2a30') + stars(30) + astre(690, 70, 22) + colline(235, 12, '#121a16') + each(16, i => line(`M${i * 52} 260v-70`, '#2b211a', 8)) + line('M0 205h800', '#2b211a', 6) + rect(0, 260, 800, 100, '#10150f') +
      each(46, () => { const x = R(20, 780), y = R(262, 348), h = R(14, 46); return line(`M${x} ${y}q${R(-8, 8)} -${h / 2} 0 -${h}`, '#3f5a3c', 2.5) + circ(x, y - h, R(3, 7), rnd() < .7 ? '#dfe8e2' : '#a9d8c0', 'class="scint"'); }) + each(6, () => `<ellipse cx="${R(60, 740)}" cy="${R(318, 345)}" rx="${R(18, 30)}" ry="${R(14, 20)}" fill="#8a5a22"/>`) + personnage(600, 320, 1.2, '#0d0a0c'),
    longuenuit: () => sky('#020206', '#0e0c1a') + stars(160) + colline(235, 22, '#0b0910') + each(11, i => maison(i * 74 + R(-10, 10), 310, R(46, 66), R(44, 80), .85)) + colline(308, 8, '#07060a') + each(16, i => flamme(30 + i * 50 + R(-12, 12), R(322, 348), .7))
  };

  const ennemis = {
    glaneur: () => personnage(400, 320, 3.6, '#1f1a1c') + path('M365 118q35-30 70 0l-8 40q-27 16-54 0Z', '#8d8473') + circ(385, 132, 6, '#d8462f', 'class="scint"') + circ(417, 132, 6, '#d8462f', 'class="scint"') + line('M300 300L250 120M250 120q-60-8-80 40', '#6b6470', 9) + each(5, i => line(`M${388 + i * 6} 148v10`, '#2a2024', 2)),
    rats: () => each(7, i => { const x = 190 + i * 70 + R(-20, 20), y = R(220, 305), s = R(.8, 1.4); return `<g class="respire" style="animation-delay:${i * .2}s;transform-origin:${x}px ${y}px">` + `<ellipse cx="${x}" cy="${y}" rx="${34 * s}" ry="${18 * s}" fill="#262023"/>` + circ(x - 30 * s, y - 6 * s, 12 * s, '#2f282b') + circ(x - 34 * s, y - 16 * s, 5 * s, '#4a3438') + circ(x - 35 * s, y - 8 * s, 2.5, '#d8462f') + line(`M${x + 32 * s} ${y}q30 -4 40 18`, '#6b4a4e', 3) + '</g>'; }),
    milicien: () => personnage(400, 330, 3.4, '#2a2630') + path('M362 130q38-46 76 0v8h-76Z', '#77737d') + line('M362 138h76', '#a8a4ae', 6) + circ(386, 150, 4, '#e9e2d0') + circ(414, 150, 4, '#e9e2d0') + line('M500 330V60', '#4a3526', 9) + path('M500 25l-14 40h28Z', '#a8a4ae') + path('M320 210l-50 14v46c10 30 30 44 50 52 20-8 40-22 50-52v-46Z', '#4a1f1b') + line('M320 230v70M296 258h48', '#b59a62', 5),
    creux: () => personnage(400, 330, 3.5, '#121016') + `<ellipse cx="400" cy="142" rx="28" ry="36" fill="#d9d2c2"/>` + line('M384 128h32M384 142h32M384 156h32', '#1a1420', 4) + line('M330 230q-60 10-80-40M470 230q60 10 80-40', '#121016', 14) + each(5, i => line(`M${250 - i * 7} ${190 - i * 3}l-6-26`, '#d9d2c2', 3) + line(`M${550 + i * 7} ${190 - i * 3}l6-26`, '#d9d2c2', 3)) + each(10, () => circ(R(340, 460), R(200, 320), R(2, 7), '#000', 'class="goutte"')),
    noye: () => personnage(400, 340, 3.3, '#16302a') + circ(400, 150, 34, '#6f9483') + circ(388, 144, 8, '#d9e8dd') + circ(414, 148, 6, '#d9e8dd') + path('M384 166q16 14 32 0q-8 22-32 0Z', '#08110e') + each(9, i => line(`M${368 + i * 8} 120q${R(-20, 20)} 50 ${R(-30, 30)} 110`, '#2f5a47', 4)) + each(8, () => circ(R(320, 480), R(120, 320), R(2, 5), '#9fd0ba', 'class="goutte"')),
    sonneur: () => personnage(400, 360, 5, '#17121a') + cloche(400, 26, 1.5) + circ(382, 118, 5, '#ffd27a', 'class="scint"') + circ(418, 118, 5, '#ffd27a', 'class="scint"') + line('M300 210q-90 30-110 120M500 210q90 30 110 120', '#17121a', 30) + line('M190 330v-200', '#8a744e', 7, 'stroke-dasharray="14 6"'),
    mere: () => personnage(400, 330, 3.6, '#e2d9c6') + path('M368 118q32-52 64 0l16 74q-48-22-96 0Z', '#111015') + `<ellipse cx="400" cy="140" rx="24" ry="30" fill="#c7a58c"/>` + line('M386 136h8M406 136h8M390 158h20', '#3a2420', 3) + line('M520 320V90', '#b59a62', 7) + circ(520, 80, 20, 'none', 'stroke="#b59a62" stroke-width="6"') + flamme(520, 92, 1.3) + line('M400 190v80M376 215h48', '#8c1f1f', 8),
    bouche: () => scenes.gouffre()
  };

  window.Art = {
    scene(n) { seed = 7 + [...(n || '')].reduce((a, c) => a * 31 + c.charCodeAt(0), 0) % 99991; const f = scenes[n] || scenes.route;
      return `<svg viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${n}">${f()}</svg>`; },
    ennemi(n) { seed = 1234; const body = (ennemis[n] || ennemis.creux)();
      return `<svg viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice">${n === 'bouche' ? '' : sky('#0a070c', '#2a121a') + halo(400, 190, 230)}${body}</svg>`; },
    liste: Object.keys(scenes)
  };
})();
