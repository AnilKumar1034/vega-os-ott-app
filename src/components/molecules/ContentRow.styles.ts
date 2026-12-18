import {StyleSheet} from 'react-native';
import {colors} from '../../theme/colors';
import {fontSizes, fontWeights} from '../../theme/fonts';
import {spacing} from '../../theme/sizes';

export const styles = StyleSheet.create({
  guide: {marginTop: spacing.giant},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.large,
    paddingRight: spacing.screenHorizontal,
  },
  title: {
    color: colors.textPrimary,
    fontSize: fontSizes.rowTitle,
    fontWeight: fontWeights.bold,
  },
  viewAllButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs + 2,
    borderRadius: spacing.radiusXHuge,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: spacing.borderThin,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  viewAllButtonFocused: {
    backgroundColor: '#7C3AED',
    borderColor: '#A78BFA',
    transform: [{scale: 1.05}],
  },
  viewAllText: {
    color: colors.textPrimary,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  viewAllTextFocused: {
    color: colors.white,
  },
  list: {paddingHorizontal: spacing.md, paddingVertical: spacing.lg},
});
