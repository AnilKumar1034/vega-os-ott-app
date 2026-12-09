import React, { useRef, useState } from 'react';
import { FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTVEventHandler } from '@amazon-devices/react-native-kepler';
import { isKeyDown, isSelectEvent } from '../../../../../utils/inputUtils';
import { WatchPartyChatContext } from '../types/watchPartyChat.types';
import { useWatchPartyChat } from '../hooks/useWatchPartyChat';
import { watchPartyEngagementService } from '../../services/watchPartyEngagementService';
import { styles } from './WatchPartyChatPanel.styles';

export const WatchPartyChatPanel: React.FC<{ context: WatchPartyChatContext; displayName: string; onClose: () => void; embedded?: boolean }> = ({ context, displayName, onClose, embedded = false }) => {
  const [text, setText] = useState(''); const { messages, loading, error, send, retry } = useWatchPartyChat(context, displayName); const max = watchPartyEngagementService.getSettings(context).maximumMessageLength;
  const submit = async () => { const response = await send(text); if (response?.success) setText(''); };
  const isSendFocusedRef = useRef(false);
  useTVEventHandler((evt) => {
    if (!evt || !isKeyDown(evt.eventKeyAction)) return;
    if (isSelectEvent(evt.eventType?.toLowerCase()) && isSendFocusedRef.current && text.trim()) {
      submit();
    }
  });
  return <View style={embedded ? {flex: 1} : styles.panel} testID="watch-party-chat-panel">
    {!embedded ? <View style={styles.header}><Text style={styles.title}>Party chat</Text>
      <TouchableOpacity onPress={onClose} style={styles.close} testID="watch-party-chat-close"><Text style={styles.buttonText}>Close</Text></TouchableOpacity></View> : null}{loading ? <Text style={styles.status}>Loading messages…</Text> : null}{error ? <Text style={styles.error}>{error}</Text> : null}<FlatList data={messages} keyExtractor={item => item.messageId} style={styles.list} renderItem={({ item }) => <View style={[styles.message, item.participantId === context.participantId && styles.ownMessage]}><Text style={styles.sender}>{item.participantId === context.participantId ? 'You' : item.displayName}</Text><Text style={styles.body}>{item.messageText}</Text><Text style={styles.meta}>{new Date(item.createdAt).toLocaleTimeString()} {item.deliveryStatus === 'failed' ? '• Failed' : ''}</Text>{item.deliveryStatus === 'failed' && item.participantId === context.participantId ? <TouchableOpacity onPress={() => retry(item)}><Text style={styles.retry}>Retry</Text></TouchableOpacity> : null}</View>} ListEmptyComponent={<Text style={styles.status}>No messages yet. Say hello.</Text>} /><View style={styles.composer}><TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor="#B8C0CC" maxLength={max} style={styles.input} accessibilityLabel="Chat message" /><TouchableOpacity onFocus={() => { isSendFocusedRef.current = true; }} onBlur={() => { isSendFocusedRef.current = false; }} onPress={submit} disabled={!text.trim()} style={styles.send} testID="watch-party-chat-send"><Text style={styles.buttonText}>Send</Text></TouchableOpacity></View><Text style={styles.count}>{text.length}/{max}</Text></View>;
};
