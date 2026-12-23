/**
 * Notification Center TV Styles (Day 3)
 * Scaled for Amazon Vega OS 960x540 logical dp canvas (1080p scale factor 2).
 * Uses LogiXstream theme tokens exclusively.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {StyleSheet} from 'react-native';
import {colors} from '../../../theme/colors';
import {fontSizes, fontWeights} from '../../../theme/fonts';
import {borderRadius, sizes, spacing} from '../../../theme/sizes';

export const styles = StyleSheet.create({
  background: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.screenBackground,
  },
  mainContainer: {
    flex: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.cardPadding,
    paddingBottom: spacing.contentBottom,
    paddingLeft: spacing.detailBackMinWidth,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.huge,
  },
  headerTextGroup: {
    flex: 1,
    paddingRight: spacing.cardPadding,
  },
  title: {
    fontSize: fontSizes.moviesTitle,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
  },
  headerActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  countPill: {
    backgroundColor: colors.cardBackgroundSubtle,
    borderWidth: spacing.borderThin,
    borderColor: colors.cardBorder,
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.large,
    paddingVertical: spacing.sm,
  },
  countPillUnread: {
    backgroundColor: colors.headerBadge,
    borderColor: colors.activeTint,
  },
  countPillText: {
    fontSize: fontSizes.commonHeaderStatus,
    fontWeight: fontWeights.semibold,
    color: colors.textPrimary,
  },
  actionButton: {
    backgroundColor: colors.buttonSecondaryBackground,
    borderWidth: spacing.borderThick,
    borderColor: colors.cardBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.md,
  },
  actionButtonFocused: {
    backgroundColor: colors.buttonSecondaryFocusedBackground,
    borderColor: colors.focusRing,
  },
  actionButtonActive: {
    backgroundColor: colors.subPillActiveBackground,
    borderColor: colors.activeTint,
  },
  actionButtonDisabled: {
    opacity: 0.45,
  },
  actionButtonText: {
    fontSize: fontSizes.button,
    fontWeight: fontWeights.semibold,
    color: colors.textPrimary,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.huge,
  },
  categoryChip: {
    backgroundColor: colors.subPillBackground,
    borderWidth: spacing.borderThick,
    borderColor: colors.transparent,
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.sm,
  },
  categoryChipSelected: {
    backgroundColor: colors.subPillActiveBackground,
  },
  categoryChipFocused: {
    borderColor: colors.focusRing,
    backgroundColor: colors.inputFocusedBackground,
  },
  categoryChipText: {
    fontSize: fontSizes.label,
    fontWeight: fontWeights.medium,
    color: colors.textSecondary,
  },
  categoryChipTextSelected: {
    color: colors.textPrimary,
    fontWeight: fontWeights.bold,
  },
  bannerError: {
    backgroundColor: colors.errorBackground,
    borderWidth: spacing.borderThin,
    borderColor: colors.errorBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.md,
    marginBottom: spacing.large,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerErrorText: {
    fontSize: fontSizes.bodySmall,
    color: colors.errorText,
    flex: 1,
    marginRight: spacing.md,
  },
  bannerInfo: {
    backgroundColor: colors.cardBackgroundSubtle,
    borderWidth: spacing.borderThin,
    borderColor: colors.cardBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.md,
    marginBottom: spacing.large,
  },
  bannerInfoText: {
    fontSize: fontSizes.bodySmall,
    color: colors.textPrimary,
  },
  listContent: {
    paddingBottom: spacing.extraHuge,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.large,
    gap: spacing.md,
  },
  cardPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardBackground,
    borderWidth: spacing.borderThick,
    borderColor: colors.cardBorder,
    borderRadius: borderRadius.card,
    paddingHorizontal: spacing.cardPadding,
    paddingVertical: spacing.huge,
  },
  cardUnread: {
    backgroundColor: colors.darkCardBackground,
    borderColor: colors.cardBorderSubtle,
  },
  cardFocused: {
    borderColor: colors.focusRing,
    backgroundColor: colors.inputFocusedBackground,
  },
  cardDisabled: {
    opacity: 0.6,
  },
  unreadAccentBar: {
    width: spacing.sm,
    height: '100%',
    minHeight: spacing.extraHuge,
    borderRadius: borderRadius.xs,
    backgroundColor: colors.activeTint,
    marginRight: spacing.huge,
  },
  readAccentBar: {
    width: spacing.sm,
    height: '100%',
    minHeight: spacing.extraHuge,
    borderRadius: borderRadius.xs,
    backgroundColor: colors.transparent,
    marginRight: spacing.huge,
  },
  iconCircle: {
    width: sizes.avatarSize,
    height: sizes.avatarSize,
    borderRadius: sizes.avatarRadius,
    backgroundColor: colors.cardBackgroundSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.huge,
  },
  iconGlyph: {
    fontSize: fontSizes.avatar,
    color: colors.textPrimary,
  },
  cardBody: {
    flex: 1,
    marginRight: spacing.huge,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
    gap: spacing.md,
  },
  categoryBadgeText: {
    fontSize: fontSizes.small,
    fontWeight: fontWeights.bold,
    color: colors.focusedTint,
    letterSpacing: 0.5,
  },
  unreadDot: {
    width: spacing.md,
    height: spacing.md,
    borderRadius: borderRadius.circle,
    backgroundColor: colors.activeTint,
  },
  timestampText: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
  },
  cardTitle: {
    fontSize: fontSizes.cardTitle,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  cardMessage: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
  },
  deleteButton: {
    backgroundColor: colors.deleteButtonLightBackground,
    borderWidth: spacing.borderThick,
    borderColor: colors.deleteButtonLightBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.huge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonFocused: {
    backgroundColor: colors.deleteButtonBackground,
    borderColor: colors.focusRing,
  },
  deleteButtonText: {
    fontSize: fontSizes.label,
    fontWeight: fontWeights.semibold,
    color: colors.textPrimary,
  },
  centerStateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.extraHuge,
  },
  stateTitle: {
    fontSize: fontSizes.rowTitle,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginTop: spacing.huge,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.huge,
  },
  loadMoreContainer: {
    alignItems: 'center',
    paddingVertical: spacing.huge,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCard: {
    width: sizes.tvCardMaxWidth,
    maxWidth: '80%',
    backgroundColor: colors.dialogBackground,
    borderWidth: spacing.borderThin,
    borderColor: colors.cardBorder,
    borderRadius: borderRadius.dialog,
    padding: spacing.cardPadding,
  },
  modalTitle: {
    fontSize: fontSizes.rowTitle,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  modalMessage: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    marginBottom: spacing.cardPadding,
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.huge,
  },
});
