import { HrTime, Span as OtelSpan } from '@opentelemetry/api';
import { hrTimeToMilliseconds } from '@opentelemetry/core';
import { InstrumentationConfig } from '@opentelemetry/instrumentation';
import { ReadableSpan, Span, SpanProcessor } from '@opentelemetry/sdk-trace';
import { WebSDKConfiguration } from './types';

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

/**
 * Restores `http.status_text` on fetch and XHR spans. The instrumentations no
 * longer record it, and only their `applyCustomAttributesOnSpan` hook still
 * sees the response, so this wraps that hook and keeps any hook the app set.
 */
export function restoreLegacyStatusText(
  instrumentations: WebSDKConfiguration['instrumentations'],
) {
  for (const instrumentation of instrumentations.flat()) {
    if (
      !('setConfig' in instrumentation) ||
      (instrumentation.instrumentationName !== FETCH_SCOPE &&
        instrumentation.instrumentationName !== XHR_SCOPE)
    ) {
      continue;
    }
    const config: InstrumentationConfig & {
      applyCustomAttributesOnSpan?: unknown;
    } = instrumentation.getConfig();
    const appHook = config.applyCustomAttributesOnSpan;
    const wrapped = {
      ...config,
      // fetch passes (span, request, response or error); XHR passes (span, xhr).
      applyCustomAttributesOnSpan: (span: OtelSpan, ...args: unknown[]) => {
        if (typeof appHook === 'function') appHook(span, ...args);
        const result = args[args.length - 1];
        if (typeof result !== 'object' || result === null) return;
        if ('statusText' in result && typeof result.statusText === 'string') {
          span.setAttribute('http.status_text', result.statusText);
        } else if ('message' in result && typeof result.message === 'string') {
          span.setAttribute('http.status_text', result.message);
        }
      },
    };
    instrumentation.setConfig(wrapped);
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
