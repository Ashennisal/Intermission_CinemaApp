import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function BrandLogo({ large = false, centered = false }) {
  return (
    <View style={[styles.row, centered && styles.centered]} accessibilityLabel="Intermission Cinema">
      <View style={[styles.mark, large && styles.markLarge]}>
        <Ionicons name="film" size={large ? 28 : 22} color="#fff" />
        <View style={styles.playDot}><Ionicons name="play" size={9} color="#fff" /></View>
      </View>
      <View>
        <Text style={[styles.wordmark, large && styles.wordmarkLarge]}>
          INTER<Text style={styles.accent}>MISSION</Text>
        </Text>
        <Text style={[styles.tagline, large && styles.taglineLarge]}>CINEMA  /  STORIES</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  centered: { justifyContent: 'center' },
  mark: { width: 42, height: 42, borderRadius: 11, backgroundColor: '#cf0714', alignItems: 'center', justifyContent: 'center' },
  markLarge: { width: 56, height: 56, borderRadius: 15 },
  playDot: { position: 'absolute', right: -4, bottom: -4, width: 17, height: 17, borderRadius: 9, backgroundColor: '#25252c', borderWidth: 2, borderColor: '#0b0b10', alignItems: 'center', justifyContent: 'center' },
  wordmark: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },
  wordmarkLarge: { fontSize: 27 },
  accent: { color: '#f20d1b' },
  tagline: { color: '#a8a8b0', fontSize: 9, fontWeight: '700', letterSpacing: 1.6, marginTop: 2 },
  taglineLarge: { fontSize: 10, marginTop: 4 },
});
