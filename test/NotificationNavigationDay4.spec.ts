/**
 * In-App Notification Center — Day 4 Notification Types & Deep-Link Navigation Tests
 * LogiXstream Amazon Vega OS React Native Application
 */

import {AnalyticsEvent, analyticsService} from '../src/analytics';
import {Routes} from '../src/constants/routes';
import * as continueWatchingService from '../src/features/continueWatching/services/continueWatchingService';
import {
  AppNotification,
  resolveAndNavigateNotification,
} from '../src/features/notifications';
import {watchPartyApi} from '../src/features/watchParty/services/watchPartyApi';
import * as contentDetailsService from '../src/services/contentDetailsService';
import {entitlementService} from '../src/services/entitlementService';
import * as contentAccessPolicy from '../src/utils/contentAccessPolicy';

const adultProfile = {
  id: 'p_adult',
  name: 'Main',
  avatarId: 'avatar-1',
  isKids: false,
  createdAt: 1000,
  updatedAt: 1000,
};

const kidsProfile = {
  id: 'p_kids',
  name: 'Kids',
  avatarId: 'avatar-2',
  isKids: true,
  kidsMaturityLimit: 'KIDS' as const,
  createdAt: 1000,
  updatedAt: 1000,
};

const userProfile = {
  uid: 'u1',
  username: 'TestUser',
  email: 'test@example.com',
  subscription: 'Premium',
  subscriptionStatus: 'active',
  city: 'Seattle',
  country: 'US',
};

const makeNotif = (
  overrides: Partial<AppNotification> = {},
): AppNotification => ({
  id: 'n1',
  userId: 'u1',
  profileId: 'p_adult',
  scope: 'PROFILE',
  type: 'NEW_RELEASE',
  status: 'UNREAD',
  title: 'New Movie',
  message: 'Watch now.',
  actionType: 'OPEN_MOVIE',
  createdAt: '2026-12-23T10:00:00.000Z',
  ...overrides,
});

describe('Notification Navigation (Day 4)', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(analyticsService, 'track').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects NONE, unsupported actions, missing targets, and ownership mismatches', async () => {
    const noneResult = await resolveAndNavigateNotification(
      makeNotif({actionType: 'NONE'}),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(noneResult).toMatchObject({success: false, reason: 'INVALID_ACTION'});

    const missingTarget = await resolveAndNavigateNotification(
      makeNotif({actionType: 'OPEN_MOVIE', contentId: undefined}),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(missingTarget).toMatchObject({success: false, reason: 'MISSING_TARGET'});

    const wrongUser = await resolveAndNavigateNotification(
      makeNotif({userId: 'u_other'}),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(wrongUser).toMatchObject({success: false, reason: 'UNAUTHORIZED'});
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('handles expired notifications without navigating', async () => {
    const res = await resolveAndNavigateNotification(
      makeNotif({
        contentId: 'angel-one',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );

    expect(res).toMatchObject({
      success: false,
      reason: 'CONTENT_UNAVAILABLE',
    });
    expect(analyticsService.track).toHaveBeenCalledWith(
      AnalyticsEvent.NOTIFICATION_EXPIRED,
      expect.any(Object),
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('resolves movie and series notifications to MovieDetail and ignores injected routeName', async () => {
    const movie = {id: 'angel-one', title: 'Angel One', contentType: 'movie' as const};
    jest.spyOn(contentDetailsService, 'resolveContentDetails').mockResolvedValue(movie as any);
    jest.spyOn(contentAccessPolicy, 'canProfileAccessContent').mockReturnValue(true);
    jest.spyOn(entitlementService, 'checkContentAccess').mockReturnValue({
      state: 'entitled',
      isEntitled: true,
      reason: 'entitled',
      message: 'OK',
    });

    const res = await resolveAndNavigateNotification(
      makeNotif({
        actionType: 'OPEN_MOVIE',
        contentId: 'angel-one',
        actionTarget: {
          type: 'OPEN_MOVIE',
          contentId: 'angel-one',
          routeName: Routes.Settings, // Attempted route injection must be ignored
        },
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );

    expect(res).toMatchObject({
      success: true,
      routeName: Routes.MovieDetail,
      destinationCategory: 'movie',
    });
    expect(mockNavigate).toHaveBeenCalledWith(Routes.MovieDetail, {movie});
  });

  it('rejects episode notification when episodeId equals seriesId', async () => {
    const res = await resolveAndNavigateNotification(
      makeNotif({
        type: 'NEW_EPISODE',
        actionType: 'OPEN_EPISODE',
        contentId: 'series_1',
        actionTarget: {
          type: 'OPEN_EPISODE',
          contentId: 'series_1',
          seriesId: 'series_1',
        },
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );

    expect(res).toMatchObject({
      success: false,
      reason: 'CONTENT_UNAVAILABLE',
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('enforces parental controls and entitlement checks before navigating', async () => {
    const movie = {id: 'r_movie', title: 'Restricted', maturityRating: '18_PLUS'};
    jest.spyOn(contentDetailsService, 'resolveContentDetails').mockResolvedValue(movie as any);
    jest.spyOn(contentAccessPolicy, 'canProfileAccessContent').mockReturnValue(false);

    const kidsRes = await resolveAndNavigateNotification(
      makeNotif({
        profileId: 'p_kids',
        actionType: 'OPEN_MOVIE',
        contentId: 'r_movie',
      }),
      {userId: 'u1', activeProfile: kidsProfile, userProfile, navigate: mockNavigate},
    );
    expect(kidsRes).toMatchObject({success: false, reason: 'PROFILE_RESTRICTED'});

    jest.spyOn(contentAccessPolicy, 'canProfileAccessContent').mockReturnValue(true);
    jest.spyOn(entitlementService, 'checkContentAccess').mockReturnValue({
      state: 'not_entitled',
      isEntitled: false,
      reason: 'not_entitled',
      message: 'Upgrade required',
    });

    const entRes = await resolveAndNavigateNotification(
      makeNotif({actionType: 'OPEN_MOVIE', contentId: 'r_movie'}),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(entRes).toMatchObject({success: false, reason: 'ENTITLEMENT_REQUIRED'});
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('validates Watch Party room availability, expiry, and navigates to join/lobby', async () => {
    jest.spyOn(watchPartyApi, 'getRoomDetails').mockResolvedValueOnce({
      success: true,
      data: {
        id: 'room_1',
        roomCode: 'ABC123',
        hostId: 'u_host',
        hostProfileId: 'p_host',
        contentId: 'angel-one',
        contentType: 'movie',
        contentTitle: 'Angel One',
        status: 'expired',
        createdAt: '2026-12-23T08:00:00.000Z',
        expiresAt: '2026-12-23T09:00:00.000Z',
        participantCount: 1,
        isPrivate: false,
      },
    });

    const expiredRes = await resolveAndNavigateNotification(
      makeNotif({
        type: 'WATCH_PARTY_INVITATION',
        actionType: 'OPEN_WATCH_PARTY',
        watchPartyId: 'room_1',
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(expiredRes).toMatchObject({success: false, reason: 'ROOM_EXPIRED'});

    jest.spyOn(watchPartyApi, 'getRoomDetails').mockResolvedValueOnce({
      success: true,
      data: {
        id: 'room_2',
        roomCode: 'XYZ999',
        hostId: 'u_host',
        hostProfileId: 'p_host',
        contentId: 'angel-one',
        contentType: 'movie',
        contentTitle: 'Angel One',
        status: 'active',
        createdAt: '2026-12-23T10:00:00.000Z',
        expiresAt: '2099-12-23T12:00:00.000Z',
        participantCount: 2,
        maxParticipants: 10,
        isPrivate: false,
      },
    });
    jest.spyOn(contentDetailsService, 'resolveContentDetails').mockResolvedValue(null);

    const activeRes = await resolveAndNavigateNotification(
      makeNotif({
        type: 'WATCH_PARTY_INVITATION',
        actionType: 'JOIN_WATCH_PARTY',
        watchPartyId: 'room_2',
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(activeRes).toMatchObject({
      success: true,
      routeName: Routes.WatchPartyJoin,
      params: {initialCode: 'XYZ999'},
    });
    expect(mockNavigate).toHaveBeenCalledWith(Routes.WatchPartyJoin, {
      initialCode: 'XYZ999',
    });
  });

  it('resumes Continue Watching playback preserving exact saved position', async () => {
    jest
      .spyOn(continueWatchingService, 'getContinueWatchingItemForContent')
      .mockResolvedValueOnce({
        contentId: 'm1',
        title: 'Angel One',
        currentTime: 425,
        duration: 1200,
        progress: 0.35,
        remainingSeconds: 775,
        updatedAt: '2026-12-23T10:00:00.000Z',
        contentType: 'movie',
        rawContent: {id: 'm1', title: 'Angel One', videoUrl: 'https://example.com/v.mp4'},
      } as any);

    jest.spyOn(continueWatchingService, 'validateAndPrepareResume').mockReturnValueOnce({
      allowed: true,
      routeParams: {
        movie: {id: 'm1', title: 'Angel One'},
        videoUrl: 'https://example.com/v.mp4',
        seek: 425,
      },
    });

    const res = await resolveAndNavigateNotification(
      makeNotif({
        type: 'CONTINUE_WATCHING',
        actionType: 'RESUME_PLAYBACK',
        contentId: 'm1',
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );

    expect(res).toMatchObject({
      success: true,
      routeName: Routes.VideoPlayer,
    });
    expect(mockNavigate).toHaveBeenCalledWith(Routes.VideoPlayer, {
      movie: {id: 'm1', title: 'Angel One'},
      videoUrl: 'https://example.com/v.mp4',
      seek: 425,
    });
  });

  it('blocks Subscription and Account destinations for Kids profiles', async () => {
    const kidsSub = await resolveAndNavigateNotification(
      makeNotif({
        scope: 'USER',
        profileId: undefined,
        type: 'SUBSCRIPTION',
        actionType: 'OPEN_SUBSCRIPTION',
      }),
      {userId: 'u1', activeProfile: kidsProfile, userProfile, navigate: mockNavigate},
    );
    expect(kidsSub).toMatchObject({success: false, reason: 'PROFILE_RESTRICTED'});

    const adultAcc = await resolveAndNavigateNotification(
      makeNotif({
        scope: 'USER',
        profileId: undefined,
        type: 'ACCOUNT',
        actionType: 'OPEN_ACCOUNT',
      }),
      {userId: 'u1', activeProfile: adultProfile, userProfile, navigate: mockNavigate},
    );
    expect(adultAcc).toMatchObject({
      success: true,
      routeName: Routes.Settings,
    });
  });

  it('resumes dev mock Continue Watching notification from exact resumePositionSeconds when allowDevMockResume is enabled', async () => {
    jest
      .spyOn(continueWatchingService, 'getContinueWatchingItemForContent')
      .mockResolvedValueOnce(null);
    jest.spyOn(contentDetailsService, 'resolveContentDetails').mockResolvedValueOnce({
      id: 'angel-one',
      title: 'Angel One',
      maturityRating: '13_PLUS',
      videoUrl: 'https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd',
      contentType: 'movie',
    } as any);
    jest.spyOn(entitlementService, 'checkContentAccess').mockReturnValueOnce({
      state: 'entitled',
      isEntitled: true,
      reason: 'entitled',
      message: 'OK',
    });

    const res = await resolveAndNavigateNotification(
      makeNotif({
        type: 'CONTINUE_WATCHING',
        actionType: 'RESUME_PLAYBACK',
        contentId: 'angel-one',
        actionTarget: {
          type: 'RESUME_PLAYBACK',
          contentId: 'angel-one',
          contentType: 'MOVIE',
          resumePositionSeconds: 60,
        },
      }),
      {
        userId: 'u1',
        activeProfile: adultProfile,
        userProfile,
        navigate: mockNavigate,
        allowDevMockResume: true,
      },
    );

    expect(res).toMatchObject({
      success: true,
      routeName: Routes.VideoPlayer,
    });
    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.VideoPlayer,
      expect.objectContaining({
        seek: 60,
        videoUrl: 'https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd',
      }),
    );
  });
});
