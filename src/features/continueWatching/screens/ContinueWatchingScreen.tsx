import React, {useCallback, useEffect, useRef, useState} from 'react';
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
  const {items, status, isLoading, error, refresh} = useContinueWatching();

  const [isMenuExpanded, setIsMenuExpanded] = useState(false);
  const [lastFocusedIndex, setLastFocusedIndex] = useState(0);
  const [isBackFocused, setIsBackFocused] = useState(false);
  const [isRetryFocused, setIsRetryFocused] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [focusRestoreVersion, setFocusRestoreVersion] = useState(0);

  const hasTrackedOpenRef = useRef(false);
  const lastEmptyTrackedProfileRef = useRef<string | null>(null);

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

  // Clear transient resume error when switching profiles
  useEffect(() => {
    setResumeError(null);
    setLastFocusedIndex(0);
  }, [activeProfile?.id]);

  // Refresh progress & restore focus when returning from VideoPlayer
  const isFirstFocusRef = useRef(true);
  useSafeFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false;
        return;
      }
      setFocusRestoreVersion((v) => v + 1);
      refresh().catch(() => {});
    }, [refresh]),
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
        navigation.navigate(Routes.VideoPlayer, validation.routeParams);
      } catch (navErr: any) {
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
    setIsBackFocused(false);
  }, []);

  const handleMenuBlur = useCallback(() => {
    setIsMenuExpanded(false);
  }, []);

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
                onPress={() => {
                  refresh().catch(() => {});
                }}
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
          hasTVPreferredFocus={!isMenuExpanded && !isBackFocused}
        />
      );
    }

    return (
      <ContinueWatchingList
        key={`cw-list-${focusRestoreVersion}`}
        items={items}
        focusedIndex={lastFocusedIndex}
        shouldRestoreFocus={!isMenuExpanded && !isBackFocused}
        onSelectItem={handleSelectItem}
        onFocusItem={(idx) => {
          setLastFocusedIndex(idx);
          setIsMenuExpanded(false);
          setIsBackFocused(false);
        }}
        onMenuEscapeLeft={(idx) => {
          setLastFocusedIndex(idx);
          setIsMenuExpanded(true);
        }}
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
              <TouchableOpacity
                style={[
                  styles.backButton,
                  isBackFocused && styles.backButtonFocused,
                ]}
                onFocus={() => {
                  setIsMenuExpanded(false);
                  setIsBackFocused(true);
                }}
                onBlur={() => setIsBackFocused(false)}
                onPress={handleBack}
                focusable={true}
                activeOpacity={1}
                accessibilityRole="button"
                accessibilityLabel="Back"
                testID="cw-back-button">
                <Text
                  style={[
                    styles.backButtonText,
                    isBackFocused && styles.backButtonTextFocused,
                  ]}>
                  ‹ Back
                </Text>
              </TouchableOpacity>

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
                    {`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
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
