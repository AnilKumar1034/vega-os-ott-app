import 'react-native';
import React from 'react';
import {act, fireEvent, render, waitFor} from '@testing-library/react-native';
import {ContinueWatchingScreen} from '../src/features/continueWatching/screens/ContinueWatchingScreen';
import {getContinueWatchingItemForContent} from '../src/features/continueWatching/services/continueWatchingService';
import {Routes} from '../src/constants/routes';
import {AnalyticsEvent, analyticsService} from '../src/analytics';
import * as authContext from '../src/context/authContext';
import * as profileContext from '../src/profiles/context/profileContext';
import {entitlementService} from '../src/services/entitlementService';
import * as watchProgressService from '../src/services/watchProgressService';

const mockNavigate = jest.fn();
let mockFocusCallbacks: Array<() => void> = [];

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: jest.fn(),
    canGoBack: () => true,
  }),
  useFocusEffect: (cb: () => void) => {
    mockFocusCallbacks.push(cb);
  },
}));

jest.mock('../src/components/molecules/SideMenu', () => ({
  SideMenu: () => null,
}));

jest.mock(
  '@amazon-devices/react-native-async-storage__async-storage/lib/commonjs/AsyncStorage.native',
  () => ({
    default: {
      getItem: jest.fn(async () => null),
      setItem: jest.fn(async () => {}),
      removeItem: jest.fn(async () => {}),
    },
  }),
);

const adultProfile = {
  id: 'profile-day4-adult',
  name: 'Alex',
  avatarId: 'avatar-1',
  isKids: false,
  createdAt: 1000,
  updatedAt: 1000,
};

const kidsProfile = {
  id: 'profile-day4-kids',
  name: 'Mia',
  avatarId: 'avatar-2',
  isKids: true,
  kidsMaturityLimit: '7_PLUS' as const,
  createdAt: 1000,
  updatedAt: 1000,
};

describe('Day 4 — Series-Aware Continue Watching & Smart Reconciliation', () => {
  let fetchListSpy: jest.SpyInstance;
  let fetchContentSpy: jest.SpyInstance;
  let authSpy: jest.SpyInstance;
  let profileSpy: jest.SpyInstance;
  let checkAccessSpy: jest.SpyInstance;
  let trackSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockFocusCallbacks = [];

    authSpy = jest.spyOn(authContext, 'useAuth').mockReturnValue({
      user: {uid: 'user-day4'} as any,
      userProfile: {uid: 'user-day4', subscription: 'premium'} as any,
      loading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      updateProfile: jest.fn(),
    });

    profileSpy = jest.spyOn(profileContext, 'useProfile').mockReturnValue({
      activeProfile: adultProfile,
      profiles: [],
      isLoadingProfiles: false,
      error: null,
      setActiveProfile: jest.fn(),
      switchProfile: jest.fn(),
      refreshProfiles: jest.fn(),
      createProfile: jest.fn(),
      updateProfile: jest.fn(),
      deleteProfile: jest.fn(),
      clearActiveProfile: jest.fn(),
      isParentAuthorized: false,
      parentalSettings: null,
      isLoadingParentalSettings: false,
      setParentAuthorized: jest.fn(),
      refreshParentalSettings: jest.fn().mockResolvedValue(null),
      verifyParentPin: jest.fn().mockResolvedValue(true),
      setParentPin: jest.fn().mockResolvedValue(undefined),
      removeParentPin: jest.fn().mockResolvedValue(undefined),
    });

    fetchListSpy = jest
      .spyOn(watchProgressService, 'fetchContinueWatchItems')
      .mockResolvedValue([]);
    fetchContentSpy = jest
      .spyOn(watchProgressService, 'fetchContinueWatchForContent')
      .mockResolvedValue(null);

    checkAccessSpy = jest
      .spyOn(entitlementService, 'checkContentAccess')
      .mockReturnValue({
        state: 'entitled',
        isEntitled: true,
        message: '',
      });

    trackSpy = jest
      .spyOn(analyticsService, 'track')
      .mockResolvedValue(undefined as any);
  });

  afterEach(() => {
    fetchListSpy.mockRestore();
    fetchContentSpy.mockRestore();
    authSpy.mockRestore();
    profileSpy.mockRestore();
    checkAccessSpy.mockRestore();
    trackSpy.mockRestore();
  });

  it('displays multiple episodes from the same series independently and resumes exact selected episode', async () => {
    fetchListSpy.mockResolvedValueOnce([
      {
        contentId: 'angel-one-ep-15',
        title: '11001001',
        progress: 0.25,
        currentTime: 690,
        duration: 2760,
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
      {
        contentId: 'angel-one-ep-16',
        title: 'Too Short a Season',
        progress: 0.7,
        currentTime: 1890,
        duration: 2700,
        updatedAt: '2026-12-17T12:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});

    await waitFor(() => {
      expect(screen.getByTestId('cw-card-angel-one-ep-15')).toBeTruthy();
      expect(screen.getByTestId('cw-card-angel-one-ep-16')).toBeTruthy();
    });

    expect(screen.getByTestId('cw-ep-angel-one-ep-15').props.children).toBe('S1:E15');
    expect(screen.getByTestId('cw-progress-angel-one-ep-15-percent').props.children).toBe('25%');
    expect(screen.getByTestId('cw-ep-angel-one-ep-16').props.children).toBe('S1:E16');
    expect(screen.getByTestId('cw-progress-angel-one-ep-16-percent').props.children).toBe('70%');

    fireEvent.press(screen.getByTestId('cw-card-angel-one-ep-15'));

    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.VideoPlayer,
      expect.objectContaining({
        seek: 690,
        movie: expect.objectContaining({
          id: 'angel-one-ep-15',
          seriesId: 'series-angel-one',
          seasonNumber: 1,
          episodeNumber: 15,
          contentType: 'episode',
        }),
      }),
    );
  });

  it('reconciles single item progress without full list reload when returning from movie playback', async () => {
    fetchListSpy.mockResolvedValueOnce([
      {
        contentId: 'interstellar',
        title: 'Interstellar',
        progress: 0.3,
        currentTime: 1080,
        duration: 3600,
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    const card = await screen.findByTestId('cw-card-interstellar');

    // Select movie
    fireEvent.press(card);

    // Return from VideoPlayer with updated progress
    fetchContentSpy.mockResolvedValueOnce({
      contentId: 'interstellar',
      title: 'Interstellar',
      progress: 0.65,
      currentTime: 2340,
      duration: 3600,
      updatedAt: '2026-12-17T13:00:00.000Z',
    });

    await act(async () => {
      // First focus effect call is initial mount; second is return from playback
      mockFocusCallbacks[mockFocusCallbacks.length - 1]();
      mockFocusCallbacks[mockFocusCallbacks.length - 1]();
    });

    await waitFor(() => {
      expect(
        screen.getByTestId('cw-progress-interstellar-percent').props.children,
      ).toBe('65%');
    });

    // Only 1 initial full-list fetch; return used single-item fetchContinueWatchForContent
    expect(fetchListSpy).toHaveBeenCalledTimes(1);
    expect(fetchContentSpy).toHaveBeenCalledWith(
      adultProfile.id,
      'interstellar',
    );
    expect(trackSpy).toHaveBeenCalledWith(
      AnalyticsEvent.CONTINUE_WATCHING_PROGRESS_REFRESHED,
      expect.objectContaining({content_id: 'interstellar'}),
    );
  });

  it('removes completed movie on focus return and transitions safely', async () => {
    fetchListSpy.mockResolvedValueOnce([
      {
        contentId: 'interstellar',
        title: 'Interstellar',
        progress: 0.85,
        currentTime: 3060,
        duration: 3600,
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    const card = await screen.findByTestId('cw-card-interstellar');

    fireEvent.press(card);
    fetchContentSpy.mockResolvedValueOnce(null);

    await act(async () => {
      mockFocusCallbacks[mockFocusCallbacks.length - 1]();
      mockFocusCallbacks[mockFocusCallbacks.length - 1]();
    });

    await waitFor(() => {
      expect(screen.queryByTestId('cw-card-interstellar')).toBeNull();
      expect(screen.getByTestId('cw-empty-state')).toBeTruthy();
    });

    expect(trackSpy).toHaveBeenCalledWith(
      AnalyticsEvent.CONTINUE_WATCHING_ITEM_BECAME_INELIGIBLE,
      expect.objectContaining({content_id: 'interstellar'}),
    );
  });

  it('enforces Kids profile restrictions inside getContinueWatchingItemForContent', async () => {
    fetchContentSpy.mockResolvedValueOnce({
      contentId: 'angel-one-ep-15',
      title: '11001001',
      progress: 0.5,
      currentTime: 1380,
      duration: 2760,
      updatedAt: '2026-12-17T10:00:00.000Z',
    });

    const result = await getContinueWatchingItemForContent({
      profileId: kidsProfile.id,
      activeProfile: kidsProfile,
      contentId: 'angel-one-ep-15',
    });

    expect(result).toBeNull();
  });
});
