import React, {useEffect, useRef, useState} from 'react';
import {Image, Text, TouchableOpacity, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../../utils/inputUtils';
import {
  CARD_HEIGHT,
  CARD_IMAGE_HEIGHT,
  CARD_WIDTH,
  styles,
} from '../styles/continueWatching.styles';
import {ContinueWatchingItem} from '../types/continueWatching.types';
import {
  formatRemainingDuration,
  formatResumePosition,
} from '../utils/continueWatchingMapper';
import {ContinueWatchingProgress} from './ContinueWatchingProgress';

const FALLBACK_IMAGE = require('../../../assets/background.png');

export interface ContinueWatchingCardProps {
  item: ContinueWatchingItem;
  index: number;
  hasTVPreferredFocus?: boolean;
  restoreFocusVersion?: number;
  cardWidth?: number;
  cardHeight?: number;
  cardImageHeight?: number;
  onSelect: (item: ContinueWatchingItem, index: number) => void;
  onFocus?: (index: number) => void;
  onMenuEscapeLeft?: () => void;
  testID?: string;
}

export const ContinueWatchingCard = React.memo(
  ({
    item,
    index,
    hasTVPreferredFocus = false,
    restoreFocusVersion = 0,
    cardWidth = CARD_WIDTH,
    cardHeight = CARD_HEIGHT,
    cardImageHeight = CARD_IMAGE_HEIGHT,
    onSelect,
    onFocus,
    onMenuEscapeLeft,
    testID,
  }: ContinueWatchingCardProps) => {
    const [isFocused, setIsFocused] = useState(false);
    const [imageError, setImageError] = useState(false);
    const isFocusedRef = useRef(isFocused);
    isFocusedRef.current = isFocused;

    const cardRef = useRef<any>(null);
    const isSelectingRef = useRef(false);
    const selectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      setImageError(false);
    }, [item.image]);

    useEffect(() => {
      return () => {
        if (selectTimerRef.current) {
          clearTimeout(selectTimerRef.current);
          selectTimerRef.current = null;
        }
      };
    }, []);

    useEffect(() => {
      if (hasTVPreferredFocus && restoreFocusVersion > 0) {
        if (typeof cardRef.current?.requestTVFocus === 'function') {
          cardRef.current.requestTVFocus();
        }
      }
    }, [hasTVPreferredFocus, restoreFocusVersion]);

    const triggerSelect = () => {
      if (isSelectingRef.current) {
        return;
      }
      isSelectingRef.current = true;
      onSelect(item, index);
      if (selectTimerRef.current) {
        clearTimeout(selectTimerRef.current);
      }
      selectTimerRef.current = setTimeout(() => {
        isSelectingRef.current = false;
        selectTimerRef.current = null;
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
    const remainingLabel = formatRemainingDuration(
      item.currentTime,
      item.duration,
    );
    const clampedPercent = Math.min(
      99,
      Math.max(1, item.progressPercent || Math.round(item.progress * 100)),
    );

    const topLeftBadge = compactEpisodeLabel || item.badge || 'MOVIE';

    return (
      <TouchableOpacity
        ref={cardRef}
        style={[
          styles.card,
          {width: cardWidth, height: cardHeight},
          isFocused && styles.cardFocused,
        ]}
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
        <View style={[styles.cardImageContainer, {height: cardImageHeight}]}>
          <Image
            source={imageError ? FALLBACK_IMAGE : item.image}
            style={styles.cardImage}
            resizeMode="cover"
            onError={() => setImageError(true)}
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
  },
);
