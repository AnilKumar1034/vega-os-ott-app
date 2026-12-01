import {WatchPartyEngagementEvent, WatchPartyEngagementEventHandler} from '../types/watchPartyEngagementEvent.types';
import {WatchPartyEngagementConnectionState, WatchPartyEngagementContext} from '../types/watchPartyEngagement.types';

/** Deterministic, in-memory transport used until a room-scoped backend channel exists. */
export class WatchPartyEngagementMockTransport {
  private listeners = new Map<string, Map<string, WatchPartyEngagementEventHandler>>();
  private states = new Map<string, WatchPartyEngagementConnectionState>();
  private nextSubscription = 0;
  private failConnect = new Set<string>();
  async connect(context: WatchPartyEngagementContext): Promise<void> {
    if (this.failConnect.has(context.roomId)) { this.states.set(context.roomId, 'failed'); throw new Error('Engagement transport unavailable.'); }
    this.states.set(context.roomId, 'connected');
  }
  async disconnect(roomId: string): Promise<void> { this.states.set(roomId, 'disconnected'); }
  async publish(event: WatchPartyEngagementEvent): Promise<void> {
    if (this.getConnectionState(event.roomId) !== 'connected') throw new Error('Engagement transport is disconnected.');
    this.listeners.get(event.roomId)?.forEach(handler => handler(event));
  }
  subscribe(roomId: string, handler: WatchPartyEngagementEventHandler): string {
    const id = `engagement-sub-${++this.nextSubscription}`;
    const room = this.listeners.get(roomId) || new Map<string, WatchPartyEngagementEventHandler>();
    room.set(id, handler); this.listeners.set(roomId, room); return id;
  }
  unsubscribe(subscriptionId: string): void { this.listeners.forEach((subscriptions, roomId) => { subscriptions.delete(subscriptionId); if (!subscriptions.size) this.listeners.delete(roomId); }); }
  getConnectionState(roomId: string): WatchPartyEngagementConnectionState { return this.states.get(roomId) || 'disconnected'; }
  setConnectionFailure(roomId: string, enabled: boolean): void { enabled ? this.failConnect.add(roomId) : this.failConnect.delete(roomId); }
  simulateEvent(event: WatchPartyEngagementEvent): void { this.listeners.get(event.roomId)?.forEach(handler => handler(event)); }
  simulateDuplicateEvent(event: WatchPartyEngagementEvent): void { this.simulateEvent(event); this.simulateEvent({...event}); }
  reset(): void { this.listeners.clear(); this.states.clear(); this.failConnect.clear(); this.nextSubscription = 0; }
}
export const watchPartyEngagementMockTransport = new WatchPartyEngagementMockTransport();
