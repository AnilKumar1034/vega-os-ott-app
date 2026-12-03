/**
 * Watch Party Poll Constants (Day 5)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyPollStatus} from '../types/watchPartyPoll.types';

export const WATCH_PARTY_POLL_LIMITS = {
  minQuestionLength: 3,
  maxQuestionLength: 140,
  minOptions: 2,
  defaultMaxOptions: 4,
  minOptionLength: 1,
  maxOptionLength: 60,
  minDurationSeconds: 15,
  maxDurationSeconds: 600,
  maxPollHistoryPerRoom: 20,
} as const;

export const WATCH_PARTY_POLL_ALLOWED_TRANSITIONS: Record<
  WatchPartyPollStatus,
  readonly WatchPartyPollStatus[]
> = {
  DRAFT: ['ACTIVE', 'CANCELED'],
  ACTIVE: ['CLOSED', 'EXPIRED', 'CANCELED'],
  CLOSED: [],
  EXPIRED: [],
  CANCELED: [],
};

export const WATCH_PARTY_POLL_TEST_IDS = {
  panel: 'watch-party-poll-panel',
  createButton: 'watch-party-poll-create-button',
  createForm: 'watch-party-poll-create-form',
  questionInput: 'watch-party-poll-question-input',
  optionInputPrefix: 'watch-party-poll-option-input-',
  addOptionButton: 'watch-party-poll-add-option-button',
  removeOptionPrefix: 'watch-party-poll-remove-option-',
  previewToggle: 'watch-party-poll-preview-toggle',
  publishButton: 'watch-party-poll-publish-button',
  cancelCreateButton: 'watch-party-poll-cancel-create-button',
  activeCard: 'watch-party-poll-active-card',
  optionButtonPrefix: 'watch-party-poll-option-',
  submitVoteButton: 'watch-party-poll-submit-vote-button',
  closePollButton: 'watch-party-poll-close-button',
  resultsContainer: 'watch-party-poll-results',
  resultItemPrefix: 'watch-party-poll-result-item-',
  emptyState: 'watch-party-poll-empty-state',
  errorBanner: 'watch-party-poll-error-banner',
} as const;
