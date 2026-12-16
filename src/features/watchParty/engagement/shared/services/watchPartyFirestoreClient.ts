/**
 * Watch Party Firestore Client (Firebase Day 1–6)
 * Reuses existing Firebase App initialization pattern without duplicating apps.
 * Uses authenticatedFirestoreFetch (getStoredSession().idToken + auto-refresh)
 * for Cloud Functions and Firestore REST calls so REST-authenticated users work seamlessly.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {connectFirestoreEmulator, getFirestore, type Firestore} from 'firebase/firestore';
import {connectFunctionsEmulator, getFunctions, type Functions} from 'firebase/functions';
import {firebaseConfig} from '../../../../../config/firebaseConfig';
import {
  authenticatedFirestoreFetch,
  getStoredSession,
} from '../../../../../services/authService';

let cachedFirestore: Firestore | null = null;
let cachedFunctions: Functions | null = null;

const shouldUseEmulator = (): boolean =>
  typeof __DEV__ !== 'undefined' &&
  __DEV__ &&
  typeof process !== 'undefined' &&
  process.env?.USE_FIREBASE_EMULATOR === 'true';

export const getWatchPartyFirebaseApp = (): FirebaseApp => {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
};

export const getWatchPartyFirestore = (): Firestore => {
  if (!cachedFirestore) {
    cachedFirestore = getFirestore(getWatchPartyFirebaseApp());
    if (shouldUseEmulator()) {
      connectFirestoreEmulator(cachedFirestore, '127.0.0.1', 8080);
    }
  }
  return cachedFirestore;
};

export const getWatchPartyFunctions = (): Functions => {
  if (!cachedFunctions) {
    cachedFunctions = getFunctions(getWatchPartyFirebaseApp());
    if (shouldUseEmulator()) {
      connectFunctionsEmulator(cachedFunctions, '127.0.0.1', 5001);
    }
  }
  return cachedFunctions;
};

export const callWatchPartyFunction = async <TReq, TRes = unknown>(
  functionName: string,
  data: TReq,
): Promise<TRes> => {
  const baseUrl = shouldUseEmulator()
    ? `http://127.0.0.1:5001/${firebaseConfig.projectId}/us-central1/${functionName}`
    : `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net/${functionName}`;

  const response = await authenticatedFirestoreFetch(baseUrl, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({data}),
  });

  const json = (await response.json().catch(() => ({}))) as {
    result?: TRes;
    error?: {message?: string; status?: string};
  };

  if (!response.ok || json.error) {
    const msg = json.error?.message || `Cloud Function ${functionName} failed (${response.status})`;
    const err = new Error(msg) as Error & {code?: string};
    err.code = json.error?.status?.toLowerCase() ?? 'unknown';
    throw err;
  }

  return (json.result ?? json) as TRes;
};

const decodeFirestoreValue = (val: Record<string, unknown>): unknown => {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as {values?: Record<string, unknown>[]}).values ?? [];
    return arr.map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as {fields?: Record<string, Record<string, unknown>>}).fields ?? {};
    const out: Record<string, unknown> = {};
    Object.keys(fields).forEach(k => {
      out[k] = decodeFirestoreValue(fields[k]);
    });
    return out;
  }
  return undefined;
};

export const decodeFirestoreRestDoc = (
  doc: {fields?: Record<string, Record<string, unknown>>},
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const fields = doc.fields ?? {};
  Object.keys(fields).forEach(k => {
    out[k] = decodeFirestoreValue(fields[k]);
  });
  return out;
};

export const fetchWatchPartyFirestoreCollection = async (
  collectionPath: string,
): Promise<Record<string, unknown>[]> => {
  const base = shouldUseEmulator()
    ? `http://127.0.0.1:8080/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`
    : `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

  const response = await authenticatedFirestoreFetch(`${base}/${collectionPath}?pageSize=20`);
  if (!response.ok) {
    return [];
  }
  const json = (await response.json().catch(() => ({}))) as {
    documents?: Array<{fields?: Record<string, Record<string, unknown>>}>;
  };
  return (json.documents ?? []).map(decodeFirestoreRestDoc);
};

export const logWatchPartyAuthToken = async (): Promise<string | null> => {
  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    return null;
  }
  try {
    const stored = await getStoredSession();
    const token =
      stored?.idToken ??
      (await getAuth(getWatchPartyFirebaseApp()).currentUser?.getIdToken()) ??
      null;
    if (token) {
      console.log('FIREBASE_ID_TOKEN:', token);
      return token;
    }
    return null;
  } catch {
    return null;
  }
};
