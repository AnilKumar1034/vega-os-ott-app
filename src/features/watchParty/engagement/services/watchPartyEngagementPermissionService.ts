import {WatchPartyEngagementAction, WatchPartyEngagementAuthorizationContext} from '../types/watchPartyEngagement.types';
import {WatchPartyRoomLifecycleService} from '../../services/watchPartyRoomLifecycleService';

export const canPerformWatchPartyEngagementAction = (
  action: WatchPartyEngagementAction, auth: WatchPartyEngagementAuthorizationContext,
): boolean => {
  const {room, participant, context, settings} = auth;
  if (!context.isAuthenticated || !participant || participant.id !== context.participantId || participant.status === 'disconnected') return false;
  if (!WatchPartyRoomLifecycleService.isRoomActive(room) || context.roomSessionId !== `session_${room.id}`) return false;
  // No existing engagement policy exists for Kids profiles: safely allow viewing only.
  if (context.isKidsProfile && action !== 'view_engagement' && action !== 'view_activity_feed') return false;
  const host = participant.id === room.hostId || participant.profileId === room.hostProfileId || context.participantRole === 'host';
  switch (action) {
    case 'view_engagement': return true;
    case 'view_activity_feed': return settings.activityFeedEnabled;
    case 'send_chat_message': return settings.chatEnabled;
    case 'send_reaction': return settings.reactionsEnabled;
    case 'create_poll': return settings.pollsEnabled && (host || settings.participantPollCreationEnabled);
    case 'vote_in_poll': return settings.pollsEnabled;
    case 'submit_trivia_answer': return settings.triviaEnabled;
    case 'close_poll': case 'start_trivia': case 'control_trivia': case 'update_engagement_settings': return host;
  }
};
