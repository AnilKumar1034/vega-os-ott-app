import React, {useEffect, useRef, useState} from 'react';
import {Animated, Text, View} from 'react-native';
import {analyticsService} from '../../../../../analytics';
import {WATCH_PARTY_REACTION_LIMITS} from '../constants/watchPartyReaction.constants';
import {WatchPartyReactionAnimationManager} from '../services/watchPartyReactionAnimationManager';
import {WatchPartyReaction} from '../types/watchPartyReaction.types';
import {styles} from './WatchPartyReaction.styles';

const Floating: React.FC<{item: any; onComplete: (id: string) => void}> = ({item, onComplete}) => {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => { const animation = Animated.timing(value, {toValue: 1, duration: WATCH_PARTY_REACTION_LIMITS.animationDurationMs, useNativeDriver: true}); animation.start(({finished}) => { if (finished) onComplete(item.id); }); return () => animation.stop(); }, [item.id, onComplete, value]);
  return <Animated.View pointerEvents="none" style={[styles.floating, {right: 34 + item.lane * 54, bottom: 150 + item.lane * 62, opacity: value.interpolate({inputRange: [0, .15, .8, 1], outputRange: [0, 1, 1, 0]}), transform: [{translateY: value.interpolate({inputRange: [0, 1], outputRange: [18, -70]})}, {scale: value.interpolate({inputRange: [0, .15, 1], outputRange: [.75, 1, .9]})}]}]}><Text style={styles.floatingEmoji}>{item.reaction.reactionValue}</Text></Animated.View>;
};
export const WatchPartyReactionOverlay: React.FC<{reactions: WatchPartyReaction[]; maximumActive: number}> = ({reactions, maximumActive}) => {
  const manager = useRef(new WatchPartyReactionAnimationManager()).current; const [items, setItems] = useState<any[]>([]);
  useEffect(() => { reactions.forEach(reaction => { const item = manager.add(reaction, maximumActive); if (item) { setItems(manager.list()); analyticsService.track('watch_party_reaction_overlay_shown' as any, {reaction_type: reaction.reactionType}).catch(() => {}); } }); }, [manager, maximumActive, reactions]);
  useEffect(() => () => manager.reset(), [manager]);
  const complete = (id: string) => { manager.remove(id); setItems(manager.list()); };
  return <View pointerEvents="none" style={styles.overlay} testID="watch-party-reaction-overlay">{items.map(item => <Floating key={item.id} item={item} onComplete={complete} />)}</View>;
};
