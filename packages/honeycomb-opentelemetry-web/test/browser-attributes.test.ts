/* The jsdom URL these assertions depend on is set in vitest.config.ts. */
import { logs, trace } from '@opentelemetry/api';
import { createLocationDocumentProvider } from '@opentelemetry/browser-sdk/document';
import {
  InMemoryLogRecordExporter,
  SimpleLogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace';
import { HoneycombWebSDK } from '../src/honeycomb-otel-sdk';
import { HoneycombOptions } from '../src/types';

describe('browser attributes', () => {
  let sdk: HoneycombWebSDK | undefined;
  let spans: InMemorySpanExporter;
  let records: InMemoryLogRecordExporter;

  const startSdk = (options: HoneycombOptions = {}) => {
    spans = new InMemorySpanExporter();
    records = new InMemoryLogRecordExporter();
    sdk = new HoneycombWebSDK({
      skipOptionsValidation: true,
      disableDefaultTraceExporter: true,
      disableDefaultLogExporter: true,
      webVitalsInstrumentationConfig: { enabled: false },
      globalErrorsInstrumentationConfig: { enabled: false },
      navigationInstrumentationConfig: { enabled: false },
      longAnimationFrameInstrumentationConfig: { enabled: false },
      elementTimingInstrumentationConfig: { enabled: false },
      spanProcessors: [new SimpleSpanProcessor({ exporter: spans })],
      logRecordProcessors: [
        new SimpleLogRecordProcessor({ exporter: records }),
      ],
      ...options,
    });
    sdk.start();
  };

  const stopSdk = async () => {
    await sdk?.shutdown();
    sdk = undefined;
    trace.disable();
    logs.disable();
  };

  const spanAttributes = () => {
    trace.getTracer('browser-attributes-test').startSpan('span').end();
    const finished = spans.getFinishedSpans();
    return finished[finished.length - 1].attributes;
  };

  const logAttributes = () => {
    logs.getLogger('browser-attributes-test').emit({ body: 'log' });
    const finished = records.getFinishedLogRecords();
    return finished[finished.length - 1].attributes;
  };

  const resourceAttributes = () =>
    spans.getFinishedSpans()[0].resource.attributes;

  const PAGE = 'http://something-something.com/some-page';
  const PAGE_URL = `${PAGE}?search_params=yes&hello=hi#the-hash`;

  beforeEach(() => localStorage.clear());

  afterEach(async () => {
    await stopSdk();
    delete (document as { visibilityState?: unknown }).visibilityState;
    history.replaceState(null, '', PAGE_URL);
  });

  test('spans and logs carry the viewport, visibility, network and entry page by default', () => {
    startSdk();

    const expected = {
      'browser.document.url.full': PAGE_URL,
      'browser.width': window.innerWidth,
      'browser.height': window.innerHeight,
      'browser.document.visibility': 'visible',
      'network.effectiveType': 'unknown',
      'entry_page.path': '/some-page',
      'entry_page.hash': '#the-hash',
      'entry_page.hostname': 'something-something.com',
      'entry_page.referrer': '',
    };
    const span = spanAttributes();
    expect(span).toMatchObject(expected);
    expect(logAttributes()).toMatchObject(expected);
    // Search params can hold personal data, so the URL and search are opt-in.
    expect(span['entry_page.url']).toBeUndefined();
    expect(span['entry_page.search']).toBeUndefined();
  });

  test('the resource carries the screen size and touch screen support', () => {
    startSdk();
    spanAttributes();

    expect(resourceAttributes()).toMatchObject({
      'screen.width': window.screen.width,
      'screen.height': window.screen.height,
      'screen.size': 'small',
      'browser.touch_screen_enabled': false,
    });
  });

  test('the viewport size follows resize events', () => {
    startSdk();
    const width = window.innerWidth;

    window.innerWidth = width + 100;
    window.dispatchEvent(new Event('resize'));

    expect(spanAttributes()['browser.width']).toBe(width + 100);
    window.innerWidth = width;
  });

  test('visibility reports a hidden document', () => {
    startSdk();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });

    expect(logAttributes()['browser.document.visibility']).toBe('hidden');
  });

  test('the entry page stays the same for later page loads of the session, and changes with a new session', async () => {
    startSdk();
    spanAttributes();

    history.replaceState(null, '', '/other-page');
    await stopSdk();
    startSdk();
    expect(spanAttributes()['entry_page.path']).toBe('/some-page');

    await stopSdk();
    localStorage.removeItem('opentelemetry-session');
    startSdk();
    expect(spanAttributes()['entry_page.path']).toBe('/other-page');
  });

  test('entryPageAttributes picks the fields, and the URL comes from documentProvider', () => {
    startSdk({
      entryPageAttributes: { url: true, search: true, path: false },
      documentProvider: createLocationDocumentProvider({
        sanitizeUrl: (url) => url.replace('hello=hi', 'hello=redacted'),
      }),
    });

    const span = spanAttributes();
    expect(span['entry_page.url']).toBe(
      `${PAGE}?search_params=yes&hello=redacted#the-hash`,
    );
    expect(span['entry_page.search']).toBe('?search_params=yes&hello=redacted');
    expect(span['entry_page.path']).toBeUndefined();
  });

  test('entryPageAttributes: false removes only the entry page', () => {
    startSdk({ entryPageAttributes: false });

    const span = spanAttributes();
    expect(span['entry_page.path']).toBeUndefined();
    expect(span['browser.width']).toBe(window.innerWidth);
  });

  test('legacyAttributes also writes the v1 names on spans and logs', () => {
    startSdk({ legacyAttributes: true });

    const expected = {
      'browser.document.url.full': PAGE_URL,
      'page.url': PAGE_URL,
      'page.route': '/some-page',
      'url.path': '/some-page',
      'page.search': '?search_params=yes&hello=hi',
      'page.hash': '#the-hash',
      'page.hostname': 'something-something.com',
      'browser.document.visibility': 'visible',
      'browser.page.visibility': 'visible',
    };
    expect(spanAttributes()).toMatchObject(expected);
    expect(logAttributes()).toMatchObject(expected);
  });

  test('legacyAttributes leaves url.path to request spans and follows documentProvider', () => {
    startSdk({
      legacyAttributes: true,
      documentProvider: createLocationDocumentProvider({
        sanitizeUrl: (url) => url.split('?')[0],
      }),
    });

    trace
      .getTracer('browser-attributes-test')
      .startSpan('GET', {
        attributes: { 'url.full': 'https://api.example.com/jokes' },
      })
      .end();
    const [span] = spans.getFinishedSpans();

    expect(span.attributes['url.path']).toBeUndefined();
    expect(span.attributes['page.url']).toBe(PAGE);
    expect(span.attributes['page.search']).toBe('');
  });

  test('legacyAttributes is off by default', () => {
    startSdk();

    expect(spanAttributes()['page.url']).toBeUndefined();
  });

  test('disableBrowserAttributes removes all of them', () => {
    startSdk({ disableBrowserAttributes: true });

    const names = [
      'browser.document.url.full',
      'browser.width',
      'browser.height',
      'browser.document.visibility',
      'network.effectiveType',
      'entry_page.path',
    ];
    const span = spanAttributes();
    const log = logAttributes();
    for (const name of names) {
      expect(span[name]).toBeUndefined();
      expect(log[name]).toBeUndefined();
    }
    expect(resourceAttributes()['screen.width']).toBeUndefined();
  });
});
