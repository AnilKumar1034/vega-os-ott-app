/**
 * Watch Party Poll Panel (Day 5)
 * TV-friendly poll creation, participant voting, host controls, and live/closed results.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../../../../utils/inputUtils';
import {logWatchPartyAuthToken} from '../../shared/services/watchPartyFirestoreClient';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {WATCH_PARTY_POLL_LIMITS, WATCH_PARTY_POLL_TEST_IDS} from '../constants/watchPartyPoll.constants';
import {useWatchPartyActivePoll, useWatchPartyPollResults} from '../hooks/useWatchPartyActivePoll';
import {useWatchPartyPolls} from '../hooks/useWatchPartyPolls';
import {watchPartyPollService} from '../services/watchPartyPollService';
import {WatchPartyPoll} from '../types/watchPartyPoll.types';
import {validatePollCreateInput} from '../utils/watchPartyPollValidation';

interface WatchPartyPollPanelProps {
  context: WatchPartyEngagementContext;
}

export const WatchPartyPollPanel: React.FC<WatchPartyPollPanelProps> = ({context}) => {
  const {
    polls,
    liveResults,
    error,
    isSubmitting,
    createAndPublishPoll,
    submitVote,
    closePoll,
    simulateDevVote,
    clearError,
  } = useWatchPartyPolls(context);
  const {activePoll, participantVote} = useWatchPartyActivePoll(polls, context);

  const latestClosedPoll: WatchPartyPoll | null = useMemo(
    () =>
      activePoll
        ? null
        : polls.find(p => p.pollStatus === 'CLOSED' || p.pollStatus === 'EXPIRED') ?? null,
    [activePoll, polls],
  );

  const displayedPoll = activePoll ?? latestClosedPoll;
  const hookResults = useWatchPartyPollResults(displayedPoll, context);
  const results = liveResults ?? hookResults;

  const [isCreating, setIsCreating] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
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
        setLocalError(null);
        clearError();
      } else if (key === 'add_option') {
        handleAddOption();
      } else if (key === 'preview') {
        setIsPreviewing(prev => !prev);
      } else if (key.startsWith('sim_inc_')) {
        handleDevSimulateVote(key.slice('sim_inc_'.length), 1);
      } else if (key.startsWith('sim_dec_')) {
        handleDevSimulateVote(key.slice('sim_dec_'.length), -1);
      } else if (key === 'publish') {
        handlePublish();
      } else if (key === 'cancel_create') {
        setIsCreating(false);
        setIsPreviewing(false);
        setLocalError(null);
      } else if (key.startsWith('remove_')) {
        const idx = Number(key.slice(7));
        if (!Number.isNaN(idx)) {
          handleRemoveOption(idx);
        }
      } else if (key.startsWith('opt_')) {
        setSelectedOptionId(key.slice(4));
      } else if (key === 'vote') {
        handleVote();
      } else if (key === 'close_poll') {
        handleClosePoll();
      }
    }
  });
  const [localError, setLocalError] = useState<string | null>(null);

  const isHost = context.participantRole === 'host';

  useEffect(() => {
    logWatchPartyAuthToken();
  }, []);

  const handleAddOption = useCallback(() => {
    if (options.length >= WATCH_PARTY_POLL_LIMITS.defaultMaxOptions) {
      return;
    }
    setOptions(prev => [...prev, '']);
  }, [options.length]);

  const handleRemoveOption = useCallback(
    (index: number) => {
      if (options.length <= WATCH_PARTY_POLL_LIMITS.minOptions) {
        return;
      }
      setOptions(prev => prev.filter((_, idx) => idx !== index));
    },
    [options.length],
  );

  const handleOptionChange = useCallback((index: number, value: string) => {
    setOptions(prev => prev.map((item, idx) => (idx === index ? value : item)));
  }, []);

  const handlePublish = useCallback(async () => {
    setLocalError(null);
    clearError();
    const input = {
      question,
      options: options.map((optionText, idx) => ({optionText, displayOrder: idx})),
    };
    const validationErr = validatePollCreateInput(input, WATCH_PARTY_POLL_LIMITS.defaultMaxOptions);
    if (validationErr) {
      setLocalError(validationErr);
      return;
    }
    const res = await createAndPublishPoll(input);
    if (res.success) {
      setIsCreating(false);
      setIsPreviewing(false);
      setQuestion('');
      setOptions(['', '']);
    }
  }, [question, options, createAndPublishPoll, clearError]);

  const handleVote = useCallback(async () => {
    if (!activePoll || !selectedOptionId) {
      return;
    }
    setLocalError(null);
    clearError();
    const res = await submitVote(activePoll.pollId, selectedOptionId);
    if (res.success) {
      setSelectedOptionId(null);
    }
  }, [activePoll, selectedOptionId, submitVote, clearError]);

  const handleClosePoll = useCallback(async () => {
    if (!activePoll) {
      return;
    }
    await closePoll(activePoll.pollId);
  }, [activePoll, closePoll]);

  const handleDevSimulateVote = useCallback(
    (optionId: string, delta: 1 | -1) => {
      if (!activePoll) {
        return;
      }
      simulateDevVote(activePoll.pollId, optionId, delta);
    },
    [activePoll, simulateDevVote],
  );

  const bannerError = localError ?? error;

  return (
    <ScrollView
      style={styles.container}
      keyboardShouldPersistTaps="handled"
      testID={WATCH_PARTY_POLL_TEST_IDS.panel}>
      {bannerError ? (
        <View style={styles.errorBanner} testID={WATCH_PARTY_POLL_TEST_IDS.errorBanner}>
          <Text style={styles.errorText}>{bannerError}</Text>
        </View>
      ) : null}

      {isHost && !activePoll && !isCreating ? (
        <TouchableOpacity
          onPress={() => {
            setIsCreating(true);
            setLocalError(null);
            clearError();
          }}
          onFocus={() => setFocusedKey('create')}
          onBlur={() => setFocusedKey(null)}
          style={[styles.primaryButton, focusedKey === 'create' && styles.focusedButton]}
          testID={WATCH_PARTY_POLL_TEST_IDS.createButton}
          accessibilityRole="button"
          accessibilityLabel="Create Poll">
          <Text style={styles.primaryButtonText}>+ Create Poll</Text>
        </TouchableOpacity>
      ) : null}

      {isCreating ? (
        <View style={styles.card} testID={WATCH_PARTY_POLL_TEST_IDS.createForm}>
          <Text style={styles.sectionTitle}>New Watch Party Poll</Text>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="Ask a question..."
            placeholderTextColor="#7F8EA3"
            maxLength={WATCH_PARTY_POLL_LIMITS.maxQuestionLength}
            style={styles.input}
            testID={WATCH_PARTY_POLL_TEST_IDS.questionInput}
          />
          {options.map((opt, idx) => (
            <View key={`opt_${idx}`} style={styles.optionInputRow}>
              <TextInput
                value={opt}
                onChangeText={val => handleOptionChange(idx, val)}
                placeholder={`Option ${idx + 1}`}
                placeholderTextColor="#7F8EA3"
                maxLength={WATCH_PARTY_POLL_LIMITS.maxOptionLength}
                style={[styles.input, styles.optionInput]}
                testID={`${WATCH_PARTY_POLL_TEST_IDS.optionInputPrefix}${idx}`}
              />
              {options.length > WATCH_PARTY_POLL_LIMITS.minOptions ? (
                <TouchableOpacity
                  onPress={() => handleRemoveOption(idx)}
                  style={styles.smallButton}
                  testID={`${WATCH_PARTY_POLL_TEST_IDS.removeOptionPrefix}${idx}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove option ${idx + 1}`}>
                  <Text style={styles.smallButtonText}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))}

          {options.length < WATCH_PARTY_POLL_LIMITS.defaultMaxOptions ? (
            <TouchableOpacity
              onFocus={() => setFocusedKey('add_option')}
              onBlur={() => setFocusedKey(null)}
              onPress={handleAddOption}
              style={styles.secondaryButton}
              testID={WATCH_PARTY_POLL_TEST_IDS.addOptionButton}
              accessibilityRole="button"
              accessibilityLabel="Add option">
              <Text style={styles.secondaryButtonText}>+ Add Option</Text>
            </TouchableOpacity>
          ) : null}

          <View style={styles.actionRow}>
            <TouchableOpacity
              onFocus={() => setFocusedKey('preview')}
              onBlur={() => setFocusedKey(null)}
              onPress={() => setIsPreviewing(prev => !prev)}
              style={styles.secondaryButton}
              testID={WATCH_PARTY_POLL_TEST_IDS.previewToggle}
              accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>
                {isPreviewing ? 'Hide Preview' : 'Preview'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onFocus={() => setFocusedKey('publish')}
              onBlur={() => setFocusedKey(null)}
              onPress={handlePublish}
              disabled={isSubmitting}
              style={styles.primaryButton}
              testID={WATCH_PARTY_POLL_TEST_IDS.publishButton}
              accessibilityRole="button">
              <Text style={styles.primaryButtonText}>Publish</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onFocus={() => setFocusedKey('cancel_create')}
              onBlur={() => setFocusedKey(null)}
              onPress={() => {
                setIsCreating(false);
                setIsPreviewing(false);
                setLocalError(null);
              }}
              style={styles.secondaryButton}
              testID={WATCH_PARTY_POLL_TEST_IDS.cancelCreateButton}
              accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>

          {isPreviewing ? (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>Preview</Text>
              <Text style={styles.questionText}>{question || 'Untitled question'}</Text>
              {options.map((opt, idx) => (
                <Text key={`prev_${idx}`} style={styles.previewOption}>
                  • {opt || `Option ${idx + 1}`}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {displayedPoll ? (
        <View style={styles.card} testID={WATCH_PARTY_POLL_TEST_IDS.activeCard}>
          <Text style={styles.statusBadge}>{displayedPoll.pollStatus}</Text>
          <Text style={styles.questionText}>{displayedPoll.question}</Text>

          {displayedPoll.pollStatus === 'ACTIVE' ? (
            <View>
              {displayedPoll.options.map(opt => {
                const isVoted = participantVote?.optionId === opt.optionId;
                const isSelected = selectedOptionId === opt.optionId;
                const disabled = Boolean(participantVote) && displayedPoll.votePolicy === 'SINGLE_VOTE';
                return (
                  <TouchableOpacity
                    key={opt.optionId}
                    disabled={disabled}
                    onPress={() => setSelectedOptionId(opt.optionId)}
                    onFocus={() => setFocusedKey(opt.optionId)}
                    onBlur={() => setFocusedKey(null)}
                    style={[
                      styles.optionButton,
                      (isSelected || isVoted) && styles.selectedOptionButton,
                      focusedKey === opt.optionId && styles.focusedButton,
                    ]}
                    testID={`${WATCH_PARTY_POLL_TEST_IDS.optionButtonPrefix}${opt.optionId}`}
                    accessibilityRole="button">
                    <Text style={styles.optionText}>
                      {opt.optionText} {isVoted ? '✓' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {(!participantVote || displayedPoll.votePolicy === 'ALLOW_CHANGE') &&
              selectedOptionId ? (
                <TouchableOpacity
                  onFocus={() => setFocusedKey('vote')}
                  onBlur={() => setFocusedKey(null)}
                  onPress={handleVote}
                  disabled={isSubmitting}
                  style={[styles.primaryButton, focusedKey === 'vote' && styles.focusedButton]}
                  testID={WATCH_PARTY_POLL_TEST_IDS.submitVoteButton}
                  accessibilityRole="button">
                  <Text style={styles.primaryButtonText}>Submit Vote</Text>
                </TouchableOpacity>
              ) : null}

              {isHost ? (
                <TouchableOpacity
                  onFocus={() => setFocusedKey('close_poll')}
                  onBlur={() => setFocusedKey(null)}
                  onPress={handleClosePoll}
                  disabled={isSubmitting}
                  style={[styles.secondaryButton, focusedKey === 'close_poll' && styles.focusedButton]}
                  testID={WATCH_PARTY_POLL_TEST_IDS.closePollButton}
                  accessibilityRole="button">
                  <Text style={styles.secondaryButtonText}>Close Poll</Text>
                </TouchableOpacity>
              ) : null}

              {typeof __DEV__ !== 'undefined' && __DEV__ ? (
                <View style={styles.devSimBox} testID="watch-party-poll-dev-sim">
                  <Text style={styles.devSimTitle}>Vote Simulation</Text>
                  {displayedPoll.options.map((opt, idx) => (
                    <View key={`sim_${opt.optionId}`} style={styles.devSimRow}>
                      <Text style={styles.devSimLabel} numberOfLines={1}>
                        {opt.optionText}
                      </Text>
                      <View style={styles.devSimButtons}>
                        <Pressable
                          onPress={() => handleDevSimulateVote(opt.optionId, 1)}
                          onFocus={() => setFocusedKey(`sim_inc_${opt.optionId}`)}
                          onBlur={() => setFocusedKey(null)}
                          style={[
                            styles.smallButton,
                            focusedKey === `sim_inc_${opt.optionId}` && styles.focusedButton,
                          ]}
                          testID={`watch-party-poll-dev-inc-${idx}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Increase vote for ${opt.optionText}`}>
                          <Text style={styles.smallButtonText}>+1 vote</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleDevSimulateVote(opt.optionId, -1)}
                          onFocus={() => setFocusedKey(`sim_dec_${opt.optionId}`)}
                          onBlur={() => setFocusedKey(null)}
                          style={[
                            styles.smallButton,
                            focusedKey === `sim_dec_${opt.optionId}` && styles.focusedButton,
                          ]}
                          testID={`watch-party-poll-dev-dec-${idx}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Decrease vote for ${opt.optionText}`}>
                          <Text style={styles.smallButtonText}>-1 vote</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {results ? (
            <View style={styles.resultsBox} testID={WATCH_PARTY_POLL_TEST_IDS.resultsContainer}>
              <Text style={styles.resultsHeader}>
                Results ({results.totalVoteCount} {results.totalVoteCount === 1 ? 'vote' : 'votes'})
                {results.isTie ? ' • Tie' : ''}
              </Text>
              {results.options.map(item => (
                <View
                  key={item.optionId}
                  style={styles.resultItem}
                  testID={`${WATCH_PARTY_POLL_TEST_IDS.resultItemPrefix}${item.optionId}`}>
                  <View style={styles.resultLabelRow}>
                    <Text style={styles.optionText}>
                      {item.optionText}
                      {item.isWinningOption ? ' 🏆' : ''}
                      {item.isTie ? ' 🤝' : ''}
                    </Text>
                    <Text style={styles.resultCount}>
                      {item.voteCount} ({item.percentage}%)
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, {width: `${item.percentage}%`}]} />
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : !isCreating ? (
        <View style={styles.emptyState} testID={WATCH_PARTY_POLL_TEST_IDS.emptyState}>
          <Text style={styles.emptyText}>
            {isHost ? 'No active poll. Create one to engage your party!' : 'No active poll right now.'}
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
  sectionTitle: {color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 10},
  statusBadge: {color: '#60A5FA', fontSize: 12, fontWeight: '700', marginBottom: 4},
  questionText: {color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginBottom: 10},
  input: {
    backgroundColor: '#0F141C',
    color: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#2D3A4F',
  },
  optionInputRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  optionInput: {flex: 1},
  smallButton: {backgroundColor: '#2D3A4F', padding: 8, borderRadius: 6, marginBottom: 8},
  smallButtonText: {color: '#FFFFFF', fontSize: 12, fontWeight: '700'},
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
  focusedButton: {borderWidth: 2, borderColor: '#FFFFFF'},
  optionButton: {
    backgroundColor: '#111827',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#2D3A4F',
  },
  selectedOptionButton: {borderColor: '#3B82F6', backgroundColor: '#1E3A5F'},
  optionText: {color: '#FFFFFF', fontSize: 14},
  previewBox: {backgroundColor: '#0F141C', padding: 10, borderRadius: 8, marginTop: 8},
  previewLabel: {color: '#94A3B8', fontSize: 12, marginBottom: 4},
  previewOption: {color: '#CBD5E1', fontSize: 13, marginTop: 2},
  resultsBox: {marginTop: 10, borderTopWidth: 1, borderTopColor: '#2D3A4F', paddingTop: 10},
  resultsHeader: {color: '#CBD5E1', fontSize: 13, fontWeight: '700', marginBottom: 8},
  resultItem: {marginBottom: 8},
  resultLabelRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4},
  resultCount: {color: '#94A3B8', fontSize: 12},
  barTrack: {height: 6, backgroundColor: '#0F141C', borderRadius: 3, overflow: 'hidden'},
  barFill: {height: 6, backgroundColor: '#3B82F6'},
  emptyState: {padding: 20, alignItems: 'center'},
  emptyText: {color: '#94A3B8', fontSize: 14, textAlign: 'center'},
  devSimBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#0F141C',
    borderWidth: 1,
    borderColor: '#334155',
  },
  devSimTitle: {color: '#93C5FD', fontSize: 12, fontWeight: '700', marginBottom: 6},
  devSimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  devSimLabel: {color: '#E2E8F0', fontSize: 12, flex: 1, marginRight: 8},
  devSimButtons: {flexDirection: 'row', gap: 6},
});
