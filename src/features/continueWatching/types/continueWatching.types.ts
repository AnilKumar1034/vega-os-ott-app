import {ImageSourcePropType} from 'react-native';
import {HomeContentItem, SeekbarType} from '../../../data/home';
import {ContentMaturityRating} from '../../../types/maturity';

export type ContinueWatchingContentType = 'movie' | 'episode';

export interface ContinueWatchingItem {
  id: string;
  contentId: string;
  contentType: ContinueWatchingContentType;
  title: string;
  seriesId?: string;
  seriesTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  image: ImageSourcePropType;
  imageUri?: string;
  videoUrl?: string;
  progress: number;
  progressPercent: number;
  currentTime: number;
  duration?: number;
  remainingSeconds?: number;
  updatedAt: string;
  maturityRating?: ContentMaturityRating | string;
  genre?: string;
  rating?: string;
  badge?: string;
  description?: string;
  meta?: string[];
  cast?: string;
  director?: string;
  seekbarType?: SeekbarType;
  hasCatalogMatch: boolean;
  rawContent: HomeContentItem;
}

export type ContinueWatchingLoadStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'error';

export type ContinueWatchingResumeFailureReason =
  | 'missing_profile'
  | 'missing_progress'
  | 'invalid_position'
  | 'missing_source'
  | 'parental_restricted'
  | 'not_entitled'
  | 'navigation_failed';

export interface ContinueWatchingResumeValidationResult {
  allowed: boolean;
  reason?: ContinueWatchingResumeFailureReason;
  message?: string;
  routeParams?: Record<string, any>;
}
