/**
 * Watch Party Firestore Serializers (Firebase Day 1)
 * Type-safe conversion between Firestore documents and application domain models.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyPoll, WatchPartyPollVote} from '../../polls/types/watchPartyPoll.types';
import {
  FirestorePoll,
  FirestorePollVote,
} from '../../polls/types/watchPartyPoll.firestore.types';
import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaParticipantScore,
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaSession,
} from '../../trivia/types/watchPartyTrivia.types';
import {
  FirestoreTriviaAnswer,
  FirestoreTriviaQuestion,
  FirestoreTriviaScore,
  FirestoreTriviaSession,
} from '../../trivia/types/watchPartyTrivia.firestore.types';
import {
  assertValidFirestoreId,
  FirestoreTimestampLike,
} from '../types/watchPartyEngagement.firestore.types';

export const toIsoString = (value: FirestoreTimestampLike | null | undefined): string | undefined => {
  if (!value) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof (value as {toDate?: () => Date}).toDate === 'function') {
    return (value as {toDate: () => Date}).toDate().toISOString();
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    const ms = value.seconds * 1000 + Math.floor((value.nanoseconds ?? 0) / 1_000_000);
    return new Date(ms).toISOString();
  }
  return undefined;
};

export const deserializeFirestorePoll = (doc: FirestorePoll): WatchPartyPoll => {
  assertValidFirestoreId(doc.pollId, 'pollId');
  assertValidFirestoreId(doc.roomId, 'roomId');
  return {
    pollId: doc.pollId,
    clientPollId: doc.clientPollId,
    roomId: doc.roomId,
    roomSessionId: doc.roomSessionId,
    createdByParticipantId: doc.createdByParticipantId,
    createdByRole: doc.createdByRole,
    question: doc.question,
    options: doc.options ?? [],
    pollStatus: doc.pollStatus,
    createdAt: toIsoString(doc.createdAt) ?? new Date(0).toISOString(),
    publishedAt: toIsoString(doc.publishedAt),
    expiresAt: toIsoString(doc.expiresAt),
    closedAt: toIsoString(doc.closedAt),
    canceledAt: toIsoString(doc.canceledAt),
    totalVoteCount: doc.totalVoteCount ?? 0,
    resultsVisibility: doc.resultsVisibility ?? 'AFTER_CLOSE',
    votePolicy: doc.votePolicy ?? 'SINGLE_VOTE',
    correlationId: doc.correlationId,
    schemaVersion: 1,
  };
};

export const serializePollToFirestore = (poll: WatchPartyPoll): FirestorePoll => {
  assertValidFirestoreId(poll.pollId, 'pollId');
  assertValidFirestoreId(poll.roomId, 'roomId');
  return {
    pollId: poll.pollId,
    clientPollId: poll.clientPollId,
    roomId: poll.roomId,
    roomSessionId: poll.roomSessionId,
    createdByParticipantId: poll.createdByParticipantId,
    createdByRole: poll.createdByRole,
    question: poll.question,
    options: poll.options,
    pollStatus: poll.pollStatus,
    createdAt: poll.createdAt,
    publishedAt: poll.publishedAt ?? null,
    expiresAt: poll.expiresAt ?? null,
    closedAt: poll.closedAt ?? null,
    canceledAt: poll.canceledAt ?? null,
    updatedAt: new Date().toISOString(),
    totalVoteCount: poll.totalVoteCount,
    resultsVisibility: poll.resultsVisibility,
    votePolicy: poll.votePolicy,
    correlationId: poll.correlationId,
    schemaVersion: 1,
  };
};

export const deserializeFirestorePollVote = (doc: FirestorePollVote): WatchPartyPollVote => {
  assertValidFirestoreId(doc.voteId, 'voteId');
  assertValidFirestoreId(doc.pollId, 'pollId');
  assertValidFirestoreId(doc.roomId, 'roomId');
  return {
    voteId: doc.voteId,
    clientVoteId: doc.clientVoteId,
    pollId: doc.pollId,
    roomId: doc.roomId,
    roomSessionId: doc.roomSessionId,
    participantId: doc.participantId,
    optionId: doc.selectedOptionId,
    submittedAt: toIsoString(doc.submittedAt) ?? new Date(0).toISOString(),
    updatedAt: toIsoString(doc.updatedAt),
    correlationId: doc.correlationId,
    voteStatus: doc.voteStatus,
  };
};

export const deserializeFirestoreTriviaSession = (
  doc: FirestoreTriviaSession,
): WatchPartyTriviaSession => {
  assertValidFirestoreId(doc.triviaSessionId, 'triviaSessionId');
  assertValidFirestoreId(doc.roomId, 'roomId');
  return {
    triviaSessionId: doc.triviaSessionId,
    clientSessionId: doc.clientSessionId,
    roomId: doc.roomId,
    roomSessionId: doc.roomSessionId,
    createdByParticipantId: doc.createdByParticipantId,
    sessionStatus: doc.sessionStatus,
    sessionTitle: doc.sessionTitle,
    category: doc.category,
    difficulty: doc.difficulty,
    questionCount: doc.questionCount,
    currentQuestionIndex: doc.currentQuestionIndex,
    questionDurationSeconds: doc.questionDurationSeconds,
    scoringConfiguration: doc.scoringConfiguration,
    createdAt: toIsoString(doc.createdAt) ?? new Date(0).toISOString(),
    startedAt: toIsoString(doc.startedAt),
    endedAt: toIsoString(doc.endedAt),
    canceledAt: toIsoString(doc.canceledAt),
    correlationId: doc.correlationId,
    schemaVersion: 1,
  };
};

export const deserializeFirestoreTriviaQuestion = (
  doc: FirestoreTriviaQuestion,
): WatchPartyTriviaPublicQuestion => {
  assertValidFirestoreId(doc.questionId, 'questionId');
  assertValidFirestoreId(doc.triviaSessionId, 'triviaSessionId');
  return {
    questionId: doc.questionId,
    triviaSessionId: doc.triviaSessionId,
    questionText: doc.questionText,
    questionType: doc.questionType,
    options: doc.options ?? [],
    category: doc.category,
    difficulty: doc.difficulty,
    displayOrder: doc.displayOrder,
    points: doc.points,
    timeLimitSeconds: doc.timeLimitSeconds,
    questionStatus: doc.questionStatus,
    publishedAt: toIsoString(doc.publishedAt),
    deadlineAt: toIsoString(doc.deadlineAt),
  };
};

export const deserializeFirestoreTriviaAnswer = (
  doc: FirestoreTriviaAnswer,
): WatchPartyTriviaAnswer => {
  assertValidFirestoreId(doc.answerId, 'answerId');
  assertValidFirestoreId(doc.questionId, 'questionId');
  return {
    answerId: doc.answerId,
    clientAnswerId: doc.clientAnswerId,
    triviaSessionId: doc.triviaSessionId,
    questionId: doc.questionId,
    roomId: doc.roomId,
    roomSessionId: doc.roomSessionId,
    participantId: doc.participantId,
    selectedOptionId: doc.selectedOptionId,
    submittedAt: toIsoString(doc.submittedAt) ?? new Date(0).toISOString(),
    updatedAt: toIsoString(doc.updatedAt),
    isCorrect: doc.isCorrect,
    pointsAwarded: doc.pointsAwarded,
    responseStatus: doc.responseStatus,
    correlationId: doc.correlationId,
  };
};

export const deserializeFirestoreTriviaScore = (
  doc: FirestoreTriviaScore,
): WatchPartyTriviaParticipantScore => {
  assertValidFirestoreId(doc.triviaSessionId, 'triviaSessionId');
  assertValidFirestoreId(doc.participantId, 'participantId');
  return {
    triviaSessionId: doc.triviaSessionId,
    participantId: doc.participantId,
    displayName: doc.displayName,
    totalPoints: doc.totalPoints ?? 0,
    correctAnswers: doc.correctAnswers ?? 0,
    incorrectAnswers: doc.incorrectAnswers ?? 0,
    unansweredQuestions: doc.unansweredQuestions ?? 0,
    totalAnsweredQuestions: doc.totalAnsweredQuestions ?? 0,
    accuracyPercentage: doc.accuracyPercentage ?? 0,
    rank: doc.rank ?? 1,
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
};
