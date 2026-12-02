import {StyleSheet} from 'react-native';
export const styles = StyleSheet.create({
  selector: {position: 'absolute', top: 70, right: 36, width: 310, backgroundColor: 'rgba(12, 17, 28, 0.96)', borderColor: '#00E5FF', borderWidth: 1, borderRadius: 12, padding: 14, zIndex: 45},
  selectorHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}, selectorTitle: {color: '#FFF', fontSize: 16, fontWeight: '700'}, closeButton: {padding: 7, borderRadius: 5, backgroundColor: '#264257'}, closeText: {color: '#FFF', fontSize: 11},
  reactionGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8}, reactionButton: {width: 66, minHeight: 68, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,.3)', backgroundColor: 'rgba(255,255,255,.08)'}, reactionSelected: {borderColor: '#FFF', backgroundColor: '#006F87', transform: [{scale: 1.06}]}, reactionDisabled: {opacity: .45}, emoji: {fontSize: 26}, reactionLabel: {color: '#FFF', fontSize: 9, marginTop: 3}, error: {color: '#FFB4AB', marginTop: 8, fontSize: 10},
  overlay: {...StyleSheet.absoluteFillObject, zIndex: 9}, floating: {position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(10, 14, 24, .8)', alignItems: 'center', justifyContent: 'center'}, floatingEmoji: {fontSize: 27},
});
