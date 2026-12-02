/**
 * useWatchPartyLobby Hook
 * Coordinates Watch Party Lobby state, leave confirmation, content resolution, and analytics.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {Routes} from '../../../constants/routes';
import {useAuth} from '../../../context/authContext';
import {useProfile} from '../../../profiles/hooks/useProfile';
import {analyticsService} from '../../../analytics';
import {useWatchPartyRoom} from './useWatchPartyRoom';
import {findContentById} from '../../../utils/deeplink';
import {WatchPartyRoom} from '../types/watchParty.types';
import {watchPartyApi} from '../services/watchPartyApi';
import {
  recordParticipantPlaybackEntry,
  startHostWatchPartyPlayback,
  validateWatchPartyContentEligibility,
} from '../services/watchPartyPlaybackService';

export interface UseWatchPartyLobbyOptions {
  roomId?: string;
  initialRoom?: WatchPartyRoom;
  onNavigateBack?: () => void;
}

export const useWatchPartyLobby = ({
  roomId,
  initialRoom,
  onNavigateBack,
}: UseWatchPartyLobbyOptions) => {
  const navigation = useNavigation<any>();
  const {user, userProfile} = useAuth();
  const {activeProfile} = useProfile();

  const userId = user?.uid || 'user_guest';
  const profileId = activeProfile?.id || 'profile_default';

  const {
    room,
    participants,
    playbackState,
    isLoading,
    isRefreshing,
    isLeaving,
    error,
    refreshError,
    isExpired,
    isEnded,
    isHost,
    currentUserParticipant,
    refreshRoom,
    leaveRoom,
  } = useWatchPartyRoom({
    roomId: roomId || initialRoom?.id,
    initialRoom,
    autoFetch: true,
    userId,
    profileId,
  });

  const [isLeaveModalVisible, setIsLeaveModalVisible] = useState<boolean>(false);
  const [showCodeFeedback, setShowCodeFeedback] = useState<boolean>(false);
  const [resolvedContent, setResolvedContent] = useState<any>(null);
  const [isStartingPlayback, setIsStartingPlayback] = useState<boolean>(false);
  const [isJoiningPlayback, setIsJoiningPlayback] = useState<boolean>(false);
  const [playbackLaunchError, setPlaybackLaunchError] = useState<string | null>(null);

  // Resolve content details from catalog when room loads
  useEffect(() => {
    if (room?.contentId) {
      const content = findContentById(room.contentId);
      if (content) {
        setResolvedContent(content);
      }
    }
  }, [room?.contentId]);

  // Track lobby viewed
  useEffect(() => {
    if (room?.id) {
      analyticsService
        .track('watch_party_lobby_viewed' as any, {
          roomId: room.id,
          contentId: room.contentId,
          participantCount: participants.length,
          status: room.status,
          isHost,
        })
        .catch(() => {});
    }
  }, [room?.id, room?.contentId, room?.status, participants.length, isHost]);

  // Track room expired
  useEffect(() => {
    if (isExpired && room?.id) {
      analyticsService
        .track('watch_party_room_expired' as any, {
          roomId: room.id,
          contentId: room.contentId,
        })
        .catch(() => {});
    }
  }, [isExpired, room?.id, room?.contentId]);

  const handleBack = useCallback(() => {
    if (onNavigateBack) {
      onNavigateBack();
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(Routes.Home);
    }
  }, [navigation, onNavigateBack]);

  const handleOpenLeaveModal = useCallback(() => {
    setIsLeaveModalVisible(true);
    analyticsService
      .track('watch_party_leave_confirmation_opened' as any, {
        roomId: room?.id,
        isHost,
      })
      .catch(() => {});
  }, [isHost, room?.id]);

  const handleCancelLeaveModal = useCallback(() => {
    setIsLeaveModalVisible(false);
    analyticsService
      .track('watch_party_leave_cancelled' as any, {
        roomId: room?.id,
        isHost,
      })
      .catch(() => {});
  }, [isHost, room?.id]);

  const handleConfirmLeave = useCallback(async () => {
    setIsLeaveModalVisible(false);

    analyticsService
      .track('watch_party_leave_confirmed' as any, {
        roomId: room?.id,
        isHost,
      })
      .catch(() => {});

    try {
      const result = await leaveRoom();
      analyticsService
        .track('watch_party_left' as any, {
          roomId: room?.id,
          roomEnded: result.roomEnded,
        })
        .catch(() => {});
    } catch (err: any) {
      analyticsService
        .track('watch_party_error' as any, {
          operation: 'leave_room',
          code: err.code || 'SERVER_ERROR',
        })
        .catch(() => {});
    } finally {
      handleBack();
    }
  }, [handleBack, isHost, leaveRoom, room?.id]);

  const handleManualRefresh = useCallback(async () => {
    analyticsService
      .track('watch_party_room_refresh' as any, {
        roomId: room?.id,
        participantCount: participants.length,
      })
      .catch(() => {});

    await refreshRoom();
  }, [participants.length, refreshRoom, room?.id]);

  const handleShareCodeAction = useCallback(() => {
    setShowCodeFeedback((prev) => !prev);
    analyticsService
      .track('watch_party_share_code_pressed' as any, {
        roomId: room?.id,
        roomCode: room?.roomCode,
      })
      .catch(() => {});
  }, [room?.id, room?.roomCode]);

  const handleStartPlayback = useCallback(async () => {
    if (!room) {
      return;
    }
    setPlaybackLaunchError(null);

    const eligibility = validateWatchPartyContentEligibility({
      room,
      user,
      userProfile,
      activeProfile,
      resolvedContent,
    });

    if (!eligibility.isEligible) {
      setPlaybackLaunchError(
        eligibility.error || 'Content is not eligible for playback.',
      );
      if (eligibility.errorCode === 'ENTITLEMENT_REQUIRED') {
        navigation.navigate(Routes.Subscription, {
          sourceScreen: 'WatchPartyLobby',
        });
      }
      return;
    }

    setIsStartingPlayback(true);
    try {
      const participantId =
        currentUserParticipant?.userId ||
        currentUserParticipant?.profileId ||
        userId ||
        currentUserParticipant?.id ||
        room.hostId ||
        'anonymous';
      await startHostWatchPartyPlayback(
        room,
        participantId,
        room.contentType,
      );

      navigation.navigate(Routes.VideoPlayer, {
        movie: eligibility.content,
        videoUrl: eligibility.content.videoUrl,
        watchPartyRoomId: room.id,
        watchPartyRoom: room,
        isWatchParty: true,
        isHost: true,
        participantId,
        engagementParticipantId: currentUserParticipant?.id,
      });
    } catch (err: any) {
      setPlaybackLaunchError(err.message || 'Failed to start Watch Party playback.');
    } finally {
      setIsStartingPlayback(false);
    }
  }, [
    activeProfile,
    currentUserParticipant?.id,
    navigation,
    resolvedContent,
    room,
    user,
    userId,
    userProfile,
  ]);

  const handleJoinPlayback = useCallback(async () => {
    if (!room) {
      return;
    }
    setPlaybackLaunchError(null);

    const eligibility = validateWatchPartyContentEligibility({
      room,
      user,
      userProfile,
      activeProfile,
      resolvedContent,
    });

    if (!eligibility.isEligible) {
      setPlaybackLaunchError(
        eligibility.error || 'Content is not eligible for playback.',
      );
      if (eligibility.errorCode === 'ENTITLEMENT_REQUIRED') {
        navigation.navigate(Routes.Subscription, {
          sourceScreen: 'WatchPartyLobby',
        });
      }
      return;
    }

    setIsJoiningPlayback(true);
    try {
      const participantId =
        currentUserParticipant?.userId ||
        currentUserParticipant?.profileId ||
        userId ||
        currentUserParticipant?.id ||
        'participant';
      recordParticipantPlaybackEntry(room, participantId);

      navigation.navigate(Routes.VideoPlayer, {
        movie: eligibility.content,
        videoUrl: eligibility.content.videoUrl,
        watchPartyRoomId: room.id,
        watchPartyRoom: room,
        isWatchParty: true,
        isHost: false,
        participantId,
        engagementParticipantId: currentUserParticipant?.id,
      });
    } catch (err: any) {
      setPlaybackLaunchError(err.message || 'Failed to join Watch Party playback.');
    } finally {
      setIsJoiningPlayback(false);
    }
  }, [
    activeProfile,
    currentUserParticipant?.id,
    navigation,
    resolvedContent,
    room,
    user,
    userId,
    userProfile,
  ]);

  const handleSimulateFriendJoin = useCallback(async () => {
    if (!room) return;
    try {
      const mockFriends = [
        {name: 'Sarah Jenkins', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&q=80'},
        {name: 'Marcus Chen', avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&q=80'},
        {name: 'Elena Rostova', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&q=80'},
      ];
      const friendIndex = (participants?.length || 1) % mockFriends.length;
      const friend = mockFriends[friendIndex];
      const now = Date.now();
      await watchPartyApi.joinRoom({
        roomCode: room.roomCode,
        userId: `user_sim_${now}`,
        profileId: `profile_sim_${now}`,
        displayName: friend.name,
      });
      await refreshRoom();
    } catch (e) {
      console.warn('[WatchParty] Failed to simulate friend join:', e);
    }
  }, [participants?.length, refreshRoom, room]);

  return {
    room,
    participants,
    playbackState,
    resolvedContent,
    isLoading,
    isRefreshing,
    isLeaving,
    isStartingPlayback,
    isJoiningPlayback,
    playbackLaunchError,
    error,
    refreshError,
    isExpired,
    isEnded,
    isHost,
    currentUserParticipant,
    isLeaveModalVisible,
    showCodeFeedback,
    handleBack,
    handleOpenLeaveModal,
    handleCancelLeaveModal,
    handleConfirmLeave,
    handleManualRefresh,
    handleShareCodeAction,
    handleStartPlayback,
    handleJoinPlayback,
    handleSimulateFriendJoin,
  };
};
