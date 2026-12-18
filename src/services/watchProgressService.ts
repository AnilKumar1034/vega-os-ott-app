import {firebaseConfig} from '../config/firebaseConfig';
import {HomeContentItem} from '../data/home';
import {authenticatedFirestoreFetch, getStoredSession} from './authService';

const FIRESTORE_BASE = 'https://firestore.googleapis.com/v1';
const CONTINUE_WATCH_COLLECTION = 'continueWatching';
const WATCHED_RATIO_THRESHOLD = 0.02;
const MIN_PERSIST_DELTA_SECONDS = 1;
const MIN_PERSIST_PROGRESS_DELTA = 0.005;

export type ContinueWatchRecord = {
  contentId: string;
  title: string;
  imageUri?: string;
  videoUrl?: string;
  progress: number;
  currentTime: number;
  duration?: number;
  updatedAt: string;
  contentType?: 'movie' | 'episode';
  seriesId?: string;
  seasonNumber?: number;
  episodeNumber?: number;
};

export interface FetchContinueWatchOptions {
  throwOnError?: boolean;
  pageSize?: number;
}

interface PersistedSnapshot {
  currentTime: number;
  progress: number;
  updatedAtMs: number;
}

const lastPersistedMap = new Map<string, PersistedSnapshot>();
const latestSeqMap = new Map<string, number>();
const pendingWriteMap = new Map<string, Promise<void>>();

const buildSessionKey = (uid: string, profileId: string, contentId: string) =>
  `${uid}::${profileId.trim()}::${contentId}`;

/**
 * Clears in-memory progress tracking state (e.g., on logout or account switch).
 */
export const clearWatchProgressMemoryCache = (): void => {
  lastPersistedMap.clear();
  latestSeqMap.clear();
  pendingWriteMap.clear();
};

const readJson = async (response: any) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const encodeString = (value: string) => ({stringValue: value});
const encodeNumber = (value: number) => ({doubleValue: value});
const encodeInt = (value: number) => ({integerValue: String(Math.floor(value))});

const decodeString = (value: any): string =>
  value?.stringValue ?? value?.timestampValue ?? '';
const decodeNumber = (value: any): number =>
  Number(value?.doubleValue ?? value?.integerValue ?? 0);

const encodeRecord = (record: ContinueWatchRecord) => {
  const fields: Record<string, any> = {
    contentId: encodeString(record.contentId),
    title: encodeString(record.title),
    imageUri: encodeString(record.imageUri || ''),
    videoUrl: encodeString(record.videoUrl || ''),
    progress: encodeNumber(record.progress),
    currentTime: encodeNumber(record.currentTime),
    duration: encodeNumber(record.duration ?? 0),
    updatedAt: encodeString(record.updatedAt),
  };

  if (record.contentType) {
    fields.contentType = encodeString(record.contentType);
  }
  if (record.seriesId) {
    fields.seriesId = encodeString(record.seriesId);
  }
  if (
    typeof record.seasonNumber === 'number' &&
    Number.isFinite(record.seasonNumber) &&
    record.seasonNumber > 0
  ) {
    fields.seasonNumber = encodeInt(record.seasonNumber);
  }
  if (
    typeof record.episodeNumber === 'number' &&
    Number.isFinite(record.episodeNumber) &&
    record.episodeNumber > 0
  ) {
    fields.episodeNumber = encodeInt(record.episodeNumber);
  }

  return {fields};
};

const decodeRecord = (doc: any): ContinueWatchRecord | null => {
  const fields = doc?.fields;
  if (!fields) {
    return null;
  }

  const nameParts = typeof doc?.name === 'string' ? doc.name.split('/') : [];
  const docId = nameParts[nameParts.length - 1] || '';
  const contentId =
    decodeString(fields.contentId) ||
    decodeString(fields.episodeId) ||
    decodeString(fields.movieId) ||
    docId;

  if (!contentId) {
    return null;
  }

  const rawType = decodeString(fields.contentType);
  const contentType =
    rawType === 'episode' || rawType === 'movie' ? rawType : undefined;
  const seriesId = decodeString(fields.seriesId) || undefined;
  const rawSeason = decodeNumber(fields.seasonNumber);
  const rawEpisode = decodeNumber(fields.episodeNumber);

  const durationVal = decodeNumber(fields.duration);
  const duration = durationVal > 0 ? durationVal : undefined;
  const currentTime =
    decodeNumber(fields.currentTime) ||
    decodeNumber(fields.position) ||
    decodeNumber(fields.currentTimeSeconds);

  let progress = decodeNumber(fields.progress);
  if (progress > 1 && progress <= 100) {
    progress = progress / 100;
  }
  if (progress <= 0 && currentTime > 0 && duration && duration > 0) {
    progress = Math.min(Math.max(0, currentTime / duration), 1);
  }

  const updatedAt =
    decodeString(fields.updatedAt) ||
    decodeString(fields.lastWatchedAt) ||
    decodeString(fields.lastUpdatedAt) ||
    '';

  return {
    contentId,
    title: decodeString(fields.title),
    imageUri:
      decodeString(fields.imageUri) || decodeString(fields.image) || undefined,
    videoUrl: decodeString(fields.videoUrl) || undefined,
    progress,
    currentTime,
    duration,
    updatedAt,
    ...(contentType ? {contentType} : {}),
    ...(seriesId ? {seriesId} : {}),
    ...(rawSeason > 0 ? {seasonNumber: rawSeason} : {}),
    ...(rawEpisode > 0 ? {episodeNumber: rawEpisode} : {}),
  };
};

const getProfileCollectionUrl = (uid: string, profileId: string) =>
  `${FIRESTORE_BASE}/projects/${firebaseConfig.projectId}/databases/(default)/documents/users/${uid}/profiles/${profileId}/${CONTINUE_WATCH_COLLECTION}`;

const getProfileDocUrl = (uid: string, profileId: string, contentId: string) =>
  `${getProfileCollectionUrl(uid, profileId)}/${contentId}`;

export const fetchContinueWatchItems = async (
  profileId?: string,
  options?: FetchContinueWatchOptions,
): Promise<ContinueWatchRecord[]> => {
  if (!profileId || typeof profileId !== 'string' || !profileId.trim()) {
    return [];
  }

  const session = await getStoredSession();
  if (!session?.user?.uid) {
    return [];
  }

  const baseUrl = getProfileCollectionUrl(session.user.uid, profileId.trim());
  const requestUrl =
    options?.pageSize && options.pageSize > 0
      ? `${baseUrl}?pageSize=${Math.floor(options.pageSize)}`
      : baseUrl;

  try {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(
        `[ContinueWatching][Debug] Firestore query started (profile=${profileId.trim()})`,
      );
    }
    const response = await authenticatedFirestoreFetch(requestUrl);

    if (!response.ok) {
      if (options?.throwOnError) {
        const errJson = await readJson(response);
        throw new Error(
          errJson?.error?.message || `FIRESTORE_FETCH_FAILED_${response.status}`,
        );
      }
      return [];
    }

    const json = await readJson(response);
    const docs: any[] = Array.isArray(json?.documents) ? json.documents : [];
    const decoded = docs
      .map((doc: any) => decodeRecord(doc))
      .filter((item): item is ContinueWatchRecord => Boolean(item));

    const records = decoded.filter(
      (item: ContinueWatchRecord) =>
        item.progress >= WATCHED_RATIO_THRESHOLD && item.progress < 1,
    );

    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(
        `[ContinueWatching][Debug] Firestore query completed: rawDocs=${docs.length}, decoded=${decoded.length}, eligible=${records.length}`,
      );
    }

    // Sort most recently watched first
    records.sort((a, b) => {
      const timeA = new Date(a.updatedAt).getTime() || 0;
      const timeB = new Date(b.updatedAt).getTime() || 0;
      return timeB - timeA;
    });

    return records;
  } catch (error) {
    console.log('Error fetching continue watching items:', error);
    if (options?.throwOnError) {
      throw error;
    }
    return [];
  }
};

export const fetchContinueWatching = fetchContinueWatchItems;

export const fetchContinueWatchForContent = async (
  profileId?: string,
  contentId?: string,
): Promise<ContinueWatchRecord | null> => {
  if (
    !profileId ||
    typeof profileId !== 'string' ||
    !profileId.trim() ||
    !contentId
  ) {
    return null;
  }

  const session = await getStoredSession();
  if (!session?.user?.uid) {
    return null;
  }

  try {
    const response = await authenticatedFirestoreFetch(
      getProfileDocUrl(session.user.uid, profileId.trim(), contentId),
    );

    if (!response.ok) {
      return null;
    }

    const json = await readJson(response);
    return decodeRecord(json);
  } catch (error) {
    console.log('Error fetching continue watch record for content:', error);
    return null;
  }
};

export const saveContinueWatchProgress = async (
  profileId?: string,
  movie?: HomeContentItem,
  currentTime?: number,
  duration?: number,
) => {
  if (
    !profileId ||
    typeof profileId !== 'string' ||
    !profileId.trim() ||
    !movie?.id ||
    currentTime === undefined ||
    !Number.isFinite(currentTime) ||
    currentTime < 0
  ) {
    return;
  }

  const safeDuration =
    duration !== undefined && Number.isFinite(duration) && duration > 0
      ? duration
      : undefined;

  const clampedCurrentTime = safeDuration
    ? Math.min(currentTime, safeDuration)
    : currentTime;

  const progress =
    safeDuration && safeDuration > 0
      ? Math.min(Math.max(0, clampedCurrentTime / safeDuration), 1)
      : 0;

  if (progress < WATCHED_RATIO_THRESHOLD || progress >= 1) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(
        `[ContinueWatching][Debug] Skip save for ${movie.id}: progress=${progress.toFixed(4)} (time=${clampedCurrentTime}, duration=${safeDuration ?? 0})`,
      );
    }
    return;
  }

  const session = await getStoredSession();
  if (!session?.user?.uid) {
    return;
  }

  const uid = session.user.uid;
  const trimmedProfileId = profileId.trim();
  const sessionKey = buildSessionKey(uid, trimmedProfileId, movie.id);

  // Deduplicate redundant writes when position/progress hasn't changed meaningfully
  const prevSnapshot = lastPersistedMap.get(sessionKey);
  if (
    prevSnapshot &&
    Math.abs(clampedCurrentTime - prevSnapshot.currentTime) <
      MIN_PERSIST_DELTA_SECONDS &&
    Math.abs(progress - prevSnapshot.progress) < MIN_PERSIST_PROGRESS_DELTA
  ) {
    return;
  }

  // Sequence token ensures latest-update-wins if writes overlap
  const seq = (latestSeqMap.get(sessionKey) ?? 0) + 1;
  latestSeqMap.set(sessionKey, seq);

  const movieAny = movie as any;
  const isEpisode = Boolean(
    movieAny.contentType === 'episode' ||
      movieAny.seriesId ||
      movieAny.seasonNumber !== undefined ||
      movieAny.episodeNumber !== undefined,
  );

  const record: ContinueWatchRecord = {
    contentId: movie.id,
    title: movie.title,
    imageUri:
      movie.image && typeof movie.image === 'object' && 'uri' in movie.image
        ? movie.image.uri
        : undefined,
    videoUrl: movie.videoUrl,
    progress,
    currentTime: clampedCurrentTime,
    duration: safeDuration,
    updatedAt: new Date().toISOString(),
    contentType: isEpisode ? 'episode' : 'movie',
    ...(movieAny.seriesId ? {seriesId: String(movieAny.seriesId)} : {}),
    ...(typeof movieAny.seasonNumber === 'number'
      ? {seasonNumber: movieAny.seasonNumber}
      : {}),
    ...(typeof movieAny.episodeNumber === 'number'
      ? {episodeNumber: movieAny.episodeNumber}
      : {}),
  };

  const executeWrite = async () => {
    // Drop stale write if a newer progress update or clear superseded this sequence
    if (latestSeqMap.get(sessionKey) !== seq) {
      return;
    }

    const response = await authenticatedFirestoreFetch(
      getProfileDocUrl(uid, trimmedProfileId, movie.id),
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(encodeRecord(record)),
      },
    );

    if (!response.ok) {
      const json = await readJson(response);
      throw new Error(json?.error?.message || 'FIRESTORE_WRITE_FAILED');
    }

    // Only update snapshot if this sequence is still current
    if (latestSeqMap.get(sessionKey) === seq) {
      lastPersistedMap.set(sessionKey, {
        currentTime: clampedCurrentTime,
        progress,
        updatedAtMs: Date.now(),
      });
    }
  };

  const previousPending = pendingWriteMap.get(sessionKey) ?? Promise.resolve();
  const currentWrite = previousPending.catch(() => {}).then(executeWrite);

  pendingWriteMap.set(sessionKey, currentWrite);
  try {
    await currentWrite;
  } finally {
    if (pendingWriteMap.get(sessionKey) === currentWrite) {
      pendingWriteMap.delete(sessionKey);
    }
  }
};

export const clearContinueWatchProgress = async (
  profileId?: string,
  contentId?: string,
) => {
  if (
    !profileId ||
    typeof profileId !== 'string' ||
    !profileId.trim() ||
    !contentId
  ) {
    return;
  }

  const session = await getStoredSession();
  if (!session?.user?.uid) {
    return;
  }

  const uid = session.user.uid;
  const trimmedProfileId = profileId.trim();
  const sessionKey = buildSessionKey(uid, trimmedProfileId, contentId);

  // Advance sequence & clear snapshot so any in-flight write cannot resurrect this record
  const nextSeq = (latestSeqMap.get(sessionKey) ?? 0) + 1;
  latestSeqMap.set(sessionKey, nextSeq);
  lastPersistedMap.delete(sessionKey);

  try {
    await authenticatedFirestoreFetch(
      getProfileDocUrl(uid, trimmedProfileId, contentId),
      {
        method: 'DELETE',
      },
    );
  } catch (error) {
    console.log('Error clearing continue watch record:', error);
  }
};
