/**
 * Notification Error Normalization & Retry Classification (Day 2)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {NotificationErrorCode} from '../types/notification.types';

export class NotificationError extends Error {
  public readonly code: NotificationErrorCode;
  public readonly retryable: boolean;
  public readonly statusCode?: number;

  constructor(
    code: NotificationErrorCode,
    message: string,
    options?: {retryable?: boolean; statusCode?: number},
  ) {
    super(message);
    this.name = 'NotificationError';
    this.code = code;
    this.retryable = options?.retryable ?? isRetryableErrorCode(code);
    this.statusCode = options?.statusCode;
  }
}

export const isRetryableErrorCode = (code: NotificationErrorCode): boolean =>
  code === 'NETWORK_ERROR' || code === 'SERVICE_UNAVAILABLE';

export const mapFirestoreRestError = (
  status: number,
  rawMessage?: string,
): NotificationError => {
  const message = rawMessage?.trim() || `Firestore request failed (${status})`;

  if (status === 401 || /UNAUTHENTICATED/i.test(message)) {
    return new NotificationError('UNAUTHENTICATED', message, {
      retryable: false,
      statusCode: status,
    });
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(message)) {
    return new NotificationError('PERMISSION_DENIED', message, {
      retryable: false,
      statusCode: status,
    });
  }
  if (status === 404 || /NOT_FOUND/i.test(message)) {
    return new NotificationError('NOT_FOUND', message, {
      retryable: false,
      statusCode: status,
    });
  }
  if (status === 400 || /INVALID_ARGUMENT/i.test(message)) {
    return new NotificationError('INVALID_ARGUMENT', message, {
      retryable: false,
      statusCode: status,
    });
  }
  if (status === 409 || /ALREADY_EXISTS/i.test(message)) {
    return new NotificationError('DUPLICATE_NOTIFICATION', message, {
      retryable: false,
      statusCode: status,
    });
  }
  if (status === 503 || status === 504 || status === 429) {
    return new NotificationError('SERVICE_UNAVAILABLE', message, {
      retryable: true,
      statusCode: status,
    });
  }
  return new NotificationError('UNKNOWN_ERROR', message, {
    retryable: status >= 500,
    statusCode: status,
  });
};

export const normalizeNotificationError = (
  error: unknown,
): NotificationError => {
  if (error instanceof NotificationError) {
    return error;
  }
  if (error instanceof Error) {
    const msg = error.message || 'Unknown notification error';
    if (/Invalid notification/i.test(msg)) {
      return new NotificationError('INVALID_ARGUMENT', msg, {
        retryable: false,
      });
    }
    if (/NETWORK_REQUEST_FAILED|Network request failed|Failed to fetch/i.test(msg)) {
      return new NotificationError('NETWORK_ERROR', msg, {retryable: true});
    }
    if (/PERMISSION_DENIED/i.test(msg)) {
      return new NotificationError('PERMISSION_DENIED', msg, {
        retryable: false,
      });
    }
    if (/UNAUTHENTICATED/i.test(msg)) {
      return new NotificationError('UNAUTHENTICATED', msg, {retryable: false});
    }
    if (/NOT_FOUND/i.test(msg)) {
      return new NotificationError('NOT_FOUND', msg, {retryable: false});
    }
    return new NotificationError('UNKNOWN_ERROR', msg, {retryable: false});
  }
  return new NotificationError('UNKNOWN_ERROR', String(error), {
    retryable: false,
  });
};
