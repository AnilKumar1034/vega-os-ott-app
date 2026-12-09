/**
 * Watch Party Trivia Scoring & Leaderboard Service (Day 6)
 * Pure scoring calculation, tie-aware ranking, and leaderboard projection.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaLeaderboard,
  WatchPartyTriviaParticipantScore,
  WatchPartyTriviaQuestion,
  WatchPartyTriviaSession,
} from '../types/watchPartyTrivia.types';

export interface TriviaParticipantIdentity {
  participantId: string;
  displayName: string;
}

export const calculateTriviaLeaderboard = (
  session: WatchPartyTriviaSession,
  questions: readonly WatchPartyTriviaQuestion[],
  answers: readonly WatchPartyTriviaAnswer[],
  participants: readonly TriviaParticipantIdentity[],
  nowIso: string = new Date().toISOString(),
): WatchPartyTriviaLeaderboard => {
  const completedOrRevealedCount = questions.filter(
    q => q.questionStatus === 'REVEALED' || q.questionStatus === 'COMPLETED',
  ).length;

  const scoresByParticipant = new Map<string, WatchPartyTriviaParticipantScore>();

  for (const p of participants) {
    scoresByParticipant.set(p.participantId, {
      triviaSessionId: session.triviaSessionId,
      participantId: p.participantId,
      displayName: p.displayName,
      totalPoints: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      unansweredQuestions: completedOrRevealedCount,
      totalAnsweredQuestions: 0,
      accuracyPercentage: 0,
      rank: 1,
      updatedAt: nowIso,
    });
  }

  for (const ans of answers) {
    if (
      ans.triviaSessionId !== session.triviaSessionId ||
      ans.responseStatus !== 'accepted'
    ) {
      continue;
    }
    let entry = scoresByParticipant.get(ans.participantId);
    if (!entry) {
      entry = {
        triviaSessionId: session.triviaSessionId,
        participantId: ans.participantId,
        displayName: 'Participant',
        totalPoints: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        unansweredQuestions: completedOrRevealedCount,
        totalAnsweredQuestions: 0,
        accuracyPercentage: 0,
        rank: 1,
        updatedAt: nowIso,
      };
      scoresByParticipant.set(ans.participantId, entry);
    }

    entry.totalAnsweredQuestions += 1;
    if (ans.isCorrect) {
      entry.correctAnswers += 1;
      entry.totalPoints += ans.pointsAwarded ?? 0;
    } else if (ans.isCorrect === false) {
      entry.incorrectAnswers += 1;
    }
  }

  const entries = Array.from(scoresByParticipant.values()).map(e => {
    const unanswered = Math.max(0, completedOrRevealedCount - e.totalAnsweredQuestions);
    const accuracyPercentage =
      e.totalAnsweredQuestions > 0
        ? Math.round((e.correctAnswers / e.totalAnsweredQuestions) * 100)
        : 0;
    return {
      ...e,
      unansweredQuestions: unanswered,
      accuracyPercentage,
    };
  });

  entries.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    if (b.correctAnswers !== a.correctAnswers) {
      return b.correctAnswers - a.correctAnswers;
    }
    return a.participantId.localeCompare(b.participantId);
  });

  // Assign equal ranks for ties
  let currentRank = 1;
  for (let i = 0; i < entries.length; i += 1) {
    if (i > 0) {
      const prev = entries[i - 1];
      const curr = entries[i];
      if (
        curr.totalPoints !== prev.totalPoints ||
        curr.correctAnswers !== prev.correctAnswers
      ) {
        currentRank = i + 1;
      }
    }
    entries[i].rank = currentRank;
  }

  const topPoints = entries.length > 0 ? entries[0].totalPoints : 0;
  const winnerParticipantIds =
    topPoints > 0
      ? entries.filter(e => e.rank === 1).map(e => e.participantId)
      : [];

  return {
    triviaSessionId: session.triviaSessionId,
    roomId: session.roomId,
    roomSessionId: session.roomSessionId,
    entries,
    winnerParticipantIds,
    isTie: winnerParticipantIds.length > 1,
    isFinal: session.sessionStatus === 'COMPLETED',
    calculatedAt: nowIso,
  };
};
