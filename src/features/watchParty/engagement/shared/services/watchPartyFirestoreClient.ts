/**
 * Watch Party Firestore Client (Firebase Day 1)
 * Reuses existing Firebase App initialization pattern without duplicating apps.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {getFirestore, type Firestore} from 'firebase/firestore';
import {firebaseConfig} from '../../../../../config/firebaseConfig';

let cachedFirestore: Firestore | null = null;

export const getWatchPartyFirebaseApp = (): FirebaseApp => {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
};

export const getWatchPartyFirestore = (): Firestore => {
  if (!cachedFirestore) {
    cachedFirestore = getFirestore(getWatchPartyFirebaseApp());
  }
  return cachedFirestore;
};
