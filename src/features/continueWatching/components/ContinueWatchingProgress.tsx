import React from 'react';
import {View} from 'react-native';
import {styles} from '../styles/continueWatching.styles';

export interface ContinueWatchingProgressProps {
  progress: number;
  progressPercent: number;
  testIDPrefix?: string;
}

export const ContinueWatchingProgress = React.memo(
  ({
    progress,
    progressPercent,
    testIDPrefix = 'cw-progress',
  }: ContinueWatchingProgressProps) => {
    const clampedPercent = Math.min(
      99,
      Math.max(1, progressPercent || Math.round(progress * 100)),
    );

    return (
      <View
        style={styles.progressContainer}
        testID={`${testIDPrefix}-container`}>
        <View style={styles.progressTrack} testID={`${testIDPrefix}-track`}>
          <View
            style={[styles.progressFill, {width: `${clampedPercent}%`}]}
            testID={`${testIDPrefix}-fill`}
          />
        </View>
      </View>
    );
  },
);
