/**
 * Watch Party Firestore Client (Firebase Day 1 + Day 4)
 * Reuses existing Firebase App initialization pattern without duplicating apps.
 * Connects to local Firebase Emulators only when USE_FIREBASE_EMULATOR === 'true'.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {connectFirestoreEmulator, getFirestore, type Firestore} from 'firebase/firestore';
import {connectFunctionsEmulator, getFunctions, type Functions} from 'firebase/functions';
import {firebaseConfig} from '../../../../../config/firebaseConfig';
import {getStoredSession} from '../../../../../services/authService';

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
