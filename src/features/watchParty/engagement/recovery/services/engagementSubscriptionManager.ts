/**
 * Watch Party Engagement Subscription Manager (Firebase Day 5)
 * Owns room/session-scoped Firestore onSnapshot listeners, prevents duplicates,
 * and provides idempotent cleanup on room exit, expiry, logout, or profile switch.
 * LogiXstream Amazon Vega OS React Native Application
 */

type UnsubscribeFn = () => void;

class EngagementSubscriptionManager {
  private subscriptions = new Map<string, UnsubscribeFn>();

  private makeKey(roomId: string, roomSessionId: string, channel: string): string {
    return `${roomId}::${roomSessionId}::${channel}`;
  }

  register(
    roomId: string,
    roomSessionId: string,
    channel: string,
    subscribeFn: () => UnsubscribeFn,
  ): boolean {
    const key = this.makeKey(roomId, roomSessionId, channel);
    if (this.subscriptions.has(key)) {
      return false;
    }
    const unsub = subscribeFn();
    this.subscriptions.set(key, unsub);
    return true;
  }

  has(roomId: string, roomSessionId: string, channel: string): boolean {
    return this.subscriptions.has(this.makeKey(roomId, roomSessionId, channel));
  }

  unregister(roomId: string, roomSessionId: string, channel: string): void {
    const key = this.makeKey(roomId, roomSessionId, channel);
    const unsub = this.subscriptions.get(key);
    if (unsub) {
      this.subscriptions.delete(key);
      unsub();
    }
  }

  cleanupSession(roomId: string, roomSessionId: string): void {
    const prefix = `${roomId}::${roomSessionId}::`;
    Array.from(this.subscriptions.entries()).forEach(([key, unsub]) => {
      if (key.startsWith(prefix)) {
        this.subscriptions.delete(key);
        unsub();
      }
    });
  }

  cleanupAll(): void {
    Array.from(this.subscriptions.values()).forEach(unsub => unsub());
    this.subscriptions.clear();
  }

  getActiveCount(): number {
    return this.subscriptions.size;
  }
}

export const engagementSubscriptionManager = new EngagementSubscriptionManager();
