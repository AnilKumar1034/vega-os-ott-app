/**
 * Centralized Notification Deep-Link & Navigation Service (Day 4)
 * Validates notification ownership, expiry, target content/room availability,
 * parental controls, and entitlements before navigating to existing routes.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {AnalyticsEvent, analyticsService} from '../../../analytics';
import {Routes, RouteName} from '../../../constants/routes';
import {getEpisodesForContent} from '../../../data/episodes';
import {UserProfile} from '../../../profiles/types/Profile';
import {UserProfileData} from '../../../services/authService';
import {resolveContentDetails} from '../../../services/contentDetailsService';
import {entitlementService} from '../../../services/entitlementService';
import {canProfileAccessContent} from '../../../utils/contentAccessPolicy';
import {
  getContinueWatchingItemForContent,
  validateAndPrepareResume,
} from '../../continueWatching/services/continueWatchingService';
import {watchPartyApi} from '../../watchParty/services/watchPartyApi';
import {
  AppNotification,
  NotificationActionType,
} from '../types/notification.types';
import {isNotificationExpired} from '../utils/notificationMapper';
import {
  isValidNotificationActionType,
  validateNotificationOwnership,
} from '../utils/notificationValidator';

export type NotificationNavigationFailureReason =
  | 'INVALID_ACTION'
  | 'MISSING_TARGET'
  | 'CONTENT_UNAVAILABLE'
  | 'PROFILE_RESTRICTED'
  | 'ENTITLEMENT_REQUIRED'
  | 'ROOM_EXPIRED'
  | 'UNAUTHORIZED'
  | 'UNSUPPORTED_DESTINATION'
  | 'NAVIGATION_FAILED';

export type NotificationNavigationResult =
  | {
      success: true;
      routeName: RouteName;
      params?: Record<string, unknown>;
      destinationCategory: string;
    }
  | {
      success: false;
      reason: NotificationNavigationFailureReason;
      message: string;
    };

export interface NotificationNavigationContext {
  userId?: string | null;
  userProfile?: UserProfileData | null;
  activeProfile?: UserProfile | null;
  navigate: (routeName: RouteName, params?: Record<string, unknown>) => void;
  /** @devOnly Allows resuming a dev-only mock Continue Watching notification from its saved position */
  allowDevMockResume?: boolean;
}

const trackActionStarted = (
  notification: AppNotification,
  actionType: NotificationActionType,
) => {
  analyticsService
    .track(AnalyticsEvent.NOTIFICATION_ACTION_STARTED, {
      notification_type: notification.type,
      action_type: actionType,
    })
    .catch(() => {});
};

const trackActionFailed = (
  notification: AppNotification,
  actionType: string,
  reason: NotificationNavigationFailureReason,
) => {
  analyticsService
    .track(AnalyticsEvent.NOTIFICATION_ACTION_FAILED, {
      notification_type: notification.type,
      action_type: actionType,
      failure_reason: reason,
    })
    .catch(() => {});
};

const trackActionSuccess = (
  notification: AppNotification,
  actionType: NotificationActionType,
  destinationCategory: string,
) => {
  analyticsService
    .track(AnalyticsEvent.NOTIFICATION_ACTION_COMPLETED, {
      notification_type: notification.type,
      action_type: actionType,
      destination_category: destinationCategory,
    })
    .catch(() => {});

  analyticsService
    .track(AnalyticsEvent.NOTIFICATION_DESTINATION_OPENED, {
      notification_type: notification.type,
      action_type: actionType,
      destination_category: destinationCategory,
    })
    .catch(() => {});
};

const fail = (
  notification: AppNotification,
  actionType: string,
  reason: NotificationNavigationFailureReason,
  message: string,
): NotificationNavigationResult => {
  trackActionFailed(notification, actionType, reason);
  if (reason === 'PROFILE_RESTRICTED' || reason === 'UNAUTHORIZED') {
    analyticsService
      .track(AnalyticsEvent.NOTIFICATION_UNAUTHORIZED, {
        notification_type: notification.type,
        action_type: actionType,
        failure_reason: reason,
      })
      .catch(() => {});
  }
  return {success: false, reason, message};
};

const resolveEpisodeContent = async (
  episodeId: string,
  seriesId?: string,
) => {
  // Never confuse parent seriesId with episodeId if both are provided
  if (seriesId && episodeId === seriesId) {
    return null;
  }

  const direct = await resolveContentDetails(episodeId);
  if (direct) {
    return direct;
  }

  if (seriesId) {
    const episodes = getEpisodesForContent(seriesId);
    const matched = episodes.find((ep) => ep.id === episodeId);
    if (matched) {
      return {
        id: matched.id,
        title: matched.title,
        description: matched.description,
        image: matched.image || require('../../../assets/background.png'),
        genre: matched.genre,
        rating: matched.rating,
        maturityRating: matched.maturityRating,
        videoUrl: matched.videoUrl,
        contentType: 'episode' as const,
        seriesId: matched.seriesId || seriesId,
        seriesTitle: matched.seriesTitle,
        seasonNumber: matched.seasonNumber,
        episodeNumber: matched.episodeNumber,
      };
    }
  }

  return null;
};

const executeNavigate = (
  notification: AppNotification,
  actionType: NotificationActionType,
  destinationCategory: string,
  context: NotificationNavigationContext,
  routeName: RouteName,
  params?: Record<string, unknown>,
): NotificationNavigationResult => {
  try {
    context.navigate(routeName, params);
    trackActionSuccess(notification, actionType, destinationCategory);
    return {
      success: true,
      routeName,
      params,
      destinationCategory,
    };
  } catch {
    return fail(
      notification,
      actionType,
      'NAVIGATION_FAILED',
      'Unable to open destination screen right now.',
    );
  }
};

export const resolveAndNavigateNotification = async (
  notification: AppNotification,
  context: NotificationNavigationContext,
): Promise<NotificationNavigationResult> => {
  const rawActionType =
    notification.actionTarget?.type ?? notification.actionType ?? 'NONE';

  // 1. Validate user/profile ownership
  if (
    !context.userId ||
    !validateNotificationOwnership(
      notification,
      context.userId,
      context.activeProfile?.id,
    )
  ) {
    return fail(
      notification,
      String(rawActionType),
      'UNAUTHORIZED',
      'You are not authorized to open this notification.',
    );
  }

  // 2. Check notification expiry
  if (isNotificationExpired(notification.expiresAt)) {
    analyticsService
      .track(AnalyticsEvent.NOTIFICATION_EXPIRED, {
        notification_type: notification.type,
        action_type: String(rawActionType),
      })
      .catch(() => {});
    return fail(
      notification,
      String(rawActionType),
      'CONTENT_UNAVAILABLE',
      'This notification has expired and is no longer available.',
    );
  }

  // 3. Validate controlled action type (never trust arbitrary routeName from Firestore)
  if (!isValidNotificationActionType(rawActionType) || rawActionType === 'NONE') {
    return fail(
      notification,
      String(rawActionType),
      'INVALID_ACTION',
      'This notification has no linked action.',
    );
  }

  const actionType: NotificationActionType = rawActionType;
  trackActionStarted(notification, actionType);

  const target = notification.actionTarget;
  const contentId = target?.contentId?.trim() || notification.contentId?.trim();

  // 4. Movie / Series / Episode / Generic Content
  if (
    actionType === 'OPEN_MOVIE' ||
    actionType === 'OPEN_SERIES' ||
    actionType === 'OPEN_EPISODE' ||
    actionType === 'OPEN_CONTENT'
  ) {
    if (!contentId) {
      return fail(
        notification,
        actionType,
        'MISSING_TARGET',
        'Content identifier is missing for this notification.',
      );
    }

    const content =
      actionType === 'OPEN_EPISODE'
        ? await resolveEpisodeContent(contentId, target?.seriesId)
        : await resolveContentDetails(contentId);

    if (!content) {
      return fail(
        notification,
        actionType,
        'CONTENT_UNAVAILABLE',
        'This title is no longer available in the catalog.',
      );
    }

    if (!canProfileAccessContent(context.activeProfile, content)) {
      return fail(
        notification,
        actionType,
        'PROFILE_RESTRICTED',
        'This title is restricted for the active profile.',
      );
    }

    const access = entitlementService.checkContentAccess(
      context.userProfile,
      context.activeProfile,
      content,
    );
    if (!access.isEntitled) {
      if (access.reason === 'parental_restricted') {
        return fail(
          notification,
          actionType,
          'PROFILE_RESTRICTED',
          access.message || 'This title is restricted for the active profile.',
        );
      }
      return fail(
        notification,
        actionType,
        'ENTITLEMENT_REQUIRED',
        access.message || 'An active subscription is required to watch this title.',
      );
    }

    const category =
      actionType === 'OPEN_EPISODE'
        ? 'episode'
        : actionType === 'OPEN_SERIES'
        ? 'series'
        : 'movie';

    return executeNavigate(
      notification,
      actionType,
      category,
      context,
      Routes.MovieDetail,
      {movie: content},
    );
  }

  // 5. Continue Watching Resume
  if (actionType === 'RESUME_PLAYBACK') {
    if (!context.activeProfile?.id) {
      return fail(
        notification,
        actionType,
        'UNAUTHORIZED',
        'Please select a viewing profile to resume playback.',
      );
    }
    if (!contentId) {
      return fail(
        notification,
        actionType,
        'MISSING_TARGET',
        'Content identifier is missing for playback resume.',
      );
    }

    let cwItem = await getContinueWatchingItemForContent({
      profileId: context.activeProfile.id,
      activeProfile: context.activeProfile,
      contentId,
    });

    if (
      !cwItem &&
      typeof __DEV__ !== 'undefined' &&
      __DEV__ &&
      context.allowDevMockResume &&
      typeof target?.resumePositionSeconds === 'number' &&
      target.resumePositionSeconds > 0
    ) {
      const catalogItem = await resolveContentDetails(contentId);
      if (catalogItem && catalogItem.videoUrl) {
        cwItem = {
          contentId: catalogItem.id,
          title: catalogItem.title,
          image: catalogItem.image,
          videoUrl: catalogItem.videoUrl,
          currentTime: target.resumePositionSeconds,
          duration: 600,
          progress: Math.min(0.95, target.resumePositionSeconds / 600),
          remainingSeconds: Math.max(0, 600 - target.resumePositionSeconds),
          updatedAt: notification.createdAt,
          contentType: catalogItem.contentType === 'episode' ? 'episode' : 'movie',
          seriesId: catalogItem.seriesId,
          seriesTitle: catalogItem.seriesTitle,
          seasonNumber: catalogItem.seasonNumber,
          episodeNumber: catalogItem.episodeNumber,
          rawContent: catalogItem,
        };
      }
    }

    if (!cwItem) {
      return fail(
        notification,
        actionType,
        'CONTENT_UNAVAILABLE',
        'Saved playback progress is no longer available.',
      );
    }

    const resumeCheck = validateAndPrepareResume(cwItem, {
      userProfile: context.userProfile,
      activeProfile: context.activeProfile,
    });

    if (!resumeCheck.allowed || !resumeCheck.routeParams) {
      const reason: NotificationNavigationFailureReason =
        resumeCheck.reason === 'parental_restricted'
          ? 'PROFILE_RESTRICTED'
          : resumeCheck.reason === 'not_entitled'
          ? 'ENTITLEMENT_REQUIRED'
          : 'CONTENT_UNAVAILABLE';
      return fail(
        notification,
        actionType,
        reason,
        resumeCheck.message || 'Unable to resume playback for this title.',
      );
    }

    return executeNavigate(
      notification,
      actionType,
      'continue_watching',
      context,
      Routes.VideoPlayer,
      resumeCheck.routeParams,
    );
  }

  // 6. Watch Party Invitation / Activity
  if (
    actionType === 'OPEN_WATCH_PARTY' ||
    actionType === 'JOIN_WATCH_PARTY' ||
    actionType === 'OPEN_WATCH_PARTY_LOBBY'
  ) {
    if (!context.activeProfile?.id) {
      return fail(
        notification,
        actionType,
        'UNAUTHORIZED',
        'Please select a viewing profile before joining a Watch Party.',
      );
    }

    const roomId =
      target?.watchPartyId?.trim() || notification.watchPartyId?.trim();
    const roomCode = target?.roomCode?.trim();

    if (!roomId && !roomCode) {
      return fail(
        notification,
        actionType,
        'MISSING_TARGET',
        'Watch Party room identifier is missing.',
      );
    }

    if (roomId) {
      try {
        const roomRes = await watchPartyApi.getRoomDetails(roomId);
        const room = roomRes?.data;
        if (!room) {
          return fail(
            notification,
            actionType,
            'CONTENT_UNAVAILABLE',
            'Watch Party room could not be found.',
          );
        }

        const expiresMs = Date.parse(room.expiresAt);
        if (
          room.status === 'ended' ||
          room.status === 'expired' ||
          (!Number.isNaN(expiresMs) && expiresMs <= Date.now())
        ) {
          return fail(
            notification,
            actionType,
            'ROOM_EXPIRED',
            'This Watch Party room has ended or expired.',
          );
        }

        if (
          room.maxParticipants &&
          room.participantCount >= room.maxParticipants
        ) {
          return fail(
            notification,
            actionType,
            'CONTENT_UNAVAILABLE',
            'This Watch Party room is already full.',
          );
        }

        if (room.contentId) {
          const roomContent = await resolveContentDetails(room.contentId);
          if (
            roomContent &&
            !canProfileAccessContent(context.activeProfile, roomContent)
          ) {
            return fail(
              notification,
              actionType,
              'PROFILE_RESTRICTED',
              'This Watch Party content is restricted for the active profile.',
            );
          }
        }

        if (room.isPrivate && !roomCode) {
          const participantsRes = await watchPartyApi
            .getParticipants(roomId)
            .catch(() => null);
          const isMember = Boolean(
            participantsRes?.data?.some(
              (p) =>
                p.userId === context.userId &&
                p.profileId === context.activeProfile?.id,
            ),
          );
          if (!isMember) {
            return fail(
              notification,
              actionType,
              'UNAUTHORIZED',
              'You are not authorized to enter this private Watch Party.',
            );
          }
        }

        if (actionType === 'OPEN_WATCH_PARTY_LOBBY') {
          return executeNavigate(
            notification,
            actionType,
            'watch_party',
            context,
            Routes.WatchPartyLobby,
            {roomId: room.id, room},
          );
        }

        return executeNavigate(
          notification,
          actionType,
          'watch_party',
          context,
          Routes.WatchPartyJoin,
          {initialCode: room.roomCode || roomCode},
        );
      } catch {
        return fail(
          notification,
          actionType,
          'CONTENT_UNAVAILABLE',
          'Watch Party room is unavailable.',
        );
      }
    }

    return executeNavigate(
      notification,
      actionType,
      'watch_party',
      context,
      Routes.WatchPartyJoin,
      {initialCode: roomCode},
    );
  }

  // 7. Subscription & Account
  if (actionType === 'OPEN_SUBSCRIPTION') {
    if (context.activeProfile?.isKids) {
      return fail(
        notification,
        actionType,
        'PROFILE_RESTRICTED',
        'Subscription settings are unavailable in Kids profiles.',
      );
    }
    return executeNavigate(
      notification,
      actionType,
      'subscription',
      context,
      Routes.Subscription,
      {sourceScreen: 'Notifications'},
    );
  }

  if (actionType === 'OPEN_ACCOUNT') {
    if (context.activeProfile?.isKids) {
      return fail(
        notification,
        actionType,
        'PROFILE_RESTRICTED',
        'Account settings are unavailable in Kids profiles.',
      );
    }
    return executeNavigate(
      notification,
      actionType,
      'account',
      context,
      Routes.Settings,
    );
  }

  return fail(
    notification,
    actionType,
    'UNSUPPORTED_DESTINATION',
    'This notification destination is not supported.',
  );
};
