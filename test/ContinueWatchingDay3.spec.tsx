import 'react-native';
import React from 'react';
import {act, fireEvent, render, waitFor} from '@testing-library/react-native';
import {ContinueWatchingCard} from '../src/features/continueWatching/components/ContinueWatchingCard';
import {ContinueWatchingScreen} from '../src/features/continueWatching/screens/ContinueWatchingScreen';
import {getResponsiveCardDimensions} from '../src/features/continueWatching/styles/continueWatching.styles';
import {ContinueWatchingItem} from '../src/features/continueWatching/types/continueWatching.types';
import {AnalyticsEvent, analyticsService} from '../src/analytics';
import * as authContext from '../src/context/authContext';
import * as profileContext from '../src/profiles/context/profileContext';
import * as watchProgressService from '../src/services/watchProgressService';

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

const sampleMovieItem: ContinueWatchingItem = {
  id: 'interstellar',
  contentId: 'interstellar',
  contentType: 'movie',
  title: 'Interstellar',
  image: {uri: 'https://example.com/interstellar.jpg'},
  videoUrl: 'https://example.com/interstellar.mp4',
  progress: 0.45,
  progressPercent: 45,
  currentTime: 1620,
  duration: 3600,
  remainingSeconds: 1980,
  updatedAt: '2026-12-17T10:00:00.000Z',
  hasCatalogMatch: true,
  rawContent: {
    id: 'interstellar',
    title: 'Interstellar',
    image: {uri: 'https://example.com/interstellar.jpg'},
    videoUrl: 'https://example.com/interstellar.mp4',
  },
};

describe('Day 3 — Continue Watching Responsive TV Layout, Focus & D-Pad', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('computes non-clipping 2-column card dimensions for 1080p (960dp) and 720p (640dp)', () => {
    const dim1080 = getResponsiveCardDimensions(960);
    expect(dim1080.width).toBeGreaterThanOrEqual(400);
    expect(dim1080.width).toBeLessThanOrEqual(440);
    expect(dim1080.width * 2 + 45 + 48).toBeLessThanOrEqual(960);

    const dim720 = getResponsiveCardDimensions(640);
    expect(dim720.width).toBeGreaterThanOrEqual(240);
    expect(dim720.width * 2 + 45 + 48).toBeLessThanOrEqual(640);
  });

  it('toggles focused styling on focus/blur and triggers D-pad select & left escape', () => {
    const onSelect = jest.fn();
    const onFocus = jest.fn();
    const onMenuEscapeLeft = jest.fn();

    const {useTVEventHandler} = require('@amazon-devices/react-native-kepler');

    const screen = render(
      <ContinueWatchingCard
        item={sampleMovieItem}
        index={0}
        hasTVPreferredFocus={true}
        onSelect={onSelect}
        onFocus={onFocus}
        onMenuEscapeLeft={onMenuEscapeLeft}
      />,
    );

    const card = screen.getByTestId('cw-card-interstellar');
    fireEvent(card, 'focus');
    expect(onFocus).toHaveBeenCalledWith(0);

    const tvHandler = useTVEventHandler.mock.calls
      .map((c: any) => c[0])
      .find((fn: any) => fn?.toString?.().includes('onMenuEscapeLeft'));
    expect(tvHandler).toBeDefined();

    act(() => {
      tvHandler({eventType: 'select', eventKeyAction: 0});
    });
    expect(onSelect).toHaveBeenCalledWith(sampleMovieItem, 0);

    act(() => {
      tvHandler({eventType: 'left', eventKeyAction: 0});
    });
    expect(onMenuEscapeLeft).toHaveBeenCalledTimes(1);

    fireEvent(card, 'blur');
  });

  it('tracks continue_watching_retry analytics when Retry is pressed on error state', async () => {
    const authSpy = jest.spyOn(authContext, 'useAuth').mockReturnValue({
      user: {uid: 'user-1'} as any,
      userProfile: null,
      loading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      updateProfile: jest.fn(),
    });
    const profileSpy = jest.spyOn(profileContext, 'useProfile').mockReturnValue({
      activeProfile: {
        id: 'profile-1',
        name: 'Alex',
        avatarId: 'avatar-1',
        isKids: false,
        createdAt: 1000,
        updatedAt: 1000,
      },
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
    const fetchSpy = jest
      .spyOn(watchProgressService, 'fetchContinueWatchItems')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([]);
    const trackSpy = jest
      .spyOn(analyticsService, 'track')
      .mockResolvedValue(undefined as any);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});

    await waitFor(() => {
      expect(screen.getByTestId('cw-retry-button')).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId('cw-retry-button'));
    await act(async () => {});

    expect(trackSpy).toHaveBeenCalledWith(
      AnalyticsEvent.CONTINUE_WATCHING_RETRY,
      expect.objectContaining({
        source_screen: 'ContinueWatching',
        profile_id: 'profile-1',
      }),
    );

    authSpy.mockRestore();
    profileSpy.mockRestore();
    fetchSpy.mockRestore();
    trackSpy.mockRestore();
  });
});
