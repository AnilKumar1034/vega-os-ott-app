import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Image,
  ImageBackground,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {
  TVFocusGuideView,
  useTVEventHandler,
} from '@amazon-devices/react-native-kepler';
import {AnalyticsEvent, analyticsService} from '../../../analytics';
import {CommonSearch} from '../../../components/molecules/CommonSearch';
import {SideMenu} from '../../../components/molecules/SideMenu';
import {AppDetails} from '../../../constants/appDetails';
import {Routes} from '../../../constants/routes';
import {strings} from '../../../constants/strings';
import {useAuth} from '../../../context/authContext';
import {useProfile} from '../../../profiles/hooks/useProfile';
import {isBackEvent, isKeyDown} from '../../../utils/inputUtils';
import {ContinueWatchingEmptyState} from '../components/ContinueWatchingEmptyState';
import {ContinueWatchingList} from '../components/ContinueWatchingList';
import {ContinueWatchingSkeleton} from '../components/ContinueWatchingSkeleton';
import {useContinueWatching} from '../hooks/useContinueWatching';
import {validateAndPrepareResume} from '../services/continueWatchingService';
import {styles} from '../styles/continueWatching.styles';
import {ContinueWatchingItem} from '../types/continueWatching.types';

const useSafeNavigation = () => {
  try {
    return useNavigation<any>();
  } catch {
    return {
      navigate: () => {},
      goBack: () => {},
      canGoBack: () => false,
    } as any;
  }
};

const useSafeFocusEffect = (effect: () => void | (() => void)) => {
  try {
    useFocusEffect(effect);
  } catch {
    // Fallback when rendered in unit tests without NavigationContainer
  }
};

export const ContinueWatchingScreen = () => {
  const navigation = useSafeNavigation();
  const contentGuideRef = useRef<any>(null);
  const {userProfile} = useAuth();
  const {activeProfile} = useProfile();
  const {items, status, isLoading, error, refresh, refreshItem} =
    useContinueWatching();

  const [isMenuExpanded, setIsMenuExpanded] = useState(false);
  const [lastFocusedIndex, setLastFocusedIndex] = useState(0);
  const [isRetryFocused, setIsRetryFocused] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isClearSearchFocused, setIsClearSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [focusRestoreVersion, setFocusRestoreVersion] = useState(0);

  const hasTrackedOpenRef = useRef(false);
  const lastEmptyTrackedProfileRef = useRef<string | null>(null);
  const lastSelectedItemRef = useRef<{
    contentId: string;
    contentType: 'movie' | 'episode';
  } | null>(null);

  // Track screen opened once
  useEffect(() => {
    if (hasTrackedOpenRef.current) {
      return;
    }
    hasTrackedOpenRef.current = true;
    analyticsService
      .track(AnalyticsEvent.CONTINUE_WATCHING_SCREEN_OPENED, {
        source_screen: 'ContinueWatching',
        profile_id: activeProfile?.id,
        profile_type: activeProfile?.isKids ? 'kids' : 'adult',
      })
      .catch(() => {});
  }, [activeProfile?.id, activeProfile?.isKids]);

  // Track empty state viewed when loaded empty for the current profile
  useEffect(() => {
    if (status === 'empty' && activeProfile?.id) {
      if (lastEmptyTrackedProfileRef.current !== activeProfile.id) {
        lastEmptyTrackedProfileRef.current = activeProfile.id;
        analyticsService
          .track(AnalyticsEvent.CONTINUE_WATCHING_EMPTY_STATE_VIEWED, {
            source_screen: 'ContinueWatching',
            profile_id: activeProfile.id,
            profile_type: activeProfile.isKids ? 'kids' : 'adult',
          })
          .catch(() => {});
      }
    } else if (status === 'success') {
      lastEmptyTrackedProfileRef.current = null;
    }
  }, [activeProfile?.id, activeProfile?.isKids, status]);

  // Clear transient resume error and selection tracking when switching profiles
  useEffect(() => {
    setResumeError(null);
    setSearchQuery('');
    setIsSearchFocused(false);
    setLastFocusedIndex(0);
    lastSelectedItemRef.current = null;
  }, [activeProfile?.id]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return items;
    }
    return items.filter((item) => {
      const epCode =
        item.contentType === 'episode' &&
        (item.seasonNumber !== undefined || item.episodeNumber !== undefined)
          ? `s${item.seasonNumber || 1}:e${item.episodeNumber || 1} s${
              item.seasonNumber || 1
            } e${item.episodeNumber || 1}`
          : '';
      return (
        item.title.toLowerCase().includes(query) ||
        (item.seriesTitle && item.seriesTitle.toLowerCase().includes(query)) ||
        (item.genre && item.genre.toLowerCase().includes(query)) ||
        epCode.includes(query)
      );
    });
  }, [items, searchQuery]);

  // Reconcile progress & restore focus when returning from VideoPlayer
  const isFirstFocusRef = useRef(true);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const refreshItemRef = useRef(refreshItem);
  refreshItemRef.current = refreshItem;
  const activeProfileIdRef = useRef(activeProfile?.id);
  activeProfileIdRef.current = activeProfile?.id;

  useSafeFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false;
        return;
      }

      const selected = lastSelectedItemRef.current;
      lastSelectedItemRef.current = null;

      if (selected) {
        refreshItemRef
          .current(selected.contentId)
          .then(({found, items: reconciled}) => {
            if (found) {
              const newIdx = reconciled.findIndex(
                (i) => i.contentId === selected.contentId,
              );
              if (newIdx >= 0) {
                setLastFocusedIndex(newIdx);
              }
              analyticsService
                .track(AnalyticsEvent.CONTINUE_WATCHING_PROGRESS_REFRESHED, {
                  content_id: selected.contentId,
                  content_type: selected.contentType,
                  source_screen: 'ContinueWatching',
                  profile_id: activeProfileIdRef.current,
                })
                .catch(() => {});
            } else {
              setLastFocusedIndex((prev) =>
                Math.min(prev, Math.max(0, reconciled.length - 1)),
              );
              analyticsService
                .track(AnalyticsEvent.CONTINUE_WATCHING_ITEM_BECAME_INELIGIBLE, {
                  content_id: selected.contentId,
                  content_type: selected.contentType,
                  source_screen: 'ContinueWatching',
                  profile_id: activeProfileIdRef.current,
                })
                .catch(() => {});
              // If an episode completed, refresh list in case autoplay started the next episode
              if (selected.contentType === 'episode') {
                refreshRef.current().catch(() => {});
              }
            }
            setFocusRestoreVersion((v) => v + 1);
          })
          .catch(() => {
            setFocusRestoreVersion((v) => v + 1);
          });
      } else {
        setFocusRestoreVersion((v) => v + 1);
        refreshRef.current().catch(() => {});
      }
    }, []),
  );

  const handleBack = useCallback(() => {
    if (typeof navigation.canGoBack === 'function' && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(Routes.Home);
    }
  }, [navigation]);

  useTVEventHandler((evt) => {
    if (!evt || !isKeyDown(evt.eventKeyAction)) {
      return;
    }
    if (isBackEvent(evt.eventType)) {
      if (isMenuExpanded) {
        setIsMenuExpanded(false);
        return;
      }
      handleBack();
    }
  });

  const handleSelectItem = useCallback(
    (item: ContinueWatchingItem, index: number) => {
      setLastFocusedIndex(index);
      setResumeError(null);

      const validation = validateAndPrepareResume(item, {
        userProfile,
        activeProfile,
      });

      if (!validation.allowed || !validation.routeParams) {
        const message =
          validation.message ||
          'Unable to resume playback for this content right now.';
        setResumeError(message);

        analyticsService
          .track(AnalyticsEvent.CONTINUE_WATCHING_RESUME_FAILED, {
            content_id: item.contentId,
            content_type: item.contentType,
            failure_reason: validation.reason || 'unknown',
            source_screen: 'ContinueWatching',
            profile_id: activeProfile?.id,
            profile_type: activeProfile?.isKids ? 'kids' : 'adult',
          })
          .catch(() => {});
        return;
      }

      analyticsService
        .trackContinueWatchingSelected({
          content_id: item.contentId,
          contentId: item.contentId,
          content_type: item.contentType,
          contentType: item.contentType,
          content_title: item.title,
          contentTitle: item.title,
          saved_position_seconds: Math.floor(item.currentTime),
          savedPositionSeconds: Math.floor(item.currentTime),
          source_screen: 'ContinueWatching',
          sourceScreen: 'ContinueWatching',
          source_component: 'continue_watching_screen',
          sourceComponent: 'continue_watching_screen',
          selection_source: 'continue_watching',
          selectionSource: 'continue_watching',
        })
        .catch(() => {});

      try {
        lastSelectedItemRef.current = {
          contentId: item.contentId,
          contentType: item.contentType,
        };
        navigation.navigate(Routes.VideoPlayer, validation.routeParams);
      } catch (navErr: any) {
        lastSelectedItemRef.current = null;
        const fallbackMsg =
          navErr?.message || 'Unable to launch playback right now.';
        setResumeError(fallbackMsg);
        analyticsService
          .track(AnalyticsEvent.CONTINUE_WATCHING_RESUME_FAILED, {
            content_id: item.contentId,
            content_type: item.contentType,
            failure_reason: 'navigation_failed',
            source_screen: 'ContinueWatching',
            profile_id: activeProfile?.id,
            profile_type: activeProfile?.isKids ? 'kids' : 'adult',
          })
          .catch(() => {});
      }
    },
    [activeProfile, navigation, userProfile],
  );

  const handleBrowseContent = useCallback(() => {
    navigation.navigate(Routes.Movies);
  }, [navigation]);

  const handleMenuFocus = useCallback(() => {
    setIsMenuExpanded(true);
  }, []);

  const handleMenuBlur = useCallback(() => {
    setIsMenuExpanded(false);
  }, []);

  const handleFocusItem = useCallback((idx: number) => {
    setLastFocusedIndex(idx);
    setIsMenuExpanded(false);
  }, []);

  const handleMenuEscapeLeft = useCallback((idx: number) => {
    setLastFocusedIndex(idx);
    setIsMenuExpanded(true);
  }, []);

  const handleRetry = useCallback(() => {
    analyticsService
      .track(AnalyticsEvent.CONTINUE_WATCHING_RETRY, {
        source_screen: 'ContinueWatching',
        profile_id: activeProfile?.id,
        profile_type: activeProfile?.isKids ? 'kids' : 'adult',
      })
      .catch(() => {});
    refresh().catch(() => {});
  }, [activeProfile?.id, activeProfile?.isKids, refresh]);

  const renderBody = () => {
    if (isLoading) {
      return <ContinueWatchingSkeleton />;
    }

    if (error) {
      return (
        <View style={styles.centerContainer} testID="cw-error-state">
          <View style={styles.stateCard}>
            <View style={styles.stateIconBadge}>
              <Text style={styles.stateIconText}>!</Text>
            </View>
            <Text style={styles.stateTitle}>
              Unable to Load Continue Watching
            </Text>
            <Text style={styles.stateSubtitle}>{error}</Text>
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  isRetryFocused && styles.primaryButtonFocused,
                ]}
                onFocus={() => {
                  setIsMenuExpanded(false);
                  setIsRetryFocused(true);
                }}
                onBlur={() => setIsRetryFocused(false)}
                onPress={handleRetry}
                focusable={true}
                hasTVPreferredFocus={!isMenuExpanded}
                activeOpacity={1}
                accessibilityRole="button"
                accessibilityLabel="Retry"
                testID="cw-retry-button">
                <Text
                  style={[
                    styles.primaryButtonText,
                    isRetryFocused && styles.primaryButtonTextFocused,
                  ]}>
                  Retry
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }

    if (items.length === 0) {
      return (
        <ContinueWatchingEmptyState
          onBrowseContent={handleBrowseContent}
          onFocus={() => setIsMenuExpanded(false)}
          hasTVPreferredFocus={!isMenuExpanded && !isSearchFocused}
        />
      );
    }

    if (filteredItems.length === 0 && searchQuery.trim().length > 0) {
      return (
        <View style={styles.centerContainer} testID="cw-search-empty-state">
          <View style={styles.stateCard}>
            <View style={styles.stateIconBadge}>
              <Text style={styles.stateIconText}>⌕</Text>
            </View>
            <Text style={styles.stateTitle}>No Matching Titles</Text>
            <Text style={styles.stateSubtitle}>
              {`No Continue Watching items match "${searchQuery.trim()}".`}
            </Text>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                isClearSearchFocused && styles.primaryButtonFocused,
              ]}
              onFocus={() => {
                setIsMenuExpanded(false);
                setIsClearSearchFocused(true);
              }}
              onBlur={() => setIsClearSearchFocused(false)}
              onPress={() => {
                setSearchQuery('');
                setLastFocusedIndex(0);
              }}
              focusable={true}
              hasTVPreferredFocus={!isMenuExpanded && !isSearchFocused}
              activeOpacity={1}
              accessibilityRole="button"
              accessibilityLabel="Clear Search"
              testID="cw-clear-search-button">
              <Text
                style={[
                  styles.primaryButtonText,
                  isClearSearchFocused && styles.primaryButtonTextFocused,
                ]}>
                Clear Search
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <ContinueWatchingList
        items={filteredItems}
        focusedIndex={lastFocusedIndex}
        shouldRestoreFocus={!isMenuExpanded && !isSearchFocused}
        restoreFocusVersion={focusRestoreVersion}
        onSelectItem={handleSelectItem}
        onFocusItem={handleFocusItem}
        onMenuEscapeLeft={handleMenuEscapeLeft}
      />
    );
  };

  const profileInitials = activeProfile?.name
    ? activeProfile.name
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'P';

  return (
    <ImageBackground
      source={require('../../../assets/background.png')}
      style={styles.background}
      testID="continue-watching-screen">
      <View style={styles.ambientGlowTop} pointerEvents="none" />
      <SideMenu
        activeRoute={Routes.ContinueWatching}
        isExpanded={isMenuExpanded}
        onMenuFocus={handleMenuFocus}
        onMenuBlur={handleMenuBlur}
        preferActiveFocus={isMenuExpanded}
        destinations={
          contentGuideRef.current ? [contentGuideRef.current] : undefined
        }
      />
      <View style={styles.content}>
        <TVFocusGuideView
          ref={contentGuideRef}
          style={styles.contentGuide}
          autoFocus>
          <View style={styles.topBrandBar}>
            <View style={styles.brandLeft}>
              <Image
                source={require('../../../assets/vega.png')}
                style={styles.brandLogo}
                resizeMode="contain"
              />
              <Text style={styles.brandTitle}>{AppDetails.name}</Text>
              <View style={styles.brandDivider} />
              <Text style={styles.brandTag}>RESUME</Text>
            </View>

            <View style={styles.brandRight}>
              <View style={styles.searchWrapper}>
                <CommonSearch
                  value={searchQuery}
                  onChangeText={(text) => {
                    setSearchQuery(text);
                    setLastFocusedIndex(0);
                  }}
                  placeholder="Search continue watching"
                  onFocus={() => {
                    setIsMenuExpanded(false);
                    setIsSearchFocused(true);
                  }}
                  onBlur={() => setIsSearchFocused(false)}
                  onFocusEscapeDown={() => {
                    setIsSearchFocused(false);
                    setFocusRestoreVersion((v) => v + 1);
                  }}
                  testID="cw-search-input"
                />
              </View>

              {activeProfile?.name ? (
                <View style={styles.profileBadge} testID="cw-profile-badge">
                  <View style={styles.profileAvatarCircle}>
                    <Text style={styles.profileAvatarInitials}>
                      {profileInitials}
                    </Text>
                  </View>
                  <Text style={styles.profileName}>{activeProfile.name}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.headerPlayBadge}>
                <Text style={styles.headerPlayIcon}>▶</Text>
              </View>

              <View style={styles.titleGroup}>
                <Text style={styles.title} testID="cw-screen-title">
                  {strings.hero.continueWatching}
                </Text>
                <Text style={styles.subtitle}>
                  Pick up where you left off
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              {status === 'success' && items.length > 0 ? (
                <View style={styles.countPill}>
                  <Text style={styles.countBadge} testID="cw-item-count">
                    {`${filteredItems.length} ${
                      filteredItems.length === 1 ? 'item' : 'items'
                    }`}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {resumeError ? (
            <View style={styles.errorBanner} testID="cw-resume-error-banner">
              <Text style={styles.errorBannerText}>{resumeError}</Text>
            </View>
          ) : null}

          {renderBody()}
        </TVFocusGuideView>
      </View>
    </ImageBackground>
  );
};
