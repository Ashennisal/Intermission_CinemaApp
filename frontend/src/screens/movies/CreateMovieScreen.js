import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../../api/axios';

const STATUS_OPTIONS = ['Now Showing', 'Coming Soon'];
const MEDIA_TYPE_OPTIONS = [
  { value: 'movie', label: 'Movie' },
  { value: 'series', label: 'TV Series' },
];

export default function CreateMovieScreen({ navigation, route }) {
  const movieToEdit = route?.params?.movie;
  const isEditMode = useMemo(() => Boolean(movieToEdit?._id), [movieToEdit]);

  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [duration, setDuration] = useState('');
  const [mediaType, setMediaType] = useState('movie');
  const [releaseDate, setReleaseDate] = useState('');
  const [description, setDescription] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [backdropUrl, setBackdropUrl] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [clearStream, setClearStream] = useState(false);
  const [status, setStatus] = useState('Coming Soon');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const returnToCatalog = () => {
    if (route?.name === 'CreateMovieTab') {
      navigation.navigate('Movies');
      return;
    }
    navigation.goBack();
  };

  useEffect(() => {
    if (!movieToEdit) return;

    setTitle(movieToEdit.title || '');
    setGenre(movieToEdit.genre || '');
    setDuration(movieToEdit.duration ? String(movieToEdit.duration) : '');
    setMediaType(movieToEdit.mediaType || 'movie');
    setReleaseDate(
      movieToEdit.releaseDate
        ? new Date(movieToEdit.releaseDate).toISOString().split('T')[0]
        : ''
    );
    setDescription(movieToEdit.description || '');
    setPosterUrl(movieToEdit.posterUrl || '');
    setBackdropUrl(movieToEdit.backdropUrl || '');
    setStreamUrl('');
    setClearStream(false);
    setStatus(movieToEdit.status || 'Coming Soon');
  }, [movieToEdit]);

  const validateForm = () => {
    if (!title.trim() || !genre.trim() || !duration.trim()) {
      return 'Title, genre, and duration are required.';
    }

    const numericDuration = Number(duration);
    if (!Number.isInteger(numericDuration) || numericDuration <= 0) {
      return 'Duration must be a whole number greater than 0.';
    }

    if (releaseDate.trim() && Number.isNaN(Date.parse(releaseDate.trim()))) {
      return 'Enter a valid release date (YYYY-MM-DD).';
    }
    if (streamUrl.trim() && !/^https:\/\//i.test(streamUrl.trim())) {
      return 'Playback URL must start with https://.';
    }

    return '';
  };

  const handleCreateMovie = async () => {
    setError('');
    setSuccess('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = {
      title: title.trim(),
      genre: genre.trim(),
      duration: Number(duration),
      mediaType,
      releaseDate: releaseDate.trim() || undefined,
      description: description.trim() || undefined,
      posterUrl: posterUrl.trim() || undefined,
      backdropUrl: backdropUrl.trim() || null,
      status,
      isTrending: isEditMode ? Boolean(movieToEdit?.isTrending) : false,
    };
    if (mediaType === 'movie') {
      if (streamUrl.trim()) payload.streamUrl = streamUrl.trim();
      else if (clearStream) payload.streamUrl = null;
    }

    try {
      setSubmitting(true);
      if (isEditMode) {
        await api.put(`/movies/${movieToEdit._id}`, payload);
      } else {
        await api.post('/movies', payload);
      }

      setSuccess(
        isEditMode
          ? 'Catalog entry changes saved to the database.'
          : 'Catalog entry added to the database and catalog.'
      );
      if (!isEditMode) {
        setTitle('');
        setGenre('');
        setDuration('');
        setMediaType('movie');
        setReleaseDate('');
        setDescription('');
        setPosterUrl('');
        setBackdropUrl('');
        setStreamUrl('');
        setClearStream(false);
        setStatus('Coming Soon');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (err.response?.status === 403
          ? 'Only an administrator can add or edit movies. Sign in with an admin account.'
          : isEditMode
            ? 'Unable to update movie. Check that the local API and database are available.'
            : 'Unable to add movie. Check that the local API and database are available.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.topBanner}>
          <View style={styles.bannerHeader}>
            <TouchableOpacity
              style={styles.backButton}
              accessibilityLabel="Go back"
              onPress={returnToCatalog}
            >
              <Ionicons name="chevron-back" size={26} color="#fff" />
            </TouchableOpacity>
            <View style={styles.bannerTextWrap}>
              <Text style={styles.title}>
                {isEditMode
                  ? mediaType === 'series' ? 'Edit TV Series' : 'Edit Movie'
                  : mediaType === 'series' ? 'Add TV Series' : 'Add New Movie'}
              </Text>
              <Text style={styles.subtitle}>
                {isEditMode
                  ? 'Update the details shown in your catalog'
                  : 'Movie details are saved directly to your catalog'}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.formHeading}>Movie details</Text>
        <Text style={styles.formHint}>Fields marked * are required.</Text>

        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Title *"
          placeholderTextColor="#888"
        />

        <TextInput
          style={styles.input}
          value={genre}
          onChangeText={setGenre}
          placeholder="Genre *"
          placeholderTextColor="#888"
        />

        <TextInput
          style={styles.input}
          value={duration}
          onChangeText={setDuration}
          placeholder={mediaType === 'series' ? 'Typical episode duration in minutes *' : 'Duration in minutes *'}
          placeholderTextColor="#888"
          keyboardType="number-pad"
        />

        <Text style={styles.sectionLabel}>Type</Text>
        <View style={styles.statusRow}>
          {MEDIA_TYPE_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={[styles.statusButton, mediaType === option.value && styles.statusButtonActive]}
              onPress={() => setMediaType(option.value)}
            >
              <Text style={[styles.statusText, mediaType === option.value && styles.statusTextActive]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {mediaType === 'series' ? (
          <Text style={styles.formHint}>TV series are catalog-only and cannot have cinema showtimes or bookings.</Text>
        ) : null}

        <TextInput
          style={styles.input}
          value={releaseDate}
          onChangeText={setReleaseDate}
          placeholder="Release Date (YYYY-MM-DD)"
          placeholderTextColor="#888"
          autoCapitalize="none"
        />

        <TextInput
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="Description"
          placeholderTextColor="#888"
          multiline
        />

        <TextInput
          style={styles.input}
          value={posterUrl}
          onChangeText={setPosterUrl}
          placeholder="Poster URL"
          placeholderTextColor="#888"
          autoCapitalize="none"
        />

        <TextInput
          style={styles.input}
          value={backdropUrl}
          onChangeText={setBackdropUrl}
          placeholder="Wide backdrop image URL (for slideshow)"
          placeholderTextColor="#888"
          autoCapitalize="none"
        />

        {mediaType === 'movie' ? (
          <>
            <Text style={styles.sectionLabel}>Watch online</Text>
            <Text style={styles.formHint}>Add an HTTPS MP4 or HLS URL for a movie you have permission to stream. Leave blank until your video is ready.</Text>
            {isEditMode && movieToEdit?.hasStream && !clearStream ? <Text style={styles.formHint}>A video is already configured. Enter a new URL to replace it.</Text> : null}
            <TextInput
              style={styles.input}
              value={streamUrl}
              onChangeText={value => { setStreamUrl(value); if (value) setClearStream(false); }}
              placeholder="HTTPS video URL (optional)"
              placeholderTextColor="#888"
              autoCapitalize="none"
              keyboardType="url"
            />
            {isEditMode && movieToEdit?.hasStream ? (
              <TouchableOpacity onPress={() => { setClearStream(value => !value); setStreamUrl(''); }}>
                <Text style={styles.formHint}>{clearStream ? 'Undo video removal' : 'Remove current video'}</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : null}

        {mediaType === 'movie' ? (
          <>
            <Text style={styles.sectionLabel}>Status</Text>
            <View style={styles.statusRow}>
              {STATUS_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[styles.statusButton, status === option && styles.statusButtonActive]}
                  onPress={() => setStatus(option)}
                >
                  <Text style={[styles.statusText, status === option && styles.statusTextActive]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}

        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        {success ? <Text style={styles.success} accessibilityRole="status">{success}</Text> : null}

        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
          onPress={handleCreateMovie}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>
              {isEditMode ? 'Save Changes' : mediaType === 'series' ? 'Add Series to Catalog' : 'Add Movie to Catalog'}
            </Text>
          )}
        </TouchableOpacity>
        {success ? (
          <TouchableOpacity style={styles.backToCatalogButton} onPress={returnToCatalog}>
            <Text style={styles.backToCatalogText}>Back to movie catalog</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
  },
  inner: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 150,
  },
  topBanner: {
    backgroundColor: '#e50914',
    borderRadius: 28,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    marginBottom: 14,
    marginHorizontal: -28,
    borderWidth: 1,
    borderColor: '#c80712',
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerTextWrap: {
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#aa1d27',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    color: '#ffd7db',
    marginTop: 4,
  },
  formHeading: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  formHint: {
    color: '#999',
    fontSize: 13,
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#1c1c1c',
    color: '#fff',
    borderRadius: 10,
    padding: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  sectionLabel: {
    color: '#bbb',
    fontSize: 13,
    marginBottom: 8,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statusButton: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    backgroundColor: '#1c1c1c',
    paddingVertical: 10,
    alignItems: 'center',
  },
  statusButtonActive: {
    borderColor: '#e50914',
    backgroundColor: '#e50914',
  },
  statusText: {
    color: '#bdbdbd',
    fontWeight: '500',
  },
  statusTextActive: {
    color: '#fff',
  },
  error: {
    color: '#ff7777',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    textAlign: 'center',
  },
  success: {
    color: '#67d7a2',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    textAlign: 'center',
  },
  submitButton: {
    backgroundColor: '#e50914',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  backToCatalogButton: {
    alignItems: 'center',
    borderColor: '#343434',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 12,
    paddingVertical: 13,
  },
  backToCatalogText: { color: '#ddd', fontSize: 14, fontWeight: '600' },
});
