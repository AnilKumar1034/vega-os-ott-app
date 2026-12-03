/**
 * Watch Party Activity Ordering & Formatting Utilities (Day 4)
 * Deterministic chronological ordering without fabricating server sequence numbers.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyActivityEntry} from '../types/watchPartyActivity.types';

export const compareActivityEntries = (
  a: WatchPartyActivityEntry,
  b: WatchPartyActivityEntry,
): number => {
  if (
    typeof a.eventSequence === 'number' &&
    typeof b.eventSequence === 'number' &&
    a.eventSequence !== b.eventSequence
  ) {
    return a.eventSequence - b.eventSequence;
  }
  const timeA = Date.parse(a.eventTimestamp) || 0;
  const timeB = Date.parse(b.eventTimestamp) || 0;
  if (timeA !== timeB) {
    return timeA - timeB;
  }
  return a.activityId.localeCompare(b.activityId);
};

export const formatActivityTimestamp = (timestamp?: string): string => {
  if (!timestamp) return '';
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return '';
  try {
    return new Date(parsed).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};
