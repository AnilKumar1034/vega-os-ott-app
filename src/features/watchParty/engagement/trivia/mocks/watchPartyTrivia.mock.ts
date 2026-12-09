/**
 * Watch Party Mock Trivia Question Bank (Day 6)
 * Deterministic sample movie & entertainment trivia questions for local mock mode.
 * Clearly labeled as mock sample data; does not claim live catalog generation.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyTriviaCategory,
  WatchPartyTriviaDifficulty,
  WatchPartyTriviaQuestion,
} from '../types/watchPartyTrivia.types';

export interface MockTriviaBankItem {
  id: string;
  category: WatchPartyTriviaCategory;
  difficulty: WatchPartyTriviaDifficulty;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const MOCK_TRIVIA_QUESTION_BANK: readonly MockTriviaBankItem[] = [
  {
    id: 'mq_1',
    category: 'DIRECTORS',
    difficulty: 'easy',
    questionText: 'Who directed the 1994 classic "Pulp Fiction"?',
    options: ['Martin Scorsese', 'Quentin Tarantino', 'Christopher Nolan', 'Steven Spielberg'],
    correctIndex: 1,
    explanation: 'Quentin Tarantino directed and co-wrote Pulp Fiction (1994).',
  },
  {
    id: 'mq_2',
    category: 'DIRECTORS',
    difficulty: 'easy',
    questionText: 'Which filmmaker directed "Inception" and "Interstellar"?',
    options: ['Denis Villeneuve', 'Ridley Scott', 'Christopher Nolan', 'James Cameron'],
    correctIndex: 2,
    explanation: 'Christopher Nolan directed both Inception (2010) and Interstellar (2014).',
  },
  {
    id: 'mq_3',
    category: 'DIRECTORS',
    difficulty: 'medium',
    questionText: 'Who directed the 2019 Best Picture winner "Parasite"?',
    options: ['Bong Joon-ho', 'Park Chan-wook', 'Hirokazu Kore-eda', 'Lee Chang-dong'],
    correctIndex: 0,
    explanation: 'Bong Joon-ho directed Parasite, winning four Academy Awards.',
  },
  {
    id: 'mq_4',
    category: 'ACTORS',
    difficulty: 'easy',
    questionText: 'Which actor played Tony Stark / Iron Man in the Marvel Cinematic Universe?',
    options: ['Chris Evans', 'Robert Downey Jr.', 'Mark Ruffalo', 'Chris Hemsworth'],
    correctIndex: 1,
    explanation: 'Robert Downey Jr. portrayed Tony Stark starting in Iron Man (2008).',
  },
  {
    id: 'mq_5',
    category: 'ACTORS',
    difficulty: 'easy',
    questionText: 'Who starred as Neo in "The Matrix" (1999)?',
    options: ['Keanu Reeves', 'Laurence Fishburne', 'Hugo Weaving', 'Brad Pitt'],
    correctIndex: 0,
    explanation: 'Keanu Reeves played Thomas Anderson / Neo in The Matrix.',
  },
  {
    id: 'mq_6',
    category: 'ACTORS',
    difficulty: 'medium',
    questionText: 'Which actress won an Oscar for her role in "La La Land" (2016)?',
    options: ['Natalie Portman', 'Emma Stone', 'Amy Adams', 'Jessica Chastain'],
    correctIndex: 1,
    explanation: 'Emma Stone won the Academy Award for Best Actress for La La Land.',
  },
  {
    id: 'mq_7',
    category: 'CHARACTERS',
    difficulty: 'easy',
    questionText: 'What is the name of the main character in "Toy Story"?',
    options: ['Buzz Lightyear', 'Woody', 'Rex', 'Slinky'],
    correctIndex: 1,
    explanation: 'Sheriff Woody is the lead cowboy toy in Toy Story.',
  },
  {
    id: 'mq_8',
    category: 'CHARACTERS',
    difficulty: 'easy',
    questionText: 'Which fictional detective lives at 221B Baker Street?',
    options: ['Hercule Poirot', 'Sherlock Holmes', 'Philip Marlowe', 'Sam Spade'],
    correctIndex: 1,
    explanation: 'Sherlock Holmes resides at 221B Baker Street in London.',
  },
  {
    id: 'mq_9',
    category: 'CHARACTERS',
    difficulty: 'medium',
    questionText: 'In "The Lion King", what is the name of Simba’s father?',
    options: ['Scar', 'Mufasa', 'Rafiki', 'Zazu'],
    correctIndex: 1,
    explanation: 'Mufasa is the king of the Pride Lands and Simba’s father.',
  },
  {
    id: 'mq_10',
    category: 'RELEASE_YEARS',
    difficulty: 'easy',
    questionText: 'In which year was the original "Jurassic Park" released?',
    options: ['1990', '1993', '1996', '1999'],
    correctIndex: 1,
    explanation: 'Steven Spielberg’s Jurassic Park was released in 1993.',
  },
  {
    id: 'mq_11',
    category: 'RELEASE_YEARS',
    difficulty: 'medium',
    questionText: 'In which year was "The Dark Knight" released?',
    options: ['2005', '2008', '2010', '2012'],
    correctIndex: 1,
    explanation: 'The Dark Knight was released in July 2008.',
  },
  {
    id: 'mq_12',
    category: 'RELEASE_YEARS',
    difficulty: 'medium',
    questionText: 'When was the first "Avatar" movie released in theaters?',
    options: ['2007', '2009', '2011', '2013'],
    correctIndex: 1,
    explanation: 'James Cameron’s Avatar debuted in December 2009.',
  },
  {
    id: 'mq_13',
    category: 'MOVIE_KNOWLEDGE',
    difficulty: 'easy',
    questionText: 'Which animated film features the song "Let It Go"?',
    options: ['Moana', 'Frozen', 'Tangled', 'Brave'],
    correctIndex: 1,
    explanation: '"Let It Go" is performed by Elsa in Disney’s Frozen (2013).',
  },
  {
    id: 'mq_14',
    category: 'MOVIE_KNOWLEDGE',
    difficulty: 'medium',
    questionText: 'Which 1994 film features the line "Life is like a box of chocolates"?',
    options: ['The Shawshank Redemption', 'Forrest Gump', 'Goodfellas', 'The Green Mile'],
    correctIndex: 1,
    explanation: 'Tom Hanks’s character Forrest Gump says this iconic line.',
  },
  {
    id: 'mq_15',
    category: 'MOVIE_KNOWLEDGE',
    difficulty: 'hard',
    questionText: 'Which film won the very first Academy Award for Best Animated Feature?',
    options: ['Monsters, Inc.', 'Shrek', 'Spirited Away', 'Finding Nemo'],
    correctIndex: 1,
    explanation: 'Shrek won the inaugural Best Animated Feature Oscar in 2002.',
  },
  {
    id: 'mq_16',
    category: 'GENERAL_ENTERTAINMENT',
    difficulty: 'easy',
    questionText: 'What is the name of the fictional African nation in "Black Panther"?',
    options: ['Genosha', 'Wakanda', 'Sokovia', 'Latveria'],
    correctIndex: 1,
    explanation: 'Wakanda is the technologically advanced nation in Black Panther.',
  },
  {
    id: 'mq_17',
    category: 'GENERAL_ENTERTAINMENT',
    difficulty: 'easy',
    questionText: 'Which streaming series is set in the fictional town of Hawkins, Indiana?',
    options: ['Dark', 'Stranger Things', 'The OA', 'Twin Peaks'],
    correctIndex: 1,
    explanation: 'Stranger Things is set in Hawkins, Indiana.',
  },
  {
    id: 'mq_18',
    category: 'GENERAL_ENTERTAINMENT',
    difficulty: 'medium',
    questionText: 'Who composed the iconic score for "Star Wars" and "Jaws"?',
    options: ['Hans Zimmer', 'John Williams', 'Howard Shore', 'Danny Elfman'],
    correctIndex: 1,
    explanation: 'John Williams composed both Star Wars and Jaws.',
  },
];

export const selectMockTriviaQuestions = (
  triviaSessionId: string,
  category: WatchPartyTriviaCategory,
  questionCount: number,
  pointsPerQuestion: number,
  timeLimitSeconds: number,
  difficulty?: WatchPartyTriviaDifficulty,
): WatchPartyTriviaQuestion[] => {
  const byCategory = MOCK_TRIVIA_QUESTION_BANK.filter(
    q => q.category === category && (!difficulty || q.difficulty === difficulty),
  );
  const pool =
    byCategory.length >= questionCount
      ? byCategory
      : [
          ...byCategory,
          ...MOCK_TRIVIA_QUESTION_BANK.filter(q => q.category !== category),
        ];

  const selected = pool.slice(0, questionCount);
  const nowIso = new Date().toISOString();

  return selected.map((item, idx) => {
    const questionId = `tq_${triviaSessionId}_${idx + 1}_${item.id}`;
    const options = item.options.map((text, optIdx) => ({
      optionId: `topt_${questionId}_${optIdx + 1}`,
      optionText: text,
      displayOrder: optIdx,
    }));
    return {
      questionId,
      triviaSessionId,
      questionText: item.questionText,
      questionType: 'multiple_choice',
      options,
      correctOptionId: options[item.correctIndex].optionId,
      explanation: item.explanation,
      category: item.category,
      difficulty: item.difficulty,
      displayOrder: idx,
      points: pointsPerQuestion,
      timeLimitSeconds,
      questionStatus: 'DRAFT',
      createdAt: nowIso,
    };
  });
};
