/**
 * Watch Party Activity Feed Hook (Day 4)
 * Manages activity history, live updates, new-items indicator, and cleanup.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useRef, useState} from 'react';
import {analyticsService} from '../../../../../analytics';
import {watchPartyActivityService} from '../services/watchPartyActivityService';
import {
  WatchPartyActivityContext,
  WatchPartyActivityEntry,
} from '../types/watchPartyActivity.types';

export const useWatchPartyActivityFeed = (
  context?: WatchPartyActivityContext,
) => {
  const [activities, setActivities] = useState<WatchPartyActivityEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasNewItems, setHasNewItems] = useState<boolean>(false);
  const isBrowsingOlderRef = useRef<boolean>(false);

  const loadActivities = useCallback(async () => {
    if (!context) return;
    setLoading(true);
    setError(null);
    const result = await watchPartyActivityService.getRecentActivities(context);
    if (result.success && result.data) {
      setActivities(result.data);
    } else {
      const msg = result.message || 'Unable to load activity feed.';
      setError(msg);
      analyticsService
        .track('watch_party_activity_feed_error' as any, {
          error_code: result.errorCode || 'UNKNOWN',
        })
        .catch(() => {});
    }
    setLoading(false);
  }, [context]);

  useEffect(() => {
    if (!context) {
      setActivities([]);
      return;
    }

    let cancelled = false;
    loadActivities();

    const subId = watchPartyActivityService.subscribe(context, updated => {
      if (cancelled) return;
      setActivities(updated);
      if (isBrowsingOlderRef.current) {
        setHasNewItems(true);
      }
    });

    return () => {
      cancelled = true;
      watchPartyActivityService.unsubscribe(subId);
    };
  }, [
    context?.roomId,
    context?.roomSessionId,
    context?.participantId,
    context?.activeProfileId,
    loadActivities,
  ]);

  const setBrowsingOlder = useCallback((browsing: boolean) => {
    isBrowsingOlderRef.current = browsing;
    if (!browsing) {
      setHasNewItems(false);
    }
  }, []);

  const clearNewItems = useCallback(() => {
    isBrowsingOlderRef.current = false;
    setHasNewItems(false);
  }, []);

  return {
    activities,
    loading,
    error,
    hasNewItems,
    refresh: loadActivities,
    setBrowsingOlder,
    clearNewItems,
  };
};
