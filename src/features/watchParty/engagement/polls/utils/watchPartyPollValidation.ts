/**
 * Watch Party Poll Validation & Lifecycle Transitions (Day 5)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WATCH_PARTY_POLL_ALLOWED_TRANSITIONS,
  WATCH_PARTY_POLL_LIMITS,
} from '../constants/watchPartyPoll.constants';
import {
  WatchPartyPoll,
  WatchPartyPollCreateInput,
  WatchPartyPollOption,
  WatchPartyPollStatus,
} from '../types/watchPartyPoll.types';

export const normalizePollText = (text: string): string =>
  text.trim().replace(/\s+/g, ' ');

export const canTransitionPollStatus = (
  from: WatchPartyPollStatus,
  to: WatchPartyPollStatus,
): boolean => {
  return WATCH_PARTY_POLL_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
};

export const validatePollQuestion = (question: unknown): string | null => {
  if (typeof question !== 'string') {
    return 'Poll question must be a string.';
  }
  const normalized = normalizePollText(question);
  if (!normalized) {
    return 'Poll question cannot be empty.';
  }
  if (normalized.length < WATCH_PARTY_POLL_LIMITS.minQuestionLength) {
    return `Poll question must be at least ${WATCH_PARTY_POLL_LIMITS.minQuestionLength} characters.`;
  }
  if (normalized.length > WATCH_PARTY_POLL_LIMITS.maxQuestionLength) {
    return `Poll question cannot exceed ${WATCH_PARTY_POLL_LIMITS.maxQuestionLength} characters.`;
  }
  return null;
};

export const validatePollOptions = (
  options: unknown,
  maxOptions: number = WATCH_PARTY_POLL_LIMITS.defaultMaxOptions,
): string | null => {
  if (!Array.isArray(options)) {
    return 'Poll options must be an array.';
  }
  if (options.length < WATCH_PARTY_POLL_LIMITS.minOptions) {
    return `Poll must have at least ${WATCH_PARTY_POLL_LIMITS.minOptions} options.`;
  }
  if (options.length > maxOptions) {
    return `Poll cannot have more than ${maxOptions} options.`;
  }

  const seenTexts = new Set<string>();
  const seenIds = new Set<string>();

  for (let i = 0; i < options.length; i += 1) {
    const opt = options[i] as Partial<WatchPartyPollOption> | undefined;
    if (!opt || typeof opt.optionText !== 'string') {
      return `Option ${i + 1} is invalid.`;
    }
    const normalized = normalizePollText(opt.optionText);
    if (!normalized) {
      return `Option ${i + 1} cannot be empty.`;
    }
    if (normalized.length > WATCH_PARTY_POLL_LIMITS.maxOptionLength) {
      return `Option ${i + 1} cannot exceed ${WATCH_PARTY_POLL_LIMITS.maxOptionLength} characters.`;
    }
    const dedupKey = normalized.toLowerCase();
    if (seenTexts.has(dedupKey)) {
      return 'Duplicate poll options are not allowed.';
    }
    seenTexts.add(dedupKey);

    if (opt.optionId !== undefined) {
      if (typeof opt.optionId !== 'string' || !opt.optionId.trim()) {
        return `Option ${i + 1} has an invalid optionId.`;
      }
      if (seenIds.has(opt.optionId)) {
        return 'Duplicate option IDs are not allowed.';
      }
      seenIds.add(opt.optionId);
    }

    if (
      opt.displayOrder !== undefined &&
      (typeof opt.displayOrder !== 'number' || !Number.isInteger(opt.displayOrder) || opt.displayOrder < 0)
    ) {
      return `Option ${i + 1} has an invalid displayOrder.`;
    }
  }

  return null;
};

export const validatePollCreateInput = (
  input: WatchPartyPollCreateInput,
  maxOptions: number,
): string | null => {
  const qErr = validatePollQuestion(input.question);
  if (qErr) {
    return qErr;
  }
  const oErr = validatePollOptions(input.options, maxOptions);
  if (oErr) {
    return oErr;
  }
  if (input.durationSeconds !== undefined) {
    if (
      typeof input.durationSeconds !== 'number' ||
      !Number.isFinite(input.durationSeconds) ||
      input.durationSeconds < WATCH_PARTY_POLL_LIMITS.minDurationSeconds ||
      input.durationSeconds > WATCH_PARTY_POLL_LIMITS.maxDurationSeconds
    ) {
      return `Poll duration must be between ${WATCH_PARTY_POLL_LIMITS.minDurationSeconds} and ${WATCH_PARTY_POLL_LIMITS.maxDurationSeconds} seconds.`;
    }
  }
  return null;
};

export const isPollExpiredAt = (poll: Pick<WatchPartyPoll, 'pollStatus' | 'expiresAt'>, nowMs: number = Date.now()): boolean => {
  if (poll.pollStatus === 'EXPIRED') {
    return true;
  }
  if (!poll.expiresAt) {
    return false;
  }
  const expiryMs = Date.parse(poll.expiresAt);
  return Number.isFinite(expiryMs) && nowMs >= expiryMs;
};
