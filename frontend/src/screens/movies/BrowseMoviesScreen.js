import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../api/axios';
import { mediaUrl } from '../../utils/mediaUrl';

const BG = '#0b0b10';
const CARD = '#191920';
const BORDER = '#303039';
const ACCENT = '#e50914';
const MUTED = '#999';

function applyCategoryAndSearch(movies, category, search) {
  let result = movies;
  if (category && category !== 'All') {
    result = result.filter(movie =>
      (movie.genre || '').toLowerCase().includes(String(category).toLowerCase())
    );
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    result = result.filter(movie => (movie.title || '').toLowerCase().includes(q));
  }
  return result;
}

export default function BrowseMoviesScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const contentWidth = Math.min(windowWidth - 32, 1200);
  const columns = contentWidth >= 900 ? 5 : contentWidth >= 650 ? 4 : contentWidth >= 470 ? 3 : 2;
  const cardWidth = (contentWidth - (columns - 1) * 14) / columns;
  const status = route.params?.status;
  const category = route.params?.category ?? 'All';
  const search = route.params?.search ?? '';

  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  const title = useMemo(
    () =>
      status === 'Now Showing'
        ? 'Now in cinemas'
        : status === 'Coming Soon'
          ? 'Coming soon'
          : 'Movies',
    [status]
  );

  const bannerCaption = useMemo(() => {
    const bits = [];
    if (status === 'Now Showing') {
      bits.push('All titles currently marked Now Showing.');
    } else if (status === 'Coming Soon') {
      bits.push('Upcoming releases marked Coming Soon.');
    } else {
      bits.push('Browse the catalog.');
    }
    if (category && category !== 'All') {
      bits.push(`Category: ${category}.`);
    }
    if (String(search).trim()) {
      bits.push(`Search: “${String(search).trim()}”.`);
    }
    return bits.join(' ');
  }, [status, category, search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/movies');
      setMovies(Array.isArray(res.data) ? res.data : []);
    } catch {
      setMovies([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const filtered = applyCategoryAndSearch(movies, category, search);
    if (!status) return filtered;
    return filtered.filter(m => m.mediaType !== 'series' && m.status === status);
  }, [movies, category, search, status]);

  const listHeader = (
    <View style={styles.topBanner}>
      <View style={styles.bannerHeader}>
        <TouchableOpacity
          style={styles.backButton}
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={26} color="#fff" />
        </TouchableOpacity>
        <View style={styles.bannerTextWrap}><Text style={styles.bannerEyebrow}>EXPLORE THE CATALOG</Text><Text style={styles.bannerTitle}>{title}</Text></View>
      </View>
      <Text style={styles.bannerCaption}>{bannerCaption}</Text>
      {!loading && <Text style={styles.resultCount}>{rows.length} {rows.length === 1 ? 'title' : 'titles'}</Text>}
    </View>
  );

  const renderRow = ({ item }) => (
    <TouchableOpacity
      style={[styles.row, { width: cardWidth }]}
      activeOpacity={0.85}
      onPress={() => navigation.navigate('MovieDetail', { movieId: item._id })}
    >
      {item.posterUrl ? <Image source={{ uri: mediaUrl(item.posterUrl) }} style={styles.poster} resizeMode="cover" /> : <View style={styles.posterFallback}><Ionicons name="film-outline" size={32} color="#9c9ca8" /></View>}
      <View style={styles.statusBadge}><Text style={styles.statusBadgeText}>{item.mediaType === 'series' ? 'SERIES' : item.status === 'Now Showing' ? 'NOW SHOWING' : 'COMING SOON'}</Text></View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{item.genre.split(',')[0]} · {item.duration} min</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      <FlatList
        key={String(columns)}
        data={loading ? [] : rows}
        numColumns={columns}
        columnWrapperStyle={styles.gridRow}
        keyExtractor={item => item._id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyLoading}>
              <ActivityIndicator size="large" color={ACCENT} />
            </View>
          ) : (
            <Text style={styles.muted}>No movies match these filters.</Text>
          )
        }
        renderItem={renderRow}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
          flexGrow: 1,
          width: '100%',
          maxWidth: 1232,
          alignSelf: 'center',
        }}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  topBanner: {
    backgroundColor: '#21141b',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 21,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: '#48252e',
  },
  bannerHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bannerTextWrap: { flex: 1, minWidth: 0 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#6c3a43',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#331c25',
  },
  bannerEyebrow: { color: '#ff6873', fontSize: 10, fontWeight: '800', letterSpacing: 1.8, marginBottom: 5 },
  bannerTitle: { color: '#fff', fontSize: 26, fontWeight: '800' },
  bannerCaption: { color: '#c6b5bd', fontSize: 13, marginTop: 15, lineHeight: 19 },
  resultCount: { color: '#ff6873', fontSize: 12, fontWeight: '700', marginTop: 12 },
  muted: { color: MUTED, fontSize: 14, marginTop: 6 },
  emptyLoading: { paddingVertical: 48, alignItems: 'center', justifyContent: 'center' },
  gridRow: { gap: 14 },
  row: {
    backgroundColor: CARD,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
    marginBottom: 14,
  },
  poster: { width: '100%', aspectRatio: 0.68, backgroundColor: '#252530' },
  posterFallback: {
    width: '100%',
    aspectRatio: 0.68,
    backgroundColor: '#252530',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: { position: 'absolute', top: 9, left: 9, backgroundColor: ACCENT, borderRadius: 5, paddingVertical: 4, paddingHorizontal: 6 },
  statusBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  rowText: { paddingHorizontal: 10, paddingVertical: 10, minHeight: 59 },
  rowTitle: { color: '#fff', fontSize: 14, fontWeight: '700', lineHeight: 18 },
  rowMeta: { color: MUTED, fontSize: 11, marginTop: 4 },
});
