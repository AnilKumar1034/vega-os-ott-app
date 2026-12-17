import {
  buildContinueWatchingList,
  formatRemainingDuration,
  isEligibleContinueWatchRecord,
  mapRecordToContinueWatchingItem,
} from '../src/features/continueWatching/utils/continueWatchingMapper';
import {UserProfile} from '../src/profiles/types/Profile';
import {ContinueWatchRecord} from '../src/services/watchProgressService';

const adultProfile: UserProfile = {
  id: 'profile-adult-1',
  name: 'Alex',
  avatarId: 'avatar-1',
  isKids: false,
  createdAt: 1000,
  updatedAt: 1000,
};

const kidsProfile: UserProfile = {
  id: 'profile-kids-1',
  name: 'Mia',
  avatarId: 'avatar-2',
  isKids: true,
  kidsMaturityLimit: '7_PLUS',
  createdAt: 1000,
  updatedAt: 1000,
};

describe('continueWatchingMapper', () => {
  describe('isEligibleContinueWatchRecord', () => {
    it('accepts valid in-progress records within [0.02, 1)', () => {
      expect(
        isEligibleContinueWatchRecord({
          contentId: 'kalki',
          title: 'Kalki 2898 AD',
          progress: 0.45,
          currentTime: 1200,
          duration: 2700,
          updatedAt: '2026-12-16T10:00:00.000Z',
        }),
      ).toBe(true);
    });

    it('excludes completed content (progress >= 1)', () => {
      expect(
        isEligibleContinueWatchRecord({
          contentId: 'kalki',
          title: 'Kalki 2898 AD',
          progress: 1,
          currentTime: 2700,
          duration: 2700,
          updatedAt: '2026-12-16T10:00:00.000Z',
        }),
      ).toBe(false);
    });

    it('excludes content below minimum progress threshold (< 0.02)', () => {
      expect(
        isEligibleContinueWatchRecord({
          contentId: 'kalki',
          title: 'Kalki 2898 AD',
          progress: 0.01,
          currentTime: 20,
          duration: 2700,
          updatedAt: '2026-12-16T10:00:00.000Z',
        }),
      ).toBe(false);
    });

    it('excludes malformed progress records', () => {
      expect(
        isEligibleContinueWatchRecord({
          contentId: '',
          title: 'Bad',
          progress: 0.5,
          currentTime: 100,
          updatedAt: '2026-12-16T10:00:00.000Z',
        }),
      ).toBe(false);

      expect(
        isEligibleContinueWatchRecord({
          contentId: 'kalki',
          title: 'Kalki 2898 AD',
          progress: Number.NaN,
          currentTime: -5,
          updatedAt: '2026-12-16T10:00:00.000Z',
        }),
      ).toBe(false);
    });
  });

  describe('mapRecordToContinueWatchingItem', () => {
    it('maps a catalog movie with accurate progress and remaining duration', () => {
      const record: ContinueWatchRecord = {
        contentId: 'interstellar',
        title: 'Interstellar',
        progress: 0.5,
        currentTime: 1800,
        duration: 3600,
        updatedAt: '2026-12-16T10:00:00.000Z',
      };

      const item = mapRecordToContinueWatchingItem(record);
      expect(item).not.toBeNull();
      expect(item?.contentId).toBe('interstellar');
      expect(item?.contentType).toBe('movie');
      expect(item?.progressPercent).toBe(50);
      expect(item?.remainingSeconds).toBe(1800);
      expect(item?.hasCatalogMatch).toBe(true);
      expect(item?.videoUrl).toBeTruthy();
    });

    it('maps a curated series episode with season, episode, and series metadata', () => {
      const record: ContinueWatchRecord = {
        contentId: 'angel-one-ep-15',
        title: '11001001',
        progress: 0.25,
        currentTime: 690,
        duration: 2760,
        updatedAt: '2026-12-16T11:00:00.000Z',
      };

      const item = mapRecordToContinueWatchingItem(record);
      expect(item).not.toBeNull();
      expect(item?.contentType).toBe('episode');
      expect(item?.seriesId).toBe('series-angel-one');
      expect(item?.seriesTitle).toBe('Star Trek: The Next Generation');
      expect(item?.seasonNumber).toBe(1);
      expect(item?.episodeNumber).toBe(15);
      expect(item?.badge).toBe('S1:E15');
      expect(item?.maturityRating).toBe('13_PLUS');
    });

    it('excludes deleted/missing catalog references that have no videoUrl', () => {
      const record: ContinueWatchRecord = {
        contentId: 'deleted-movie-999',
        title: 'Deleted Movie',
        progress: 0.4,
        currentTime: 500,
        updatedAt: '2026-12-16T09:00:00.000Z',
      };

      expect(mapRecordToContinueWatchingItem(record)).toBeNull();
    });

    it('handles partial metadata safely when videoUrl exists without catalog entry', () => {
      const record: ContinueWatchRecord = {
        contentId: 'custom-stream-1',
        title: 'Custom Stream',
        videoUrl: 'https://example.com/stream.mp4',
        progress: 0.3,
        currentTime: 300,
        duration: 1000,
        updatedAt: '2026-12-16T09:00:00.000Z',
      };

      const item = mapRecordToContinueWatchingItem(record);
      expect(item).not.toBeNull();
      expect(item?.hasCatalogMatch).toBe(false);
      expect(item?.maturityRating).toBeUndefined();
      expect(item?.videoUrl).toBe('https://example.com/stream.mp4');
    });
  });

  describe('buildContinueWatchingList', () => {
    it('sorts most recently watched items first and deduplicates by contentId', () => {
      const records: ContinueWatchRecord[] = [
        {
          contentId: 'kalki',
          title: 'Kalki 2898 AD',
          progress: 0.3,
          currentTime: 900,
          duration: 3000,
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
        {
          contentId: 'angel-one-ep-15',
          title: '11001001',
          progress: 0.6,
          currentTime: 1656,
          duration: 2760,
          updatedAt: '2026-12-16T12:00:00.000Z',
        },
        {
          contentId: 'kalki',
          title: 'Kalki 2898 AD',
          progress: 0.35,
          currentTime: 1050,
          duration: 3000,
          updatedAt: '2026-12-15T09:00:00.000Z',
        },
      ];

      const list = buildContinueWatchingList(records, adultProfile);
      expect(list.map((i) => i.contentId)).toEqual([
        'angel-one-ep-15',
        'kalki',
      ]);
    });

    it('filters out restricted and unclassified content for Kids profiles', () => {
      const records: ContinueWatchRecord[] = [
        {
          contentId: 'angel-one-ep-15', // 13_PLUS
          title: '11001001',
          progress: 0.5,
          currentTime: 1380,
          duration: 2760,
          updatedAt: '2026-12-16T12:00:00.000Z',
        },
        {
          contentId: 'unclassified-custom',
          title: 'Unclassified Stream',
          videoUrl: 'https://example.com/video.mp4',
          progress: 0.4,
          currentTime: 400,
          updatedAt: '2026-12-16T11:00:00.000Z',
        },
      ];

      const kidsList = buildContinueWatchingList(records, kidsProfile);
      expect(kidsList).toHaveLength(0);
    });
  });

  describe('formatRemainingDuration', () => {
    it('formats minutes and hours reliably', () => {
      expect(formatRemainingDuration(1800, 3600)).toBe('30m left');
      expect(formatRemainingDuration(600, 5400)).toBe('1h 20m left');
      expect(formatRemainingDuration(2680, 2700)).toBe('< 1m left');
      expect(formatRemainingDuration(100, undefined)).toBeUndefined();
      expect(formatRemainingDuration(3000, 2000)).toBeUndefined();
    });
  });
});
