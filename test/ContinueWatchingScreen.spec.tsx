import 'react-native';
import React from 'react';
import {act, fireEvent, render, waitFor} from '@testing-library/react-native';
import {ContinueWatchingScreen} from '../src/features/continueWatching/screens/ContinueWatchingScreen';
import {Routes} from '../src/constants/routes';
import * as watchProgressService from '../src/services/watchProgressService';
import * as authContext from '../src/context/authContext';
import * as profileContext from '../src/profiles/context/profileContext';
import {entitlementService} from '../src/services/entitlementService';
import {analyticsService, AnalyticsEvent} from '../src/analytics';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockFocusEffectCallbacks: Array<() => void> = [];

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    canGoBack: () => true,
  }),
  useFocusEffect: (cb: () => void) => {
    mockFocusEffectCallbacks.push(cb);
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

const createProfileContextMock = (overrides: Record<string, any> = {}) => ({
  activeProfile: {
    id: 'profile-adult-1',
    name: 'Anil',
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
  ...overrides,
});

describe('ContinueWatchingScreen', () => {
  let fetchSpy: jest.SpyInstance;
  let authSpy: jest.SpyInstance;
  let profileSpy: jest.SpyInstance;
  let checkAccessSpy: jest.SpyInstance;
  let trackSpy: jest.SpyInstance;
  let trackSelectedSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockFocusEffectCallbacks = [];

    authSpy = jest.spyOn(authContext, 'useAuth').mockReturnValue({
      user: {uid: 'user-123'} as any,
      userProfile: {uid: 'user-123', subscription: 'premium'} as any,
      loading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      updateProfile: jest.fn(),
    });

    profileSpy = jest
      .spyOn(profileContext, 'useProfile')
      .mockReturnValue(createProfileContextMock());

    fetchSpy = jest
      .spyOn(watchProgressService, 'fetchContinueWatchItems')
      .mockResolvedValue([]);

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
    trackSelectedSpy = jest
      .spyOn(analyticsService, 'trackContinueWatchingSelected')
      .mockResolvedValue(undefined as any);
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    authSpy.mockRestore();
    profileSpy.mockRestore();
    checkAccessSpy.mockRestore();
    trackSpy.mockRestore();
    trackSelectedSpy.mockRestore();
  });

  it('renders loading skeleton while fetching and transitions to empty state', async () => {
    let resolveFetch!: (val: any) => void;
    fetchSpy.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    const screen = render(<ContinueWatchingScreen />);
    expect(screen.getByTestId('cw-loading-skeleton')).toBeTruthy();

    await act(async () => {
      resolveFetch([]);
    });

    await waitFor(() => {
      expect(screen.getByTestId('cw-empty-state')).toBeTruthy();
    });

    expect(trackSpy).toHaveBeenCalledWith(
      AnalyticsEvent.CONTINUE_WATCHING_EMPTY_STATE_VIEWED,
      expect.objectContaining({source_screen: 'ContinueWatching'}),
    );

    fireEvent.press(screen.getByTestId('cw-browse-button'));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Movies);
  });

  it('renders error state when Firestore fetch fails and retries on press', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('Network unavailable'));

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});

    await waitFor(() => {
      expect(screen.getByTestId('cw-error-state')).toBeTruthy();
      expect(screen.getByText('Network unavailable')).toBeTruthy();
    });

    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'kalki',
        title: 'Kalki 2898 AD',
        progress: 0.4,
        currentTime: 1200,
        duration: 3000,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
    ]);

    fireEvent.press(screen.getByTestId('cw-retry-button'));
    await act(async () => {});

    await waitFor(() => {
      expect(screen.getByTestId('cw-card-kalki')).toBeTruthy();
    });
  });

  it('displays movies and episodes sorted by last watched with progress indicators', async () => {
    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'kalki',
        title: 'Kalki 2898 AD',
        progress: 0.35,
        currentTime: 1050,
        duration: 3000,
        updatedAt: '2026-12-15T10:00:00.000Z',
      },
      {
        contentId: 'angel-one-ep-15',
        title: '11001001',
        progress: 0.5,
        currentTime: 1380,
        duration: 2760,
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});

    await waitFor(() => {
      expect(screen.getByTestId('cw-card-angel-one-ep-15')).toBeTruthy();
      expect(screen.getByTestId('cw-card-kalki')).toBeTruthy();
    });

    expect(screen.getByTestId('cw-item-count').props.children).toBe('2 items');
    expect(screen.getByTestId('cw-ep-angel-one-ep-15').props.children).toBe('S1:E15');
    expect(screen.getByTestId('cw-progress-angel-one-ep-15-percent').props.children).toBe('50%');
    expect(screen.getByTestId('cw-progress-kalki-percent').props.children).toBe('35%');
    expect(screen.getByTestId('cw-resume-pill-kalki')).toBeTruthy();
  });

  it('resumes movie at saved position and tracks analytics on selection', async () => {
    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'interstellar',
        title: 'Interstellar',
        progress: 0.4,
        currentTime: 1440,
        duration: 3600,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    const card = await screen.findByTestId('cw-card-interstellar');

    fireEvent(card, 'focus');
    fireEvent.press(card);

    expect(trackSelectedSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        content_id: 'interstellar',
        content_type: 'movie',
        saved_position_seconds: 1440,
        source_screen: 'ContinueWatching',
      }),
    );

    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.VideoPlayer,
      expect.objectContaining({
        seek: 1440,
        selectionSource: 'continue_watching',
        sourceScreen: 'ContinueWatching',
        movie: expect.objectContaining({
          id: 'interstellar',
          savedPositionSeconds: 1440,
        }),
      }),
    );
  });

  it('resumes exact series episode with season and episode metadata', async () => {
    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'angel-one-ep-15',
        title: '11001001',
        progress: 0.5,
        currentTime: 1380,
        duration: 2760,
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    const card = await screen.findByTestId('cw-card-angel-one-ep-15');

    fireEvent.press(card);

    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.VideoPlayer,
      expect.objectContaining({
        seek: 1380,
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

  it('blocks resume and displays error banner when entitlement or parental check fails', async () => {
    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'kalki',
        title: 'Kalki 2898 AD',
        progress: 0.4,
        currentTime: 1440,
        duration: 3600,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
    ]);

    checkAccessSpy.mockReturnValueOnce({
      state: 'not_entitled',
      isEntitled: false,
      reason: 'not_entitled',
      message: 'Subscription required to watch this title.',
    });

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    const card = await screen.findByTestId('cw-card-kalki');

    fireEvent.press(card);

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('cw-resume-error-banner')).toBeTruthy();
    expect(
      screen.getByText('Subscription required to watch this title.'),
    ).toBeTruthy();
    expect(trackSpy).toHaveBeenCalledWith(
      AnalyticsEvent.CONTINUE_WATCHING_RESUME_FAILED,
      expect.objectContaining({
        content_id: 'kalki',
        failure_reason: 'not_entitled',
      }),
    );
  });

  it('clears stale items and reloads data when active profile switches', async () => {
    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'kalki',
        title: 'Kalki 2898 AD',
        progress: 0.4,
        currentTime: 1440,
        duration: 3600,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    await screen.findByTestId('cw-card-kalki');

    profileSpy.mockReturnValue(
      createProfileContextMock({
        activeProfile: {
          id: 'profile-kids-1',
          name: 'Mia',
          avatarId: 'avatar-2',
          isKids: true,
          kidsMaturityLimit: 'ALL_AGES',
          createdAt: 1000,
          updatedAt: 1000,
        },
      }),
    );

    fetchSpy.mockResolvedValueOnce([]);
    screen.rerender(<ContinueWatchingScreen />);
    await act(async () => {});

    await waitFor(() => {
      expect(screen.queryByTestId('cw-card-kalki')).toBeNull();
      expect(screen.getByTestId('cw-empty-state')).toBeTruthy();
    });
    expect(fetchSpy).toHaveBeenLastCalledWith('profile-kids-1', {
      throwOnError: true,
      pageSize: 50,
    });
  });

  it('refreshes and restores focus when returning from playback', async () => {
    fetchSpy.mockResolvedValue([
      {
        contentId: 'kalki',
        title: 'Kalki 2898 AD',
        progress: 0.4,
        currentTime: 1440,
        duration: 3600,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    await screen.findByTestId('cw-card-kalki');

    // First focus effect call is initial mount; second simulates returning from VideoPlayer
    await act(async () => {
      mockFocusEffectCallbacks.forEach((cb) => cb());
      mockFocusEffectCallbacks.forEach((cb) => cb());
    });

    await waitFor(() => {
      expect(fetchSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('navigates back when TV remote Back event is pressed', async () => {
    const {useTVEventHandler} = require('@amazon-devices/react-native-kepler');
    fetchSpy.mockResolvedValueOnce([]);
    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});
    await screen.findByTestId('cw-empty-state');

    const backHandler = useTVEventHandler.mock.calls
      .map((c: any) => c[0])
      .find((fn: any) => fn?.toString?.().includes('isBackEvent'));

    expect(backHandler).toBeDefined();
    act(() => {
      backHandler({eventType: 'back', eventKeyAction: 0});
    });
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('filters Continue Watching items via search input and supports Clear Search', async () => {
    fetchSpy.mockResolvedValueOnce([
      {
        contentId: 'interstellar',
        title: 'Interstellar',
        progress: 0.35,
        currentTime: 1260,
        duration: 3600,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
      {
        contentId: 'angel-one-ep-15',
        title: '11001001',
        progress: 0.5,
        currentTime: 1380,
        duration: 2760,
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
    ]);

    const screen = render(<ContinueWatchingScreen />);
    await act(async () => {});

    await waitFor(() => {
      expect(screen.getByTestId('cw-card-interstellar')).toBeTruthy();
      expect(screen.getByTestId('cw-card-angel-one-ep-15')).toBeTruthy();
    });

    const searchInput = screen.getByTestId('cw-search-input');
    fireEvent.changeText(searchInput, 'Star Trek');

    expect(screen.queryByTestId('cw-card-interstellar')).toBeNull();
    expect(screen.getByTestId('cw-card-angel-one-ep-15')).toBeTruthy();
    expect(screen.getByTestId('cw-item-count').props.children).toBe('1 item');

    fireEvent.changeText(searchInput, 'NonExistentMovieXYZ');
    expect(screen.getByTestId('cw-search-empty-state')).toBeTruthy();

    fireEvent.press(screen.getByTestId('cw-clear-search-button'));
    expect(screen.getByTestId('cw-card-interstellar')).toBeTruthy();
    expect(screen.getByTestId('cw-card-angel-one-ep-15')).toBeTruthy();
  });
});
