import React, { useState, useEffect, useContext, useMemo, useRef, useCallback } from 'react';
import {
  Animated,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Image,
  RefreshControl,
  ScrollView,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../../api/axios';
import { AuthContext } from '../../context/AuthContext';
import BrandLogo from '../../components/BrandLogo';
import FeaturedSlideshow from '../../components/FeaturedSlideshow';
import { mediaUrl } from '../../utils/mediaUrl';

/** Genre chips — `id` is matched as a substring of `movie.genre` (case-insensitive). */
const categories = [
  { id: 'All', label: 'All', icon: '🎬' },
  { id: 'Action', label: 'Action', icon: '⚔️' },
  { id: 'Adventure', label: 'Adventure', icon: '🧭' },
  { id: 'Animation', label: 'Animation', icon: '🎨' },
  { id: 'Biography', label: 'Biography', icon: '📖' },
  { id: 'Comedy', label: 'Comedy', icon: '😂' },
  { id: 'Crime', label: 'Crime', icon: '🔫' },
  { id: 'Documentary', label: 'Documentary', icon: '📽️' },
  { id: 'Drama', label: 'Drama', icon: '🎭' },
  { id: 'Family', label: 'Family', icon: '👨‍👩‍👧' },
  { id: 'Fantasy', label: 'Fantasy', icon: '✨' },
  { id: 'History', label: 'History', icon: '🏛️' },
  { id: 'Horror', label: 'Horror', icon: '👻' },
  { id: 'Music', label: 'Music', icon: '🎵' },
  { id: 'Musical', label: 'Musical', icon: '🎤' },
  { id: 'Mystery', label: 'Mystery', icon: '🔎' },
  { id: 'Romance', label: 'Romance', icon: '💕' },
  { id: 'Sci-Fi', label: 'Sci-Fi', icon: '🛸' },
  { id: 'Science Fiction', label: 'Science Fiction', icon: '🚀' },
  { id: 'Sport', label: 'Sport', icon: '⚽' },
  { id: 'TV Movie', label: 'TV Movie', icon: '📺' },
  { id: 'Superhero', label: 'Superhero', icon: '🦸' },
  { id: 'Thriller', label: 'Thriller', icon: '🎯' },
  { id: 'War', label: 'War', icon: '🎖️' },
  { id: 'Western', label: 'Western', icon: '🤠' },
];

function PosterArt({ movie, style }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [movie.posterUrl]);
  if (movie.posterUrl && !failed) {
    return <Image source={{ uri: mediaUrl(movie.posterUrl) }} style={style} resizeMode="cover" onError={() => setFailed(true)} accessibilityLabel={`${movie.title} cover`} />;
  }
  return (
    <View style={[style, styles.posterFallback]}>
      <Ionicons name="film-outline" size={34} color="#9c9ca8" />
    </View>
  );
}

export default function MovieListScreen({ navigation }) {
  const { user, logout } = useContext(AuthContext);
  const isAdmin = user?.role === 'admin';
  const tabBarHeight = useBottomTabBarHeight();
  const { width: windowWidth } = useWindowDimensions();
  const contentWidth = Math.min(windowWidth - 32, 1200);
  const columns = contentWidth >= 900 ? 5 : contentWidth >= 650 ? 4 : contentWidth >= 470 ? 3 : 2;
  const cardWidth = (contentWidth - (columns - 1) * 14) / columns;

  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [pendingDeleteMovie, setPendingDeleteMovie] = useState(null);
  const [deleteMovieSubmitting, setDeleteMovieSubmitting] = useState(false);
  const [movieActionMessage, setMovieActionMessage] = useState(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [renderSearchDropdown, setRenderSearchDropdown] = useState(false);
  const dropdownAnim = useRef(new Animated.Value(0)).current;

  const fetchMovies = useCallback(async () => {
    try {
      const res = await api.get('/movies');
      setMovies(Array.isArray(res.data) ? res.data : []);
      setFetchError('');
    } catch (err) {
      setFetchError(
        err.response?.data?.message ||
        'Could not load the movie catalog. Check that the local API and database are available.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    fetchMovies();
  }, [fetchMovies]));

  const onRefresh = () => {
    setRefreshing(true);
    fetchMovies();
  };

  const filteredMovies = useMemo(() => {
    let result = movies;

    if (activeCategory !== 'All') {
      result = result.filter(movie =>
        (movie.genre || '').toLowerCase().includes(activeCategory.toLowerCase())
      );
    }

    if (search.trim()) {
      const query = search.toLowerCase();
      result = result.filter(movie => (movie.title || '').toLowerCase().includes(query));
    }

    return result;
  }, [movies, activeCategory, search]);

  const nowInCinemas = useMemo(
    () => filteredMovies.filter(movie => movie.mediaType !== 'series' && movie.status === 'Now Showing'),
    [filteredMovies]
  );

  const comingSoonMovies = useMemo(
    () => filteredMovies.filter(movie => movie.mediaType !== 'series' && movie.status === 'Coming Soon'),
    [filteredMovies]
  );

  const seriesMovies = useMemo(
    () => filteredMovies.filter(movie => movie.mediaType === 'series'),
    [filteredMovies]
  );

  const featuredSlides = useMemo(() => {
    const eligible = filteredMovies.filter(movie => movie.mediaType !== 'series' && (movie.backdropUrl || movie.posterUrl));
    const trending = eligible.filter(movie => movie.isTrending);
    return (trending.length >= 2 ? trending : eligible).slice(0, 5);
  }, [filteredMovies]);

  const adminMovies = useMemo(() => {
    if (!search.trim()) return movies;
    const query = search.toLowerCase();
    return movies.filter(movie => (movie.title || '').toLowerCase().includes(query));
  }, [movies, search]);

  const searchSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return movies
      .filter(movie => (movie.title || '').toLowerCase().includes(q))
      .slice(0, 8);
  }, [movies, search]);

  const showSearchDropdown = !isAdmin && searchFocused && search.trim().length > 0;

  useEffect(() => {
    if (showSearchDropdown) {
      setRenderSearchDropdown(true);
      Animated.timing(dropdownAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      return;
    }

    Animated.timing(dropdownAnim, {
      toValue: 0,
      duration: 130,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setRenderSearchDropdown(false);
    });
  }, [dropdownAnim, showSearchDropdown]);

  const confirmDeleteMovie = async () => {
    if (!pendingDeleteMovie?._id) return;
    const id = pendingDeleteMovie._id;
    setMovieActionMessage(null);
    try {
      setDeleteMovieSubmitting(true);
      await api.delete(`/movies/${id}`);
      setMovies(prev => prev.filter(movie => movie._id !== id));
      setPendingDeleteMovie(null);
      setMovieActionMessage({
        text: 'Movie archived. It no longer appears in the catalog; past bookings and reviews are unchanged.',
      });
    } catch (err) {
      setMovieActionMessage({
        error: true,
        text: err.response?.data?.message || 'Unable to archive movie. Check that the local API is available.',
      });
    } finally {
      setDeleteMovieSubmitting(false);
    }
  };

  const renderPosterCard = ({ item }) => (
    <TouchableOpacity
      style={[styles.posterCard, { width: cardWidth }]}
      activeOpacity={0.85}
      delayPressIn={70}
      onPress={() => navigation.navigate('MovieDetail', { movieId: item._id })}
    >
      <PosterArt movie={item} style={styles.posterImage} />
      <View style={styles.posterBadge}>
        <Text style={styles.posterBadgeText}>{item.mediaType === 'series' ? 'SERIES' : item.status === 'Now Showing' ? 'NOW SHOWING' : 'COMING SOON'}</Text>
      </View>
      <View style={styles.posterInfo}>
        <Text style={styles.posterTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.posterMeta} numberOfLines={1}>{item.genre.split(',')[0]} · {item.duration} min</Text>
      </View>
    </TouchableOpacity>
  );

  const renderPosterGrid = items => (
    <View style={styles.posterGrid}>
      {items.map(item => <View key={item._id}>{renderPosterCard({ item })}</View>)}
    </View>
  );

  const renderPopularRow = ({ item }) => (
    <TouchableOpacity
      style={styles.popularRow}
      activeOpacity={0.85}
      delayPressIn={70}
      onPress={() => navigation.navigate('MovieDetail', { movieId: item._id })}
    >
      {item.posterUrl ? (
        <Image source={{ uri: mediaUrl(item.posterUrl) }} style={styles.popularPoster} />
      ) : (
        <View style={styles.popularPosterFallback}>
          <Text style={styles.posterFallbackEmoji}>🎬</Text>
        </View>
      )}

      <View style={styles.popularInfo}>
        <Text style={styles.popularTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.popularMeta} numberOfLines={1}>
          {item.genre} • {item.mediaType === 'series' ? `Typical episode · ${item.duration} min` : `${item.duration} min`}
        </Text>
        <View style={styles.badgeRow}>
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>
              {item.mediaType === 'series' ? 'TV Series' : item.status}
            </Text>
          </View>
          {item.isTrending && (
            <View style={styles.trendingBadge}>
              <Text style={styles.trendingBadgeText}>Trending</Text>
            </View>
          )}
          {isAdmin && item.status === 'Now Showing' && (
            <TouchableOpacity
              style={styles.inlineAction}
              onPress={() => navigation.navigate('CreateMovie', { movie: item })}
            >
              <Text style={styles.inlineActionText}>Edit</Text>
            </TouchableOpacity>
          )}
          {isAdmin && (
            <Pressable
              style={({ pressed }) => [
                styles.inlineAction,
                styles.deleteAction,
                pressed && styles.inlineActionPressed,
              ]}
              onPress={() => setPendingDeleteMovie(item)}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            >
              <Text style={styles.inlineActionText}>Archive</Text>
            </Pressable>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderAdminMovieRow = ({ item }) => (
    <View style={styles.popularRow}>
      <TouchableOpacity
        activeOpacity={0.85}
        delayPressIn={70}
        onPress={() => navigation.navigate('MovieDetail', { movieId: item._id })}
      >
        {item.posterUrl ? (
          <Image source={{ uri: mediaUrl(item.posterUrl) }} style={styles.popularPoster} />
        ) : (
          <View style={styles.popularPosterFallback}>
            <Text style={styles.posterFallbackEmoji}>🎬</Text>
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.popularInfo}>
        <TouchableOpacity
          activeOpacity={0.85}
          delayPressIn={70}
          onPress={() => navigation.navigate('MovieDetail', { movieId: item._id })}
        >
          <Text style={styles.popularTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.popularMeta} numberOfLines={1}>
            {item.genre} • {item.mediaType === 'series' ? `Typical episode · ${item.duration} min` : `${item.duration} min`}
          </Text>
        </TouchableOpacity>
        <View style={styles.badgeRow}>
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>
              {item.mediaType === 'series' ? 'TV Series' : item.status}
            </Text>
          </View>
          {item.isTrending && (
            <View style={styles.trendingBadge}>
              <Text style={styles.trendingBadgeText}>Trending</Text>
            </View>
          )}
          <Pressable
            style={({ pressed }) => [styles.inlineAction, pressed && styles.inlineActionPressed]}
            onPress={() => navigation.navigate('CreateMovie', { movie: item })}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Text style={styles.inlineActionText}>Edit</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.inlineAction,
              styles.deleteAction,
              pressed && styles.inlineActionPressed,
            ]}
            onPress={() => setPendingDeleteMovie(item)}
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          >
            <Text style={styles.inlineActionText}>Archive</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e50914" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: 28 + tabBarHeight }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#e50914" />
        }
      >
        <View style={styles.topBanner}>
          <View style={styles.header}>
            <BrandLogo />
            <View style={styles.headerButtons}>
              <TouchableOpacity style={styles.iconButton} onPress={logout} accessibilityLabel="Sign out">
                <Ionicons name="log-out-outline" size={21} color="#e8e8ec" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={19} color="#a7a7b2" />
          <TextInput
            style={styles.search}
            placeholder="Search movies, stories, and more"
            placeholderTextColor="#8b8b98"
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 140)}
          />
          {search ? <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={19} color="#a7a7b2" /></TouchableOpacity> : null}
        </View>
        {renderSearchDropdown && (
          <Animated.View
            style={[
              styles.searchDropdown,
              {
                opacity: dropdownAnim,
                transform: [
                  {
                    translateY: dropdownAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-6, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {searchSuggestions.length === 0 ? (
              <Text style={styles.searchDropdownEmpty}>No matching movies</Text>
            ) : (
              searchSuggestions.map(item => (
                <TouchableOpacity
                  key={item._id}
                  style={styles.searchDropdownItem}
                  onPress={() => {
                    setSearch(item.title || '');
                    setSearchFocused(false);
                    navigation.navigate('MovieDetail', { movieId: item._id });
                  }}
                >
                  <Text style={styles.searchDropdownItemTitle}>{item.title}</Text>
                  <Text style={styles.searchDropdownItemMeta}>
                    {item.genre} • {item.duration} min
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </Animated.View>
        )}
        {movieActionMessage ? (
          <Text
            style={[styles.actionNotice, movieActionMessage.error && styles.actionNoticeError]}
            accessibilityRole={movieActionMessage.error ? 'alert' : 'status'}
          >
            {movieActionMessage.text}
          </Text>
        ) : null}

        {isAdmin ? (
          <>
            <View style={[styles.sectionHeader, styles.adminSectionHeader]}>
              <Text style={[styles.sectionTitle, styles.adminSectionTitle]}>All Movies</Text>
            </View>
            {fetchError ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>⚠️</Text>
                <Text style={styles.emptyTitle}>Catalog unavailable</Text>
                <Text style={styles.emptyDescription}>{fetchError}</Text>
                <TouchableOpacity style={styles.emptyButton} onPress={fetchMovies}>
                  <Text style={styles.emptyButtonText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : adminMovies.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🎞️</Text>
                <Text style={styles.emptyTitle}>{movies.length ? 'No matching movies' : 'Your catalog starts here'}</Text>
                <Text style={styles.emptyDescription}>
                  {movies.length
                    ? 'Try another title or clear your search.'
                    : 'Add a movie to save it to the database and make it visible in the catalog.'}
                </Text>
                {!movies.length && (
                  <TouchableOpacity
                    style={styles.emptyButton}
                    onPress={() => navigation.navigate('CreateMovie')}
                  >
                    <Text style={styles.emptyButtonText}>Add your first movie</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              adminMovies.map(item => <View key={item._id}>{renderAdminMovieRow({ item })}</View>)
            )}
          </>
        ) : (
          <>
            {featuredSlides.length && !search.trim() && activeCategory === 'All' ? <FeaturedSlideshow movies={featuredSlides} navigation={navigation} /> : null}

            <View style={styles.categoryHeading}>
              <Text style={styles.sectionTitle}>Explore genres</Text>
              <Text style={styles.sectionHint}>{movies.length} titles</Text>
            </View>
            <FlatList
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              data={categories}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.categoryList}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const active = activeCategory === item.id;
                return (
                  <TouchableOpacity
                    style={[styles.categoryChip, active && styles.categoryChipActive]}
                    onPress={() => setActiveCategory(item.id)}
                    delayPressIn={80}
                  >
                    <Text style={styles.categoryIcon}>{item.icon}</Text>
                    <Text style={[styles.categoryLabel, active && styles.categoryLabelActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />

            {fetchError ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>⚠️</Text>
                <Text style={styles.emptyTitle}>Catalog unavailable</Text>
                <Text style={styles.emptyDescription}>{fetchError}</Text>
                <TouchableOpacity style={styles.emptyButton} onPress={fetchMovies}>
                  <Text style={styles.emptyButtonText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : movies.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🍿</Text>
                <Text style={styles.emptyTitle}>The show is about to start</Text>
                <Text style={styles.emptyDescription}>
                  No movies have been added yet. Check back after an administrator updates the catalog.
                </Text>
              </View>
            ) : filteredMovies.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🔎</Text>
                <Text style={styles.emptyTitle}>No titles match your filters</Text>
                <Text style={styles.emptyDescription}>
                  Try another search or choose a different category.
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => {
                    setSearch('');
                    setActiveCategory('All');
                  }}
                >
                  <Text style={styles.emptyButtonText}>Clear filters</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {nowInCinemas.length || comingSoonMovies.length ? (
                  <>
                    <View style={styles.sectionHeader}>
                      <View><Text style={styles.sectionEyebrow}>ON THE BIG SCREEN</Text><Text style={styles.sectionTitle}>Now in cinemas</Text></View>
                      <TouchableOpacity
                        onPress={() =>
                          navigation.navigate('BrowseMovies', {
                            status: 'Now Showing',
                            category: activeCategory,
                            search: search.trim(),
                          })
                        }
                        hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                      >
                        <Text style={styles.seeAll}>See all</Text>
                      </TouchableOpacity>
                    </View>
                    {nowInCinemas.length ? (
                      renderPosterGrid(nowInCinemas)
                    ) : (
                      <Text style={styles.empty}>No current showings match your filters.</Text>
                    )}

                    <View style={styles.sectionHeader}>
                      <View><Text style={styles.sectionEyebrow}>UP NEXT</Text><Text style={styles.sectionTitle}>Coming soon</Text></View>
                      <TouchableOpacity
                        onPress={() =>
                          navigation.navigate('BrowseMovies', {
                            status: 'Coming Soon',
                            category: activeCategory,
                            search: search.trim(),
                          })
                        }
                        hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                      >
                        <Text style={styles.seeAll}>See all</Text>
                      </TouchableOpacity>
                    </View>
                    {comingSoonMovies.length === 0 ? (
                      <Text style={styles.empty}>No coming soon titles match your filters.</Text>
                    ) : (
                      renderPosterGrid(comingSoonMovies)
                    )}
                  </>
                ) : null}

                {seriesMovies.length > 0 ? (
                  <>
                    <View style={styles.sectionHeader}>
                      <View><Text style={styles.sectionEyebrow}>MORE TO DISCOVER</Text><Text style={styles.sectionTitle}>TV Series</Text></View>
                    </View>
                    {renderPosterGrid(seriesMovies)}
                  </>
                ) : null}
              </>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={pendingDeleteMovie != null}
        transparent
        animationType="fade"
        onRequestClose={() => !deleteMovieSubmitting && setPendingDeleteMovie(null)}
      >
        <View style={styles.deleteModalWrap}>
          <Pressable
            style={styles.deleteModalBackdrop}
            onPress={() => !deleteMovieSubmitting && setPendingDeleteMovie(null)}
          />
          <View style={styles.deleteModalCard}>
            <Text style={styles.deleteModalTitle}>Archive this movie?</Text>
            <Text style={styles.deleteModalBody}>
              {`"${pendingDeleteMovie?.title ?? ''}" will be removed from the home list and movie pages. Past bookings, Archive, Watched, and reviews will still show this title. You cannot attach new showtimes to this listing.`}
            </Text>
            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={[styles.deleteModalBtn, styles.deleteModalBtnGhost]}
                onPress={() => !deleteMovieSubmitting && setPendingDeleteMovie(null)}
                disabled={deleteMovieSubmitting}
              >
                <Text style={styles.deleteModalBtnGhostT}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteModalBtn, styles.deleteModalBtnDanger]}
                onPress={confirmDeleteMovie}
                disabled={deleteMovieSubmitting}
              >
                {deleteMovieSubmitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.deleteModalBtnDangerT}>Archive</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b0b10' },
  content: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 28, width: '100%', maxWidth: 1232, alignSelf: 'center' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f0f0f' },
  topBanner: {
    paddingTop: 16,
    paddingBottom: 22,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  brandMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#e50914', alignItems: 'center', justifyContent: 'center' },
  brandName: { color: '#fff', fontSize: 19, fontWeight: '900', letterSpacing: 1.5 },
  subtitle: { color: '#9e9eaa', fontSize: 11, marginTop: 2 },
  headerButtons: { flexDirection: 'row', gap: 10 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#34343d',
    backgroundColor: '#181820',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#31313c',
    backgroundColor: '#191920',
    paddingHorizontal: 15,
    marginBottom: 8,
  },
  search: {
    flex: 1,
    color: '#fff',
    paddingVertical: 14,
    fontSize: 14,
  },
  searchDropdown: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#151515',
  },
  searchDropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  searchDropdownItemTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  searchDropdownItemMeta: {
    color: '#999',
    fontSize: 12,
    marginTop: 2,
  },
  searchDropdownEmpty: {
    color: '#999',
    paddingVertical: 12,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  actionNotice: {
    backgroundColor: '#123525',
    borderRadius: 10,
    color: '#a5e5c1',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionNoticeError: { backgroundColor: '#3a171a', color: '#ffaaaa' },
  featuredCard: { height: 276, marginTop: 16, marginBottom: 17, backgroundColor: '#1e131a', borderRadius: 22, borderWidth: 1, borderColor: '#4c2630', flexDirection: 'row', overflow: 'hidden' },
  featuredCopy: { flex: 1, padding: 21, justifyContent: 'center', zIndex: 1 },
  featuredEyebrow: { color: '#ff6770', fontSize: 11, fontWeight: '800', letterSpacing: 1.8, marginBottom: 13 },
  featuredTitle: { color: '#fff', fontSize: 27, fontWeight: '900', lineHeight: 31 },
  featuredMeta: { color: '#c4b5bd', fontSize: 12, lineHeight: 18, marginTop: 10 },
  featuredButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#e50914', paddingVertical: 11, paddingHorizontal: 15, borderRadius: 9, marginTop: 18 },
  featuredButtonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  featuredPoster: { width: '42%', height: '100%', backgroundColor: '#25202a' },
  categoryHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 },
  sectionHint: { color: '#858590', fontSize: 12 },
  sectionEyebrow: { color: '#e50914', fontSize: 10, fontWeight: '800', letterSpacing: 1.7, marginBottom: 4 },
  sectionTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 12, marginBottom: 10 },
  adminSectionTitle: { marginTop: 0, marginBottom: 8 },
  categoryList: { paddingBottom: 8, gap: 9 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#34343d',
    backgroundColor: '#1b1b23',
    gap: 6,
  },
  categoryChipActive: { borderColor: '#e50914', backgroundColor: '#a10812' },
  categoryIcon: { fontSize: 13 },
  categoryLabel: { color: '#d5d5d5', fontSize: 13, fontWeight: '500' },
  categoryLabelActive: { color: '#fff' },
  sectionHeader: { marginTop: 22, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  adminSectionHeader: { marginTop: 6, marginBottom: 2 },
  seeAll: { color: '#e50914', fontSize: 15, fontWeight: '600' },
  posterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingBottom: 4 },
  posterCard: {
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#191920',
    borderWidth: 1,
    borderColor: '#303039',
  },
  posterImage: { width: '100%', aspectRatio: 0.68, backgroundColor: '#252530' },
  posterBadge: { position: 'absolute', top: 9, left: 9, backgroundColor: '#c90916', borderRadius: 5, paddingVertical: 4, paddingHorizontal: 6 },
  posterBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800', letterSpacing: 0.4 },
  posterFallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  posterInfo: { paddingHorizontal: 10, paddingVertical: 10, minHeight: 59 },
  posterTitle: { color: '#fff', fontSize: 14, fontWeight: '700', lineHeight: 18 },
  posterMeta: { color: '#9f9fa9', fontSize: 11, marginTop: 4 },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#171717',
    borderColor: '#2a2a2a',
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 18,
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  emptyIcon: { fontSize: 34, marginBottom: 10 },
  emptyTitle: { color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyDescription: {
    color: '#aaa',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    maxWidth: 420,
    textAlign: 'center',
  },
  emptyButton: {
    backgroundColor: '#e50914',
    borderRadius: 10,
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  emptyButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  posterFallbackEmoji: { fontSize: 30 },
  popularRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderRadius: 14,
    marginBottom: 8,
  },
  popularPoster: {
    width: 84,
    height: 108,
    borderRadius: 14,
    backgroundColor: '#1c1c1c',
  },
  popularPosterFallback: {
    width: 84,
    height: 108,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
  },
  popularInfo: { flex: 1, marginLeft: 12, justifyContent: 'center' },
  popularTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  popularMeta: { color: '#bcbcbc', fontSize: 13, marginTop: 5 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' },
  statusBadge: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 7,
    backgroundColor: '#2a2a2a',
  },
  statusBadgeText: { color: '#dadada', fontSize: 11, fontWeight: '500' },
  trendingBadge: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 7,
    backgroundColor: '#2a2a2a',
  },
  trendingBadgeText: { color: '#dadada', fontSize: 11, fontWeight: '500' },
  inlineAction: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: '#e50914',
    minWidth: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteAction: { backgroundColor: '#6d171c' },
  inlineActionPressed: { opacity: 0.82 },
  inlineActionText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  deleteModalWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  deleteModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  deleteModalCard: {
    backgroundColor: '#1c1c1c',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  deleteModalTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 10 },
  deleteModalBody: { color: '#ccc', fontSize: 15, lineHeight: 22, marginBottom: 22 },
  deleteModalActions: { flexDirection: 'row', gap: 12, justifyContent: 'flex-end' },
  deleteModalBtn: {
    minWidth: 108,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteModalBtnGhost: { backgroundColor: '#0f0f0f', borderWidth: 1, borderColor: '#2a2a2a' },
  deleteModalBtnGhostT: { color: '#fff', fontWeight: '600', fontSize: 15 },
  deleteModalBtnDanger: { backgroundColor: '#9a1f1f' },
  deleteModalBtnDangerT: { color: '#fff', fontWeight: '700', fontSize: 15 },
  empty: { color: '#999', marginTop: 10, fontSize: 14 },
});
