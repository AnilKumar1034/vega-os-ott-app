import {useCallback, useEffect, useRef, useState} from 'react';
import {WatchPartyEngagementContext, WatchPartyEngagementSettings} from '../types/watchPartyEngagement.types';
import {watchPartyEngagementService} from '../services/watchPartyEngagementService';

export const useWatchPartyEngagement = (context?: WatchPartyEngagementContext) => {
  const [settings, setSettings] = useState<WatchPartyEngagementSettings | null>(null);
  const [connectionState, setConnectionState] = useState<'idle' | 'connected' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null); const active = useRef(context);
  useEffect(() => { const current = active.current; if (!current) return; let cancelled = false;
    watchPartyEngagementService.initialize(current).then(result => { if (cancelled) return; if (result.success && result.data) { setSettings(result.data); setConnectionState('connected'); setError(null); } else { setConnectionState('error'); setError(result.message || 'Engagement is unavailable.'); } });
    return () => { cancelled = true; watchPartyEngagementService.cleanup(current); };
  }, [context?.roomId, context?.roomSessionId, context?.participantId, context?.activeProfileId]);
  const retry = useCallback(async () => { if (!active.current) return; const result = await watchPartyEngagementService.initialize(active.current); if (result.success && result.data) { setSettings(result.data); setConnectionState('connected'); setError(null); } else { setConnectionState('error'); setError(result.message || 'Engagement is unavailable.'); } }, []);
  return {settings, connectionState, error, retry};
};
