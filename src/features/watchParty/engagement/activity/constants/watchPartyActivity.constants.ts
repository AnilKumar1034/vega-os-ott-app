/**
 * Watch Party Activity Feed Constants (Day 4)
 * LogiXstream Amazon Vega OS React Native Application
 */

export const WATCH_PARTY_ACTIVITY_LIMITS = {
  /** Practical default bounded in-memory activity entries for Vega TV. */
  maxEntries: 100,
  /** Default page size for initial activity retrieval. */
  defaultPageSize: 30,
} as const;

export const WATCH_PARTY_ACTIVITY_TEST_IDS = {
  engagementPanel: 'watch-party-engagement-panel',
  chatTab: 'watch-party-engagement-tab-chat',
  activityTab: 'watch-party-engagement-tab-activity',
  closeButton: 'watch-party-engagement-close',
  activityPanel: 'watch-party-activity-panel',
  activityList: 'watch-party-activity-list',
  activityEmpty: 'watch-party-activity-empty',
  activityLoading: 'watch-party-activity-loading',
  activityError: 'watch-party-activity-error',
  newItemsIndicator: 'watch-party-activity-new-items',
} as const;
