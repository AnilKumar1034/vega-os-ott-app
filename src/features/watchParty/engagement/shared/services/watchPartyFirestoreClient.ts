/**
 * Watch Party Firestore Client (Firebase Day 1 + Day 4)
 * Reuses existing Firebase App initialization pattern without duplicating apps.
 * Connects to local Firebase Emulators in __DEV__ mode.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {connectFirestoreEmulator, getFirestore, type Firestore} from 'firebase/firestore';
import {connectFunctionsEmulator, getFunctions, type Functions} from 'firebase/functions';
import {firebaseConfig} from '../../../../../config/firebaseConfig';

let cachedFirestore: Firestore | null = null;
let cachedFunctions: Functions | null = null;

export const getWatchPartyFirebaseApp = (): FirebaseApp => {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
};

export const getWatchPartyFirestore = (): Firestore => {
  if (!cachedFirestore) {
    cachedFirestore = getFirestore(getWatchPartyFirebaseApp());
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      connectFirestoreEmulator(cachedFirestore, '127.0.0.1', 8080);
    }
  }
  return cachedFirestore;
};

export const getWatchPartyFunctions = (): Functions => {
  if (!cachedFunctions) {
    cachedFunctions = getFunctions(getWatchPartyFirebaseApp());
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      connectFunctionsEmulator(cachedFunctions, '127.0.0.1', 5001);
    }
  }
  return cachedFunctions;
};
