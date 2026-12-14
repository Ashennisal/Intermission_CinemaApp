import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import api from '../../api/axios';

function VideoPlayback({ sourceUrl }) {
  const source = useMemo(() => ({
    uri: sourceUrl,
    contentType: /\.m3u8(?:\?|$)/i.test(sourceUrl) ? 'hls' : 'auto',
  }), [sourceUrl]);
  const player = useVideoPlayer(source);
  return <VideoView player={player} style={styles.video} nativeControls allowsFullscreen contentFit="contain" />;
}

export default function WatchMovieScreen({ route, navigation }) {
  const movieId = route.params?.movieId;
  const [movie, setMovie] = useState(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [movieResult, playbackResult] = await Promise.all([
          api.get(`/movies/${movieId}`),
          api.get(`/movies/${movieId}/playback`),
        ]);
        if (!active) return;
        setMovie(movieResult.data);
        setSourceUrl(playbackResult.data.streamUrl || '');
      } catch (err) {
        if (active) setError(err.response?.data?.message || 'This video could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (movieId) load();
    else { setError('Movie not found.'); setLoading(false); }
    return () => { active = false; };
  }, [movieId]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()} accessibilityLabel="Go back to movie">
        <Ionicons name="chevron-back" size={21} color="#fff" /><Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
      <Text style={styles.eyebrow}>NOW PLAYING</Text>
      <Text style={styles.title}>{movie?.title || 'Movie player'}</Text>
      {loading ? <View style={styles.loading}><ActivityIndicator color="#e50914" size="large" /></View> : error ? <View style={styles.messageCard}><Ionicons name="alert-circle-outline" size={26} color="#ff717b" /><Text style={styles.message}>{error}</Text></View> : sourceUrl ? <VideoPlayback sourceUrl={sourceUrl} /> : <Text style={styles.message}>Playback is not available for this movie.</Text>}
      {movie?.description ? <Text style={styles.description}>{movie.description}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b0b10' },
  content: { width: '100%', maxWidth: 1080, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 26, paddingBottom: 40 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 29 },
  backText: { color: '#fff', fontSize: 14, fontWeight: '700', marginLeft: 4 },
  eyebrow: { color: '#f20d1b', fontSize: 11, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: '#fff', fontSize: 28, fontWeight: '900', marginTop: 8, marginBottom: 19 },
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: 12, overflow: 'hidden' },
  loading: { height: 240, justifyContent: 'center' },
  messageCard: { minHeight: 180, borderRadius: 12, backgroundColor: '#1b1b23', borderWidth: 1, borderColor: '#34343d', alignItems: 'center', justifyContent: 'center', padding: 24 },
  message: { color: '#d0d0da', fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  description: { color: '#aaaab5', fontSize: 14, lineHeight: 21, marginTop: 18 },
});
