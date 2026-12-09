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
  subscribeToSession(
    roomId: string,
    sessionId: string,
    onSession: (session: WatchPartyTriviaSession | null) => void,
    onError?: (error: Error) => void,
  ): () => void;
  subscribeToQuestions(
    roomId: string,
    sessionId: string,
    onQuestions: (questions: WatchPartyTriviaPublicQuestion[]) => void,
    onError?: (error: Error) => void,
  ): () => void;
  createSession(session: WatchPartyTriviaSession): Promise<WatchPartyTriviaSession>;
  startSession(roomId: string, sessionId: string): Promise<void>;
  publishQuestion(
    roomId: string,
    sessionId: string,
    question: WatchPartyTriviaPublicQuestion,
    questionIndex: number,
  ): Promise<void>;
  lockQuestion(roomId: string, sessionId: string, questionId: string): Promise<void>;
  completeSession(roomId: string, sessionId: string): Promise<void>;
  submitAnswer(
    answer: WatchPartyTriviaAnswer,
    userId?: string,
    profileId?: string,
  ): Promise<void>;
}
