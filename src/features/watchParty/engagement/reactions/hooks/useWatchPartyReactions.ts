import {useCallback, useEffect, useRef, useState} from 'react';
import {WatchPartyReaction, WatchPartyReactionContext} from '../types/watchPartyReaction.types';
import {watchPartyReactionService} from '../services/watchPartyReactionService';

export const useWatchPartyReactions = (context?: WatchPartyReactionContext) => {
  const [incoming, setIncoming] = useState<WatchPartyReaction[]>([]); const [error, setError] = useState<string | null>(null); const subscription = useRef<string | undefined>(undefined);
  useEffect(() => { if (!context) return; subscription.current = watchPartyReactionService.subscribe(context, reaction => setIncoming(current => [...current, reaction].slice(-20)));
    return () => { const subscriptionId = subscription.current; if (subscriptionId) watchPartyReactionService.unsubscribe(subscriptionId); subscription.current = undefined; };
  }, [context]);
  const send = useCallback(async (type: any) => { if (!context) return; const response = await watchPartyReactionService.send(context, type); if (!response.success) setError(response.message || 'Reaction failed.'); return response; }, [context]);
  return {incoming, send, error, clearError: () => setError(null)};
};
