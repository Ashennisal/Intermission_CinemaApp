import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Image, Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../api/axios';
import { AuthContext } from '../../context/AuthContext';
import { mediaUrl } from '../../utils/mediaUrl';

export default function MovieDetailScreen({ route, navigation }) {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === 'admin';
  const { movieId } = route.params;

  const [movie,         setMovie]         = useState(null);
  const [showtimes,     setShowtimes]     = useState([]);
  const [averageRating, setAverageRating] = useState(null);
  const [loading,       setLoading]       = useState(true);

  useEffect(() => {
    fetchAll();
  }, [movieId]);

  const refetchShowtimesAndRating = useCallback(async () => {
    if (!movieId) return;
    const [showResult, ratingResult] = await Promise.allSettled([
      api.get(`/showtimes/movie/${movieId}`),
      api.get(`/feedback/movie/${movieId}/average`),
    ]);
    if (showResult.status === 'fulfilled') {
      setShowtimes(Array.isArray(showResult.value.data) ? showResult.value.data : []);
    } else {
      setShowtimes([]);
    }
    if (ratingResult.status === 'fulfilled') {
      setAverageRating(ratingResult.value.data);
    } else {
      setAverageRating({ averageRating: 0, totalReviews: 0 });
    }
  }, [movieId]);

  useFocusEffect(
    useCallback(() => {
      if (!movieId) return;
      refetchShowtimesAndRating();
    }, [movieId, refetchShowtimesAndRating])
  );

  const fetchAll = async () => {
    if (!movieId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const movieRes = await api.get(`/movies/${movieId}`);
      setMovie(movieRes.data);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Could not load movie. Check that the server is running and the API address in axios is correct.';
      Alert.alert('Error', msg);
      setMovie(null);
      setLoading(false);
      return;
    }

    await refetchShowtimesAndRating();
    setLoading(false);
  };

  const renderStars = (rating) => {
    const stars = Math.round(rating);
    return '★'.repeat(stars) + '☆'.repeat(5 - stars);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric'
    });
  };

  /** Calendar day in local time (strip time for comparisons). */
  const startOfLocalDay = d => {
    const x = new Date(d);
    return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  };

  const releaseLineForMovie = m => {
    if (m?.mediaType === 'series' || !m?.releaseDate) return null;
    const releaseStart = startOfLocalDay(m.releaseDate);
    const todayStart = startOfLocalDay(new Date());
    const longDate = new Date(m.releaseDate).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    if (m.status === 'Coming Soon') {
      if (releaseStart > todayStart) {
        return `Releasing on ${longDate}`;
      }
      return 'Now showing';
    }

    return `Released ${new Date(m.releaseDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`;
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e50914" />
      </View>
    );
  }

  if (!movie) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Movie not found</Text>
      </View>
    );
  }

  const canBook =
    !isAdmin &&
    movie.mediaType !== 'series' &&
    showtimes.length > 0 &&
    showtimes.some(s => s.availableSeats > 0);
  const bookingButtonText = movie.mediaType === 'series'
    ? 'TV series — episode booking unavailable'
    : isAdmin
      ? 'Staff — booking disabled'
      : !canBook && showtimes.length > 0
        ? 'Sold out'
        : !canBook
          ? 'No showtimes'
          : 'Book now';

  const handleBookNow = () => {
    if (isAdmin || movie.mediaType === 'series') return;
    if (showtimes.length === 0) {
      Alert.alert('No showtimes', 'There are no showtimes for this movie yet.');
      return;
    }
    const next = showtimes.find(s => s.availableSeats > 0);
    if (!next) {
      Alert.alert('Sold out', 'All showtimes are currently sold out.');
      return;
    }
    navigation.navigate('Showtimes', {
      movieId,
      movieTitle: movie.title,
      dayStartMs: startOfLocalDay(next.date),
    });
  };

  const releaseLine = releaseLineForMovie(movie);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>

      <TouchableOpacity
        style={styles.backButton}
        accessibilityLabel="Go back"
        onPress={() => navigation.goBack()}
      >
        <Ionicons name="chevron-back" size={20} color="#fff" style={styles.backIcon} />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      <View style={styles.heroRow}>
        {movie.posterUrl ? (
          <Image source={{ uri: mediaUrl(movie.posterUrl) }} style={styles.posterThumb} />
        ) : (
          <View style={styles.posterThumbPlaceholder}>
            <Text style={styles.posterEmoji}>🎬</Text>
          </View>
        )}

        <View style={styles.heroDetails}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={3}>{movie.title}</Text>
            {movie.isTrending && <Text style={styles.trending}>🔥</Text>}
          </View>

          <View style={styles.badgeRow}>
            <View style={[
              styles.badge,
              movie.mediaType === 'series'
                ? styles.badgeGray
                : movie.status === 'Now Showing'
                  ? styles.badgeGreen
                  : styles.badgeGray,
            ]}>
              <Text style={styles.badgeText}>
                {movie.mediaType === 'series' ? 'TV Series · Catalog only' : movie.status}
              </Text>
            </View>
          </View>

          <Text style={styles.metaLine}>{movie.genre}</Text>
          <Text style={styles.metaLine}>
            {movie.mediaType === 'series'
              ? `Typical episode · ${movie.duration} min`
              : `${movie.duration} min`}
          </Text>
          {releaseLine ? <Text style={styles.metaLine}>{releaseLine}</Text> : null}

          {averageRating && averageRating.totalReviews > 0 && (
            <View style={styles.ratingBlock}>
              <Text style={styles.stars}>{renderStars(averageRating.averageRating)}</Text>
              <Text style={styles.ratingText}>
                {averageRating.averageRating} / 5 · {averageRating.totalReviews} reviews
              </Text>
            </View>
          )}
        </View>
      </View>

      {movie.hasStream ? (
        <TouchableOpacity style={styles.watchButton} onPress={() => navigation.navigate('WatchMovie', { movieId })}>
          <Ionicons name="play" size={19} color="#fff" />
          <Text style={styles.watchButtonText}>Watch movie</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={[styles.bookNowButton, !canBook && styles.bookNowButtonDisabled]}
        onPress={handleBookNow}
        disabled={!canBook}
      >
        <Text style={[styles.bookNowText, !canBook && styles.bookNowTextDisabled]}>
          {bookingButtonText}
        </Text>
      </TouchableOpacity>

      <View style={styles.info}>

        <Text style={styles.sectionTitle}>About</Text>
        <Text style={styles.description}>{movie.description || 'No description available.'}</Text>

        {movie.mediaType === 'series' ? (
          <Text style={styles.noShowtimes}>
            This TV series is listed for browsing only. Episode showtimes and bookings are not supported.
          </Text>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Showtimes</Text>
            {showtimes.length === 0 ? (
              <Text style={styles.noShowtimes}>No showtimes available</Text>
            ) : (
              showtimes.map(show => {
                const cardInner = (
                  <>
                    <View>
                      <Text style={styles.showtimeDate}>{formatDate(show.date)}</Text>
                      <Text style={styles.showtimeScreen}>Screen {show.screenNumber}</Text>
                    </View>
                    <View style={styles.showtimeRight}>
                      <Text style={styles.showtimeTime}>{show.time}</Text>
                      <Text style={styles.showtimeSeats}>{show.availableSeats} seats left</Text>
                    </View>
                  </>
                );
                if (isAdmin) {
                  return (
                    <View key={show._id} style={[styles.showtimeCard, styles.showtimeCardStatic]}>
                      {cardInner}
                    </View>
                  );
                }
                return (
                  <TouchableOpacity
                    key={show._id}
                    style={styles.showtimeCard}
                    onPress={() =>
                      navigation.navigate('Showtimes', {
                        movieId,
                        movieTitle: movie.title,
                        dayStartMs: startOfLocalDay(show.date),
                      })
                    }
                  >
                    {cardInner}
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#0b0b10' },
  scrollContent:      { paddingBottom: 32, width: '100%', maxWidth: 850, alignSelf: 'center' },
  centered:           { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0b0b10' },
  errorText:          { color: '#999', fontSize: 16 },
  backButton: {
    position: 'absolute',
    top: 52,
    left: 16,
    zIndex: 10,
    backgroundColor: '#262631',
    paddingVertical: 8,
    paddingLeft: 4,
    paddingRight: 14,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { marginRight: 2 },
  backText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  heroRow:            { flexDirection: 'row', marginHorizontal: 16, marginTop: 94, padding: 16, gap: 16, alignItems: 'flex-start', backgroundColor: '#191920', borderRadius: 18, borderWidth: 1, borderColor: '#33333d' },
  posterThumb:        { width: 125, height: 188, borderRadius: 11, backgroundColor: '#262630' },
  posterThumbPlaceholder: {
    width: 125, height: 188, borderRadius: 11, backgroundColor: '#262630', justifyContent: 'center', alignItems: 'center',
  },
  posterEmoji:        { fontSize: 48 },
  heroDetails:        { flex: 1, minWidth: 0 },
  titleRow:           { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 8 },
  title:              { fontSize: 22, fontWeight: '800', color: '#fff', flex: 1 },
  trending:           { fontSize: 20 },
  badgeRow:           { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  badge:              { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 6 },
  badgeGreen:         { backgroundColor: '#5b151e' },
  badgeGray:          { backgroundColor: '#33333d' },
  badgeText:          { fontSize: 12, color: '#ff7982', fontWeight: '700' },
  metaLine:           { fontSize: 13, color: '#a8a8b4', marginBottom: 5 },
  ratingBlock:        { marginTop: 8 },
  stars:              { fontSize: 16, color: '#EF9F27', letterSpacing: 2 },
  ratingText:         { color: '#999', fontSize: 12, marginTop: 4, flexWrap: 'wrap' },
  bookNowButton:      { marginHorizontal: 16, marginTop: 16, backgroundColor: '#e50914', borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  watchButton:        { marginHorizontal: 16, marginTop: 16, backgroundColor: '#e50914', borderRadius: 12, paddingVertical: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  watchButtonText:    { color: '#fff', fontSize: 16, fontWeight: '800' },
  bookNowButtonDisabled: { backgroundColor: '#30303a' },
  bookNowText:        { color: '#fff', fontSize: 17, fontWeight: '700' },
  bookNowTextDisabled: { color: '#888' },
  info:               { marginHorizontal: 16, marginTop: 18, padding: 18, backgroundColor: '#15151c', borderWidth: 1, borderColor: '#303039', borderRadius: 16 },
  sectionTitle:       { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 10, marginTop: 6 },
  description:        { color: '#b8b8c2', fontSize: 14, lineHeight: 22, marginBottom: 20 },
  noShowtimes:        { color: '#666', fontSize: 14, marginBottom: 20 },
  showtimeCard:       { backgroundColor: '#202029', borderRadius: 10, padding: 14, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#34343d' },
  showtimeDate:       { color: '#fff', fontSize: 14, fontWeight: '500' },
  showtimeScreen:     { color: '#666', fontSize: 12, marginTop: 2 },
  showtimeRight:      { alignItems: 'flex-end' },
  showtimeTime:       { color: '#e50914', fontSize: 16, fontWeight: '600' },
  showtimeSeats:      { color: '#666', fontSize: 12, marginTop: 2 },
  showtimeCardStatic: { opacity: 0.95 },
});
