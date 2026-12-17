import React, {useRef, useState} from 'react';
import {Image, Text, TouchableOpacity, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../../utils/inputUtils';
import {styles} from '../styles/continueWatching.styles';
import {ContinueWatchingItem} from '../types/continueWatching.types';
import {
  formatRemainingDuration,
  formatResumePosition,
} from '../utils/continueWatchingMapper';
import {ContinueWatchingProgress} from './ContinueWatchingProgress';

export interface ContinueWatchingCardProps {
  item: ContinueWatchingItem;
  index: number;
  hasTVPreferredFocus?: boolean;
  onSelect: (item: ContinueWatchingItem, index: number) => void;
  onFocus?: (index: number) => void;
  onMenuEscapeLeft?: () => void;
  testID?: string;
}

export const ContinueWatchingCard = ({
  item,
  index,
  hasTVPreferredFocus = false,
  onSelect,
  onFocus,
  onMenuEscapeLeft,
  testID,
}: ContinueWatchingCardProps) => {
  const [isFocused, setIsFocused] = useState(false);
  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const isSelectingRef = useRef(false);

  const triggerSelect = () => {
    if (isSelectingRef.current) {
      return;
    }
    isSelectingRef.current = true;
    onSelect(item, index);
    setTimeout(() => {
      isSelectingRef.current = false;
    }, 300);
  };

  useTVEventHandler((evt) => {
    if (!isFocusedRef.current || !evt) {
      return;
    }
    if (!isKeyDown(evt.eventKeyAction)) {
      return;
    }
    const type = evt.eventType?.toLowerCase();
    if (isSelectEvent(type) || type === 'play' || type === 'playpause') {
      triggerSelect();
    } else if (type === 'left' && onMenuEscapeLeft) {
      setIsFocused(false);
      onMenuEscapeLeft();
    }
  });

  const compactEpisodeLabel =
    item.contentType === 'episode' &&
    (item.seasonNumber !== undefined || item.episodeNumber !== undefined)
      ? `S${item.seasonNumber || 1}:E${item.episodeNumber || 1}`
      : undefined;

  const resumePosition = formatResumePosition(item.currentTime);
  const remainingLabel = formatRemainingDuration(item.currentTime, item.duration);
  const clampedPercent = Math.min(
    99,
    Math.max(1, item.progressPercent || Math.round(item.progress * 100)),
  );

  const topLeftBadge = compactEpisodeLabel || item.badge || 'MOVIE';

  return (
    <TouchableOpacity
      style={[styles.card, isFocused && styles.cardFocused]}
      onFocus={() => {
        setIsFocused(true);
        onFocus?.(index);
      }}
      onBlur={() => setIsFocused(false)}
      onPress={triggerSelect}
      focusable={true}
      hasTVPreferredFocus={hasTVPreferredFocus}
      activeOpacity={1}
      accessibilityRole="button"
      accessibilityLabel={
        item.seriesTitle
          ? `${item.seriesTitle}, ${compactEpisodeLabel || ''} ${item.title}`
          : item.title
      }
      testID={testID || `cw-card-${item.contentId}`}>
      <View style={styles.cardImageContainer}>
        <Image
          source={item.image}
          style={styles.cardImage}
          resizeMode="cover"
        />
        <View style={styles.cardImageBottomScrim} />

        <View style={styles.cardTopBadges}>
          <View style={styles.frostedBadge}>
            <Text style={styles.frostedBadgeText}>{topLeftBadge}</Text>
          </View>
          {remainingLabel ? (
            <View style={styles.remainingChip}>
              <Text
                style={styles.remainingChipText}
                testID={`cw-remaining-${item.contentId}`}>
                {remainingLabel}
              </Text>
            </View>
          ) : null}
        </View>

        {isFocused ? (
          <View style={styles.focusPlayOverlay}>
            <Text style={styles.focusPlayOverlayIcon}>▶</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.cardFooterTop}>
          <View style={styles.cardMetaColumn}>
            {item.contentType === 'episode' && item.seriesTitle ? (
              <Text
                style={styles.cardSeriesEyebrow}
                numberOfLines={1}
                testID={`cw-series-${item.contentId}`}>
                {item.seriesTitle}
              </Text>
            ) : null}

            <Text
              style={styles.cardTitle}
              numberOfLines={1}
              testID={`cw-title-${item.contentId}`}>
              {item.title}
            </Text>

            <View style={styles.cardMetaRow}>
              {compactEpisodeLabel ? (
                <Text
                  style={styles.cardMetaText}
                  testID={`cw-ep-${item.contentId}`}>
                  {compactEpisodeLabel}
                </Text>
              ) : null}
              {compactEpisodeLabel ? (
                <Text style={styles.cardMetaText}>{' • '}</Text>
              ) : null}
              <Text
                style={styles.cardMetaText}
                testID={`cw-progress-${item.contentId}-percent`}>
                {`${clampedPercent}%`}
              </Text>
              <Text style={styles.cardMetaText}>{' watched'}</Text>
              {resumePosition ? (
                <Text
                  style={styles.cardMetaText}
                  testID={`cw-resume-pos-${item.contentId}`}>
                  {` • Resume from ${resumePosition}`}
                </Text>
              ) : null}
            </View>
          </View>

          <View
            style={[
              styles.resumePill,
              isFocused && styles.resumePillFocused,
            ]}
            testID={`cw-resume-pill-${item.contentId}`}>
            <Text style={styles.resumePillIcon}>▶</Text>
            <Text style={styles.resumePillText}>Resume</Text>
          </View>
        </View>

        <ContinueWatchingProgress
          progress={item.progress}
          progressPercent={item.progressPercent}
          testIDPrefix={`cw-progress-${item.contentId}`}
        />
      </View>
    </TouchableOpacity>
  );
};
