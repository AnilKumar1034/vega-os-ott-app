"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.completeTriviaSession = exports.revealTriviaAnswer = exports.submitTriviaAnswer = exports.lockTriviaQuestion = exports.publishTriviaQuestion = exports.startTriviaSession = exports.createTriviaSession = exports.simulateDevPollVote = exports.closePoll = exports.submitPollVote = exports.publishPoll = exports.createPoll = exports.registerWatchPartyRoom = void 0;
const admin = require("firebase-admin");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
var authorization_1 = require("./watchParty/engagement/services/authorization");
Object.defineProperty(exports, "registerWatchPartyRoom", { enumerable: true, get: function () { return authorization_1.registerWatchPartyRoom; } });
var pollFunctions_1 = require("./watchParty/engagement/polls/pollFunctions");
Object.defineProperty(exports, "createPoll", { enumerable: true, get: function () { return pollFunctions_1.createPoll; } });
Object.defineProperty(exports, "publishPoll", { enumerable: true, get: function () { return pollFunctions_1.publishPoll; } });
Object.defineProperty(exports, "submitPollVote", { enumerable: true, get: function () { return pollFunctions_1.submitPollVote; } });
Object.defineProperty(exports, "closePoll", { enumerable: true, get: function () { return pollFunctions_1.closePoll; } });
Object.defineProperty(exports, "simulateDevPollVote", { enumerable: true, get: function () { return pollFunctions_1.simulateDevPollVote; } });
var triviaFunctions_1 = require("./watchParty/engagement/trivia/triviaFunctions");
Object.defineProperty(exports, "createTriviaSession", { enumerable: true, get: function () { return triviaFunctions_1.createTriviaSession; } });
Object.defineProperty(exports, "startTriviaSession", { enumerable: true, get: function () { return triviaFunctions_1.startTriviaSession; } });
Object.defineProperty(exports, "publishTriviaQuestion", { enumerable: true, get: function () { return triviaFunctions_1.publishTriviaQuestion; } });
Object.defineProperty(exports, "lockTriviaQuestion", { enumerable: true, get: function () { return triviaFunctions_1.lockTriviaQuestion; } });
Object.defineProperty(exports, "submitTriviaAnswer", { enumerable: true, get: function () { return triviaFunctions_1.submitTriviaAnswer; } });
Object.defineProperty(exports, "revealTriviaAnswer", { enumerable: true, get: function () { return triviaFunctions_1.revealTriviaAnswer; } });
Object.defineProperty(exports, "completeTriviaSession", { enumerable: true, get: function () { return triviaFunctions_1.completeTriviaSession; } });
//# sourceMappingURL=index.js.map