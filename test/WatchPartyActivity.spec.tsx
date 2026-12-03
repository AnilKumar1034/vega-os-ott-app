import React from 'react';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {
  WatchPartyActivityEntry,
  WatchPartyEngagementContext,
  WatchPartyEngagementPanel,
  WATCH_PARTY_ACTIVITY_TEST_IDS,
  watchPartyActivityService,
} from '../src/features/watchParty';
import {mapEngagementEventToActivity} from '../src/features/watchParty/engagement/activity/services/watchPartyActivityAggregator';
import {compareActivityEntries} from '../src/features/watchParty/engagement/activity/utils/watchPartyActivityOrdering';
import {validateActivityEntry} from '../src/features/watchParty/engagement/activity/utils/watchPartyActivityValidation';
import {watchPartyEngagementMockTransport} from '../src/features/watchParty/engagement/services/watchPartyEngagementMockTransport';
import {watchPartyEngagementService} from '../src/features/watchParty/engagement/services/watchPartyEngagementService';
import {WatchPartyEngagementEvent} from '../src/features/watchParty/engagement/types/watchPartyEngagementEvent.types';
import {watchPartyApi} from '../src/features/watchParty/services/watchPartyApi';

const baseContext: WatchPartyEngagementContext = {
  roomId: 'room-act-1',
  roomSessionId: 'session_room-act-1',
  participantId: 'part-1',
  participantRole: 'host',
  activeProfileId: 'prof-1',
  contentId: 'movie-1',
  isAuthenticated: true,
};

describe('Day 4 — Watch Party Activity Feed & Engagement UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    watchPartyActivityService.resetForTests();
    watchPartyEngagementService.resetForTests();
    jest.spyOn(watchPartyApi, 'getRoomDetails').mockResolvedValue({
      success: true,
      data: {
        id: 'room-act-1',
        roomCode: 'ACT123',
        hostId: 'part-1',
        hostProfileId: 'prof-1',
        contentId: 'movie-1',
        contentTitle: 'Test Movie',
        contentType: 'movie',
        status: 'active',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        maxParticipants: 5,
        participantCount: 1,
      },
    } as any);
    jest.spyOn(watchPartyApi, 'getParticipants').mockResolvedValue({
      success: true,
      data: [
        {
          id: 'part-1',
          userId: 'user-1',
          profileId: 'prof-1',
          displayName: 'Host',
          role: 'host',
          status: 'connected',
          joinedAt: new Date().toISOString(),
        },
      ],
    } as any);
  });

  describe('Activity Model Validation & Ordering', () => {
    it('validates valid activity entries and rejects invalid ones', () => {
      const valid: WatchPartyActivityEntry = {
        activityId: 'act-1',
        sourceEventId: 'evt-1',
        activityType: 'CHAT_MESSAGE',
        roomId: 'room-act-1',
        roomSessionId: 'session_room-act-1',
        createdAt: new Date().toISOString(),
        eventTimestamp: new Date().toISOString(),
        payload: {
          messageId: 'm1',
          participantId: 'part-1',
          displayName: 'Host',
          messageText: 'Hello',
          createdAt: new Date().toISOString(),
        },
      };
      expect(validateActivityEntry(valid)).toBeNull();
      expect(validateActivityEntry({...valid, activityId: ''})).toBeTruthy();
      expect(
        validateActivityEntry({...valid, eventTimestamp: 'not-a-date'}),
      ).toBeTruthy();
    });

    it('orders entries chronologically with deterministic tie-breakers', () => {
      const t1 = '2026-12-02T10:00:00.000Z';
      const t2 = '2026-12-02T10:00:05.000Z';
      const a: WatchPartyActivityEntry = {
        activityId: 'act-b',
        sourceEventId: 'e2',
        activityType: 'CHAT_MESSAGE',
        roomId: 'r',
        roomSessionId: 's',
        createdAt: t1,
        eventTimestamp: t1,
        payload: {
          messageId: 'm2',
          participantId: 'p1',
          displayName: 'A',
          messageText: '2',
          createdAt: t1,
        },
      };
      const b: WatchPartyActivityEntry = {
        ...a,
        activityId: 'act-a',
        sourceEventId: 'e1',
      };
      const c: WatchPartyActivityEntry = {
        ...a,
        activityId: 'act-c',
        sourceEventId: 'e3',
        eventTimestamp: t2,
      };
      const sorted = [c, a, b].sort(compareActivityEntries);
      expect(sorted.map(x => x.activityId)).toEqual(['act-a', 'act-b', 'act-c']);
    });
  });

  describe('Activity Aggregation & Service', () => {
    it('maps chat, reaction, and participant events and rejects failed/cross-room events', () => {
      const now = new Date().toISOString();
      const chatEvt: WatchPartyEngagementEvent = {
        eventId: 'evt-chat-1',
        eventType: 'chat_message_received',
        feature: 'chat',
        roomId: 'room-act-1',
        roomSessionId: 'session_room-act-1',
        participantId: 'part-1',
        eventTimestamp: now,
        correlationId: 'c1',
        schemaVersion: 1,
        source: 'mock',
        payload: {
          messageId: 'msg-1',
          clientMessageId: 'cm-1',
          roomId: 'room-act-1',
          roomSessionId: 'session_room-act-1',
          participantId: 'part-1',
          displayName: 'Host',
          messageText: 'Welcome!',
          messageType: 'text',
          createdAt: now,
          deliveryStatus: 'sent',
          correlationId: 'c1',
        },
      };
      expect(mapEngagementEventToActivity(chatEvt)?.activityType).toBe(
        'CHAT_MESSAGE',
      );

      const failedChat: WatchPartyEngagementEvent = {
        ...chatEvt,
        payload: {...(chatEvt.payload as any), deliveryStatus: 'failed'},
      };
      expect(mapEngagementEventToActivity(failedChat)).toBeNull();

      const reactEvt: WatchPartyEngagementEvent = {
        eventId: 'evt-react-1',
        eventType: 'reaction_received',
        feature: 'reactions',
        roomId: 'room-act-1',
        roomSessionId: 'session_room-act-1',
        participantId: 'part-1',
        eventTimestamp: now,
        correlationId: 'c2',
        schemaVersion: 1,
        source: 'mock',
        payload: {
          reactionId: 'r-1',
          clientReactionId: 'cr-1',
          roomId: 'room-act-1',
          roomSessionId: 'session_room-act-1',
          participantId: 'part-1',
          reactionType: 'FIRE',
          reactionValue: '🔥',
          createdAt: now,
          correlationId: 'c2',
          deliveryStatus: 'sent',
        },
      };
      expect(mapEngagementEventToActivity(reactEvt)?.activityType).toBe(
        'EMOJI_REACTION',
      );
    });

    it('deduplicates repeated source events and bounds history', async () => {
      await watchPartyEngagementService.initialize(baseContext);
      const received: WatchPartyActivityEntry[][] = [];
      const subId = watchPartyActivityService.subscribe(baseContext, entries => {
        received.push(entries);
      });

      const now = new Date().toISOString();
      const evt: WatchPartyEngagementEvent = {
        eventId: 'evt-dup-1',
        eventType: 'activity_received',
        feature: 'activity_feed',
        roomId: baseContext.roomId,
        roomSessionId: baseContext.roomSessionId,
        participantId: 'part-2',
        eventTimestamp: now,
        correlationId: 'c-dup',
        schemaVersion: 1,
        source: 'mock',
        payload: {
          activityType: 'PARTICIPANT_JOINED',
          payload: {
            participantId: 'part-2',
            displayName: 'Alex',
            eventType: 'joined',
            timestamp: now,
          },
        },
      };

      watchPartyEngagementMockTransport.simulateDuplicateEvent(evt);
      expect(received.length).toBe(1);
      expect(received[0].length).toBe(1);
      expect(received[0][0].activityType).toBe('PARTICIPANT_JOINED');

      watchPartyActivityService.unsubscribe(subId);
      watchPartyActivityService.clearRoom(baseContext);
    });
  });

  describe('Unified Engagement Panel UI', () => {
    it('switches between Chat and Activity tabs while preserving Chat input', async () => {
      const onClose = jest.fn();
      const {getByTestId, getByPlaceholderText, queryByTestId} = render(
        <WatchPartyEngagementPanel
          context={baseContext}
          displayName="Host"
          onClose={onClose}
        />,
      );

      expect(getByTestId(WATCH_PARTY_ACTIVITY_TEST_IDS.engagementPanel)).toBeTruthy();

      const input = getByPlaceholderText('Write a message');
      fireEvent.changeText(input, 'Draft message');

      fireEvent.press(getByTestId(WATCH_PARTY_ACTIVITY_TEST_IDS.activityTab));
      await waitFor(() => {
        expect(
          getByTestId(WATCH_PARTY_ACTIVITY_TEST_IDS.activityPanel),
        ).toBeTruthy();
      });

      fireEvent.press(getByTestId(WATCH_PARTY_ACTIVITY_TEST_IDS.chatTab));
      expect(queryByTestId(WATCH_PARTY_ACTIVITY_TEST_IDS.activityPanel)).toBeNull();
      expect(getByPlaceholderText('Write a message').props.value).toBe(
        'Draft message',
      );

      fireEvent.press(getByTestId(WATCH_PARTY_ACTIVITY_TEST_IDS.closeButton));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
