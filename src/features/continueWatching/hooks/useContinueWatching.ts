import {useCallback, useEffect, useRef, useState} from 'react';
import {useAuth} from '../../../context/authContext';
import {useProfile} from '../../../profiles/hooks/useProfile';
import {
  getContinueWatchingItemForContent,
  getContinueWatchingItems,
} from '../services/continueWatchingService';
import {
  ContinueWatchingItem,
  ContinueWatchingLoadStatus,
} from '../types/continueWatching.types';

export interface UseContinueWatchingResult {
  items: ContinueWatchingItem[];
  status: ContinueWatchingLoadStatus;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  refreshItem: (
    contentId: string,
  ) => Promise<{found: boolean; items: ContinueWatchingItem[]}>;
}

export const useContinueWatching = (): UseContinueWatchingResult => {
  const {user} = useAuth();
  const {activeProfile} = useProfile();

  const [items, setItems] = useState<ContinueWatchingItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const activeProfileRef = useRef(activeProfile);
  activeProfileRef.current = activeProfile;
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const inFlightProfileRef = useRef<string | null>(null);
  const activeRequestIdRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadForProfile = useCallback(
    async (profileId?: string, {force = false}: {force?: boolean} = {}) => {
      if (!user || !profileId) {
        if (isMountedRef.current) {
          setItems([]);
          setError(null);
          setIsLoading(false);
        }
        return;
      }

      if (!force && inFlightProfileRef.current === profileId) {
        return;
      }

      const requestId = ++activeRequestIdRef.current;
      inFlightProfileRef.current = profileId;

      if (isMountedRef.current) {
        setIsLoading(true);
        setError(null);
      }

      try {
        const loaded = await getContinueWatchingItems({
          profileId,
          activeProfile: activeProfileRef.current,
        });

        if (isMountedRef.current && activeRequestIdRef.current === requestId) {
          setItems(loaded);
          setError(null);
        }
      } catch (err: any) {
        if (isMountedRef.current && activeRequestIdRef.current === requestId) {
          setError(
            err?.message || 'Unable to load Continue Watching right now.',
          );
        }
      } finally {
        if (inFlightProfileRef.current === profileId) {
          inFlightProfileRef.current = null;
        }
        if (isMountedRef.current && activeRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    },
    [user],
  );

  useEffect(() => {
    // Immediately clear stale items when switching profiles or signing out
    setItems([]);
    setError(null);
    inFlightProfileRef.current = null;

    if (!user || !activeProfile?.id) {
      setIsLoading(false);
      return;
    }

    loadForProfile(activeProfile.id, {force: true}).catch(() => {});
  }, [activeProfile?.id, loadForProfile, user]);

  const refresh = useCallback(async () => {
    await loadForProfile(activeProfile?.id, {force: true});
  }, [activeProfile?.id, loadForProfile]);

  const refreshItem = useCallback(
    async (
      contentId: string,
    ): Promise<{found: boolean; items: ContinueWatchingItem[]}> => {
      const profileId = activeProfileRef.current?.id;
      if (!user || !profileId || !contentId) {
        return {found: false, items: itemsRef.current};
      }

      try {
        const updatedItem = await getContinueWatchingItemForContent({
          profileId,
          activeProfile: activeProfileRef.current,
          contentId,
        });

        // Guard against unmount or profile switch during async fetch
        if (
          !isMountedRef.current ||
          activeProfileRef.current?.id !== profileId
        ) {
          return {found: false, items: itemsRef.current};
        }

        let reconciledItems: ContinueWatchingItem[] = [];
        setItems((prev) => {
          const withoutTarget = prev.filter((i) => i.contentId !== contentId);
          if (updatedItem) {
            reconciledItems = [updatedItem, ...withoutTarget].sort((a, b) => {
              const timeA = new Date(a.updatedAt).getTime() || 0;
              const timeB = new Date(b.updatedAt).getTime() || 0;
              return timeB - timeA;
            });
          } else {
            reconciledItems = withoutTarget;
          }
          return reconciledItems;
        });

        return {found: Boolean(updatedItem), items: reconciledItems};
      } catch {
        return {found: false, items: itemsRef.current};
      }
    },
    [user],
  );

  const status: ContinueWatchingLoadStatus = isLoading
    ? 'loading'
    : error
    ? 'error'
    : items.length === 0
    ? 'empty'
    : 'success';

  return {
    items,
    status,
    isLoading,
    error,
    refresh,
    refreshItem,
  };
};
