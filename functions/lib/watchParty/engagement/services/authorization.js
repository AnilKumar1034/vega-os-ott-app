"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerWatchPartyRoom = exports.assertHost = exports.assertRoomMember = exports.assertAuthenticated = void 0;
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
const assertAuthenticated = (auth) => {
    if (!auth || !auth.uid) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication is required.');
    }
    return auth.uid;
};
exports.assertAuthenticated = assertAuthenticated;
const assertRoomMember = async (db, roomId, uid) => {
    if (!roomId || typeof roomId !== 'string' || roomId.includes('/')) {
        throw new https_1.HttpsError('invalid-argument', 'Valid roomId is required.');
    }
    const roomRef = db.doc(`watchPartyRooms/${roomId}`);
    const roomSnap = await roomRef.get();
    if (!roomSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Watch Party room not found.');
    }
    const roomData = roomSnap.data() ?? {};
    if (roomData.status === 'closed' || roomData.status === 'expired') {
        throw new https_1.HttpsError('failed-precondition', 'Watch Party room is closed or expired.');
    }
    const participantSnap = await roomRef.collection('participants').doc(uid).get();
    if (!participantSnap.exists) {
        throw new https_1.HttpsError('permission-denied', 'Caller is not a member of this room.');
    }
    const participantData = participantSnap.data() ?? {};
    const isHost = roomData.hostId === uid ||
        roomData.hostUserId === uid ||
        participantData.role === 'host';
    return {
        uid,
        roomId,
        participantId: participantData.id ?? uid,
        isHost,
    };
};
exports.assertRoomMember = assertRoomMember;
const assertHost = async (db, roomId, uid) => {
    const caller = await (0, exports.assertRoomMember)(db, roomId, uid);
    if (!caller.isHost) {
        throw new https_1.HttpsError('permission-denied', 'Only the Watch Party host can perform this action.');
    }
    return caller;
};
exports.assertHost = assertHost;
exports.registerWatchPartyRoom = (0, https_1.onCall)(async (request) => {
    const uid = (0, exports.assertAuthenticated)(request.auth);
    const { roomId, participantId } = request.data ?? {};
    if (!roomId || typeof roomId !== 'string' || roomId.includes('/')) {
        throw new https_1.HttpsError('invalid-argument', 'Valid roomId is required.');
    }
    const db = admin.firestore();
    const roomRef = db.doc(`watchPartyRooms/${roomId}`);
    const participantRef = roomRef.collection('participants').doc(uid);
    await db.runTransaction(async (tx) => {
        const [roomSnap, partSnap] = await Promise.all([tx.get(roomRef), tx.get(participantRef)]);
        let isHost = false;
        if (!roomSnap.exists) {
            isHost = true;
            tx.set(roomRef, {
                id: roomId,
                hostId: uid,
                status: 'active',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
        else {
            const roomData = roomSnap.data() ?? {};
            isHost = roomData.hostId === uid || roomData.hostUserId === uid;
        }
        if (!partSnap.exists) {
            tx.set(participantRef, {
                id: participantId ?? uid,
                userId: uid,
                role: isHost ? 'host' : 'participant',
                joinedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
    });
    return { registered: true, roomId, uid };
});
//# sourceMappingURL=authorization.js.map