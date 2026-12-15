/**
 * Watch Party Recovery Retry & Snapshot Versioning Utilities (Firebase Day 5)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {RecoveryErrorClassification} from '../types/engagementRecovery.types';

const PERMANENT_ERROR_CODES = new Set([
  'permission-denied',
  'unauthenticated',
  'failed-precondition',
  'not-found',
  'already-exists',
  'invalid-argument',
  'deadline-exceeded',
]);

export const classifyFirebaseRecoveryError = (
  error: unknown,
): RecoveryErrorClassification => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code ?? '').toLowerCase()
      : '';
  const stripped = code.replace(/^functions\//, '').replace(/^firestore\//, '');
  if (PERMANENT_ERROR_CODES.has(stripped)) {
    return 'permanent';
  }
  return 'transient';
};

export const computeBackoffDelayMs = (
  attempt: number,
  baseMs = 500,
  maxMs = 8000,
): number => {
  const safeAttempt = Math.max(0, attempt);
  return Math.min(maxMs, baseMs * Math.pow(2, safeAttempt));
};

export const isNewerTimestamp = (
  incomingIso: string | undefined,
  currentIso: string | undefined,
): boolean => {
  if (!incomingIso) {
    return false;
  }
  if (!currentIso) {
    return true;
  }
  const inc = Date.parse(incomingIso);
  const cur = Date.parse(currentIso);
  if (!Number.isFinite(inc) || !Number.isFinite(cur)) {
    return true;
  }
  return inc >= cur;
};
