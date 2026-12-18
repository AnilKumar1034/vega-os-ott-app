import {curatedEpisodesMap} from '../../../data/episodes';
import {HomeContentItem} from '../../../data/home';
import {UserProfile} from '../../../profiles/types/Profile';
import {formatSeasonEpisodeLabel} from '../../../services/episodeService';
import {ContinueWatchRecord} from '../../../services/watchProgressService';
import {EpisodeItem} from '../../../types/episode';
import {canProfileAccessContent} from '../../../utils/contentAccessPolicy';
import {findContentById} from '../../../utils/deeplink';
import {ContinueWatchingItem} from '../types/continueWatching.types';

export const CONTINUE_WATCHING_MIN_PROGRESS = 0.02;
export const CONTINUE_WATCHING_MAX_PROGRESS = 1;

const FALLBACK_IMAGE = require('../../../assets/background.png');

let episodeIndexCache: Map<string, EpisodeItem> | null = null;

const getEpisodeIndex = (): Map<string, EpisodeItem> => {
  if (episodeIndexCache) {
    return episodeIndexCache;
  }
  const map = new Map<string, EpisodeItem>();
  Object.values(curatedEpisodesMap).forEach((episodes) => {
    episodes.forEach((ep) => {
      if (ep?.id && !map.has(ep.id)) {
        map.set(ep.id, ep);
      }
    });
  });
  episodeIndexCache = map;
  return map;
};

/**
 * Looks up an episode across all curated series catalogs by episode ID.
 */
export const findEpisodeById = (contentId?: string): EpisodeItem | null => {
  if (!contentId) {
    return null;
  }
  return getEpisodeIndex().get(contentId) || null;
};

/**
 * Validates whether a Firestore ContinueWatchRecord is eligible for Continue Watching.
 * Preserves the existing watchProgressService thresholds (0.02 <= progress < 1).
 */
export const isEligibleContinueWatchRecord = (
  record: ContinueWatchRecord | null | undefined,
): record is ContinueWatchRecord => {
  if (!record || typeof record !== 'object') {
    return false;
  }
  if (
    !record.contentId ||
    typeof record.contentId !== 'string' ||
    !record.contentId.trim()
  ) {
    return false;
  }
  if (
    typeof record.progress !== 'number' ||
    !Number.isFinite(record.progress) ||
    record.progress < CONTINUE_WATCHING_MIN_PROGRESS ||
    record.progress >= CONTINUE_WATCHING_MAX_PROGRESS
  ) {
    return false;
  }
  if (
    typeof record.currentTime !== 'number' ||
    !Number.isFinite(record.currentTime) ||
    record.currentTime < 0
  ) {
    return false;
  }
  return true;
};

/**
 * Formats remaining duration into a concise TV-friendly label (e.g. "25m left").
 * Returns undefined if duration is unavailable or unreliable.
 */
export const formatRemainingDuration = (
  currentTime: number,
  duration?: number,
): string | undefined => {
  if (
    typeof duration !== 'number' ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !Number.isFinite(currentTime) ||
    currentTime < 0 ||
    duration <= currentTime
  ) {
    return undefined;
  }

  const remainingSeconds = Math.max(0, Math.round(duration - currentTime));
  if (remainingSeconds < 60) {
    return '< 1m left';
  }

  const totalMinutes = Math.ceil(remainingSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m left` : `${hours}h left`;
  }
  return `${totalMinutes}m left`;
};

/**
 * Formats a saved playback position in seconds into a concise resume label
 * (e.g., "1h 12m", "23m", "45s").
 */
export const formatResumePosition = (currentTime: number): string | undefined => {
  if (
    typeof currentTime !== 'number' ||
    !Number.isFinite(currentTime) ||
    currentTime <= 0
  ) {
    return undefined;
  }

  const rounded = Math.floor(currentTime);
  if (rounded < 60) {
    return `${rounded}s`;
  }

  const totalMinutes = Math.floor(rounded / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return `${totalMinutes}m`;
};

/**
 * Maps a raw ContinueWatchRecord into an enriched ContinueWatchingItem using
 * existing catalog and episode metadata. Returns null if the record is malformed
 * or references deleted/unplayable content with no catalog entry and no videoUrl.
 */
export const mapRecordToContinueWatchingItem = (
  record: ContinueWatchRecord,
): ContinueWatchingItem | null => {
  if (!isEligibleContinueWatchRecord(record)) {
    return null;
  }

  const episodeMatch = findEpisodeById(record.contentId);
  const catalogMatch = findContentById(record.contentId);
  const hasCatalogMatch = Boolean(episodeMatch || catalogMatch);

  const resolvedVideoUrl =
    episodeMatch?.videoUrl || catalogMatch?.videoUrl || record.videoUrl;

  // Exclude deleted/invalid catalog references that have neither catalog metadata nor a playable source
  if (!hasCatalogMatch && !resolvedVideoUrl) {
    return null;
  }

  const isEpisode = Boolean(
    episodeMatch ||
      record.contentType === 'episode' ||
      record.seriesId ||
      catalogMatch?.seriesId ||
      catalogMatch?.contentType === 'episode' ||
      catalogMatch?.meta?.includes('Series'),
  );

  const contentType = isEpisode ? 'episode' : 'movie';
  const resolvedDuration =
    typeof record.duration === 'number' &&
    Number.isFinite(record.duration) &&
    record.duration > 0
      ? record.duration
      : episodeMatch?.duration && episodeMatch.duration > 0
      ? episodeMatch.duration
      : undefined;

  const progress = Math.min(
    Math.max(record.progress, CONTINUE_WATCHING_MIN_PROGRESS),
    0.9999,
  );
  const progressPercent = Math.min(99, Math.max(1, Math.round(progress * 100)));

  const resolvedImage =
    episodeMatch?.image ||
    catalogMatch?.image ||
    (record.imageUri ? {uri: record.imageUri} : FALLBACK_IMAGE);

  const resolvedTitle =
    episodeMatch?.title || catalogMatch?.title || record.title;

  if (!resolvedTitle || !resolvedTitle.trim()) {
    return null;
  }

  const effectiveCurrentTime =
    record.currentTime > 0
      ? record.currentTime
      : resolvedDuration !== undefined
      ? Math.round(progress * resolvedDuration)
      : 0;

  const remainingSeconds =
    resolvedDuration !== undefined && resolvedDuration > effectiveCurrentTime
      ? Math.max(0, Math.round(resolvedDuration - effectiveCurrentTime))
      : undefined;

  const seasonNumber =
    episodeMatch?.seasonNumber ??
    (catalogMatch as any)?.seasonNumber ??
    record.seasonNumber;
  const episodeNumber =
    episodeMatch?.episodeNumber ??
    (catalogMatch as any)?.episodeNumber ??
    record.episodeNumber;
  const seriesTitle =
    episodeMatch?.seriesTitle ?? (catalogMatch as any)?.seriesTitle;

  const episodeBadge =
    isEpisode && (seasonNumber !== undefined || episodeNumber !== undefined)
      ? formatSeasonEpisodeLabel(seasonNumber, episodeNumber)
      : undefined;

  const rawContent: HomeContentItem = {
    ...(catalogMatch || {}),
    id: record.contentId,
    title: resolvedTitle,
    image: resolvedImage,
    videoUrl: resolvedVideoUrl,
    progress,
    savedPositionSeconds: effectiveCurrentTime,
    contentType,
    maturityRating:
      episodeMatch?.maturityRating ?? catalogMatch?.maturityRating,
    genre: episodeMatch?.genre ?? catalogMatch?.genre,
    rating: episodeMatch?.rating ?? catalogMatch?.rating,
    badge: episodeBadge || episodeMatch?.badge || catalogMatch?.badge,
    description: episodeMatch?.description ?? catalogMatch?.description,
    seriesId: episodeMatch?.seriesId ?? catalogMatch?.seriesId ?? record.seriesId,
    seasonNumber,
    episodeNumber,
    seekbarType: episodeMatch?.seekbarType ?? catalogMatch?.seekbarType,
  } as HomeContentItem;

  return {
    id: record.contentId,
    contentId: record.contentId,
    contentType,
    title: resolvedTitle,
    seriesId: rawContent.seriesId,
    seriesTitle,
    seasonNumber,
    episodeNumber,
    image: resolvedImage,
    imageUri: record.imageUri,
    videoUrl: resolvedVideoUrl,
    progress,
    progressPercent,
    currentTime: effectiveCurrentTime,
    duration: resolvedDuration,
    remainingSeconds,
    updatedAt: record.updatedAt,
    maturityRating: rawContent.maturityRating,
    genre: rawContent.genre,
    rating: rawContent.rating,
    badge: rawContent.badge,
    description: rawContent.description,
    meta: catalogMatch?.meta,
    cast: catalogMatch?.cast,
    director: catalogMatch?.director,
    seekbarType: rawContent.seekbarType,
    hasCatalogMatch,
    rawContent,
  };
};

/**
 * Maps, sorts (most recently watched first), and filters Continue Watching
 * records for the active profile (enforcing parental controls).
 */
export const buildContinueWatchingList = (
  records: ContinueWatchRecord[],
  activeProfile?: UserProfile | null,
): ContinueWatchingItem[] => {
  if (!Array.isArray(records) || records.length === 0) {
    return [];
  }

  const seenIds = new Set<string>();
  const mapped: ContinueWatchingItem[] = [];
  let movieCount = 0;
  let episodeCount = 0;
  let metadataMatched = 0;
  let metadataMissing = 0;
  let excludedCount = 0;
  const exclusionReasons: Record<string, number> = {};

  const recordExclusion = (reason: string) => {
    excludedCount += 1;
    exclusionReasons[reason] = (exclusionReasons[reason] || 0) + 1;
  };

  for (const record of records) {
    if (!isEligibleContinueWatchRecord(record)) {
      recordExclusion('ineligible_or_malformed');
      continue;
    }
    const item = mapRecordToContinueWatchingItem(record);
    if (!item) {
      recordExclusion('missing_catalog_and_source');
      continue;
    }
    if (seenIds.has(item.contentId)) {
      recordExclusion('duplicate_content_id');
      continue;
    }
    if (!canProfileAccessContent(activeProfile, item.rawContent)) {
      recordExclusion('parental_control_restricted');
      continue;
    }
    seenIds.add(item.contentId);
    mapped.push(item);

    if (item.contentType === 'episode') {
      episodeCount += 1;
    } else {
      movieCount += 1;
    }
    if (item.hasCatalogMatch) {
      metadataMatched += 1;
    } else {
      metadataMissing += 1;
    }
  }

  mapped.sort((a, b) => {
    const timeA = new Date(a.updatedAt).getTime() || 0;
    const timeB = new Date(b.updatedAt).getTime() || 0;
    return timeB - timeA;
  });

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(
      `[ContinueWatching][Debug] Firestore records: ${records.length}, Movies: ${movieCount}, Episodes: ${episodeCount}, Metadata matched: ${metadataMatched}, Metadata missing: ${metadataMissing}, Excluded: ${excludedCount}, Final items: ${mapped.length}`,
      excludedCount > 0 ? exclusionReasons : '',
    );
  }

  return mapped;
};
