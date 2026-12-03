/**
 * Watch Party Unified Engagement Panel Styles (Day 4)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {StyleSheet} from 'react-native';

export const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    right: 30,
    top: 70,
    bottom: 55,
    width: 380,
    backgroundColor: 'rgba(12, 16, 25, 0.96)',
    borderColor: '#00E5FF',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    zIndex: 30,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  closeButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#354052',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  closeButtonFocused: {
    borderColor: '#38BDF8',
    backgroundColor: '#1E2A38',
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E2633',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabButtonActive: {
    backgroundColor: '#006F87',
    borderColor: '#00E5FF',
  },
  tabButtonFocused: {
    borderColor: '#38BDF8',
  },
  tabText: {
    color: '#B8C0CC',
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
  },
  hiddenPane: {
    display: 'none',
  },
  visiblePane: {
    flex: 1,
  },
});
