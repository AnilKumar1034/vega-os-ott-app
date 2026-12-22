import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Image, Text, TouchableOpacity, View} from 'react-native';
import {
  SeekBar,
  SegmentColorsConfig,
  DisplayAboveThumbProps,
  InteractionEventPayload,
  PartialDisablingConfiguration,
} from '@amazon-devices/kepler-ui-components/dist/src/components/SeekBar';
import {BreakMarker} from '@amazon-devices/kepler-ui-components/dist/src/components/ProgressBar';
import {SEEKBAR_COLORS} from '../../constants/seekbarColors';
import {getSeekbarThumbnailSource} from '../../constants/thumbnails';
import {
  getExactVideoThumbnail,
  prefetchDynamicVideoThumbnails,
} from '../../constants/videoThumbnails';
import {colors} from '../../theme/colors';
import {circleStyle, styles} from './PlayerSeekBar.styles';
import {strings} from '../../constants/strings';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../utils/inputUtils';

export type {PartialDisablingConfiguration};

export type SeekbarType =
  | 'markers'
  | 'break-markers'
  | 'limits'
  | 'long-press'
  | 'fast-forward-rewind'
  | 'thumbnail-images'
  | 'thumbnails'
  | 'custom-disabling';

export interface PlayerSeekBarProps {
  type: SeekbarType;
  currentTime: number;
  duration: number;
  isPaused: boolean;
  isLive?: boolean;
  onSeek: (timeInSeconds: number) => void;
  onTogglePlayPause?: () => void;
  onTypeChange?: (newType: SeekbarType) => void;
  onInteraction?: () => void;
  onFastForwardPress?: () => void;
  onRewindPress?: () => void;
  onSkipIntroPress?: () => void;
  onStartFromBeginningPress?: () => void;
  onSkipIntro?: (newTime: number) => void;
  onStartFromBeginning?: () => void;
  skipIntroSeconds?: number;
  onNextEpisodePress?: () => void;
  hasNextEpisode?: boolean;
  testID?: string;
  enableThumbnails?: boolean;
  thumbnailImageSource?: ((thumbValue: number) => any) | any;
  thumbnailLabel?: ((thumbValue: number) => string) | string;
  videoUrl?: string;
  movie?: any;
  player?: any;
  partialDisablingConfiguration?: PartialDisablingConfiguration;
  onFocus?: () => void;
  onBlur?: () => void;
  disabledWhenNotFocused?: boolean;
  disabled?: boolean;
  onToggleDisabling?: (enabled: boolean) => void;
}

const ARROW_IMG = require('../../assets/arrow_up.png');
const FAST_FORWARD_IMG = require('../../assets/fast_forward.png');
const REWIND_IMG = require('../../assets/rewind.png');

/**
 * Display component showing acceleration feedback during D-pad long press.
 * Referenced from AmazonAppDev/vega-seekbar-sample (src/screens/LongPress.tsx).
 */
export const LongPressAboveThumb = ({
  mode,
  multiplier,
}: DisplayAboveThumbProps) => {
  const isFastMode = mode === 'fast_rewind' || mode === 'fast_forward';

  const calculateSpeedLabel = (multiplierValue: number) => {
    const speedMap: Record<number, string> = {
      1: '1x',
      2: '2x',
      4: '3x',
      6: '4x',
      8: '5x',
    };
    return speedMap[multiplierValue] || `${multiplierValue}x`;
  };

  const getLabelText = () => {
    if (multiplier === 1) {
      if (mode === 'rewind') {
        return '-10';
      }
      if (mode === 'forward') {
        return '+10';
      }
    }
    if (isFastMode) {
      return calculateSpeedLabel(multiplier);
    }
    return '';
  };

  const showRewindImage = isFastMode && mode === 'fast_rewind';
  const showForwardImage = isFastMode && mode === 'fast_forward';

  return (
    <View style={styles.aboveThumb} testID="above-thumb-long-press">
      {showRewindImage && (
        <Image
          source={REWIND_IMG}
          style={styles.fastForwardRewindImage}
          testID="long-press-rewind-img"
        />
      )}
      <Text
        style={styles.fastForwardRewindLabel}
        testID="long-press-speed-label">
        {getLabelText()}
      </Text>
      {showForwardImage && (
        <Image
          source={FAST_FORWARD_IMG}
          style={styles.fastForwardRewindImage}
          testID="long-press-forward-img"
        />
      )}
    </View>
  );
};

/**
 * Display component showing skip forward/backward feedback with speed indicators.
 * Referenced from AmazonAppDev/vega-seekbar-sample (src/screens/FastForwardRewind.tsx).
 */
export const FastForwardRewindAboveThumb = ({
  mode,
  multiplier,
}: DisplayAboveThumbProps) => {
  const isFastMode = mode === 'fast_rewind' || mode === 'fast_forward';

  const getLabelText = () => {
    if (multiplier === 1) {
      if (mode === 'rewind') {
        return '-10';
      }
      if (mode === 'forward') {
        return '+10';
      }
      if (isFastMode) {
        return '1x';
      }
    }
    if (isFastMode) {
      return `${multiplier}x`;
    }
    return '';
  };

  const showRewindImage = isFastMode && mode === 'fast_rewind';
  const showForwardImage = isFastMode && mode === 'fast_forward';

  return (
    <View style={styles.aboveThumb} testID="above-thumb-fast-forward-rewind">
      {showRewindImage && (
        <Image
          source={REWIND_IMG}
          style={styles.fastForwardRewindImage}
          testID="fast-forward-rewind-rew-img"
        />
      )}
      <Text
        style={styles.fastForwardRewindLabel}
        testID="fast-forward-rewind-speed-label">
        {getLabelText()}
      </Text>
      {showForwardImage && (
        <Image
          source={FAST_FORWARD_IMG}
          style={styles.fastForwardRewindImage}
          testID="fast-forward-rewind-ff-img"
        />
      )}
    </View>
  );
};

/**
 * Display component showing seeking feedback above the thumbnail preview.
 * Referenced from AmazonAppDev/vega-seekbar-sample (src/screens/Thumbnail.tsx).
 */
export const ThumbnailAboveThumb = ({
  mode,
  multiplier,
}: DisplayAboveThumbProps) => {
  const isFastMode = mode === 'fast_rewind' || mode === 'fast_forward';

  const getLabelText = () => {
    if (multiplier === 1) {
      if (mode === 'rewind') {
        return '-10';
      }
      if (mode === 'forward') {
        return '+10';
      }
      if (isFastMode) {
        return '1x';
      }
    }
    if (isFastMode) {
      return `${multiplier}x`;
    }
    return '';
  };

  const showRewindImage = isFastMode && mode === 'fast_rewind';
  const showForwardImage = isFastMode && mode === 'fast_forward';

  return (
    <View style={styles.aboveThumb} testID="above-thumb-thumbnail">
      {showRewindImage && (
        <Image
          source={REWIND_IMG}
          style={styles.fastForwardRewindImage}
          testID="thumbnail-rewind-img"
        />
      )}
      <Text
        style={styles.fastForwardRewindLabel}
        testID="thumbnail-speed-label">
        {getLabelText()}
      </Text>
      {showForwardImage && (
        <Image
          source={FAST_FORWARD_IMG}
          style={styles.fastForwardRewindImage}
          testID="thumbnail-forward-img"
        />
      )}
    </View>
  );
};

/**
 * Display component showing preview metadata below the thumbnail preview.
 * Referenced from AmazonAppDev/vega-seekbar-sample (src/screens/Thumbnail.tsx).
 */
export const ThumbnailBelowThumb = () => (
  <View style={styles.belowLabel} testID="below-thumb-thumbnail">
    <Text style={styles.belowLabelText} testID="thumbnail-below-label-text">
      {strings.playerControls.thumbnailPreview}
    </Text>
  </View>
);

const formatTime = (totalSeconds: number): string => {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '00:00';
  }
  const s = Math.floor(totalSeconds);
  const minutes = Math.floor(s / 60);
  const seconds = s % 60;
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    const m = minutes % 60;
    return `${hours}:${m < 10 ? '0' : ''}${m}:${
      seconds < 10 ? '0' : ''
    }${seconds}`;
  }
  return `${minutes < 10 ? '0' : ''}${minutes}:${
    seconds < 10 ? '0' : ''
  }${seconds}`;
};

const ThumbIcon = ({focused}: {focused: boolean}) => (
  <View style={focused ? styles.focusedThumb : styles.unfocusedThumb} />
);

const LiveThumbIcon = () => (
  <View style={styles.liveThumb} testID="player-live-thumb" />
);

const BelowMarker = (
  <View style={styles.belowMarker}>
    <Text style={styles.belowMarkerText}>{strings.playerControls.adMarker}</Text>
  </View>
);

const LimitMarkerBar = () => (
  <View style={styles.limitMarker} key="limit-bar" />
);
const LimitMarkerArrow = () => (
  <Image
    source={ARROW_IMG}
    resizeMode="contain"
    style={styles.savedDelayArrow}
    key="limit-arrow"
  />
);

export const PlayerSeekBar: React.FC<PlayerSeekBarProps> = ({
  type,
  currentTime,
  duration,
  isPaused,
  isLive = false,
  onSeek,
  onTogglePlayPause,
  onTypeChange,
  onInteraction,
  onFastForwardPress,
  onRewindPress,
  onSkipIntroPress,
  onStartFromBeginningPress,
  onSkipIntro,
  onStartFromBeginning,
  skipIntroSeconds,
  onNextEpisodePress,
  hasNextEpisode,
  testID = 'player-seekbar-container',
  enableThumbnails = true,
  thumbnailImageSource,
  thumbnailLabel,
  videoUrl,
  movie,
  player,
  partialDisablingConfiguration,
  onFocus,
  onBlur,
  disabledWhenNotFocused,
  disabled,
  onToggleDisabling,
}) => {
  const safeDuration = Math.max(
    10,
    Math.floor(Number.isFinite(duration) && duration > 0 ? duration : 300),
  );
  const safeCurrentTime = Math.min(
    safeDuration,
    Math.max(0, Math.floor(currentTime || 0)),
  );

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPosition, setScrubPosition] = useState<number>(safeCurrentTime);
  const currentScrubPositionRef = useRef<number>(safeCurrentTime);
  const [focusedButton, setFocusedButton] = useState<string | null>(null);
  const focusedButtonRef = useRef<string | null>(focusedButton);
  focusedButtonRef.current = focusedButton;

  // 1. Markers State: Dynamic arrow position indicator
  const [selectedProgress, setSelectedProgress] = useState<number>(
    safeCurrentTime + 0.001,
  );

  useEffect(() => {
    if (!isScrubbing) {
      setScrubPosition(safeCurrentTime);
      currentScrubPositionRef.current = safeCurrentTime;
    }
  }, [isScrubbing, safeCurrentTime]);

  const effectiveCurrentTime = isScrubbing ? scrubPosition : safeCurrentTime;

  // Generate tick markers across total value for "markers" type
  const tickStep = Math.max(2, Math.round(safeDuration / 32));
  const ticks = useMemo(() => {
    const list: any[] = [];
    for (let i = 0; i <= safeDuration; i += tickStep) {
      list.push({
        position: i,
        node: (
          <View style={[circleStyle(4), styles.tickStyle]} key={`tick-${i}`} />
        ),
      });
    }
    return list;
  }, [safeDuration, tickStep]);

  // 2. Break Markers & Segments State
  const initialBreakMarkers = useMemo<BreakMarker[]>(() => {
    return [
      {position: Math.round(safeDuration * 0.08), type: 'break'},
      {
        position: Math.round(safeDuration * 0.22),
        pointColor: SEEKBAR_COLORS.PRIMARY_BLUE,
      },
      {position: Math.round(safeDuration * 0.4), type: 'break'},
      {
        position: Math.round(safeDuration * 0.6),
        pointColor: SEEKBAR_COLORS.PRIMARY_BLUE,
      },
      {position: Math.round(safeDuration * 0.78), type: 'break'},
      {
        position: Math.round(safeDuration * 0.9),
        pointColor: SEEKBAR_COLORS.PRIMARY_BLUE,
      },
    ];
  }, [safeDuration]);

  const [breakMarkersList, setBreakMarkersList] =
    useState<BreakMarker[]>(initialBreakMarkers);

  // Sync initial markers when duration changes
  useEffect(() => {
    setBreakMarkersList(initialBreakMarkers);
  }, [initialBreakMarkers]);

  const handleOnRemoveMarker = useCallback(() => {
    onInteraction?.();
    setBreakMarkersList((prev) => (prev.length > 0 ? prev.slice(1) : []));
  }, [onInteraction]);

  const handleOnAddMarker = useCallback(() => {
    onInteraction?.();
    setBreakMarkersList((prev) => {
      if (prev.length >= initialBreakMarkers.length) {
        const newMarker: BreakMarker =
          prev.length % 2 === 0
            ? {
                position: Math.min(
                  safeDuration - 5,
                  Math.max(5, scrubPosition),
                ),
                type: 'break',
              }
            : {
                position: Math.min(
                  safeDuration - 5,
                  Math.max(5, scrubPosition),
                ),
                pointColor: SEEKBAR_COLORS.PRIMARY_BLUE,
              };
        return [...prev, newMarker].sort((a, b) => a.position - b.position);
      }
      const nextMissing = initialBreakMarkers.find(
        (im) => !prev.some((pm) => pm.position === im.position),
      );
      if (!nextMissing) {
        return prev;
      }
      return [...prev, nextMissing].sort((a, b) => a.position - b.position);
    });
  }, [initialBreakMarkers, onInteraction, safeDuration, scrubPosition]);

  const dynamicPointMarkers = useMemo(() => {
    let lastMarkerBeforeProgress: BreakMarker | null = null;
    for (let i = 0; i < breakMarkersList.length; i++) {
      if (breakMarkersList[i].position <= scrubPosition) {
        lastMarkerBeforeProgress = breakMarkersList[i];
      }
    }

    return breakMarkersList.map((marker) => {
      if (marker.type === 'break') {
        return {...marker};
      }
      return {
        node: marker === lastMarkerBeforeProgress ? BelowMarker : null,
        position: marker.position,
        pointColor:
          marker === lastMarkerBeforeProgress
            ? SEEKBAR_COLORS.PRIMARY_BLUE
            : SEEKBAR_COLORS.YELLOW,
      };
    });
  }, [breakMarkersList, scrubPosition]);

  const segmentColors: SegmentColorsConfig = useMemo(
    () => ({
      0: {
        progressedColor: SEEKBAR_COLORS.SEGMENT_YELLOW_2,
        seekColor: SEEKBAR_COLORS.SEGMENT_BLUE_3,
        baseColor: SEEKBAR_COLORS.SEGMENT_YELLOW_1,
      },
      1: {
        progressedColor: SEEKBAR_COLORS.SEGMENT_YELLOW_2,
        seekColor: SEEKBAR_COLORS.SEGMENT_BLUE_3,
        baseColor: SEEKBAR_COLORS.SEGMENT_YELLOW_1,
      },
      2: {
        progressedColor: SEEKBAR_COLORS.PRIMARY_BLUE,
        seekColor: SEEKBAR_COLORS.SEGMENT_BLUE_3,
        baseColor: SEEKBAR_COLORS.SEGMENT_BLUE_1,
      },
      3: {
        baseColor: SEEKBAR_COLORS.SEGMENT_YELLOW_1,
        progressedColor: SEEKBAR_COLORS.SEGMENT_YELLOW_2,
      },
      4: {
        progressedColor: SEEKBAR_COLORS.PRIMARY_BLUE,
      },
    }),
    [],
  );

  // 3. Seeking Limits Configuration
  const lowerSeekLimit = Math.max(5, Math.round(safeDuration * 0.15));
  const upperSeekLimit = Math.min(
    safeDuration - 5,
    Math.round(safeDuration * 0.85),
  );

  const limitMarkers = useMemo(
    () => [
      {position: lowerSeekLimit, node: LimitMarkerArrow},
      {position: Math.max(0, lowerSeekLimit - 1), node: LimitMarkerBar},
      {position: upperSeekLimit, node: LimitMarkerArrow},
      {position: Math.max(0, upperSeekLimit - 1), node: LimitMarkerBar},
    ],
    [lowerSeekLimit, upperSeekLimit],
  );

  // 4. Custom Disabling Configurations State & Logic (Referenced from vega-seekbar-sample CustomDisablingConfig.tsx)
  const seekBarRef = useRef<any>(null);
  const [isSeekbarFocused, setIsSeekbarFocused] = useState<boolean>(false);
  const [isDisablingEnabled, setIsDisablingEnabled] = useState<boolean>(
    disabled !== undefined ? !disabled : true,
  );
  const [disabledActions, setDisabledActions] = useState<{
    dpad: boolean;
    skip: boolean;
    playPause: boolean;
    select: boolean;
  }>({
    dpad: true,
    skip: false,
    playPause: true,
    select: true,
  });
  const [disablingPreset, setDisablingPreset] = useState<
    'focus-auto' | 'block-dpad' | 'block-play-pause' | 'block-skip' | 'all-enabled'
  >('focus-auto');

  useEffect(() => {
    if (disabled !== undefined) {
      setIsDisablingEnabled(!disabled);
    }
  }, [disabled]);

  const handleToggleMasterDisabling = useCallback(() => {
    onInteraction?.();
    setIsDisablingEnabled((prev) => {
      const next = !prev;
      onToggleDisabling?.(next);
      return next;
    });
  }, [onInteraction, onToggleDisabling]);

  const handleToggleAction = useCallback(
    (action: 'dpad' | 'skip' | 'playPause' | 'select') => {
      onInteraction?.();
      setDisablingPreset('focus-auto');
      setDisabledActions((prev) => ({
        ...prev,
        [action]: !prev[action],
      }));
    },
    [onInteraction],
  );

  const handleToggleFocus = useCallback(() => {
    onInteraction?.();
    setIsSeekbarFocused((prev) => !prev);
  }, [onInteraction]);

  const handleSeekbarFocus = useCallback(() => {
    setIsSeekbarFocused(true);
    onInteraction?.();
    onFocus?.();
  }, [onFocus, onInteraction]);

  const handleSeekbarBlur = useCallback(() => {
    setIsSeekbarFocused(false);
    onBlur?.();
  }, [onBlur]);

  const defaultFocusAutoConfig = useMemo<PartialDisablingConfiguration>(
    () => ({
      skipBackward: false,
      skipForward: false,
      select: !isSeekbarFocused,
      left: !isSeekbarFocused,
      right: !isSeekbarFocused,
      back: !isSeekbarFocused,
      playPause: !isSeekbarFocused,
    }),
    [isSeekbarFocused],
  );

  const effectiveCustomDisablingConfig = useMemo<PartialDisablingConfiguration>(() => {
    // If master toggle is OFF: all actions are enabled!
    if (!isDisablingEnabled) {
      return {
        left: false,
        right: false,
        skipBackward: false,
        skipForward: false,
        select: false,
        playPause: false,
        back: false,
      };
    }
    if (partialDisablingConfiguration) {
      return {
        ...defaultFocusAutoConfig,
        ...partialDisablingConfiguration,
      };
    }
    switch (disablingPreset) {
      case 'block-dpad':
        return {
          left: true,
          right: true,
          skipBackward: false,
          skipForward: false,
          select: false,
          playPause: false,
          back: false,
        };
      case 'block-play-pause':
        return {
          playPause: true,
          left: false,
          right: false,
          skipBackward: false,
          skipForward: false,
          select: false,
          back: false,
        };
      case 'block-skip':
        return {
          skipBackward: true,
          skipForward: true,
          left: false,
          right: false,
          select: false,
          playPause: false,
          back: false,
        };
      case 'all-enabled':
        return {
          left: false,
          right: false,
          skipBackward: false,
          skipForward: false,
          select: false,
          playPause: false,
          back: false,
        };
      case 'focus-auto':
      default:
        return {
          left: isSeekbarFocused ? false : disabledActions.dpad,
          right: isSeekbarFocused ? false : disabledActions.dpad,
          skipBackward: disabledActions.skip,
          skipForward: disabledActions.skip,
          playPause: isSeekbarFocused ? false : disabledActions.playPause,
          select: isSeekbarFocused ? false : disabledActions.select,
          back: isSeekbarFocused ? false : true,
        };
    }
  }, [
    isDisablingEnabled,
    partialDisablingConfiguration,
    disablingPreset,
    defaultFocusAutoConfig,
    isSeekbarFocused,
    disabledActions.dpad,
    disabledActions.skip,
    disabledActions.playPause,
    disabledActions.select,
  ]);

  // Common Seekbar callbacks
  const handleOnValueChange = useCallback(
    (val: number) => {
      if (isLive) {
        return;
      }
      onInteraction?.();
      currentScrubPositionRef.current = val;
      if (isScrubbing) {
        setScrubPosition(val);
      }
    },
    [isLive, isScrubbing, onInteraction],
  );

  const handleOnPress = useCallback(
    (val: number) => {
      if (isLive) {
        return;
      }
      onInteraction?.();
      setIsScrubbing(false);
      currentScrubPositionRef.current = val;
      setScrubPosition(val);
      setSelectedProgress(val + 0.001);
      onSeek(val);
    },
    [isLive, onInteraction, onSeek],
  );

  const handleOnPlayPause = useCallback(
    (val: number) => {
      onInteraction?.();
      if (onTogglePlayPause) {
        onTogglePlayPause();
      } else if (!isLive) {
        handleOnPress(val);
      }
    },
    [handleOnPress, isLive, onInteraction, onTogglePlayPause],
  );

  const handleOnSlidingStart = useCallback(() => {
    if (isLive) {
      return;
    }
    onInteraction?.();
    setIsScrubbing(true);
    if (videoUrl) {
      prefetchDynamicVideoThumbnails(
        videoUrl,
        currentScrubPositionRef.current,
        safeDuration,
        10,
        movie,
      );
    }
  }, [isLive, onInteraction, safeDuration, videoUrl]);

  const handleOnSlidingEnd = useCallback(() => {
    if (isLive) {
      return;
    }
    onInteraction?.();
    setIsScrubbing(false);
    const target = currentScrubPositionRef.current;
    setScrubPosition(target);
    onSeek(target);
  }, [isLive, onInteraction, onSeek]);

  const handleSeekInteractionChange = useCallback(
    (event: InteractionEventPayload) => {
      if (isLive) {
        return;
      }
      onInteraction?.();
      if (event?.direction != null) {
        setIsScrubbing(true);
      } else {
        setIsScrubbing(false);
        const target = currentScrubPositionRef.current;
        setScrubPosition(target);
        onSeek(target);
      }
    },
    [isLive, onInteraction, onSeek],
  );

  const handleFastForward = useCallback(() => {
    if (isLive) {
      return;
    }
    onInteraction?.();
    const current = currentScrubPositionRef.current;
    const newPos = Math.min(safeDuration, current + 10);
    currentScrubPositionRef.current = newPos;
    setScrubPosition(newPos);
    setIsScrubbing(false);
    onSeek(newPos);
    onFastForwardPress?.();
    if (type === 'custom-disabling') {
      try {
        seekBarRef.current?.requestTVFocus?.();
      } catch (e) {
        // ignore
      }
    }
  }, [isLive, onFastForwardPress, onInteraction, onSeek, safeDuration, type]);

  const handleRewind = useCallback(() => {
    if (isLive) {
      return;
    }
    onInteraction?.();
    const current = currentScrubPositionRef.current;
    const newPos = Math.max(0, current - 10);
    currentScrubPositionRef.current = newPos;
    setScrubPosition(newPos);
    setIsScrubbing(false);
    onSeek(newPos);
    onRewindPress?.();
    if (type === 'custom-disabling') {
      try {
        seekBarRef.current?.requestTVFocus?.();
      } catch (e) {
        // ignore
      }
    }
  }, [isLive, onInteraction, onRewindPress, onSeek, type]);

  const handleStartFromBeginning = useCallback(() => {
    if (isLive) {
      return;
    }
    onInteraction?.();
    const newPos = 0;
    currentScrubPositionRef.current = newPos;
    setScrubPosition(newPos);
    setSelectedProgress(0.001);
    setIsScrubbing(false);
    if (onStartFromBeginning) {
      onStartFromBeginning();
    } else {
      onSeek(newPos);
    }
    onStartFromBeginningPress?.();
  }, [
    isLive,
    onInteraction,
    onSeek,
    onStartFromBeginning,
    onStartFromBeginningPress,
  ]);

  const handleSkipIntro = useCallback(() => {
    if (isLive) {
      return;
    }
    onInteraction?.();
    const current = currentScrubPositionRef.current;
    const skipAmount = skipIntroSeconds ?? movie?.introDuration ?? 10;
    const newPos = Math.min(safeDuration, current + skipAmount);
    currentScrubPositionRef.current = newPos;
    setScrubPosition(newPos);
    setSelectedProgress(newPos + 0.001);
    setIsScrubbing(false);
    if (onSkipIntro) {
      onSkipIntro(newPos);
    } else {
      onSeek(newPos);
    }
    onSkipIntroPress?.();
  }, [
    isLive,
    movie?.introDuration,
    onInteraction,
    onSeek,
    onSkipIntro,
    onSkipIntroPress,
    safeDuration,
    skipIntroSeconds,
  ]);

  const stepValue = Math.max(1, Math.round(safeDuration / 60));

  const isThumbnailType = type === 'thumbnail-images' || type === 'thumbnails';

  const defaultThumbnailSource = useCallback(
    (thumbVal: number) =>
      getExactVideoThumbnail({
        thumbValue: thumbVal,
        duration: safeDuration,
        videoUrl,
        movie,
        player,
      }),
    [safeDuration, videoUrl, movie, player],
  );
  const effectiveThumbnailSource =
    thumbnailImageSource || defaultThumbnailSource;

  const defaultThumbnailLabel = useCallback(
    (thumbVal: number) => formatTime(thumbVal),
    [],
  );
  const effectiveThumbnailLabel = thumbnailLabel || defaultThumbnailLabel;

  const handleSelectFocusedButton = useCallback(() => {
    const btn = focusedButtonRef.current;
    if (!btn) {
      return false;
    }

    onInteraction?.();

    switch (btn) {
      case 'playPause':
        onTogglePlayPause?.();
        return true;
      case 'startFromBeginning':
        handleStartFromBeginning();
        return true;
      case 'skipIntro':
        handleSkipIntro();
        return true;
      case 'nextEpisode':
        onNextEpisodePress?.();
        return true;
      case 'removeMarker':
        handleOnRemoveMarker();
        return true;
      case 'addMarker':
        handleOnAddMarker();
        return true;
      case 'rewind':
      case 'disablingRewind':
        handleRewind();
        return true;
      case 'fastForward':
      case 'disablingFastForward':
        handleFastForward();
        return true;
      case 'master-toggle':
        handleToggleMasterDisabling();
        return true;
      case 'toggle-dpad':
        handleToggleAction('dpad');
        return true;
      case 'toggle-skip':
        handleToggleAction('skip');
        return true;
      case 'toggle-playpause':
        handleToggleAction('playPause');
        return true;
      case 'toggle-select':
        handleToggleAction('select');
        return true;
      case 'toggle-focus':
        handleToggleFocus();
        return true;
      case 'preset-auto':
        setDisablingPreset('focus-auto');
        return true;
      case 'preset-dpad':
        setDisablingPreset('block-dpad');
        return true;
      case 'preset-playpause':
        setDisablingPreset('block-play-pause');
        return true;
      case 'preset-skip':
        setDisablingPreset('block-skip');
        return true;
      case 'preset-all':
        setDisablingPreset('all-enabled');
        return true;
      case 'type-markers':
        onTypeChange?.('markers');
        return true;
      case 'type-break-markers':
        onTypeChange?.('break-markers');
        return true;
      case 'type-limits':
        onTypeChange?.('limits');
        return true;
      case 'type-long-press':
        onTypeChange?.('long-press');
        return true;
      case 'type-fast-forward-rewind':
        onTypeChange?.('fast-forward-rewind');
        return true;
      case 'type-thumbnail-images':
        onTypeChange?.('thumbnail-images');
        return true;
      case 'type-custom-disabling':
        onTypeChange?.('custom-disabling');
        return true;
      default:
        return false;
    }
  }, [
    handleFastForward,
    handleOnAddMarker,
    handleOnRemoveMarker,
    handleRewind,
    handleSkipIntro,
    handleStartFromBeginning,
    handleToggleAction,
    handleToggleFocus,
    handleToggleMasterDisabling,
    onInteraction,
    onNextEpisodePress,
    onTogglePlayPause,
    onTypeChange,
  ]);

  useTVEventHandler((evt: any) => {
    if (!evt) {
      return;
    }
    if (!isKeyDown(evt.eventKeyAction)) {
      return;
    }
    if (isSelectEvent(evt.eventType)) {
      handleSelectFocusedButton();
    }
  });

  return (
    <View style={styles.container} testID={testID}>
      {/* Top Controls Row: Play/Pause, Time, Type Switchers & Interactive Controls */}
      <View style={styles.topControlsRow}>
        <View style={styles.leftControls}>
          <TouchableOpacity
            style={[
              styles.playPauseButton,
              focusedButton === 'playPause' && styles.playPauseButtonFocused,
            ]}
            onFocus={() => {
              onInteraction?.();
              setFocusedButton('playPause');
            }}
            onBlur={() => setFocusedButton(null)}
            onPress={() => {
              onInteraction?.();
              onTogglePlayPause?.();
            }}
            accessibilityRole="button"
            accessibilityLabel={
              isPaused ? strings.actions.play : strings.actions.pause
            }
            testID="player-play-pause-toggle">
            <Text
              style={[
                styles.playPauseIconText,
                isPaused && styles.playIconOpticalOffset,
              ]}>
              {isPaused
                ? strings.playerControls.pauseAction
                : strings.playerControls.playAction}
            </Text>
          </TouchableOpacity>

          {isLive ? (
            <View style={styles.liveInfoContainer}>
              <View style={styles.liveBadge} testID="player-live-badge">
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText}>{strings.header.live}</Text>
              </View>
              <Text style={styles.liveTimeText} testID="player-time-display">
                {strings.liveTV.isLive}
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.timeText} testID="player-time-display">
                {formatTime(effectiveCurrentTime)} / {formatTime(safeDuration)}
              </Text>

              <View
                style={styles.quickPlaybackControls}
                testID="player-quick-playback-controls">
                <TouchableOpacity
                  style={[
                    styles.quickActionButton,
                    focusedButton === 'startFromBeginning' &&
                      styles.quickActionButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('startFromBeginning');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleStartFromBeginning}
                  accessibilityRole="button"
                  accessibilityLabel={strings.playerControls.startFromBeginning}
                  testID="player-start-from-beginning-button">
                  <Image
                    source={require('../../assets/seekbar_restart.png')}
                    style={styles.quickActionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.quickActionButtonText}>
                    {strings.playerControls.startFromBeginning}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.quickActionButton,
                    focusedButton === 'skipIntro' &&
                      styles.quickActionButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('skipIntro');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleSkipIntro}
                  accessibilityRole="button"
                  accessibilityLabel={strings.playerControls.skipIntro}
                  testID="player-skip-intro-button">
                  <Image
                    source={require('../../assets/seekbar_skip_intro.png')}
                    style={styles.quickActionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.quickActionButtonText}>
                    {strings.playerControls.skipIntro}
                  </Text>
                </TouchableOpacity>

                {hasNextEpisode && onNextEpisodePress && (
                  <TouchableOpacity
                    style={[
                      styles.quickActionButton,
                      focusedButton === 'nextEpisode' &&
                        styles.quickActionButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('nextEpisode');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={onNextEpisodePress}
                    accessibilityRole="button"
                    accessibilityLabel={strings.nextEpisode.nextEpisodeButton}
                    testID="player-next-episode-button">
                    <Image
                      source={require('../../assets/seekbar_next_episode.png')}
                      style={styles.quickActionIcon}
                      resizeMode="contain"
                    />
                    <Text style={styles.quickActionButtonText}>
                      {strings.nextEpisode.nextEpisodeButton}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[
                    styles.typePill,
                    type === 'fast-forward-rewind' && styles.typePillActive,
                    focusedButton === 'type-fast-forward-rewind' &&
                      styles.typePillFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('type-fast-forward-rewind');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={() => {
                    onInteraction?.();
                    onTypeChange?.('fast-forward-rewind');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    strings.accessibility.switchFastForwardRewind
                  }
                  testID="type-pill-fast-forward-rewind">
                  <Image
                    source={REWIND_IMG}
                    style={[
                      styles.typePillIcon,
                      (type === 'fast-forward-rewind' ||
                        focusedButton === 'type-fast-forward-rewind') &&
                        styles.typePillIconActive,
                    ]}
                    resizeMode="contain"
                  />
                  <Text
                    style={[
                      styles.typePillText,
                      type === 'fast-forward-rewind' &&
                        styles.typePillTextActive,
                    ]}>
                    FF / REW
                  </Text>
                  <Image
                    source={FAST_FORWARD_IMG}
                    style={[
                      styles.typePillIcon,
                      (type === 'fast-forward-rewind' ||
                        focusedButton === 'type-fast-forward-rewind') &&
                        styles.typePillIconActive,
                    ]}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        {isLive ? (
          <View style={styles.centerExtraControls}>
            <View style={styles.liveBroadcastTag} testID="player-live-tag">
              <Text style={styles.liveBroadcastText}>
                {strings.playerControls.liveStream}
              </Text>
            </View>
          </View>
        ) : (
          /* Dynamic Center Extra Controls based on active type */
          <View style={styles.centerExtraControls}>
            {/* {type === 'break-markers' && (
              <>
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    focusedButton === 'removeMarker' &&
                      styles.actionButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('removeMarker');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleOnRemoveMarker}
                  accessibilityRole="button"
                  accessibilityLabel={strings.accessibility.removeMarker}
                  testID="player-remove-marker-button">
                  <Text style={styles.actionButtonText}>
                    {strings.playerControls.removeMarker}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    focusedButton === 'addMarker' && styles.actionButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('addMarker');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleOnAddMarker}
                  accessibilityRole="button"
                  accessibilityLabel={strings.accessibility.addMarker}
                  testID="player-add-marker-button">
                  <Text style={styles.actionButtonText}>
                    {strings.playerControls.addMarker}
                  </Text>
                </TouchableOpacity>
              </>
            )} */}

            {type === 'limits' && (
              <View style={styles.limitsBadge} testID="player-limits-badge">
                <Text style={styles.limitsBadgeText}>
                  {strings.playerControls.limitsPrefix}:{' '}
                  {formatTime(lowerSeekLimit)} – {formatTime(upperSeekLimit)}
                </Text>
              </View>
            )}

            {type === 'long-press' && (
              <View
                style={styles.longPressBadge}
                testID="player-long-press-badge">
                <Text style={styles.longPressBadgeText}>
                  {strings.playerControls.longPressBadge}
                </Text>
              </View>
            )}

            {type === 'fast-forward-rewind' && (
              <View
                style={styles.skipControlsGroup}
                testID="player-skip-controls">
                <TouchableOpacity
                  style={[
                    styles.skipButton,
                    focusedButton === 'rewind' && styles.skipButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('rewind');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleRewind}
                  accessibilityRole="button"
                  accessibilityLabel={strings.accessibility.rewind10Seconds}
                  testID="player-rewind-button">
                  <Text style={styles.skipButtonText}>
                    {strings.playerControls.rewindButton}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.skipButton,
                    focusedButton === 'fastForward' && styles.skipButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('fastForward');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleFastForward}
                  accessibilityRole="button"
                  accessibilityLabel={
                    strings.accessibility.fastForward10Seconds
                  }
                  testID="player-fast-forward-button">
                  <Text style={styles.skipButtonText}>
                    {strings.playerControls.fastForwardButton}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {isThumbnailType && (
              <View
                style={styles.thumbnailBadge}
                testID="player-thumbnails-badge">
                <Text style={styles.thumbnailBadgeText}>
                  {strings.playerControls.thumbnailBadge}
                </Text>
              </View>
            )}

            {type === 'custom-disabling' && (
              <>
                <View
                  style={styles.customDisablingBadge}
                  testID="player-custom-disabling-badge">
                  <Text style={styles.customDisablingBadgeText}>
                    {!isDisablingEnabled
                      ? strings.playerControls.disablingOffAllActive
                      : isSeekbarFocused
                      ? strings.playerControls.focusedAllActive
                      : strings.playerControls.unfocusedDpadSelectDisabled}
                  </Text>
                </View>

                {/* Master Disabling Toggle (ON / OFF) */}
                <TouchableOpacity
                  style={[
                    styles.toggleButton,
                    isDisablingEnabled
                      ? styles.toggleButtonActive
                      : styles.toggleButtonInactive,
                    focusedButton === 'master-toggle' &&
                      styles.toggleButtonFocused,
                  ]}
                  onFocus={() => {
                    onInteraction?.();
                    setFocusedButton('master-toggle');
                  }}
                  onBlur={() => setFocusedButton(null)}
                  onPress={handleToggleMasterDisabling}
                  accessibilityRole="button"
                  accessibilityLabel={strings.accessibility.disablingStatus(
                    isDisablingEnabled,
                  )}
                  testID="custom-disabling-master-toggle">
                  <Text style={styles.toggleButtonText}>
                    {isDisablingEnabled
                      ? strings.playerControls.disablingOn
                      : strings.playerControls.disablingOff}
                  </Text>
                </TouchableOpacity>

                {/* Granular Action Disabling Toggles */}
                <View
                  style={styles.toggleGroup}
                  testID="custom-disabling-action-toggles">
                  <TouchableOpacity
                    style={[
                      styles.actionTogglePill,
                      disabledActions.dpad
                        ? styles.actionTogglePillDisabled
                        : styles.actionTogglePillEnabled,
                      focusedButton === 'toggle-dpad' &&
                        styles.actionTogglePillFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('toggle-dpad');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => handleToggleAction('dpad')}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.toggleDpadDisabling
                    }
                    testID="toggle-action-dpad">
                    <Text style={styles.actionToggleText}>
                      {disabledActions.dpad
                        ? strings.playerControls.dpadDisabled
                        : strings.playerControls.dpadEnabled}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionTogglePill,
                      disabledActions.skip
                        ? styles.actionTogglePillDisabled
                        : styles.actionTogglePillEnabled,
                      focusedButton === 'toggle-skip' &&
                        styles.actionTogglePillFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('toggle-skip');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => handleToggleAction('skip')}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.toggleSkipDisabling
                    }
                    testID="toggle-action-skip">
                    <Text style={styles.actionToggleText}>
                      {disabledActions.skip
                        ? strings.playerControls.skipDisabled
                        : strings.playerControls.skipEnabled}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionTogglePill,
                      disabledActions.playPause
                        ? styles.actionTogglePillDisabled
                        : styles.actionTogglePillEnabled,
                      focusedButton === 'toggle-playpause' &&
                        styles.actionTogglePillFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('toggle-playpause');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => handleToggleAction('playPause')}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.togglePlayPauseDisabling
                    }
                    testID="toggle-action-playpause">
                    <Text style={styles.actionToggleText}>
                      {disabledActions.playPause
                        ? strings.playerControls.playPauseDisabled
                        : strings.playerControls.playPauseEnabled}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionTogglePill,
                      disabledActions.select
                        ? styles.actionTogglePillDisabled
                        : styles.actionTogglePillEnabled,
                      focusedButton === 'toggle-select' &&
                        styles.actionTogglePillFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('toggle-select');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => handleToggleAction('select')}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.toggleSelectDisabling
                    }
                    testID="toggle-action-select">
                    <Text style={styles.actionToggleText}>
                      {disabledActions.select
                        ? strings.playerControls.selectDisabled
                        : strings.playerControls.selectEnabled}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionTogglePill,
                      isSeekbarFocused
                        ? styles.actionTogglePillFocusedState
                        : styles.actionTogglePillUnfocusedState,
                      focusedButton === 'toggle-focus' &&
                        styles.actionTogglePillFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('toggle-focus');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={handleToggleFocus}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.toggleSeekbarFocusSimulation
                    }
                    testID="toggle-focus-state">
                    <Text style={styles.actionToggleText}>
                      {isSeekbarFocused
                        ? strings.playerControls.focusSim
                        : strings.playerControls.unfocusedSim}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={styles.disablingPresetRow}
                  testID="player-disabling-presets-row">
                  <TouchableOpacity
                    style={[
                      styles.disablingPresetButton,
                      disablingPreset === 'focus-auto' &&
                        styles.disablingPresetButtonActive,
                      focusedButton === 'preset-auto' &&
                        styles.disablingPresetButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('preset-auto');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => {
                      onInteraction?.();
                      setDisablingPreset('focus-auto');
                      setDisabledActions({
                        dpad: true,
                        skip: false,
                        playPause: true,
                        select: true,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={strings.accessibility.presetAuto}
                    testID="disabling-preset-auto">
                    <Text
                      style={[
                        styles.disablingPresetButtonText,
                        disablingPreset === 'focus-auto' &&
                          styles.disablingPresetButtonTextActive,
                      ]}>
                      {strings.playerControls.presetAuto}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.disablingPresetButton,
                      disablingPreset === 'block-dpad' &&
                        styles.disablingPresetButtonActive,
                      focusedButton === 'preset-dpad' &&
                        styles.disablingPresetButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('preset-dpad');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => {
                      onInteraction?.();
                      setDisablingPreset('block-dpad');
                      setDisabledActions({
                        dpad: true,
                        skip: false,
                        playPause: false,
                        select: false,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={strings.accessibility.presetBlockDpad}
                    testID="disabling-preset-block-dpad">
                    <Text
                      style={[
                        styles.disablingPresetButtonText,
                        disablingPreset === 'block-dpad' &&
                          styles.disablingPresetButtonTextActive,
                      ]}>
                      {strings.playerControls.presetBlockDpad}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.disablingPresetButton,
                      disablingPreset === 'block-play-pause' &&
                        styles.disablingPresetButtonActive,
                      focusedButton === 'preset-playpause' &&
                        styles.disablingPresetButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('preset-playpause');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => {
                      onInteraction?.();
                      setDisablingPreset('block-play-pause');
                      setDisabledActions({
                        dpad: false,
                        skip: false,
                        playPause: true,
                        select: false,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.presetBlockPlayPause
                    }
                    testID="disabling-preset-block-playpause">
                    <Text
                      style={[
                        styles.disablingPresetButtonText,
                        disablingPreset === 'block-play-pause' &&
                          styles.disablingPresetButtonTextActive,
                      ]}>
                      {strings.playerControls.presetBlockPlayPause}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.disablingPresetButton,
                      disablingPreset === 'block-skip' &&
                        styles.disablingPresetButtonActive,
                      focusedButton === 'preset-skip' &&
                        styles.disablingPresetButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('preset-skip');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => {
                      onInteraction?.();
                      setDisablingPreset('block-skip');
                      setDisabledActions({
                        dpad: false,
                        skip: true,
                        playPause: false,
                        select: false,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={strings.accessibility.presetBlockSkip}
                    testID="disabling-preset-block-skip">
                    <Text
                      style={[
                        styles.disablingPresetButtonText,
                        disablingPreset === 'block-skip' &&
                          styles.disablingPresetButtonTextActive,
                      ]}>
                      {strings.playerControls.presetBlockSkip}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.disablingPresetButton,
                      disablingPreset === 'all-enabled' &&
                        styles.disablingPresetButtonActive,
                      focusedButton === 'preset-all' &&
                        styles.disablingPresetButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('preset-all');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={() => {
                      onInteraction?.();
                      setDisablingPreset('all-enabled');
                      setDisabledActions({
                        dpad: false,
                        skip: false,
                        playPause: false,
                        select: false,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={strings.accessibility.presetAllEnabled}
                    testID="disabling-preset-all">
                    <Text
                      style={[
                        styles.disablingPresetButtonText,
                        disablingPreset === 'all-enabled' &&
                          styles.disablingPresetButtonTextActive,
                      ]}>
                      {strings.playerControls.presetAllEnabled}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Direct skip controls (<< -10s | +10s >>) matching vega-seekbar-sample */}
                <View
                  style={styles.skipControlsGroup}
                  testID="custom-disabling-skip-controls">
                  <TouchableOpacity
                    style={[
                      styles.skipButton,
                      focusedButton === 'disablingRewind' &&
                        styles.skipButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('disablingRewind');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={handleRewind}
                    accessibilityRole="button"
                    accessibilityLabel={strings.accessibility.rewind10Seconds}
                    testID="custom-disabling-rewind-button">
                    <Text style={styles.skipButtonText}>
                      {strings.playerControls.rewindButton}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.skipButton,
                      focusedButton === 'disablingFastForward' &&
                        styles.skipButtonFocused,
                    ]}
                    onFocus={() => {
                      onInteraction?.();
                      setFocusedButton('disablingFastForward');
                    }}
                    onBlur={() => setFocusedButton(null)}
                    onPress={handleFastForward}
                    accessibilityRole="button"
                    accessibilityLabel={
                      strings.accessibility.fastForward10Seconds
                    }
                    testID="custom-disabling-fast-forward-button">
                    <Text style={styles.skipButtonText}>
                      {strings.playerControls.fastForwardButton}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* Type Selector Pills (hidden except FF / REW moved next to Next Episode) */}
            {/* <View style={styles.typeSelectorRow} testID="seekbar-type-selector">
              <Text style={styles.typeSelectorLabel}>
                {strings.playerControls.typeLabel}
              </Text>
              <TouchableOpacity
                style={[
                  styles.typePill,
                  type === 'markers' && styles.typePillActive,
                  focusedButton === 'type-markers' && styles.typePillFocused,
                ]}
                onFocus={() => {
                  onInteraction?.();
                  setFocusedButton('type-markers');
                }}
                onBlur={() => setFocusedButton(null)}
                onPress={() => {
                  onInteraction?.();
                  onTypeChange?.('markers');
                }}
                accessibilityRole="button"
                accessibilityLabel={strings.accessibility.switchMarkers}
                testID="type-pill-markers">
                <Image
                  source={require('../../assets/seekbar_markers.png')}
                  style={[
                    styles.typePillIcon,
                    (type === 'markers' || focusedButton === 'type-markers') &&
                      styles.typePillIconActive,
                  ]}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.typePillText,
                    type === 'markers' && styles.typePillTextActive,
                  ]}>
                  Markers
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typePill,
                  type === 'break-markers' && styles.typePillActive,
                  focusedButton === 'type-break-markers' &&
                    styles.typePillFocused,
                ]}
                onFocus={() => {
                  onInteraction?.();
                  setFocusedButton('type-break-markers');
                }}
                onBlur={() => setFocusedButton(null)}
                onPress={() => {
                  onInteraction?.();
                  onTypeChange?.('break-markers');
                }}
                accessibilityRole="button"
                accessibilityLabel={strings.accessibility.switchBreakMarkers}
                testID="type-pill-break-markers">
                <Image
                  source={require('../../assets/seekbar_breaks.png')}
                  style={[
                    styles.typePillIcon,
                    (type === 'break-markers' ||
                      focusedButton === 'type-break-markers') &&
                      styles.typePillIconActive,
                  ]}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.typePillText,
                    type === 'break-markers' && styles.typePillTextActive,
                  ]}>
                  Breaks & Segments
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typePill,
                  type === 'limits' && styles.typePillActive,
                  focusedButton === 'type-limits' && styles.typePillFocused,
                ]}
                onFocus={() => {
                  onInteraction?.();
                  setFocusedButton('type-limits');
                }}
                onBlur={() => setFocusedButton(null)}
                onPress={() => {
                  onInteraction?.();
                  onTypeChange?.('limits');
                }}
                accessibilityRole="button"
                accessibilityLabel={strings.accessibility.switchLimits}
                testID="type-pill-limits">
                <Image
                  source={require('../../assets/seekbar_limits.png')}
                  style={[
                    styles.typePillIcon,
                    (type === 'limits' || focusedButton === 'type-limits') &&
                      styles.typePillIconActive,
                  ]}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.typePillText,
                    type === 'limits' && styles.typePillTextActive,
                  ]}>
                  Limits
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typePill,
                  type === 'long-press' && styles.typePillActive,
                  focusedButton === 'type-long-press' && styles.typePillFocused,
                ]}
                onFocus={() => {
                  onInteraction?.();
                  setFocusedButton('type-long-press');
                }}
                onBlur={() => setFocusedButton(null)}
                onPress={() => {
                  onInteraction?.();
                  onTypeChange?.('long-press');
                }}
                accessibilityRole="button"
                accessibilityLabel={strings.accessibility.switchLongPress}
                testID="type-pill-long-press">
                <Image
                  source={require('../../assets/seekbar_long_press.png')}
                  style={[
                    styles.typePillIcon,
                    (type === 'long-press' ||
                      focusedButton === 'type-long-press') &&
                      styles.typePillIconActive,
                  ]}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.typePillText,
                    type === 'long-press' && styles.typePillTextActive,
                  ]}>
                  Long Press
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typePill,
                  isThumbnailType && styles.typePillActive,
                  focusedButton === 'type-thumbnail-images' &&
                    styles.typePillFocused,
                ]}
                onFocus={() => {
                  onInteraction?.();
                  setFocusedButton('type-thumbnail-images');
                }}
                onBlur={() => setFocusedButton(null)}
                onPress={() => {
                  onInteraction?.();
                  onTypeChange?.('thumbnail-images');
                }}
                accessibilityRole="button"
                accessibilityLabel={strings.accessibility.switchThumbnails}
                testID="type-pill-thumbnail-images">
                <Image
                  source={require('../../assets/seekbar_thumbnails.png')}
                  style={[
                    styles.typePillIcon,
                    (isThumbnailType ||
                      focusedButton === 'type-thumbnail-images') &&
                      styles.typePillIconActive,
                  ]}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.typePillText,
                    isThumbnailType && styles.typePillTextActive,
                  ]}>
                  Thumbnails
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typePill,
                  type === 'custom-disabling' && styles.typePillActive,
                  focusedButton === 'type-custom-disabling' &&
                    styles.typePillFocused,
                ]}
                onFocus={() => {
                  onInteraction?.();
                  setFocusedButton('type-custom-disabling');
                }}
                onBlur={() => setFocusedButton(null)}
                onPress={() => {
                  onInteraction?.();
                  onTypeChange?.('custom-disabling');
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  strings.accessibility.switchCustomDisabling
                }
                testID="type-pill-custom-disabling">
                <Image
                  source={require('../../assets/seekbar_disabling.png')}
                  style={[
                    styles.typePillIcon,
                    (type === 'custom-disabling' ||
                      focusedButton === 'type-custom-disabling') &&
                      styles.typePillIconActive,
                  ]}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.typePillText,
                    type === 'custom-disabling' && styles.typePillTextActive,
                  ]}>
                  Disabling
                </Text>
              </TouchableOpacity>
            </View> */}
          </View>
        )}
      </View>

      {/* Main Vega SeekBar implementation according to active type */}
      <View style={styles.seekbarWrapper} testID="vega-seekbar-wrapper">
        {isLive ? (
          <SeekBar
            currentValue={100}
            totalValue={100}
            step={1}
            barStyle={styles.liveBar}
            thumbIcon={LiveThumbIcon}
            onPress={handleOnPlayPause}
            onPlayPause={handleOnPlayPause}
            disabled={true}
            partialDisablingConfiguration={
              partialDisablingConfiguration ?? {
                skipBackward: true,
                skipForward: true,
                left: true,
                right: true,
                select: true,
              }
            }
            currentValueIndicatorColor={colors.heroAccent}
            disabledWhenNotFocused={false}
            disableThumbnail={true}
            trapFocus={false}
          />
        ) : (
          <>
            {type === 'markers' && (
              <SeekBar
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                barStyle={styles.markersBar}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                timeShiftIndicatorStyle={styles.seekbarTrackTimeshiftPart}
                currentValueIndicatorColor={'transparent'}
                disabledWhenNotFocused={false}
                disableThumbnail={isLive ? true : !enableThumbnails}
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                partialDisablingConfiguration={partialDisablingConfiguration}
                onFocus={onFocus}
                onBlur={onBlur}
                trapFocus={false}
                markers={[
                  {
                    position: selectedProgress,
                    node: (
                      <Image
                        source={ARROW_IMG}
                        resizeMode="contain"
                        style={styles.savedDelayArrow}
                        key="markers-arrow"
                      />
                    ),
                  },
                  ...ticks,
                ]}
              />
            )}

            {type === 'break-markers' && (
              <SeekBar
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                disabledWhenNotFocused={false}
                disableThumbnail={isLive ? true : !enableThumbnails}
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                partialDisablingConfiguration={partialDisablingConfiguration}
                onFocus={onFocus}
                onBlur={onBlur}
                trapFocus={false}
                markers={dynamicPointMarkers}
                currentValueIndicatorColor={(focused: boolean) =>
                  focused ? SEEKBAR_COLORS.PRIMARY_BLUE : SEEKBAR_COLORS.GREY
                }
                segmentColors={segmentColors}
                enableAnimations={true}
              />
            )}

            {type === 'limits' && (
              <SeekBar
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                disabledWhenNotFocused={false}
                disableThumbnail={isLive ? true : !enableThumbnails}
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                partialDisablingConfiguration={partialDisablingConfiguration}
                onFocus={onFocus}
                onBlur={onBlur}
                trapFocus={false}
                lowerSeekLimit={lowerSeekLimit}
                upperSeekLimit={upperSeekLimit}
                markers={limitMarkers}
                currentValueIndicatorColor={(focused: boolean) =>
                  focused ? SEEKBAR_COLORS.PRIMARY_BLUE : SEEKBAR_COLORS.WHITE
                }
              />
            )}

            {type === 'long-press' && (
              <SeekBar
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                disabledWhenNotFocused={false}
                disableThumbnail={isLive ? true : !enableThumbnails}
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                partialDisablingConfiguration={partialDisablingConfiguration}
                onFocus={onFocus}
                onBlur={onBlur}
                currentValueIndicatorColor={(focused: boolean) =>
                  focused ? SEEKBAR_COLORS.PRIMARY_BLUE : SEEKBAR_COLORS.WHITE
                }
                displayAboveThumb={LongPressAboveThumb}
                enableLongPressAcceleration={true}
                stepMultiplierFactor={2}
                stepMultiplierFactorInterval={1000}
                longPressIntervalDuration={200}
                longPressDelay={1000}
                maxStepValue={80}
                trapFocus={false}
                enableAnimations={true}
              />
            )}

            {type === 'fast-forward-rewind' && (
              <SeekBar
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                onFastForwardPress={handleFastForward}
                onRewindPress={handleRewind}
                disabledWhenNotFocused={false}
                disableThumbnail={isLive ? true : !enableThumbnails}
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                partialDisablingConfiguration={partialDisablingConfiguration}
                onFocus={onFocus}
                onBlur={onBlur}
                currentValueIndicatorColor={(focused: boolean) =>
                  focused ? SEEKBAR_COLORS.PRIMARY_BLUE : SEEKBAR_COLORS.WHITE
                }
                displayAboveThumb={FastForwardRewindAboveThumb}
                enableSkipForwardBackwardAcceleration={true}
                stepMultiplierFactor={1}
                stepMultiplierFactorInterval={1000}
                longPressIntervalDuration={200}
                longPressDelay={1000}
                maxStepValue={50}
                trapFocus={false}
                enableAnimations={true}
              />
            )}

            {isThumbnailType && (
              <SeekBar
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                disabledWhenNotFocused={false}
                disableThumbnail={isLive ? true : !enableThumbnails}
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                partialDisablingConfiguration={partialDisablingConfiguration}
                onFocus={onFocus}
                onBlur={onBlur}
                displayAboveThumb={ThumbnailAboveThumb}
                displayBelowThumb={ThumbnailBelowThumb}
                currentValueIndicatorColor={(focused: boolean) =>
                  focused ? SEEKBAR_COLORS.PRIMARY_BLUE : SEEKBAR_COLORS.WHITE
                }
                trapFocus={false}
                enableAnimations={true}
              />
            )}

            {type === 'custom-disabling' && (
              <SeekBar
                ref={seekBarRef}
                currentValue={effectiveCurrentTime}
                totalValue={safeDuration}
                step={stepValue}
                thumbIcon={ThumbIcon}
                onPress={handleOnPress}
                onPlayPause={handleOnPlayPause}
                onValueChange={handleOnValueChange}
                onSlidingStart={handleOnSlidingStart}
                onSlidingEnd={handleOnSlidingEnd}
                onSeekInteractionChange={handleSeekInteractionChange}
                onFastForwardPress={handleFastForward}
                onRewindPress={handleRewind}
                onFocus={handleSeekbarFocus}
                onBlur={handleSeekbarBlur}
                disabled={!isDisablingEnabled ? false : disabled}
                partialDisablingConfiguration={effectiveCustomDisablingConfig}
                disabledWhenNotFocused={disabledWhenNotFocused ?? false}
                disableThumbnail={
                  !isSeekbarFocused || (isLive ? true : !enableThumbnails)
                }
                thumbnailImageSource={effectiveThumbnailSource}
                thumbnailLabel={effectiveThumbnailLabel}
                displayAboveThumb={
                  isSeekbarFocused ? FastForwardRewindAboveThumb : null
                }
                currentValueIndicatorColor={(focused: boolean) =>
                  focused || isSeekbarFocused
                    ? SEEKBAR_COLORS.PRIMARY_BLUE
                    : SEEKBAR_COLORS.WHITE
                }
                enableSkipForwardBackwardAcceleration={true}
                enableLongPressAcceleration={true}
                stepMultiplierFactor={1}
                stepMultiplierFactorInterval={1000}
                longPressIntervalDuration={200}
                longPressDelay={1000}
                maxStepValue={50}
                trapFocus={false}
                enableAnimations={true}
                animationDuration={200}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
};

export default PlayerSeekBar;
