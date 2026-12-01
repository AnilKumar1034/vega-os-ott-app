import {useCallback, useEffect, useRef, useState} from 'react';
import {WatchPartyChatContext, WatchPartyChatMessage} from '../types/watchPartyChat.types';
import {watchPartyChatService} from '../services/watchPartyChatService';

export const useWatchPartyChat = (context?: WatchPartyChatContext, displayName = 'Participant') => {
  const [messages, setMessages] = useState<WatchPartyChatMessage[]>([]); const [loading, setLoading] = useState(false); const [error, setError] = useState<string | null>(null); const subscription = useRef<string | undefined>(undefined);
  const append = useCallback((message: WatchPartyChatMessage) => setMessages(current => { const index = current.findIndex(m => m.messageId === message.messageId || m.clientMessageId === message.clientMessageId); const next = index < 0 ? [...current, message] : current.map((m, i) => i === index ? {...m, ...message} : m); return next.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.messageId.localeCompare(b.messageId)).slice(-100); }), []);
  const contextRef = useRef(context); contextRef.current = context;
  useEffect(() => { const current = contextRef.current; if (!current) return; let live = true; setLoading(true); watchPartyChatService.getHistory(current).then(page => { if (!live) return; if (page.success && page.data) setMessages(page.data.messages); else setError(page.message || 'Could not load chat.'); setLoading(false); }); subscription.current = watchPartyChatService.subscribe(current, append); return () => { live = false; if (subscription.current) watchPartyChatService.unsubscribe(subscription.current); subscription.current = undefined; }; }, [context?.roomId, context?.roomSessionId, context?.participantId, append]);
  const send = useCallback(async (text: string) => { if (!context) return; const response = await watchPartyChatService.send(context, displayName, text); if (response.data) append(response.data); if (!response.success) setError(response.message || 'Message failed.'); return response; }, [append, context, displayName]);
  const retry = useCallback(async (message: WatchPartyChatMessage) => { if (!context) return; const response = await watchPartyChatService.retry(context, message); if (response.data) append(response.data); return response; }, [append, context]);
  return {messages, loading, error, send, retry, clearError: () => setError(null)};
};
