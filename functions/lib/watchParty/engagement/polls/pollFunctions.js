"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.simulateDevPollVote = exports.closePoll = exports.submitPollVote = exports.publishPoll = exports.createPoll = void 0;
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
const authorization_1 = require("../services/authorization");
const db = () => admin.firestore();
exports.createPoll = (0, https_1.onCall)(async (request) => {
    const uid = (0, authorization_1.assertAuthenticated)(request.auth);
    const { roomId, pollId, question, options, roomSessionId, resultsVisibility, votePolicy, correlationId } = request.data ?? {};
    const caller = await (0, authorization_1.assertHost)(db(), roomId, uid);
    if (!pollId || typeof question !== 'string' || !question.trim() || !Array.isArray(options) || options.length < 2) {
        throw new https_1.HttpsError('invalid-argument', 'Valid pollId, question, and at least 2 options are required.');
    }
    const pollRef = db().doc(`watchPartyRooms/${roomId}/polls/${pollId}`);
    const existing = await pollRef.get();
    if (existing.exists) {
        return existing.data();
    }
    const now = admin.firestore.FieldValue.serverTimestamp();
    const pollDoc = {
        pollId,
        roomId,
        roomSessionId: roomSessionId ?? `session_${roomId}`,
        createdByParticipantId: caller.participantId,
        createdByRole: 'host',
        question: question.trim(),
        options,
        pollStatus: 'DRAFT',
        createdAt: now,
        updatedAt: now,
        totalVoteCount: 0,
        resultsVisibility: resultsVisibility ?? 'AFTER_CLOSE',
        votePolicy: votePolicy ?? 'SINGLE_VOTE',
        correlationId: correlationId ?? `cf_${Date.now()}`,
        schemaVersion: 1,
    };
    await pollRef.set(pollDoc);
    return pollDoc;
});
exports.publishPoll = (0, https_1.onCall)(async (request) => {
    const uid = (0, authorization_1.assertAuthenticated)(request.auth);
    const { roomId, pollId } = request.data ?? {};
    await (0, authorization_1.assertHost)(db(), roomId, uid);
    const pollRef = db().doc(`watchPartyRooms/${roomId}/polls/${pollId}`);
    return db().runTransaction(async (tx) => {
        const snap = await tx.get(pollRef);
        if (!snap.exists) {
            throw new https_1.HttpsError('not-found', 'Poll not found.');
        }
        const data = snap.data();
        if (data.pollStatus === 'ACTIVE') {
            return { pollStatus: 'ACTIVE', idempotent: true };
        }
        if (data.pollStatus !== 'DRAFT') {
            throw new https_1.HttpsError('failed-precondition', `Cannot publish poll from ${data.pollStatus}.`);
        }
        tx.update(pollRef, {
            pollStatus: 'ACTIVE',
            publishedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { pollStatus: 'ACTIVE' };
    });
});
exports.submitPollVote = (0, https_1.onCall)(async (request) => {
    const uid = (0, authorization_1.assertAuthenticated)(request.auth);
    const { roomId, pollId, optionId, clientVoteId, correlationId } = request.data ?? {};
    const caller = await (0, authorization_1.assertRoomMember)(db(), roomId, uid);
    if (!pollId || !optionId) {
        throw new https_1.HttpsError('invalid-argument', 'pollId and optionId are required.');
    }
    const pollRef = db().doc(`watchPartyRooms/${roomId}/polls/${pollId}`);
    const voteRef = pollRef.collection('votes').doc(caller.participantId);
    return db().runTransaction(async (tx) => {
        const [pollSnap, voteSnap] = await Promise.all([tx.get(pollRef), tx.get(voteRef)]);
        if (!pollSnap.exists) {
            throw new https_1.HttpsError('not-found', 'Poll not found.');
        }
        const poll = pollSnap.data();
        if (poll.pollStatus !== 'ACTIVE') {
            throw new https_1.HttpsError('failed-precondition', 'Poll is not active.');
        }
        const validOption = Array.isArray(poll.options) && poll.options.some((o) => o.optionId === optionId);
        if (!validOption) {
            throw new https_1.HttpsError('invalid-argument', 'Invalid poll optionId.');
        }
        if (voteSnap.exists) {
            const existingVote = voteSnap.data();
            if (clientVoteId && existingVote.clientVoteId === clientVoteId) {
                return { accepted: true, idempotent: true };
            }
            if (poll.votePolicy !== 'ALLOW_CHANGE') {
                throw new https_1.HttpsError('already-exists', 'Participant has already voted.');
            }
            tx.update(voteRef, {
                selectedOptionId: optionId,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            return { accepted: true, updated: true };
        }
        tx.set(voteRef, {
            voteId: `vote_${caller.participantId}_${Date.now()}`,
            clientVoteId: clientVoteId ?? null,
            pollId,
            roomId,
            roomSessionId: poll.roomSessionId,
            participantId: caller.participantId,
            userId: uid,
            selectedOptionId: optionId,
            submittedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            correlationId: correlationId ?? `cf_vote_${Date.now()}`,
            voteStatus: 'accepted',
        });
        tx.update(pollRef, {
            totalVoteCount: admin.firestore.FieldValue.increment(1),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { accepted: true };
    });
});
exports.closePoll = (0, https_1.onCall)(async (request) => {
    const uid = (0, authorization_1.assertAuthenticated)(request.auth);
    const { roomId, pollId } = request.data ?? {};
    await (0, authorization_1.assertHost)(db(), roomId, uid);
    const pollRef = db().doc(`watchPartyRooms/${roomId}/polls/${pollId}`);
    return db().runTransaction(async (tx) => {
        const snap = await tx.get(pollRef);
        if (!snap.exists) {
            throw new https_1.HttpsError('not-found', 'Poll not found.');
        }
        const data = snap.data();
        if (data.pollStatus === 'CLOSED') {
            return { pollStatus: 'CLOSED', idempotent: true };
        }
        if (data.pollStatus !== 'ACTIVE') {
            throw new https_1.HttpsError('failed-precondition', `Cannot close poll from ${data.pollStatus}.`);
        }
        tx.update(pollRef, {
            pollStatus: 'CLOSED',
            closedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { pollStatus: 'CLOSED' };
    });
});
exports.simulateDevPollVote = (0, https_1.onCall)(async (request) => {
    const uid = (0, authorization_1.assertAuthenticated)(request.auth);
    const { roomId, pollId, optionId, delta } = request.data ?? {};
    await (0, authorization_1.assertRoomMember)(db(), roomId, uid);
    if (!pollId || !optionId || (delta !== 1 && delta !== -1)) {
        throw new https_1.HttpsError('invalid-argument', 'pollId, optionId, and delta (1 or -1) are required.');
    }
    const pollRef = db().doc(`watchPartyRooms/${roomId}/polls/${pollId}`);
    const votesCol = pollRef.collection('votes');
    return db().runTransaction(async (tx) => {
        const pollSnap = await tx.get(pollRef);
        if (!pollSnap.exists) {
            throw new https_1.HttpsError('not-found', 'Poll not found.');
        }
        const poll = pollSnap.data();
        if (poll.pollStatus !== 'ACTIVE') {
            throw new https_1.HttpsError('failed-precondition', 'Poll is not active.');
        }
        if (delta === 1) {
            const simId = `dev_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            tx.set(votesCol.doc(simId), {
                voteId: `vote_${simId}`,
                pollId,
                roomId,
                roomSessionId: poll.roomSessionId ?? `session_${roomId}`,
                participantId: simId,
                userId: uid,
                selectedOptionId: optionId,
                submittedAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                correlationId: `cf_sim_${Date.now()}`,
                voteStatus: 'accepted',
            });
            tx.update(pollRef, {
                totalVoteCount: admin.firestore.FieldValue.increment(1),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            return { updated: true, delta: 1 };
        }
        const existingSnap = await votesCol
            .where('selectedOptionId', '==', optionId)
            .limit(1)
            .get();
        if (existingSnap.empty) {
            return { updated: false, delta: 0 };
        }
        tx.delete(existingSnap.docs[0].ref);
        tx.update(pollRef, {
            totalVoteCount: admin.firestore.FieldValue.increment(-1),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { updated: true, delta: -1 };
    });
});
//# sourceMappingURL=pollFunctions.js.map