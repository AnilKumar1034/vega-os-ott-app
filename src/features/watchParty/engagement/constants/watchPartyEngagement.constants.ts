import {WatchPartyEngagementSettings} from '../types/watchPartyEngagement.types';

export const WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS: WatchPartyEngagementSettings = {
  chatEnabled: true, reactionsEnabled: true, activityFeedEnabled: true, pollsEnabled: true,
  triviaEnabled: true, participantPollCreationEnabled: false, allowVoteChanges: false,
  maximumMessageLength: 280, maximumMessagesPerMinute: 12, maximumReactionsPerMinute: 20,
  maximumActiveReactions: 24, maximumActivityFeedEntries: 50, maximumPollOptions: 6,
  maximumActivePolls: 1, maximumTriviaQuestions: 20,
};

export const WATCH_PARTY_ENGAGEMENT_LIMITS = {
  maxDeduplicationEntries: 200,
  maxEventAgeMs: 5 * 60 * 1000,
  maxSubscriptionsPerRoom: 10,
} as const;
