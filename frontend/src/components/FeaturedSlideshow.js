import React, { useEffect, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { mediaUrl } from '../utils/mediaUrl';

const featuredBackdrops = {
  'Dune: Part Two': 'https://image.tmdb.org/t/p/w1280/o869RihWTdTyBcEZBjz0izvEsVf.jpg',
  'The Wild Robot': 'https://image.tmdb.org/t/p/w1280/qNcKmXXQq2XIP8Kjn9bYeHGshUq.jpg',
  'The Batman': 'https://image.tmdb.org/t/p/w1280/b0PlSFdDwbyK0cf5RxwDpaOJQvQ.jpg',
  'Spider-Man: Across the Spider-Verse': 'https://image.tmdb.org/t/p/w1280/9xfDWXAUbFXQK585JvByT5pEAhe.jpg',
};

export default function FeaturedSlideshow({ movies, navigation }) {
  const { width } = useWindowDimensions();
  const slides = movies.filter(movie => movie.posterUrl || movie.backdropUrl).slice(0, 5);
  const [active, setActive] = useState(0);
  const [imageFailures, setImageFailures] = useState(0);
  const index = Math.min(active, Math.max(0, slides.length - 1));
  const movie = slides[index];

  useEffect(() => setActive(0), [movies]);
  useEffect(() => setImageFailures(0), [movie?._id]);
  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = setInterval(() => setActive(current => (current + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (!movie) return null;
  const backdropUrl = movie.backdropUrl || featuredBackdrops[movie.title] || movie.posterUrl;
  const imageUrl = imageFailures === 0 ? backdropUrl : imageFailures === 1 && backdropUrl !== movie.posterUrl ? movie.posterUrl : null;
  const compact = width < 600;
  const goTo = next => setActive((next + slides.length) % slides.length);
  const details = () => navigation.navigate('MovieDetail', { movieId: movie._id });
  const watch = () => navigation.navigate('WatchMovie', { movieId: movie._id });

  const content = (
    <View style={[styles.hero, compact && styles.heroCompact]}>
      <View style={styles.shade} />
      <View style={styles.leftShade} />
      <View style={[styles.copy, compact && styles.copyCompact]}>
        <Text style={styles.eyebrow}>INTERMISSION PREMIERE  /  {String(index + 1).padStart(2, '0')}</Text>
        <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={2}>{movie.title}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.metaPill}>{movie.mediaType === 'series' ? 'TV SERIES' : 'MOVIE'}</Text>
          <Text style={styles.metaText}>{movie.duration} min</Text>
          <Text style={styles.metaText} numberOfLines={1}>{movie.genre.split(',').slice(0, 2).join('  ·  ')}</Text>
        </View>
        {movie.description ? <Text style={[styles.description, compact && styles.descriptionCompact]} numberOfLines={compact ? 2 : 3}>{movie.description}</Text> : null}
        <View style={styles.actions}>
          <Pressable style={styles.primaryButton} onPress={movie.hasStream ? watch : details} accessibilityRole="button" accessibilityLabel={movie.hasStream ? `Watch ${movie.title}` : `View ${movie.title}`}>
            <Ionicons name={movie.hasStream ? 'play' : 'information-circle-outline'} size={20} color="#fff" />
            <Text style={styles.primaryText}>{movie.hasStream ? 'Watch now' : 'View movie'}</Text>
          </Pressable>
          {movie.hasStream ? <Pressable style={styles.secondaryButton} onPress={details} accessibilityRole="button"><Text style={styles.secondaryText}>Details</Text></Pressable> : null}
        </View>
      </View>
      {slides.length > 1 ? (
        <>
          <Pressable style={[styles.arrow, styles.arrowLeft]} onPress={() => goTo(index - 1)} accessibilityRole="button" accessibilityLabel="Previous featured movie"><Ionicons name="chevron-back" size={22} color="#fff" /></Pressable>
          <Pressable style={[styles.arrow, styles.arrowRight]} onPress={() => goTo(index + 1)} accessibilityRole="button" accessibilityLabel="Next featured movie"><Ionicons name="chevron-forward" size={22} color="#fff" /></Pressable>
          <View style={styles.dots}>{slides.map((slide, dot) => <Pressable key={slide._id} onPress={() => setActive(dot)} style={[styles.dot, dot === index && styles.dotActive]} accessibilityRole="button" accessibilityLabel={`Show featured movie ${dot + 1}`} />)}</View>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={styles.frame}>
      {imageUrl ? <ImageBackground source={{ uri: mediaUrl(imageUrl) }} style={styles.background} imageStyle={styles.image} resizeMode="cover" onError={() => setImageFailures(count => count + 1)}>{content}</ImageBackground> : content}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 18, overflow: 'hidden', marginTop: 8, backgroundColor: '#20171c', borderWidth: 1, borderColor: '#393039' },
  background: { width: '100%' },
  image: { opacity: 0.92 },
  hero: { height: 460, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.08)' },
  heroCompact: { height: 390 },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.38)' },
  leftShade: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '78%', backgroundColor: 'rgba(0,0,0,0.35)' },
  copy: { paddingHorizontal: 62, paddingBottom: 28, maxWidth: 720, zIndex: 1 },
  copyCompact: { paddingHorizontal: 27, paddingBottom: 36 },
  eyebrow: { color: '#ff5d67', fontSize: 11, fontWeight: '800', letterSpacing: 2, marginBottom: 14 },
  title: { color: '#fff', fontSize: 42, lineHeight: 47, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 10 },
  titleCompact: { fontSize: 29, lineHeight: 34 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  metaPill: { borderWidth: 1, borderColor: '#eee', borderRadius: 4, color: '#fff', fontSize: 10, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 4 },
  metaText: { color: '#eee', fontSize: 13, fontWeight: '700' },
  description: { color: '#e3e3e8', fontSize: 16, lineHeight: 23, marginTop: 17, maxWidth: 630, textShadowColor: '#000', textShadowRadius: 6 },
  descriptionCompact: { fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  primaryButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#e50914', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 13 },
  primaryText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  secondaryButton: { justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: '#ddd', backgroundColor: 'rgba(0,0,0,0.28)', paddingHorizontal: 19 },
  secondaryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  arrow: { position: 'absolute', top: '47%', width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  arrowLeft: { left: 12 },
  arrowRight: { right: 12 },
  dots: { position: 'absolute', bottom: 19, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, zIndex: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { width: 24, backgroundColor: '#fff' },
});
