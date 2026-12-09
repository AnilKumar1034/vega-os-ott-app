/**
 * Watch Party Trivia Repository Contract (Firebase Day 1)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaParticipantScore,
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaSession,
} from './watchPartyTrivia.types';

export interface WatchPartyTriviaRepository {
  getSession(roomId: string, sessionId: string): Promise<WatchPartyTriviaSession | null>;
  getSessions(roomId: string): Promise<WatchPartyTriviaSession[]>;
  getQuestions(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaPublicQuestion[]>;
  getParticipantAnswer(
    roomId: string,
    sessionId: string,
    questionId: string,
    participantId: string,
  ): Promise<WatchPartyTriviaAnswer | null>;
  getScores(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaParticipantScore[]>;
}
