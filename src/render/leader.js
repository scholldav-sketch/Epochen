// Pixelbilder der Herrscher.
import { LEAD, PEOPLES } from '../data.js';

// Herrscherbild eines Reiches: Volk (neu) oder altes Spielstand-Reich (Fallback)
export function leadOf(c) {
  return (c && PEOPLES[c.people] && PEOPLES[c.people].L) || LEAD[c && c.id] || LEAD[1];
}

export function drawLeader(cv, L, mood) {
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.clearRect(0, 0, 120, 72);
  const R_ = (c, a, b, w, h) => {
      x.fillStyle = c;
      x.fillRect(a, b, w, h);
    },
    P_ = (c, pts) => {
      x.fillStyle = c;
      x.beginPath();
      pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
      x.closePath();
      x.fill();
    },
    E_ = (c, a, b, rx, ry) => {
      x.fillStyle = c;
      x.beginPath();
      x.ellipse(a, b, rx, ry, 0, 0, 7);
      x.fill();
    };
  R_(L.bg[0], 0, 0, 120, 72);
  R_('rgba(255,255,255,.25)', 8, 8, 22, 3);
  R_('rgba(255,255,255,.2)', 78, 12, 26, 3);
  scene(L, R_, P_, E_);
  for (const g of [22, 98]) {
    P_(L.guard, [
      [g - 10, 72],
      [g - 8, 45],
      [g - 4, 41],
      [g + 4, 41],
      [g + 8, 45],
      [g + 10, 72],
    ]);
    R_(L.skin, g - 2, 35, 4, 7);
    E_(L.skin, g, 31, 5, 6);
    E_(L.gear, g, 27, 6, 3.5);
    R_(L.gear, g - 6, 27, 12, 2);
    R_('#1a1a1a', g - 2, 30, 1, 1);
    R_('#1a1a1a', g + 1, 30, 1, 1);
    R_('rgba(0,0,0,.25)', g - 1, 34, 3, 1);
  }
  R_('#6b4a2a', 11, 10, 1, 62);
  P_(L.gear, [
    [11.5, 3],
    [14.5, 11],
    [8.5, 11],
  ]);
  E_(L.gear, 90, 54, 8, 9);
  E_('rgba(0,0,0,.25)', 90, 54, 3, 3);
  E_('rgba(255,255,255,.25)', 87, 50, 2, 2);
  P_(L.robe, [
    [28, 72],
    [33, 54],
    [46, 46],
    [74, 46],
    [87, 54],
    [92, 72],
  ]);
  P_(L.trim, [
    [49, 46],
    [60, 55],
    [71, 46],
    [68, 46],
    [60, 52],
    [52, 46],
  ]);
  R_(L.trim, 28, 69, 64, 3);
  R_(L.skin, 55, 38, 10, 9);
  E_(L.skin, 60, 29, 11, 13);
  R_('rgba(0,0,0,.15)', 55, 43, 10, 2);
  const dk = L.brow || '#1a120c',
    mc = '#5a1e14';
  headwear(L, R_, P_, E_);
  R_('#1a120c', 54, 28, 3, 2);
  R_('#1a120c', 63, 28, 3, 2);
  R_('rgba(0,0,0,.2)', 59, 29, 2, 5);
  if (mood < 0) {
    R_(dk, 53, 24, 2, 1);
    R_(dk, 55, 25, 2, 1);
    R_(dk, 57, 26, 1, 1);
    R_(dk, 65, 24, 2, 1);
    R_(dk, 63, 25, 2, 1);
    R_(dk, 62, 26, 1, 1);
    R_(mc, 56, 36, 8, 1);
    R_(mc, 55, 37, 1, 1);
    R_(mc, 64, 37, 1, 1);
  } else {
    R_(dk, 53, mood > 0 ? 24 : 25, 5, 1);
    R_(dk, 62, mood > 0 ? 24 : 25, 5, 1);
    R_(mc, 56, 36, 8, 1);
    if (mood > 0) {
      R_(mc, 55, 35, 1, 1);
      R_(mc, 64, 35, 1, 1);
    }
  }
}

// Landschaften hinter dem Herrscher
function scene(L, R_, P_, E_) {
  const [, h, g] = L.bg;
  const hills = () =>
    P_(h, [
      [0, 44],
      [18, 34],
      [40, 40],
      [62, 31],
      [86, 39],
      [104, 33],
      [120, 40],
      [120, 72],
      [0, 72],
    ]);
  switch (L.scene) {
    case 'reeds': // Flussufer mit Schilf und Tempelterrasse
      P_('#b89a6a', [
        [30, 44],
        [36, 30],
        [84, 30],
        [90, 44],
      ]);
      R_('#d2b880', 48, 22, 24, 8);
      R_('#6aa6c8', 0, 46, 120, 8);
      R_(g, 0, 54, 120, 18);
      for (let i = 2; i < 120; i += 5) R_('#4f7a30', i, 40 + (i % 3), 1, 8);
      return;
    case 'steppyramid': // Stufenpyramide in der Wüste
      for (let k = 0; k < 6; k++) R_(k % 2 ? '#d9bf86' : '#cdb070', 30 + k * 5, 44 - k * 5, 60 - k * 10, 5);
      R_('#6aa6c8', 0, 50, 120, 3);
      R_(g, 0, 53, 120, 19);
      return;
    case 'plain': // Stadtmauer mit Zinnen
      hills();
      R_('#b89a6a', 0, 36, 120, 14);
      for (let i = 0; i < 120; i += 8) R_('#b89a6a', i, 32, 5, 4);
      R_('#5b4636', 54, 40, 12, 10);
      R_(g, 0, 50, 120, 22);
      return;
    case 'bricks': // Ziegelmauern und Wasserbecken
      R_('#b8744e', 0, 30, 120, 22);
      for (let y = 30; y < 52; y += 4)
        for (let i = (y / 4) % 2 ? 0 : 4; i < 120; i += 8) R_('rgba(0,0,0,.18)', i, y, 1, 4);
      for (let y = 34; y < 52; y += 4) R_('rgba(0,0,0,.18)', 0, y, 120, 1);
      R_('#5a8fb0', 0, 50, 120, 4);
      R_(g, 0, 54, 120, 18);
      return;
    case 'sea': // Meer mit Segelschiff
      R_(h, 0, 38, 120, 16);
      for (let i = 4; i < 120; i += 12) R_('rgba(255,255,255,.4)', i, 42 + (i % 7), 6, 1);
      E_('#f5d76e', 102, 14, 6, 6);
      R_('#6b4a2a', 8, 36, 22, 3);
      R_('#6b4a2a', 18, 22, 1, 14);
      P_('#f2ede0', [
        [19, 23],
        [28, 33],
        [19, 33],
      ]);
      R_(g, 0, 54, 120, 18);
      R_('#e0d2b0', 0, 54, 120, 3);
      return;
    case 'loess': // Lösshügel mit Pfahlbau
      hills();
      R_('#7a5a3a', 82, 32, 26, 10);
      P_('#4a3a2a', [
        [78, 33],
        [95, 24],
        [112, 33],
      ]);
      for (const p of [84, 92, 100, 106]) R_('#5a4030', p, 42, 2, 8);
      R_(g, 0, 50, 120, 22);
      return;
    case 'jungle': // Erdpyramide im Regenwald
      P_('#7a6a4a', [
        [36, 48],
        [60, 22],
        [84, 48],
      ]);
      for (const t of [6, 18, 96, 110]) {
        R_('#5a4030', t, 34, 2, 16);
        E_(h, t + 1, 30, 7, 6);
      }
      R_(g, 0, 50, 120, 22);
      return;
    case 'mountains': // Felsgebirge mit Stadttor
      P_('#8a8a80', [
        [0, 44],
        [14, 20],
        [28, 38],
        [44, 16],
        [62, 36],
        [80, 14],
        [100, 34],
        [120, 22],
        [120, 72],
        [0, 72],
      ]);
      P_('#f2f2f2', [
        [44, 16],
        [40, 22],
        [48, 22],
      ]);
      P_('#f2f2f2', [
        [80, 14],
        [76, 20],
        [84, 20],
      ]);
      R_('#a09078', 0, 40, 120, 12);
      R_('#4a3a2a', 54, 42, 12, 10);
      R_(g, 0, 52, 120, 20);
      return;
    case 'coastmound': // Plattformhügel an der Küste
      R_('#6aa6c8', 0, 34, 120, 6);
      R_(h, 0, 40, 120, 14);
      for (let k = 0; k < 4; k++) R_(k % 2 ? '#c9a46a' : '#b8945e', 26 + k * 8, 46 - k * 5, 68 - k * 16, 5);
      E_('#a08050', 60, 53, 12, 2);
      R_(g, 0, 54, 120, 18);
      return;
    default:
      hills();
      R_(g, 0, 54, 120, 18);
  }
}

// Kopfbedeckungen, Bärte und Schmuck
function headwear(L, R_, P_, E_) {
  const t = L.trim,
    hr = L.hair;
  switch (L.head) {
    case 'leaves': // Blattkranz aus Goldblech
      E_(hr, 60, 22, 12.5, 7);
      E_(hr, 60, 14, 7, 4);
      for (let i = 0; i < 7; i++) E_(t, 49 + i * 3.6, 19 - Math.abs(3 - i) * 0.6, 2, 1.4);
      R_(t, 48, 24, 2, 5);
      R_(t, 70, 24, 2, 5);
      break;
    case 'nemes': // gestreiftes Königskopftuch mit Kinnbart
      P_(t, [
        [47, 24],
        [49, 14],
        [60, 11],
        [71, 14],
        [73, 24],
        [75, 44],
        [68, 44],
        [70, 26],
        [50, 26],
        [52, 44],
        [45, 44],
      ]);
      for (let y = 15; y < 44; y += 3) {
        R_('#2d5aa0', 47, y, 4, 1);
        R_('#2d5aa0', 69, y, 4, 1);
      }
      for (let y = 14; y < 24; y += 3) R_('#2d5aa0', 51, y, 18, 1);
      R_('#d4a63a', 58, 12, 4, 3);
      break;
    case 'bun': // Haarknoten mit Stirnband
      E_(hr, 60, 21, 12, 6);
      E_(hr, 70, 15, 5, 4);
      R_(t, 48, 21, 24, 2);
      R_(hr, 48, 22, 3, 9);
      R_(hr, 69, 22, 3, 9);
      break;
    case 'band': // Stirnband mit Scheibe
      E_(hr, 60, 21, 11.5, 5);
      R_(t, 48, 21, 24, 2);
      E_('#f2ede0', 60, 22, 2.5, 2.5);
      E_(t, 60, 22, 1, 1);
      break;
    case 'lily': // Federkrone mit langen Locken
      E_(hr, 60, 21, 12, 6);
      R_(hr, 47, 22, 4, 22);
      R_(hr, 69, 22, 4, 22);
      for (const [a, b] of [
        [52, 6],
        [56, 3],
        [60, 1],
        [64, 3],
        [68, 6],
      ])
        R_(t, a, b, 2, 18 - b);
      R_('#c0392b', 49, 17, 22, 2);
      break;
    case 'pin': // Hochsteckfrisur mit Haarnadeln
      E_(hr, 60, 21, 12, 6);
      E_(hr, 60, 11, 7, 5);
      R_(hr, 48, 21, 3, 8);
      R_(hr, 69, 21, 3, 8);
      R_(t, 49, 9, 22, 1);
      E_(t, 49, 9, 1.5, 1.5);
      E_(t, 71, 9, 1.5, 1.5);
      break;
    case 'helmet': // runde Kappe mit Ohrklappen
      E_(L.gear, 60, 19, 13.5, 8);
      R_(L.gear, 46, 19, 5, 16);
      R_(L.gear, 69, 19, 5, 16);
      R_(t, 47, 22, 26, 2);
      E_(t, 48, 30, 2, 2);
      E_(t, 72, 30, 2, 2);
      break;
    case 'polos': // hohe Zylinderkrone mit Schleier
      R_(hr, 48, 20, 24, 4);
      R_(L.robe, 46, 22, 4, 24);
      R_(L.robe, 70, 22, 4, 24);
      R_(t, 50, 4, 20, 16);
      R_('rgba(0,0,0,.2)', 50, 9, 20, 1);
      R_('rgba(0,0,0,.2)', 50, 14, 20, 1);
      break;
    case 'cloth': // gewebtes Kopftuch
      E_(L.robe, 60, 19, 12.5, 7);
      for (let i = 0; i < 4; i++) R_(i % 2 ? t : '#3d6a8a', 48, 16 + i * 2, 24, 1);
      R_(L.robe, 47, 20, 4, 14);
      R_(L.robe, 69, 20, 4, 14);
      break;
    case 'crown':
    case 'helm':
    case 'wrap':
      return legacy(L, R_, P_, E_);
  }
  if (L.beard === 'false') R_(t, 58, 40, 4, 7);
  if (L.beard === 'full') {
    P_(hr, [
      [50, 32],
      [52, 44],
      [56, 48],
      [64, 48],
      [68, 44],
      [70, 32],
      [66, 38],
      [54, 38],
    ]);
    for (let y = 40; y < 47; y += 2) R_('rgba(255,255,255,.12)', 54, y, 12, 1);
  }
  if (L.beard === 'short')
    P_(hr, [
      [51, 33],
      [54, 42],
      [60, 44],
      [66, 42],
      [69, 33],
      [65, 38],
      [55, 38],
    ]);
  if (L.fem) {
    E_(t, 48.5, 32, 1.2, 1.8);
    E_(t, 71.5, 32, 1.2, 1.8);
  }
  if (L.trefoil)
    for (const [a, b] of [
      [38, 60],
      [46, 64],
      [36, 68],
      [80, 62],
      [84, 68],
    ])
      E_('#b8432f', a, b, 1.6, 1.6);
}

function legacy(L, R_, P_, E_) {
  if (L.head === 'crown') {
    E_(L.hair, 60, 21, 11.5, 5);
    R_(L.hair, 48, 21, 3, 10);
    R_(L.hair, 69, 21, 3, 10);
    P_(L.hair, [
      [49, 31],
      [51, 40],
      [56, 45],
      [64, 45],
      [69, 40],
      [71, 31],
      [67, 37],
      [53, 37],
    ]);
    P_(L.trim, [
      [48, 21],
      [48, 13],
      [52, 17],
      [56, 10],
      [60, 16],
      [64, 10],
      [68, 17],
      [72, 13],
      [72, 21],
    ]);
    R_('#c0392b', 59, 17, 2, 2);
  }
  if (L.head === 'helm') {
    R_(L.hair, 47, 24, 4, 28);
    R_(L.hair, 69, 24, 4, 28);
    R_(L.trim, 47, 40, 4, 2);
    R_(L.trim, 69, 40, 4, 2);
    P_(L.gear, [
      [48, 23],
      [49, 14],
      [54, 9],
      [66, 9],
      [71, 14],
      [72, 23],
    ]);
    R_(L.gear, 59, 22, 2, 6);
    R_('rgba(255,255,255,.35)', 53, 12, 8, 2);
  }
  if (L.head === 'wrap') {
    R_(L.hair, 48, 23, 3, 10);
    R_(L.hair, 69, 23, 3, 10);
    E_(L.trim, 60, 19, 13, 7.5);
    E_(L.robe, 60, 15, 9, 5);
    R_(L.trim, 47, 34, 2, 3);
    R_(L.trim, 71, 34, 2, 3);
    R_('#e74c3c', 59, 16, 2, 2);
  }
}
