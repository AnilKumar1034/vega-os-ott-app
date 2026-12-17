import {UserProfile} from '../../../profiles/types/Profile';
import {UserProfileData} from '../../../services/authService';
import {entitlementService} from '../../../services/entitlementService';
import {saveLastWatchedEpisode} from '../../../services/episodeService';
import {fetchContinueWatchItems} from '../../../services/watchProgressService';
import {
  ContinueWatchingItem,
  ContinueWatchingResumeValidationResult,
} from '../types/continueWatching.types';
import {buildContinueWatchingList} from '../utils/continueWatchingMapper';

export interface LoadContinueWatchingOptions {
  profileId?: string;
  activeProfile?: UserProfile | null;
}

export interface ValidateResumeContext {
  userProfile?: UserProfileData | null;
  activeProfile?: UserProfile | null;
}

/**
 * Fetches and resolves Continue Watching items for the active profile
 * by reusing the existing Firestore watchProgressService.
 * Does not write progress or create duplicate listeners.
 */
export const getContinueWatchingItems = async ({
  profileId,
  activeProfile,
}: LoadContinueWatchingOptions): Promise<ContinueWatchingItem[]> => {
  const targetProfileId = profileId || activeProfile?.id;
  if (
    !targetProfileId ||
    typeof targetProfileId !== 'string' ||
    !targetProfileId.trim()
  ) {
    return [];
  }

  const records = await fetchContinueWatchItems(targetProfileId.trim());
  return buildContinueWatchingList(records, activeProfile);
};

/**
 * Validates profile, parental controls, subscription entitlement, playback position,
 * and media source before resuming playback through VideoPlayer.
 */
export const validateAndPrepareResume = (
  item: ContinueWatchingItem | null | undefined,
  {userProfile, activeProfile}: ValidateResumeContext,
): ContinueWatchingResumeValidationResult => {
  if (!activeProfile?.id) {
    return {
      allowed: false,
      reason: 'missing_profile',
      message: 'Please select a viewing profile to resume playback.',
    };
  }

  if (!item || !item.contentId) {
    return {
      allowed: false,
      reason: 'missing_progress',
      message: 'Playback progress data is unavailable for this title.',
    };
  }

  if (
    typeof item.currentTime !== 'number' ||
    !Number.isFinite(item.currentTime) ||
    item.currentTime < 0
  ) {
    return {
      allowed: false,
      reason: 'invalid_position',
      message: 'Saved playback position is invalid.',
    };
  }

  // Authoritative parental-control + subscription entitlement check
  const accessResult = entitlementService.checkContentAccess(
    userProfile,
    activeProfile,
    item.rawContent,
  );

  if (!accessResult.isEntitled) {
    return {
      allowed: false,
      reason:
        accessResult.reason === 'parental_restricted'
          ? 'parental_restricted'
          : 'not_entitled',
      message:
        accessResult.message ||
        'You do not have access to play this content on the current profile.',
    };
  }

  if (!item.videoUrl || typeof item.videoUrl !== 'string' || !item.videoUrl.trim()) {
    return {
      allowed: false,
      reason: 'missing_source',
      message: 'Playback source is unavailable for this title.',
    };
  }

  // Keep last-watched episode cache in sync when resuming an episode
  if (item.contentType === 'episode' && item.seriesId) {
    saveLastWatchedEpisode(
      activeProfile.id,
      item.seriesId,
      item.contentId,
    ).catch(() => {});
  }

  const moviePayload = {
    ...item.rawContent,
    id: item.contentId,
    title: item.title,
    image: item.image,
    videoUrl: item.videoUrl,
    savedPositionSeconds: item.currentTime,
    progress: item.progress,
    contentType: item.contentType,
    seriesId: item.seriesId,
    seriesTitle: item.seriesTitle,
    seasonNumber: item.seasonNumber,
    episodeNumber: item.episodeNumber,
  };

  return {
    allowed: true,
    routeParams: {
      movie: moviePayload,
      videoUrl: item.videoUrl,
      seek: item.currentTime,
      selectionSource: 'continue_watching',
      source: 'continue_watching',
      sourceScreen: 'ContinueWatching',
    },
  };
};
