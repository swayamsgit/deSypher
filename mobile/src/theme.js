export const C = {
  bg: '#000000', card: '#0b0b0e', card2: '#131317', line: 'rgba(255,255,255,0.13)', lineHi: 'rgba(255,255,255,0.30)',
  ink: '#f6f1e7', mute: '#b4b0a7', dim: '#7c7971',
  acc: '#f6f1e7', accD: '#cdc7b8', red: '#ff9a4d', redD: '#e0701f', ok: '#5fe3a1',
  warm: '#ff9d6c', cool: '#7aa8ff', amber: '#ffc46b', rose: '#ff6b8b',
};
export const F = { sans: 'Barlow_400Regular', sansM: 'Barlow_500Medium', sansB: 'Barlow_600SemiBold', serif: 'Newsreader_500Medium', serifI: 'Newsreader_500Medium_Italic', mono: 'IBMPlexMono_400Regular' };
export const units = (u) => (u === 'C' ? '°C' : u || '');
export const g3 = (x) => (x == null || isNaN(x) ? '-' : Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : Math.abs(x) >= 1 ? x.toFixed(2) : Math.abs(x) >= 0.01 ? x.toFixed(3) : x === 0 ? '0' : x.toExponential(1));
export const sg3 = (x) => (x == null || isNaN(x) ? '-' : (x > 0 ? '+' : '') + g3(x));
export const fmtP = (p) => (p == null ? '-' : p < 0.001 ? '< 0.001' : p.toFixed(3));
// The backend label counts how many of 3 tests are significant, so we present it as agreement.
export const confLabel = (c) => ({ Strong: 'Strong agreement', Moderate: 'Moderate agreement', Weak: 'Weak agreement', None: 'No significant trend' }[c] || c);
export const confColor = (c) => ({ Strong: C.ok, Moderate: C.ok, Weak: C.cool, None: C.amber }[c] || C.mute);
// diverging ramp (cool -> neutral -> warm) for stripes and heatmaps
export function ramp(t) { // t in -1..1
  t = Math.max(-1, Math.min(1, t));
  const a = t < 0 ? [108, 184, 255] : [255, 120, 80], m = [28, 32, 58], k = Math.abs(t);
  return `rgb(${Math.round(m[0] + (a[0] - m[0]) * k)},${Math.round(m[1] + (a[1] - m[1]) * k)},${Math.round(m[2] + (a[2] - m[2]) * k)})`;
}

// The backend writes units as plain 'C'; show a degree sign in prose to match the cards.
export const tidy = (s, u) => (u === 'C' && s ? s.replace(/(\d) C\b/g, '$1 \u00b0C') : s);
