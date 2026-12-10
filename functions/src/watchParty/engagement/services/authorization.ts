import * as admin from 'firebase-admin';
import {HttpsError} from 'firebase-functions/v2/https';

export interface AuthorizedCaller {
  uid: string;
  roomId: string;
  participantId: string;
  isHost: boolean;
}

export const assertAuthenticated = (auth: {uid: string} | undefined): string => {
  if (!auth || !auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  return auth.uid;
};

export const assertRoomMember = async (
  db: admin.firestore.Firestore,
  roomId: string,
  uid: string,
): Promise<AuthorizedCaller> => {
  if (!roomId || typeof roomId !== 'string' || roomId.includes('/')) {
    throw new HttpsError('invalid-argument', 'Valid roomId is required.');
  }
  const roomRef = db.doc(`watchPartyRooms/${roomId}`);
  const roomSnap = await roomRef.get();
  if (!roomSnap.exists) {
    throw new HttpsError('not-found', 'Watch Party room not found.');
  }
  const roomData = roomSnap.data() ?? {};
  if (roomData.status === 'closed' || roomData.status === 'expired') {
    throw new HttpsError('failed-precondition', 'Watch Party room is closed or expired.');
  }

  const participantSnap = await roomRef.collection('participants').doc(uid).get();
  if (!participantSnap.exists) {
    throw new HttpsError('permission-denied', 'Caller is not a member of this room.');
  }
  const participantData = participantSnap.data() ?? {};
  const isHost =
    roomData.hostId === uid ||
    roomData.hostUserId === uid ||
    participantData.role === 'host';

  return {
    uid,
    roomId,
    participantId: participantData.id ?? uid,
    isHost,
  };
};

export const assertHost = async (
  db: admin.firestore.Firestore,
  roomId: string,
  uid: string,
): Promise<AuthorizedCaller> => {
  const caller = await assertRoomMember(db, roomId, uid);
  if (!caller.isHost) {
    throw new HttpsError('permission-denied', 'Only the Watch Party host can perform this action.');
  }
  return caller;
};
