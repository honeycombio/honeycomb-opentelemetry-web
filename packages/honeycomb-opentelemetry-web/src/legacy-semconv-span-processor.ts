import { HrTime } from '@opentelemetry/api';
import { hrTimeToMilliseconds } from '@opentelemetry/core';
import { ReadableSpan, Span, SpanProcessor } from '@opentelemetry/sdk-trace';

const FETCH_SCOPE = '@opentelemetry/instrumentation-fetch';
const XHR_SCOPE = '@opentelemetry/instrumentation-xml-http-request';
const DOCUMENT_LOAD_SCOPE = '@opentelemetry/instrumentation-document-load';
const USER_INTERACTION_SCOPE =
  '@opentelemetry/instrumentation-user-interaction';

/**
 * Restores the HTTP semantic conventions (v1.7.0) attributes, and the fetch
 * span name, that the web instrumentations emitted before OpenTelemetry JS
 * SDK 3.x, so queries, boards and triggers built on them keep working. The
 * stable attributes the instrumentations now emit are left in place.
 */
export class LegacySemconvSpanProcessor implements SpanProcessor {
  onStart() {}

  onEnding(span: Span) {
    const scope = span.instrumentationScope.name;
    const attributes = span.attributes;
    const url = attributes['url.full'];
    if (typeof url !== 'string') return;

    if (scope === USER_INTERACTION_SCOPE) {
      span.setAttribute('http.url', url);
      return;
    }

    if (scope === DOCUMENT_LOAD_SCOPE) {
      span.setAttribute('http.url', url);
      const userAgent = attributes['user_agent.original'];
      if (userAgent !== undefined) {
        span.setAttribute('http.user_agent', userAgent);
      }
      setContentLength(
        span,
        span.name === 'documentFetch'
          ? performance.getEntriesByType('navigation')[0]
          : findResourceEntry(span, url),
      );
      return;
    }

    if (scope !== FETCH_SCOPE && scope !== XHR_SCOPE) return;

    const method = String(
      attributes['http.request.method_original'] ??
        attributes['http.request.method'],
    );
    if (scope === FETCH_SCOPE) {
      span.updateName(`HTTP ${method}`);
      span.setAttribute('component', 'fetch');
    }
    const parsed = new URL(url, location.href);
    span.setAttributes({
      'http.method': method,
      'http.url': url,
      'http.host': parsed.host,
      'http.scheme': parsed.protocol.replace(':', ''),
      'http.user_agent': navigator.userAgent,
    });
    const status = attributes['http.response.status_code'];
    if (status !== undefined) {
      span.setAttribute('http.status_code', status);
    }
    setContentLength(span, findResourceEntry(span, url));
  }

  onEnd() {}

  forceFlush() {
    return Promise.resolve();
  }

  shutdown() {
    return Promise.resolve();
  }
}

/** Finds the timing entry whose fetchStart matches the span's fetchStart event. */
function findResourceEntry(
  span: ReadableSpan,
  url: string,
): PerformanceEntry | undefined {
  const entries = performance.getEntriesByName(url, 'resource');
  if (entries.length <= 1) return entries[0];
  const fetchStart = span.events.find((e) => e.name === 'fetchStart')?.time;
  if (!fetchStart) return undefined;
  const fetchStartMs = epochToPerformanceMs(fetchStart);
  return entries.find(
    (entry) =>
      Math.abs((entry as PerformanceResourceTiming).fetchStart - fetchStartMs) <
      1,
  );
}

function epochToPerformanceMs(time: HrTime) {
  return hrTimeToMilliseconds(time) - performance.timeOrigin;
}

/* Matches addSpanNetworkEvents from @opentelemetry/sdk-trace-web 2.x. */
function setContentLength(span: Span, entry: PerformanceEntry | undefined) {
  if (!entry) return;
  const { encodedBodySize, decodedBodySize } =
    entry as PerformanceResourceTiming;
  if (encodedBodySize !== undefined) {
    span.setAttribute('http.response_content_length', encodedBodySize);
  }
  if (decodedBodySize !== undefined && decodedBodySize !== encodedBodySize) {
    span.setAttribute(
      'http.response_content_length_uncompressed',
      decodedBodySize,
    );
  }
}
