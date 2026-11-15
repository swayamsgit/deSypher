import React from 'react';
import { View, Text, Pressable, StyleSheet, TextInput } from 'react-native';
import * as Haptics from 'expo-haptics';
import { C, F } from './theme';

export const tap = () => { try { Haptics.selectionAsync(); } catch (e) {} };
// Cinematic black-and-white system: serif display type, tracked mono captions, hairline panels, pill controls.
export const Eyebrow = ({ children, style }) => <Text style={[{ color: C.mute, fontFamily: F.mono, fontSize: 10.5, letterSpacing: 2.2, textTransform: 'uppercase' }, style]}>{children}</Text>;
export const H1 = ({ children, style }) => <Text style={[{ color: C.ink, fontFamily: F.serif, fontSize: 40, lineHeight: 44, letterSpacing: -1.2 }, style]}>{children}</Text>;
export const H2 = ({ children, style }) => <Text style={[{ color: C.ink, fontFamily: F.serif, fontSize: 27, lineHeight: 31, letterSpacing: -0.7 }, style]}>{children}</Text>;
export const P = ({ children, style, dim }) => <Text style={[{ color: dim ? C.dim : C.mute, fontFamily: F.sans, fontSize: 16, lineHeight: 24 }, style]}>{children}</Text>;
export const Mono = ({ children, style }) => <Text style={[{ color: C.dim, fontFamily: F.mono, fontSize: 11, letterSpacing: 0.8 }, style]}>{children}</Text>;
export const Led = ({ on = true, color }) => <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: on ? (color || C.ok) : C.dim, shadowColor: color || C.ok, shadowOpacity: on ? 0.9 : 0, shadowRadius: 5 }} />;
export const Card = ({ children, style, onPress }) => {
  const body = <View style={[s.card, style]}>{children}</View>;
  return onPress ? <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>{body}</Pressable> : body;
};
export const Btn = ({ children, onPress, ghost, small, style, disabled }) => (
  <Pressable disabled={disabled} onPress={() => { tap(); onPress && onPress(); }} style={({ pressed }) => [{ opacity: disabled ? 0.4 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
    <View style={[s.btn, ghost ? s.ghost : s.solid, small && s.small]}><Text style={[s.btnT, { color: ghost ? C.ink : '#000' }]}>{children}</Text></View>
  </Pressable>
);
export const Chip = ({ children, on, onPress }) => (
  <Pressable onPress={() => { tap(); onPress && onPress(); }} style={[s.chip, on && s.chipOn]}><Text style={[s.chipT, on && { color: '#000' }]}>{children}</Text></Pressable>
);
export const Field = ({ label, ...p }) => (
  <View style={{ flex: 1, marginBottom: 12 }}><Mono style={{ marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1.6 }}>{label}</Mono>
    <TextInput placeholderTextColor={C.dim} {...p} style={[s.input, p.style]} /></View>
);
export const Stat = ({ label, value, sub, color }) => (
  <Card style={{ flex: 1, minWidth: 140 }}><Eyebrow style={{ color: C.dim, fontSize: 10 }}>{label}</Eyebrow>
    <Text style={{ color: color || C.ink, fontFamily: F.serif, fontSize: 34, marginTop: 6 }}>{value}</Text>{sub ? <Mono style={{ marginTop: 2 }}>{sub}</Mono> : null}</Card>
);
export const Note = ({ children, tone }) => (
  <View style={[s.note, tone === 'warn' && { borderLeftColor: C.amber, backgroundColor: 'rgba(255,196,107,.07)' }]}><P style={{ fontSize: 14, lineHeight: 21, color: tone === 'warn' ? '#ffd9a0' : C.mute }}>{children}</P></View>
);
export const Logo = ({ size = 20 }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <View style={{ width: size, height: size, borderRadius: size, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'flex-start', overflow: 'hidden' }}>
      <View style={{ width: size * 1.4, height: size * 0.7, marginTop: size * 0.55, borderRadius: size, backgroundColor: C.red, opacity: 0.95 }} />
    </View>
    <Text style={{ color: C.ink, fontFamily: F.sansB, fontSize: size * 0.7, letterSpacing: 4 }}>DESYPHER</Text>
  </View>
);
const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 16, padding: 16 },
  btn: { borderRadius: 99, paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: C.ink },
  small: { paddingVertical: 9, paddingHorizontal: 14 },
  ghost: { borderWidth: 1, borderColor: C.lineHi, backgroundColor: 'rgba(255,255,255,.04)' },
  btnT: { fontFamily: F.sansM, fontSize: 15.5, letterSpacing: 0.3, textAlign: 'center' },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(255,255,255,.04)', borderRadius: 99, paddingVertical: 9, paddingHorizontal: 15, marginRight: 8, marginBottom: 8 },
  chipOn: { borderColor: C.ink, backgroundColor: C.ink },
  chipT: { color: C.mute, fontFamily: F.sansM, fontSize: 14.5, letterSpacing: 0.2 },
  input: { backgroundColor: C.card2, borderColor: C.line, borderWidth: 1, borderRadius: 12, color: C.ink, fontFamily: F.mono, fontSize: 15, paddingHorizontal: 14, paddingVertical: 12 },
  note: { borderLeftWidth: 2, borderLeftColor: C.ink, backgroundColor: 'rgba(255,255,255,.04)', borderRadius: 6, padding: 14, marginVertical: 8 },
});
