import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Line, Rect, Circle, Text as T, Defs, LinearGradient as LG, Stop } from 'react-native-svg';
import { C, F, ramp, g3 } from './theme';

const useW = () => { const [w, setW] = useState(320); return [w, { onLayout: (e) => setW(Math.max(200, e.nativeEvent.layout.width)) }]; };
const median = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const nice = (lo, hi, n = 4) => { const span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / n))); const m = [1, 2, 2.5, 5, 10].find((k) => span / (k * step) <= n) * step; const a = Math.floor(lo / m) * m, out = []; for (let v = a; v <= hi + m * 0.5; v += m) out.push(+v.toFixed(6)); return out; };

export function AnnualChart({ years, values, perDecade, h = 230 }) {
  const [w, p] = useW(); const L = 44, R = 12, Tp = 12, B = 26;
  const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo) * 0.12 || 1;
  const ticks = nice(lo - pad, hi + pad), y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const X = (yr) => L + ((yr - years[0]) / (years[years.length - 1] - years[0])) * (w - L - R);
  const Y = (v) => Tp + (1 - (v - y0) / (y1 - y0)) * (h - Tp - B);
  const b = perDecade / 10, icpt = median(values.map((v, i) => v - b * years[i]));
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${X(years[i]).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  return (<View {...p}><Svg width={w} height={h}>
    {ticks.map((t) => <React.Fragment key={t}><Line x1={L} x2={w - R} y1={Y(t)} y2={Y(t)} stroke="rgba(255,255,255,.07)" /><T x={L - 6} y={Y(t) + 4} fill={C.dim} fontSize="10" fontFamily={F.mono} textAnchor="end">{g3(t)}</T></React.Fragment>)}
    {[0, 1, 2, 3, 4].map((k) => { const yr = Math.round(years[0] + (k / 4) * (years[years.length - 1] - years[0])); return <T key={k} x={X(yr)} y={h - 6} fill={C.dim} fontSize="10" fontFamily={F.mono} textAnchor="middle">{yr}</T>; })}
    <Path d={d} stroke={C.acc} strokeWidth="2" fill="none" strokeLinejoin="round" />
    {values.map((v, i) => <Circle key={i} cx={X(years[i])} cy={Y(v)} r="2.4" fill={C.acc} />)}
    <Line x1={X(years[0])} x2={X(years[years.length - 1])} y1={Y(icpt + b * years[0])} y2={Y(icpt + b * years[years.length - 1])} stroke={C.amber} strokeWidth="2" strokeDasharray="6 5" />
  </Svg></View>);
}

export function Stripes({ values, h = 64 }) {
  const [w, p] = useW(); const m = values.reduce((a, b) => a + b, 0) / values.length, sd = Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / values.length) || 1, bw = w / values.length;
  return (<View {...p} style={{ borderRadius: 3, overflow: 'hidden' }}><Svg width={w} height={h}>{values.map((v, i) => <Rect key={i} x={i * bw} y="0" width={bw + 0.6} height={h} fill={ramp(((v - m) / sd) / 2)} />)}</Svg></View>);
}

export function Seasonal({ rows, early, late, h = 200 }) {
  const [w, p] = useW(); const L = 40, R = 10, Tp = 10, B = 24; const all = rows.flatMap((r) => [r.early, r.late]);
  const ticks = nice(Math.min(...all), Math.max(...all)), y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const X = (m) => L + ((m - 1) / 11) * (w - L - R), Y = (v) => Tp + (1 - (v - y0) / (y1 - y0)) * (h - Tp - B);
  const path = (k) => rows.map((r, i) => `${i ? 'L' : 'M'}${X(r.month).toFixed(1)},${Y(r[k]).toFixed(1)}`).join(' ');
  const M = 'JFMAMJJASOND';
  return (<View {...p}><Svg width={w} height={h}>
    {ticks.map((t) => <React.Fragment key={t}><Line x1={L} x2={w - R} y1={Y(t)} y2={Y(t)} stroke="rgba(255,255,255,.07)" /><T x={L - 6} y={Y(t) + 4} fill={C.dim} fontSize="10" fontFamily={F.mono} textAnchor="end">{g3(t)}</T></React.Fragment>)}
    {rows.map((r) => <T key={r.month} x={X(r.month)} y={h - 6} fill={C.dim} fontSize="10" fontFamily={F.mono} textAnchor="middle">{M[r.month - 1]}</T>)}
    <Path d={path('early')} stroke={C.cool} strokeWidth="2.2" fill="none" /><Path d={path('late')} stroke={C.warm} strokeWidth="2.2" fill="none" />
  </Svg></View>);
}

export function WindowHeat({ rows, h = 260 }) {
  const [w, p] = useW(); const L = 34, B = 24, Tp = 6, R = 6;
  const starts = [...new Set(rows.map((r) => r.start))].sort((a, b) => a - b), ends = [...new Set(rows.map((r) => r.end))].sort((a, b) => a - b);
  const m = Math.max(...rows.map((r) => Math.abs(r.per_decade))) || 1, cw = (w - L - R) / ends.length, ch = (h - Tp - B) / starts.length;
  return (<View {...p}><Svg width={w} height={h}>
    {rows.map((r, k) => { const i = starts.indexOf(r.start), j = ends.indexOf(r.end); return <Rect key={k} x={L + j * cw} y={Tp + i * ch} width={cw + 0.5} height={ch + 0.5} fill={ramp(r.per_decade / m)} opacity={r.p < 0.05 ? 1 : 0.38} />; })}
    {[0, Math.floor(starts.length / 2), starts.length - 1].map((i) => <T key={'s' + i} x={L - 4} y={Tp + i * ch + ch / 2 + 3} fill={C.dim} fontSize="10" fontFamily={F.mono} textAnchor="end">{starts[i]}</T>)}
    {[0, Math.floor(ends.length / 2), ends.length - 1].map((j) => <T key={'e' + j} x={L + j * cw + cw / 2} y={h - 7} fill={C.dim} fontSize="10" fontFamily={F.mono} textAnchor="middle">{ends[j]}</T>)}
  </Svg></View>);
}

export function ScreenBars({ rows, onPick }) {
  const [w, p] = useW(); const rh = 30, L = 4, m = Math.max(...rows.map((r) => Math.abs(r.signal_to_noise))) || 1, mid = w / 2;
  return (<View {...p}><Svg width={w} height={rows.length * rh + 8}>
    <Line x1={mid} x2={mid} y1="0" y2={rows.length * rh + 8} stroke="rgba(255,255,255,.18)" />
    {rows.map((r, i) => { const len = (Math.abs(r.signal_to_noise) / m) * (mid - 14); return <Rect key={r.variable} x={r.signal_to_noise >= 0 ? mid : mid - len} y={i * rh + 5} width={len} height={rh - 10} rx="4" fill={r.signal_to_noise >= 0 ? C.warm : C.cool} opacity={r.significant ? 1 : 0.32} />; })}
  </Svg></View>);
}

export function CorrHeat({ names, z }) {
  const [w, p] = useW(); const n = names.length, cell = (w - 4) / n;
  return (<View {...p}><Svg width={w} height={cell * n + 4}>
    {z.map((row, i) => row.map((v, j) => <Rect key={i + '-' + j} x={2 + j * cell} y={2 + i * cell} width={cell - 1} height={cell - 1} fill={ramp(v)} />))}
    {names.map((_, i) => <T key={i} x={2 + i * cell + cell / 2} y={2 + i * cell + cell / 2 + 3} fill="rgba(255,255,255,.55)" fontSize="9" fontFamily={F.mono} textAnchor="middle">{i + 1}</T>)}
  </Svg></View>);
}
