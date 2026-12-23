import {
  createDefaultSessionIdGenerator,
  createSessionManager,
  type Session,
  type SessionProvider,
  type SessionStore,
} from '@opentelemetry/browser-sdk/session';

/** Upstream's example values; SessionManager itself has no defaults. */
export const SESSION_MAX_DURATION_SECONDS = 4 * 60 * 60;
export const SESSION_INACTIVITY_TIMEOUT_SECONDS = 30 * 60;

/* Same key as upstream's LocalStorageSessionStore, so either store restores the other's session. */
const STORAGE_KEY = 'opentelemetry-session';

/**
 * A localStorage session store that can also be read synchronously, and keeps
 * the session in memory when storage is unavailable or blocked.
 */
class SynchronousSessionStore implements SessionStore {
  private _memory: Session | null = null;

  read(): Session | null {
    try {
      const stored: unknown = JSON.parse(
        localStorage.getItem(STORAGE_KEY) ?? 'null',
      );
      if (
        typeof (stored as Session)?.id === 'string' &&
        typeof (stored as Session)?.startTimestamp === 'number'
      ) {
        return stored as Session;
      }
    } catch {
      // Unavailable storage or a malformed value falls back to memory.
    }
    return this._memory;
  }

  get(): Promise<Session | null> {
    return Promise.resolve(this.read());
  }

  save(session: Session): Promise<void> {
    this._memory = session;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // The session stays in memory only.
    }
    return Promise.resolve();
  }
}

/**
 * Starts upstream's SessionManager, which keeps a session across page loads
 * until it is inactive for 30 minutes or 4 hours old.
 *
 * SessionManager restores the stored session asynchronously and, until then,
 * starts a new one for any span or log record. So the current session is
 * resolved and stored synchronously first, and returned until the manager
 * has restored that same session.
 */
export function startDefaultSessionManager(): SessionProvider & {
  shutdown(): void;
} {
  const sessionIdGenerator = createDefaultSessionIdGenerator();
  const sessionStore = new SynchronousSessionStore();

  let session = sessionStore.read();
  if (
    !session ||
    Date.now() - session.startTimestamp >= SESSION_MAX_DURATION_SECONDS * 1000
  ) {
    session = {
      id: sessionIdGenerator.generateSessionId(),
      startTimestamp: Date.now(),
    };
    void sessionStore.save(session);
  }

  const manager = createSessionManager({
    sessionIdGenerator,
    sessionStore,
    maxDuration: SESSION_MAX_DURATION_SECONDS,
    inactivityTimeout: SESSION_INACTIVITY_TIMEOUT_SECONDS,
  });
  let restored = false;
  void manager.start().then(() => {
    restored = true;
  });

  const initialSessionId = session.id;
  return {
    getSessionId: () => (restored ? manager.getSessionId() : initialSessionId),
    shutdown: () => manager.shutdown(),
  };
}
