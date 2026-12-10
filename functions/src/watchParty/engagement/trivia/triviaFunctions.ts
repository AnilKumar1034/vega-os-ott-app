import * as admin from 'firebase-admin';
import {HttpsError, onCall} from 'firebase-functions/v2/https';
import {
  assertAuthenticated,
  assertHost,
  assertRoomMember,
} from '../services/authorization';

const db = () => admin.firestore();

export const createTriviaSession = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, session} = request.data ?? {};
  const caller = await assertHost(db(), roomId, uid);

  if (!session?.triviaSessionId) {
    throw new HttpsError('invalid-argument', 'Valid triviaSessionId is required.');
  }

  const ref = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${session.triviaSessionId}`);
  const existing = await ref.get();
  if (existing.exists) {
    return existing.data();
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  const docData = {
    ...session,
    roomId,
    createdByParticipantId: caller.participantId,
    sessionStatus: 'READY',
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(docData);
  return docData;
});

export const startTriviaSession = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, sessionId} = request.data ?? {};
  await assertHost(db(), roomId, uid);

  const ref = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${sessionId}`);
  return db().runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Trivia session not found.');
    }
    const data = snap.data()!;
    if (data.sessionStatus === 'ACTIVE') {
      return {sessionStatus: 'ACTIVE', idempotent: true};
    }
    if (data.sessionStatus !== 'READY' && data.sessionStatus !== 'DRAFT') {
      throw new HttpsError('failed-precondition', `Cannot start from ${data.sessionStatus}.`);
    }
    tx.update(ref, {
      sessionStatus: 'ACTIVE',
      startedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return {sessionStatus: 'ACTIVE'};
  });
});

export const publishTriviaQuestion = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, sessionId, question, questionIndex, correctOptionId, explanation} =
    request.data ?? {};
  await assertHost(db(), roomId, uid);

  if (!question?.questionId || !correctOptionId) {
    throw new HttpsError('invalid-argument', 'questionId and correctOptionId are required.');
  }

  const sessionRef = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${sessionId}`);
  const qRef = sessionRef.collection('questions').doc(question.questionId);
  const secretRef = sessionRef.collection('questionSecrets').doc(question.questionId);

  await db().runTransaction(async tx => {
    const sSnap = await tx.get(sessionRef);
    if (!sSnap.exists || sSnap.data()!.sessionStatus !== 'ACTIVE') {
      throw new HttpsError('failed-precondition', 'Trivia session is not active.');
    }
    const now = admin.firestore.FieldValue.serverTimestamp();
    // Public question NEVER contains correctOptionId or explanation
    tx.set(qRef, {
      questionId: question.questionId,
      triviaSessionId: sessionId,
      roomId,
      questionText: question.questionText,
      questionType: question.questionType ?? 'multiple_choice',
      options: question.options,
      category: question.category,
      difficulty: question.difficulty,
      displayOrder: question.displayOrder,
      points: question.points ?? 100,
      timeLimitSeconds: question.timeLimitSeconds ?? 20,
      questionStatus: 'ANSWERING',
      publishedAt: now,
      deadlineAt: question.deadlineAt ?? null,
      createdAt: now,
    });
    // Privileged secret document
    tx.set(secretRef, {
      questionId: question.questionId,
      triviaSessionId: sessionId,
      roomId,
      correctOptionId,
      explanation: explanation ?? null,
    });
    tx.update(sessionRef, {
      currentQuestionIndex: questionIndex ?? 0,
      updatedAt: now,
    });
  });

  return {published: true, questionId: question.questionId};
});

export const lockTriviaQuestion = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, sessionId, questionId} = request.data ?? {};
  await assertHost(db(), roomId, uid);

  const qRef = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${sessionId}/questions/${questionId}`);
  await qRef.update({
    questionStatus: 'LOCKED',
    lockedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return {locked: true};
});

export const submitTriviaAnswer = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, sessionId, questionId, selectedOptionId, clientAnswerId, correlationId} =
    request.data ?? {};
  const caller = await assertRoomMember(db(), roomId, uid);

  const sessionRef = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${sessionId}`);
  const qRef = sessionRef.collection('questions').doc(questionId);
  const answerRef = sessionRef.collection('answers').doc(`${questionId}_${caller.participantId}`);

  return db().runTransaction(async tx => {
    const [sSnap, qSnap, aSnap] = await Promise.all([
      tx.get(sessionRef),
      tx.get(qRef),
      tx.get(answerRef),
    ]);
    if (!sSnap.exists || sSnap.data()!.sessionStatus !== 'ACTIVE') {
      throw new HttpsError('failed-precondition', 'Trivia session is not active.');
    }
    if (!qSnap.exists) {
      throw new HttpsError('not-found', 'Question not found.');
    }
    const qData = qSnap.data()!;
    if (qData.questionStatus !== 'ANSWERING') {
      throw new HttpsError('failed-precondition', 'Question is not accepting answers.');
    }
    if (qData.deadlineAt && Date.now() > Date.parse(qData.deadlineAt)) {
      throw new HttpsError('deadline-exceeded', 'Question deadline has passed.');
    }
    const validOption = Array.isArray(qData.options) && qData.options.some((o: {optionId: string}) => o.optionId === selectedOptionId);
    if (!validOption) {
      throw new HttpsError('invalid-argument', 'Invalid option.');
    }
    if (aSnap.exists) {
      const existing = aSnap.data()!;
      if (clientAnswerId && existing.clientAnswerId === clientAnswerId) {
        return {accepted: true, idempotent: true};
      }
      throw new HttpsError('already-exists', 'Answer already submitted.');
    }

    tx.set(answerRef, {
      answerId: `ans_${caller.participantId}_${Date.now()}`,
      clientAnswerId: clientAnswerId ?? null,
      triviaSessionId: sessionId,
      questionId,
      roomId,
      roomSessionId: sSnap.data()!.roomSessionId,
      participantId: caller.participantId,
      userId: uid,
      selectedOptionId,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      responseStatus: 'accepted',
      correlationId: correlationId ?? `cf_ans_${Date.now()}`,
    });
    return {accepted: true};
  });
});

export const revealTriviaAnswer = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, sessionId, questionId} = request.data ?? {};
  await assertHost(db(), roomId, uid);

  const sessionRef = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${sessionId}`);
  const qRef = sessionRef.collection('questions').doc(questionId);
  const secretRef = sessionRef.collection('questionSecrets').doc(questionId);

  const [qSnap, secretSnap, answersSnap] = await Promise.all([
    qRef.get(),
    secretRef.get(),
    sessionRef.collection('answers').where('questionId', '==', questionId).get(),
  ]);

  if (!qSnap.exists || !secretSnap.exists) {
    throw new HttpsError('not-found', 'Question or secret not found.');
  }
  const qData = qSnap.data()!;
  const secret = secretSnap.data()!;
  const points = qData.points ?? 100;

  await db().runTransaction(async tx => {
    for (const ansDoc of answersSnap.docs) {
      const ans = ansDoc.data();
      if (ans.evaluated) {
        continue;
      }
      const isCorrect = ans.selectedOptionId === secret.correctOptionId;
      const pointsAwarded = isCorrect ? points : 0;
      tx.update(ansDoc.ref, {
        isCorrect,
        pointsAwarded,
        evaluated: true,
      });

      const scoreRef = sessionRef.collection('scores').doc(ans.participantId);
      tx.set(
        scoreRef,
        {
          triviaSessionId: sessionId,
          participantId: ans.participantId,
          totalPoints: admin.firestore.FieldValue.increment(pointsAwarded),
          correctAnswers: admin.firestore.FieldValue.increment(isCorrect ? 1 : 0),
          incorrectAnswers: admin.firestore.FieldValue.increment(isCorrect ? 0 : 1),
          totalAnsweredQuestions: admin.firestore.FieldValue.increment(1),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        {merge: true},
      );
    }

    tx.update(qRef, {
      questionStatus: 'REVEALED',
      revealedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return {revealed: true, correctOptionId: secret.correctOptionId};
});

export const completeTriviaSession = onCall(async request => {
  const uid = assertAuthenticated(request.auth);
  const {roomId, sessionId} = request.data ?? {};
  await assertHost(db(), roomId, uid);

  const sessionRef = db().doc(`watchPartyRooms/${roomId}/triviaSessions/${sessionId}`);
  const scoresSnap = await sessionRef.collection('scores').orderBy('totalPoints', 'desc').get();

  const entries = scoresSnap.docs.map(d => d.data());
  const topScore = entries.length > 0 ? entries[0].totalPoints ?? 0 : 0;
  const winnerParticipantIds =
    topScore > 0
      ? entries.filter(e => (e.totalPoints ?? 0) === topScore).map(e => e.participantId)
      : [];

  await db().runTransaction(async tx => {
    tx.update(sessionRef, {
      sessionStatus: 'COMPLETED',
      endedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.set(sessionRef.collection('results').doc('final'), {
      triviaSessionId: sessionId,
      roomId,
      winnerParticipantIds,
      isTie: winnerParticipantIds.length > 1,
      isFinal: true,
      calculatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return {completed: true, winnerParticipantIds};
});
