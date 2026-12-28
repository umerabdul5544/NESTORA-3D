// The light and colour of every chapter. `bg` and `glow` paint the studio for the close looks; `sky`, `sun` and `bounce` light the palace.
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), lin = (h) => rgb(h).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
const DAY = { sky: [.60, .74, .98], sun: [4.1, 2.45, 1.15], bounce: [.40, .32, .21], expo: .74 }, NIGHT = { sky: [.060, .078, .125], sun: [.15, .19, .29], bounce: [.034, .032, .036], expo: 1.35 };
const DUSK = { sky: [.27, .30, .42], sun: [2.5, 1.35, .60], bounce: [.17, .13, .09], expo: .86 };
const room = (bg, glow, light = DAY, o = {}) => ({ bg: rgb(bg), glow: rgb(glow), ...light, tone: 'dark', shade: 1, ...o });
const SOFT = { sky: [.92, .90, .92], sun: [3.0, 2.45, 1.85], bounce: [.62, .52, .42], expo: .72 };
export const ROOMS = {
  dusk: room('#d8c7a8', '#efe3cb', DUSK), late: room('#d8c7a8', '#efe3cb', DUSK),
  onyx: room('#14110f', '#54422a', SOFT), ember: room('#15100f', '#5a3426', SOFT), jade: room('#100f0e', '#4b3c28', SOFT),
  indoors: room('#d8c7a8', '#efe3cb', { ...DUSK, expo: .92 }), night: room('#0b1330', '#22305e', NIGHT), sheesh: room('#0b1330', '#22305e', { ...DUSK, expo: .84 }),
};
export const SUN = DAY;
export const PAINTS = [
  { id: 'black', name: 'Black diamond', hex: '#2b2929' }, { id: 'wine', name: 'Oxblood', hex: '#5a1a1e' }, { id: 'emerald', name: 'Deep emerald', hex: '#17402f' },
  { id: 'jaisalmer', name: 'Desert gold', hex: '#c0914f' }, { id: 'makrana', name: 'Ivory', hex: '#efe9df' },
].map((p) => ({ ...p, rgb: lin(p.hex) }));
