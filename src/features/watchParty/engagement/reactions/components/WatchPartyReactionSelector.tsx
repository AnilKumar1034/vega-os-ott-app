import React, {useRef, useState} from 'react';
import {Text, TouchableOpacity, View} from 'react-native';
import {WATCH_PARTY_REACTIONS} from '../constants/watchPartyReaction.constants';
import {WatchPartyReactionType} from '../types/watchPartyReaction.types';
import {styles} from './WatchPartyReaction.styles';

export const WatchPartyReactionSelector: React.FC<{disabled?: boolean; onSelect: (type: WatchPartyReactionType) => void; onClose: () => void; error?: string | null}> = ({disabled, onSelect, onClose, error}) => {
  const [selected, setSelected] = useState<WatchPartyReactionType | null>(null); const busy = useRef(false);
  const select = (type: WatchPartyReactionType) => { if (disabled || busy.current) return; busy.current = true; setSelected(type); onSelect(type); setTimeout(() => { busy.current = false; }, 250); };
  return <View style={styles.selector} testID="watch-party-reaction-selector" accessibilityViewIsModal>
    <View style={styles.selectorHeader}><Text style={styles.selectorTitle}>React</Text><TouchableOpacity onPress={onClose} style={styles.closeButton} role="button" accessibilityLabel="Close reactions" testID="watch-party-reaction-close"><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
    <View style={styles.reactionGrid}>{WATCH_PARTY_REACTIONS.map((reaction, index) => <TouchableOpacity key={reaction.type} disabled={disabled} hasTVPreferredFocus={index === 0} onPress={() => select(reaction.type)} style={[styles.reactionButton, selected === reaction.type && styles.reactionSelected, disabled && styles.reactionDisabled]} role="button" accessibilityLabel={reaction.label} testID={`watch-party-reaction-${reaction.type}`}><Text style={styles.emoji}>{reaction.value}</Text><Text style={styles.reactionLabel}>{reaction.label}</Text></TouchableOpacity>)}</View>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>;
};
