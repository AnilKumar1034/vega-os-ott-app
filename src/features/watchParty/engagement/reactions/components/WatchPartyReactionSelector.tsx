import React, {useRef, useState} from 'react';
import {Text, TouchableOpacity, View} from 'react-native';
import {
  TVFocusGuideView,
  useTVEventHandler,
} from '@amazon-devices/react-native-kepler';
import {isBackEvent, isKeyDown, isSelectEvent} from '../../../../../utils/inputUtils';
import {WATCH_PARTY_REACTIONS} from '../constants/watchPartyReaction.constants';
import {WatchPartyReactionType} from '../types/watchPartyReaction.types';
import {styles} from './WatchPartyReaction.styles';

export const WatchPartyReactionSelector: React.FC<{disabled?: boolean; onSelect: (type: WatchPartyReactionType) => void; onClose: () => void; error?: string | null}> = ({disabled, onSelect, onClose, error}) => {
  const [selected, setSelected] = useState<WatchPartyReactionType | null>(null); const busy = useRef(false);
  const select = (type: WatchPartyReactionType) => { if (disabled || busy.current) return; busy.current = true; setSelected(type); onSelect(type); setTimeout(() => { busy.current = false; }, 250); };
  const focusedKeyRef = useRef<'close' | WatchPartyReactionType | null>(null);

  useTVEventHandler((evt) => {
    if (!evt || !isKeyDown(evt.eventKeyAction)) return;
    const type = evt.eventType?.toLowerCase();
    if (isBackEvent(type)) {
      onClose();
      return;
    }
    if (isSelectEvent(type)) {
      const key = focusedKeyRef.current;
      if (key === 'close') {
        onClose();
      } else if (key) {
        select(key);
      }
    }
  });

  return <TVFocusGuideView style={styles.selector} autoFocus trapFocusLeft trapFocusRight trapFocusUp trapFocusDown testID="watch-party-reaction-selector" accessibilityViewIsModal>
    <View style={styles.selectorHeader}><Text style={styles.selectorTitle}>React</Text><TouchableOpacity onFocus={() => { focusedKeyRef.current = 'close'; }} onBlur={() => { focusedKeyRef.current = null; }} onPress={onClose} style={styles.closeButton} role="button" accessibilityLabel="Close reactions" testID="watch-party-reaction-close"><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
    <View style={styles.reactionGrid}>{WATCH_PARTY_REACTIONS.map((reaction, index) => <TouchableOpacity key={reaction.type} disabled={disabled} hasTVPreferredFocus={index === 0} onFocus={() => { focusedKeyRef.current = reaction.type; }} onBlur={() => { focusedKeyRef.current = null; }} onPress={() => select(reaction.type)} style={[styles.reactionButton, selected === reaction.type && styles.reactionSelected, disabled && styles.reactionDisabled]} role="button" accessibilityLabel={reaction.label} testID={`watch-party-reaction-${reaction.type}`}><Text style={styles.emoji}>{reaction.value}</Text><Text style={styles.reactionLabel}>{reaction.label}</Text></TouchableOpacity>)}</View>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </TVFocusGuideView>;
};
