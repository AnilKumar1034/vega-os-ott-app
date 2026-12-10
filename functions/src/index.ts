import * as admin from 'firebase-admin';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

export {
  createPoll,
  publishPoll,
  submitPollVote,
  closePoll,
} from './watchParty/engagement/polls/pollFunctions';

export {
  createTriviaSession,
  startTriviaSession,
  publishTriviaQuestion,
  lockTriviaQuestion,
  submitTriviaAnswer,
  revealTriviaAnswer,
  completeTriviaSession,
} from './watchParty/engagement/trivia/triviaFunctions';
