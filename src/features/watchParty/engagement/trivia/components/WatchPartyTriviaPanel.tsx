/**
 * Watch Party Trivia Panel (Day 6)
 * TV-friendly trivia setup, question answering, answer reveal, and leaderboard.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useCallback, useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../../../../utils/inputUtils';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {
  WATCH_PARTY_TRIVIA_CATEGORIES,
  WATCH_PARTY_TRIVIA_LIMITS,
  WATCH_PARTY_TRIVIA_TEST_IDS,
} from '../constants/watchPartyTrivia.constants';
import {useWatchPartyTrivia} from '../hooks/useWatchPartyTrivia';
import {WatchPartyTriviaCategory, WatchPartyTriviaQuestion} from '../types/watchPartyTrivia.types';

interface WatchPartyTriviaPanelProps {
  context: WatchPartyEngagementContext;
}

export const WatchPartyTriviaPanel: React.FC<WatchPartyTriviaPanelProps> = ({context}) => {
  const {
    activeSession,
    activeQuestion,
    participantAnswer,
    leaderboard,
    error,
    isSubmitting,
    createAndStart,
    submitAnswer,
    revealAnswer,
    nextQuestion,
    endSession,
    clearError,
  } = useWatchPartyTrivia(context);

  const [isCreating, setIsCreating] = useState(false);
  const [category, setCategory] = useState<WatchPartyTriviaCategory>('MOVIE_KNOWLEDGE');
  const [questionCount, setQuestionCount] = useState<number>(
    WATCH_PARTY_TRIVIA_LIMITS.defaultQuestionsPerSession,
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const focusedKeyRef = useRef<string | null>(null);
  focusedKeyRef.current = focusedKey;

  useTVEventHandler((evt) => {
    if (!evt || !isKeyDown(evt.eventKeyAction)) return;
    if (isSelectEvent(evt.eventType?.toLowerCase())) {
      const key = focusedKeyRef.current;
      if (!key) return;
      if (key === 'create') {
        setIsCreating(true);
        clearError();
      } else if (key.startsWith('cat_')) {
        setCategory(key.slice(4) as any);
      } else if (key.startsWith('cnt_')) {
        const cnt = Number(key.slice(4));
        if (!Number.isNaN(cnt)) {
          setQuestionCount(cnt);
        }
      } else if (key === 'start') {
        handleStart();
      } else if (key === 'cancel_create') {
        setIsCreating(false);
      } else if (key.startsWith('opt_')) {
        setSelectedOptionId(key.slice(4));
      } else if (key === 'submit_answer') {
        handleSubmitAnswer();
      } else if (key === 'reveal_answer' && activeSession && activeQuestion) {
        revealAnswer(activeSession.triviaSessionId, activeQuestion.questionId);
      } else if (key === 'next_question' && activeSession) {
        nextQuestion(activeSession.triviaSessionId, activeSession.currentQuestionIndex + 1);
      } else if (key === 'end_trivia' && activeSession) {
        endSession(activeSession.triviaSessionId);
      }
    }
  });

  const isHost = context.participantRole === 'host';

  const handleStart = useCallback(async () => {
    clearError();
    const res = await createAndStart({category, questionCount});
    if (res.success) {
      setIsCreating(false);
    }
  }, [category, questionCount, createAndStart, clearError]);

  const handleSubmitAnswer = useCallback(async () => {
    if (!activeSession || !activeQuestion || !selectedOptionId) {
      return;
    }
    const res = await submitAnswer(
      activeSession.triviaSessionId,
      activeQuestion.questionId,
      selectedOptionId,
    );
    if (res.success) {
      setSelectedOptionId(null);
    }
  }, [activeSession, activeQuestion, selectedOptionId, submitAnswer]);

  const revealedQuestion =
    activeQuestion && 'correctOptionId' in activeQuestion
      ? (activeQuestion as WatchPartyTriviaQuestion)
      : null;

  return (
    <ScrollView style={styles.container} testID={WATCH_PARTY_TRIVIA_TEST_IDS.panel}>
      {error ? (
        <View style={styles.errorBanner} testID={WATCH_PARTY_TRIVIA_TEST_IDS.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {isHost && (!activeSession || activeSession.sessionStatus === 'COMPLETED') && !isCreating ? (
        <TouchableOpacity
          onPress={() => {
            setIsCreating(true);
            clearError();
          }}
          onFocus={() => setFocusedKey('create')}
          onBlur={() => setFocusedKey(null)}
          style={[styles.primaryButton, focusedKey === 'create' && styles.focusedButton]}
          testID={WATCH_PARTY_TRIVIA_TEST_IDS.createButton}
          accessibilityRole="button">
          <Text style={styles.primaryButtonText}>+ Start Movie Trivia</Text>
        </TouchableOpacity>
      ) : null}

      {isCreating ? (
        <View style={styles.card} testID={WATCH_PARTY_TRIVIA_TEST_IDS.createForm}>
          <Text style={styles.sectionTitle}>Configure Movie Trivia</Text>
          <Text style={styles.label}>Category</Text>
          <View style={styles.chipRow}>
            {WATCH_PARTY_TRIVIA_CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat.id}
                onFocus={() => setFocusedKey(`cat_${cat.id}`)}
                onBlur={() => setFocusedKey(null)}
                onPress={() => setCategory(cat.id)}
                style={[styles.chip, category === cat.id && styles.chipActive]}
                accessibilityRole="button">
                <Text style={styles.chipText}>{cat.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Questions: {questionCount}</Text>
          <View style={styles.chipRow}>
            {[3, 5, 10].map(cnt => (
              <TouchableOpacity
                key={cnt}
                onFocus={() => setFocusedKey(`cnt_${cnt}`)}
                onBlur={() => setFocusedKey(null)}
                onPress={() => setQuestionCount(cnt)}
                style={[styles.chip, questionCount === cnt && styles.chipActive]}
                accessibilityRole="button">
                <Text style={styles.chipText}>{cnt}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              onFocus={() => setFocusedKey('start')}
              onBlur={() => setFocusedKey(null)}
              onPress={handleStart}
              disabled={isSubmitting}
              style={styles.primaryButton}
              testID={WATCH_PARTY_TRIVIA_TEST_IDS.startButton}
              accessibilityRole="button">
              <Text style={styles.primaryButtonText}>Start Trivia</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onFocus={() => setFocusedKey('cancel_create')}
              onBlur={() => setFocusedKey(null)}
              onPress={() => setIsCreating(false)}
              style={styles.secondaryButton}
              testID={WATCH_PARTY_TRIVIA_TEST_IDS.cancelCreateButton}
              accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {activeSession && activeSession.sessionStatus === 'ACTIVE' && activeQuestion ? (
        <View style={styles.card} testID={WATCH_PARTY_TRIVIA_TEST_IDS.questionCard}>
          <Text style={styles.statusBadge}>
            Question {activeSession.currentQuestionIndex + 1} of {activeSession.questionCount} •{' '}
            {activeQuestion.points} pts
          </Text>
          <Text style={styles.questionText}>{activeQuestion.questionText}</Text>

          {activeQuestion.options.map(opt => {
            const isSelected = selectedOptionId === opt.optionId;
            const isAnswered = participantAnswer?.selectedOptionId === opt.optionId;
            const isCorrectOpt = revealedQuestion?.correctOptionId === opt.optionId;
            const disabled =
              activeQuestion.questionStatus !== 'ANSWERING' || Boolean(participantAnswer);
            return (
              <TouchableOpacity
                key={opt.optionId}
                disabled={disabled}
                onPress={() => setSelectedOptionId(opt.optionId)}
                onFocus={() => setFocusedKey(`opt_${opt.optionId}`)}
                onBlur={() => setFocusedKey(null)}
                style={[
                  styles.optionButton,
                  (isSelected || isAnswered) && styles.selectedOptionButton,
                  isCorrectOpt && styles.correctOptionButton,
                  focusedKey === `opt_${opt.optionId}` && styles.focusedButton,
                ]}
                testID={`${WATCH_PARTY_TRIVIA_TEST_IDS.optionButtonPrefix}${opt.optionId}`}
                accessibilityRole="button">
                <Text style={styles.optionText}>
                  {opt.optionText}
                  {isAnswered ? ' ✓' : ''}
                  {isCorrectOpt ? ' ✅' : ''}
                </Text>
              </TouchableOpacity>
            );
          })}

          {!participantAnswer &&
          activeQuestion.questionStatus === 'ANSWERING' &&
          selectedOptionId ? (
            <TouchableOpacity
              onFocus={() => setFocusedKey('submit_answer')}
              onBlur={() => setFocusedKey(null)}
              onPress={handleSubmitAnswer}
              disabled={isSubmitting}
              style={styles.primaryButton}
              testID={WATCH_PARTY_TRIVIA_TEST_IDS.submitAnswerButton}
              accessibilityRole="button">
              <Text style={styles.primaryButtonText}>Submit Answer</Text>
            </TouchableOpacity>
          ) : null}

          {revealedQuestion && participantAnswer ? (
            <Text style={styles.resultBanner}>
              {participantAnswer.isCorrect
                ? `Correct! +${participantAnswer.pointsAwarded} pts`
                : 'Incorrect — better luck next question!'}
            </Text>
          ) : null}

          {isHost ? (
            <View style={styles.actionRow}>
              {activeQuestion.questionStatus === 'ANSWERING' ? (
                <TouchableOpacity
                  hasTVPreferredFocus={Boolean(participantAnswer)}
                  onFocus={() => setFocusedKey('reveal_answer')}
                  onBlur={() => setFocusedKey(null)}
                  onPress={() =>
                    revealAnswer(activeSession.triviaSessionId, activeQuestion.questionId)
                  }
                  style={[styles.secondaryButton, focusedKey === 'reveal_answer' && styles.focusedButton]}
                  testID={WATCH_PARTY_TRIVIA_TEST_IDS.revealAnswerButton}
                  accessibilityRole="button">
                  <Text style={styles.secondaryButtonText}>Reveal Answer</Text>
                </TouchableOpacity>
              ) : null}

              {activeSession.currentQuestionIndex + 1 < activeSession.questionCount ? (
                <TouchableOpacity
                  hasTVPreferredFocus={activeQuestion.questionStatus === 'REVEALED'}
                  onFocus={() => setFocusedKey('next_question')}
                  onBlur={() => setFocusedKey(null)}
                  onPress={() =>
                    nextQuestion(
                      activeSession.triviaSessionId,
                      activeSession.currentQuestionIndex + 1,
                    )
                  }
                  style={[styles.primaryButton, focusedKey === 'next_question' && styles.focusedButton]}
                  testID={WATCH_PARTY_TRIVIA_TEST_IDS.nextQuestionButton}
                  accessibilityRole="button">
                  <Text style={styles.primaryButtonText}>Next Question</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  hasTVPreferredFocus={activeQuestion.questionStatus === 'REVEALED'}
                  onFocus={() => setFocusedKey('end_trivia')}
                  onBlur={() => setFocusedKey(null)}
                  onPress={() => endSession(activeSession.triviaSessionId)}
                  style={[styles.primaryButton, focusedKey === 'end_trivia' && styles.focusedButton]}
                  testID={WATCH_PARTY_TRIVIA_TEST_IDS.endSessionButton}
                  accessibilityRole="button">
                  <Text style={styles.primaryButtonText}>Finish Trivia</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}
        </View>
      ) : null}

      {leaderboard && leaderboard.entries.length > 0 ? (
        <View style={styles.card} testID={WATCH_PARTY_TRIVIA_TEST_IDS.leaderboardContainer}>
          <Text style={styles.sectionTitle}>
            {leaderboard.isFinal ? '🏆 Final Leaderboard' : 'Leaderboard'}
            {leaderboard.isTie ? ' (Tie)' : ''}
          </Text>
          {leaderboard.entries.map(entry => (
            <View key={entry.participantId} style={styles.leaderRow}>
              <Text style={styles.leaderName}>
                #{entry.rank} {entry.displayName}
                {entry.participantId === context.participantId ? ' (You)' : ''}
              </Text>
              <Text style={styles.leaderPoints}>
                {entry.totalPoints} pts ({entry.correctAnswers}/{entry.totalAnsweredQuestions})
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {!activeSession && !isCreating ? (
        <View style={styles.emptyState} testID={WATCH_PARTY_TRIVIA_TEST_IDS.emptyState}>
          <Text style={styles.emptyText}>
            {isHost
              ? 'No active trivia. Start a Movie Trivia round!'
              : 'Waiting for the host to start Movie Trivia.'}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  errorBanner: {backgroundColor: '#5C1B1B', padding: 10, borderRadius: 8, marginBottom: 10},
  errorText: {color: '#FFD2D2', fontSize: 13},
  card: {backgroundColor: '#1B2330', borderRadius: 10, padding: 12, marginBottom: 12},
  sectionTitle: {color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 8},
  label: {color: '#94A3B8', fontSize: 12, marginBottom: 6, marginTop: 4},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8},
  chip: {backgroundColor: '#111827', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6},
  chipActive: {backgroundColor: '#2563EB'},
  chipText: {color: '#FFFFFF', fontSize: 12},
  statusBadge: {color: '#60A5FA', fontSize: 12, fontWeight: '700', marginBottom: 4},
  questionText: {color: '#FFFFFF', fontSize: 15, fontWeight: '600', marginBottom: 10},
  optionButton: {
    backgroundColor: '#111827',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#2D3A4F',
  },
  selectedOptionButton: {borderColor: '#3B82F6', backgroundColor: '#1E3A5F'},
  correctOptionButton: {borderColor: '#22C55E', backgroundColor: '#14532D'},
  focusedButton: {borderWidth: 2, borderColor: '#FFFFFF'},
  optionText: {color: '#FFFFFF', fontSize: 14},
  resultBanner: {color: '#A7F3D0', fontSize: 13, fontWeight: '700', marginVertical: 6},
  actionRow: {flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap'},
  primaryButton: {
    backgroundColor: '#2563EB',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryButtonText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700'},
  secondaryButton: {
    backgroundColor: '#273244',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  secondaryButtonText: {color: '#E2E8F0', fontSize: 13, fontWeight: '600'},
  leaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3A4F',
  },
  leaderName: {color: '#FFFFFF', fontSize: 13, fontWeight: '600'},
  leaderPoints: {color: '#93C5FD', fontSize: 13},
  emptyState: {padding: 20, alignItems: 'center'},
  emptyText: {color: '#94A3B8', fontSize: 14, textAlign: 'center'},
});
