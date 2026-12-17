import React from 'react';
import {View} from 'react-native';
import {styles} from '../styles/continueWatching.styles';

const SKELETON_ITEMS = [0, 1, 2, 3];

export const ContinueWatchingSkeleton = () => {
  return (
    <View style={styles.skeletonGrid} testID="cw-loading-skeleton">
      {SKELETON_ITEMS.map((idx) => (
        <View
          key={idx}
          style={styles.skeletonCard}
          testID={`cw-skeleton-card-${idx}`}>
          <View style={styles.skeletonImage} />
          <View style={styles.skeletonFooter}>
            <View style={styles.skeletonTitleBar} />
            <View style={styles.skeletonMetaBar} />
            <View style={styles.skeletonProgressBar} />
          </View>
        </View>
      ))}
    </View>
  );
};
