import type { Attributes } from '@opentelemetry/api';
import type { DocumentProvider } from '@opentelemetry/browser-sdk/document';
import type { SessionProvider } from '@opentelemetry/browser-sdk/session';
import type {
  DetectedResource,
  ResourceDetector,
} from '@opentelemetry/resources';
import type {
  LogRecordProcessor,
  ReadWriteLogRecord,
} from '@opentelemetry/sdk-logs';
import type { Span, SpanProcessor } from '@opentelemetry/sdk-trace';
import {
  ATTR_BROWSER_DOCUMENT_VISIBILITY,
  ATTR_BROWSER_HEIGHT,
  ATTR_BROWSER_TOUCH_SCREEN_ENABLED,
  ATTR_BROWSER_WIDTH,
  ATTR_ENTRY_PAGE_HASH,
  ATTR_ENTRY_PAGE_HOSTNAME,
  ATTR_ENTRY_PAGE_PATH,
  ATTR_ENTRY_PAGE_REFERRER,
  ATTR_ENTRY_PAGE_SEARCH,
  ATTR_ENTRY_PAGE_URL,
  ATTR_NETWORK_EFFECTIVE_TYPE,
  ATTR_SCREEN_HEIGHT,
  ATTR_SCREEN_SIZE,
  ATTR_SCREEN_WIDTH,
} from './semantic-attributes';
import type { EntryPageConfig } from './types';

/**
 * Adds the attributes `getAttributes` returns to every span when it starts
 * and every log record when it is emitted.
 */
class AttributesProcessor implements SpanProcessor, LogRecordProcessor {
  constructor(private _getAttributes: () => Attributes) {}

  onStart(span: Span): void {
    span.setAttributes(this._getAttributes());
  }

  onEmit(logRecord: ReadWriteLogRecord): void {
    logRecord.setAttributes(this._getAttributes());
  }

  onEnd(): void {}

  forceFlush(): Promise<void> {
    return Promise.resolve();
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export const computeScreenSize = (screenWidth: number) => {
  if (screenWidth <= 768) return 'small';
  if (screenWidth <= 1024) return 'medium';
  if (screenWidth > 1024) return 'large';
  return 'unknown';
};

/** Detects the screen size and whether the device has a touch screen. */
export const deviceDetector: ResourceDetector = {
  detect(): DetectedResource {
    if (typeof window === 'undefined') {
      return { attributes: {} };
    }
    return {
      attributes: {
        [ATTR_SCREEN_WIDTH]: window.screen.width,
        [ATTR_SCREEN_HEIGHT]: window.screen.height,
        [ATTR_SCREEN_SIZE]: computeScreenSize(window.screen.width),
        [ATTR_BROWSER_TOUCH_SCREEN_ENABLED]: navigator.maxTouchPoints > 0,
      },
    };
  },
};

/** Adds the layout viewport size, `browser.width` and `browser.height`. */
export const createViewportProcessor = () => {
  // Reading innerWidth on every record can force a layout, so it is cached on resize.
  let width = window.innerWidth;
  let height = window.innerHeight;
  window.addEventListener(
    'resize',
    () => {
      width = window.innerWidth;
      height = window.innerHeight;
    },
    { passive: true },
  );
  return new AttributesProcessor(() => ({
    [ATTR_BROWSER_WIDTH]: width,
    [ATTR_BROWSER_HEIGHT]: height,
  }));
};

/** Adds `browser.document.visibility`, `visible` or `hidden`. */
export const createVisibilityProcessor = () =>
  new AttributesProcessor(() => ({
    [ATTR_BROWSER_DOCUMENT_VISIBILITY]: document.visibilityState,
  }));

type NavigatorWithConnection = Navigator & {
  connection?: { effectiveType?: string };
};

/** Adds `network.effectiveType`, which only Chromium browsers report. */
export const createNetworkProcessor = () =>
  new AttributesProcessor(() => ({
    [ATTR_NETWORK_EFFECTIVE_TYPE]:
      (navigator as NavigatorWithConnection).connection?.effectiveType ??
      'unknown',
  }));

const DEFAULT_ENTRY_PAGE_CONFIG: Required<EntryPageConfig> = {
  path: true,
  hash: true,
  hostname: true,
  referrer: true,
  url: false,
  search: false,
};

const ENTRY_PAGE_STORAGE_KEY = 'honeycomb-entry-page';

type EntryPage = { sessionId: string; url: string; referrer: string };

const readEntryPage = (): EntryPage | null => {
  try {
    const stored = JSON.parse(
      localStorage.getItem(ENTRY_PAGE_STORAGE_KEY) ?? 'null',
    ) as EntryPage | null;
    return typeof stored?.sessionId === 'string' ? stored : null;
  } catch {
    return null;
  }
};

const saveEntryPage = (entryPage: EntryPage) => {
  try {
    localStorage.setItem(ENTRY_PAGE_STORAGE_KEY, JSON.stringify(entryPage));
  } catch {
    // The entry page then lasts for this page load only.
  }
};

/**
 * Adds `entry_page.*`, the page where the current session started.
 *
 * The first record of a session records the page it was made on, keyed by
 * session ID in localStorage, so later page loads of that session report the
 * same entry page. This works with any session provider, and picks up a new
 * session that starts mid-page.
 */
export const createEntryPageProcessor = (
  sessionProvider: SessionProvider,
  documentProvider: DocumentProvider,
  config?: EntryPageConfig,
) => {
  const include = { ...DEFAULT_ENTRY_PAGE_CONFIG, ...config };
  let entryPage: EntryPage | null = null;
  let attributes: Attributes = {};

  return new AttributesProcessor(() => {
    const sessionId = sessionProvider.getSessionId();
    if (!sessionId) {
      return {};
    }
    if (entryPage?.sessionId !== sessionId) {
      const stored = readEntryPage();
      entryPage =
        stored?.sessionId === sessionId
          ? stored
          : {
              sessionId,
              url: documentProvider.getDocumentUrl() ?? location.href,
              referrer: document.referrer,
            };
      if (entryPage !== stored) {
        saveEntryPage(entryPage);
      }
      attributes = entryPageAttributes(entryPage, include);
    }
    return attributes;
  });
};

const entryPageAttributes = (
  { url, referrer }: EntryPage,
  include: Required<EntryPageConfig>,
): Attributes => {
  let parsed: URL | undefined;
  try {
    parsed = new URL(url);
  } catch {
    // A sanitized URL may not parse; only the full URL and referrer remain.
  }
  return {
    ...(include.url && { [ATTR_ENTRY_PAGE_URL]: url }),
    ...(include.path && parsed && { [ATTR_ENTRY_PAGE_PATH]: parsed.pathname }),
    ...(include.search &&
      parsed && { [ATTR_ENTRY_PAGE_SEARCH]: parsed.search }),
    ...(include.hash && parsed && { [ATTR_ENTRY_PAGE_HASH]: parsed.hash }),
    ...(include.hostname &&
      parsed && { [ATTR_ENTRY_PAGE_HOSTNAME]: parsed.hostname }),
    ...(include.referrer && { [ATTR_ENTRY_PAGE_REFERRER]: referrer }),
  };
};
