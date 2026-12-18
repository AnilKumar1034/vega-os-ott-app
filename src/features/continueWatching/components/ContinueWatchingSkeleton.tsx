import React, {useMemo} from 'react';
import {useWindowDimensions, View} from 'react-native';
import {
  getResponsiveCardDimensions,
  styles,
} from '../styles/continueWatching.styles';

const SKELETON_ITEMS = [0, 1, 2, 3];

export const ContinueWatchingSkeleton = React.memo(() => {
  const {width: windowWidth} = useWindowDimensions();
  const {width: cardWidth, height: cardHeight, imageHeight: cardImageHeight} =
    useMemo(() => getResponsiveCardDimensions(windowWidth), [windowWidth]);

  return (
    <View style={styles.skeletonGrid} testID="cw-loading-skeleton">
      {SKELETON_ITEMS.map((idx) => (
        <View
          key={idx}
          style={[styles.skeletonCard, {width: cardWidth, height: cardHeight}]}
          testID={`cw-skeleton-card-${idx}`}>
          <View style={[styles.skeletonImage, {height: cardImageHeight}]} />
          <View style={styles.skeletonFooter}>
            <View style={styles.skeletonTitleBar} />
            <View style={styles.skeletonMetaBar} />
            <View style={styles.skeletonProgressBar} />
          </View>
        </View>
      ))}
    </View>
  );
});
