import {StyleSheet} from 'react-native';
import {colors} from '../../../theme/colors';
import {fontSizes, fontWeights, lineHeights} from '../../../theme/fonts';
import {sizes, spacing} from '../../../theme/sizes';

export const CARD_WIDTH = 416;
export const CARD_HEIGHT = 252;
export const CARD_IMAGE_HEIGHT = 158;
export const CARD_COLUMN_GAP = spacing.huge;
export const CARD_ROW_GAP = spacing.huge;

/**
 * Computes responsive 2-column card dimensions for 1080p (960dp) and 720p (640dp) TV layouts.
 */
export const getResponsiveCardDimensions = (windowWidth: number) => {
  const sidebarWidth = sizes.menuWidthCollapsed || 45;
  const horizontalPadding = spacing.screenPadding + spacing.screenHorizontal;
  const availableWidth = Math.max(
    480,
    windowWidth - sidebarWidth - horizontalPadding - CARD_COLUMN_GAP - 8,
  );
  const width = Math.min(440, Math.max(240, Math.floor(availableWidth / 2)));
  const imageHeight = Math.round(width * 0.38);
  const height = imageHeight + 94;
  return {width, height, imageHeight};
};

const BG_OBSIDIAN = '#070810';
const CARD_SURFACE = '#101220';
const CARD_BORDER_IDLE = 'rgba(255, 255, 255, 0.10)';
const GLASS_SURFACE = 'rgba(255, 255, 255, 0.06)';
const GLASS_BORDER = 'rgba(255, 255, 255, 0.14)';
const VIOLET_GLOW = '#A78BFA';
const VIOLET_PRIMARY = '#7C3AED';
const VIOLET_SOFT = 'rgba(124, 58, 237, 0.22)';
const VIOLET_RING = 'rgba(167, 139, 250, 0.45)';
const MUTED_SLATE = '#9CA3AF';
const TEXT_SECONDARY_LIGHT = '#B4B9D0';

export const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: BG_OBSIDIAN,
  },
  ambientGlowTop: {
    position: 'absolute',
    top: -120,
    left: 120,
    right: 120,
    height: 260,
    borderRadius: 200,
    backgroundColor: 'rgba(109, 40, 217, 0.12)',
  },
  content: {
    flex: 1,
    paddingLeft: sizes.menuWidthCollapsed || 45,
    paddingBottom: spacing.contentBottom,
  },
  contentGuide: {
    flex: 1,
    paddingLeft: spacing.screenPadding,
    paddingRight: spacing.screenHorizontal,
  },
  topBrandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.huge,
    paddingBottom: spacing.md,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  brandLogo: {
    width: 26,
    height: 26,
  },
  brandTitle: {
    color: colors.textPrimary,
    fontSize: fontSizes.subheading,
    fontWeight: fontWeights.bold,
    letterSpacing: 0.5,
  },
  brandDivider: {
    width: 1,
    height: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    marginHorizontal: spacing.xs,
  },
  brandTag: {
    color: VIOLET_GLOW,
    fontSize: 10,
    fontWeight: fontWeights.bold,
    letterSpacing: 1.2,
  },
  brandRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: GLASS_SURFACE,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: spacing.radiusXHuge,
    borderWidth: spacing.borderThin,
    borderColor: GLASS_BORDER,
  },
  profileAvatarCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: VIOLET_PRIMARY,
    borderWidth: 1,
    borderColor: VIOLET_GLOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarInitials: {
    color: colors.white,
    fontSize: 10,
    fontWeight: fontWeights.bold,
  },
  profileName: {
    color: colors.textPrimary,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.huge,
  },
  searchWrapper: {
    width: 240,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.huge,
  },
  headerPlayBadge: {
    width: 38,
    height: 38,
    borderRadius: spacing.xl,
    backgroundColor: VIOLET_SOFT,
    borderWidth: spacing.borderThin,
    borderColor: VIOLET_RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPlayIcon: {
    color: VIOLET_GLOW,
    fontSize: 16,
    fontWeight: fontWeights.bold,
    marginLeft: 2,
  },
  titleGroup: {
    justifyContent: 'center',
  },
  title: {
    color: colors.textPrimary,
    fontSize: fontSizes.moviesTitle,
    fontWeight: fontWeights.bold,
    letterSpacing: 0.2,
  },
  subtitle: {
    color: MUTED_SLATE,
    fontSize: fontSizes.body,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.huge,
  },
  countPill: {
    backgroundColor: GLASS_SURFACE,
    borderWidth: spacing.borderThin,
    borderColor: GLASS_BORDER,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.xs + 2,
    borderRadius: spacing.radiusXHuge,
  },
  countBadge: {
    color: TEXT_SECONDARY_LIGHT,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  backButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs + 3,
    borderRadius: spacing.radiusXHuge,
    backgroundColor: GLASS_SURFACE,
    borderWidth: spacing.borderThin,
    borderColor: GLASS_BORDER,
  },
  backButtonFocused: {
    backgroundColor: colors.focusRing,
    borderColor: colors.focusRing,
    transform: [{scale: 1.05}],
  },
  backButtonText: {
    color: colors.textPrimary,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  backButtonTextFocused: {
    color: colors.black,
  },
  errorBanner: {
    backgroundColor: colors.errorBackground,
    borderWidth: spacing.borderThin,
    borderColor: colors.errorBorder,
    borderRadius: spacing.lg,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.md,
    marginBottom: spacing.huge,
  },
  errorBannerText: {
    color: colors.errorText,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  gridContent: {
    paddingBottom: spacing.section,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
  },
  columnWrapper: {
    gap: CARD_COLUMN_GAP,
    marginBottom: CARD_ROW_GAP,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: spacing.huge,
    overflow: 'hidden',
    backgroundColor: CARD_SURFACE,
    borderWidth: spacing.borderMedium,
    borderColor: CARD_BORDER_IDLE,
  },
  cardFocused: {
    borderWidth: 2.5,
    borderColor: VIOLET_GLOW,
    shadowColor: '#8B5CF6',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
    transform: [{scale: 1.005}],
  },
  cardImageContainer: {
    width: '100%',
    height: CARD_IMAGE_HEIGHT,
    backgroundColor: colors.cardBackground,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardImage: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },
  cardImageBottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 44,
    backgroundColor: 'rgba(16, 18, 32, 0.72)',
  },
  cardTopBadges: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  frostedBadge: {
    backgroundColor: 'rgba(9, 11, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 1,
    borderRadius: spacing.radiusXHuge,
  },
  frostedBadgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: fontWeights.bold,
    letterSpacing: 0.6,
  },
  remainingChip: {
    backgroundColor: 'rgba(9, 11, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 1,
    borderRadius: spacing.radiusXHuge,
  },
  remainingChipText: {
    color: TEXT_SECONDARY_LIGHT,
    fontSize: 10,
    fontWeight: fontWeights.semibold,
  },
  focusPlayOverlay: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(124, 58, 237, 0.88)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusPlayOverlayIcon: {
    color: colors.white,
    fontSize: 16,
    marginLeft: 3,
  },
  cardFooter: {
    flex: 1,
    backgroundColor: CARD_SURFACE,
    paddingHorizontal: spacing.huge,
    paddingTop: spacing.md + 2,
    paddingBottom: spacing.lg,
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  cardFooterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  cardMetaColumn: {
    flex: 1,
  },
  cardSeriesEyebrow: {
    color: VIOLET_GLOW,
    fontSize: 10,
    fontWeight: fontWeights.bold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: fontWeights.bold,
    marginBottom: 2,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  cardMetaText: {
    color: TEXT_SECONDARY_LIGHT,
    fontSize: 12,
    fontWeight: fontWeights.medium,
  },
  resumePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: GLASS_SURFACE,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.md + 2,
    borderRadius: spacing.radiusXHuge,
    borderWidth: spacing.borderThin,
    borderColor: GLASS_BORDER,
  },
  resumePillFocused: {
    backgroundColor: VIOLET_PRIMARY,
    borderColor: VIOLET_GLOW,
  },
  resumePillIcon: {
    color: colors.white,
    fontSize: 10,
  },
  resumePillText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: fontWeights.bold,
    letterSpacing: 0.2,
  },
  progressContainer: {
    width: '100%',
    marginTop: spacing.sm,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#22C55E',
    borderRadius: 2,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.section,
    paddingHorizontal: spacing.huge,
  },
  stateCard: {
    backgroundColor: CARD_SURFACE,
    borderWidth: spacing.borderThin,
    borderColor: GLASS_BORDER,
    borderRadius: spacing.radiusMid,
    paddingHorizontal: spacing.heroContentPadding,
    paddingVertical: spacing.extraHuge,
    alignItems: 'center',
    maxWidth: 420,
  },
  stateIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: VIOLET_SOFT,
    borderWidth: spacing.borderThin,
    borderColor: VIOLET_RING,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.huge,
  },
  stateIconText: {
    color: VIOLET_GLOW,
    fontSize: 20,
    fontWeight: fontWeights.bold,
  },
  stateTitle: {
    color: colors.textPrimary,
    fontSize: fontSizes.rowTitle,
    fontWeight: fontWeights.bold,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  stateSubtitle: {
    color: MUTED_SLATE,
    fontSize: fontSizes.subheading,
    textAlign: 'center',
    maxWidth: 340,
    lineHeight: lineHeights.dialogBody,
    marginBottom: spacing.xxl,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  primaryButton: {
    backgroundColor: VIOLET_PRIMARY,
    borderWidth: spacing.borderThin,
    borderColor: VIOLET_GLOW,
    paddingHorizontal: spacing.extraHuge,
    paddingVertical: spacing.lg,
    borderRadius: spacing.radiusXHuge,
    minWidth: 130,
    alignItems: 'center',
  },
  primaryButtonFocused: {
    backgroundColor: colors.focusRing,
    borderColor: colors.focusRing,
    transform: [{scale: 1.005}],
  },
  primaryButtonText: {
    color: colors.white,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.bold,
  },
  primaryButtonTextFocused: {
    color: colors.black,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.huge,
    paddingTop: spacing.xs,
  },
  skeletonCard: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: spacing.huge,
    backgroundColor: CARD_SURFACE,
    overflow: 'hidden',
    borderWidth: spacing.borderThin,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  skeletonImage: {
    width: '100%',
    height: CARD_IMAGE_HEIGHT,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  skeletonFooter: {
    flex: 1,
    paddingHorizontal: spacing.huge,
    paddingVertical: spacing.lg,
    justifyContent: 'space-between',
  },
  skeletonTitleBar: {
    width: '55%',
    height: 14,
    borderRadius: spacing.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  skeletonMetaBar: {
    width: '40%',
    height: 10,
    borderRadius: spacing.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  skeletonProgressBar: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
});
