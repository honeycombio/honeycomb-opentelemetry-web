import type { Attributes } from '@opentelemetry/api';
import type {
  LogRecordProcessor,
  ReadWriteLogRecord,
} from '@opentelemetry/sdk-logs';
import type { Span, SpanProcessor } from '@opentelemetry/sdk-trace';

/**
 * Returns the v1 attributes that v2 attributes replace: `page.url`,
 * `page.route`, `page.search`, `page.hash`, `page.hostname` and `url.path`
 * from `browser.document.url.full`, and `browser.page.visibility` from
 * `browser.document.visibility`.
 */
export function legacyAttributes(attributes: Attributes): Attributes {
  const legacy: Attributes = {};

  const url = attributes['browser.document.url.full'];
  if (typeof url === 'string') {
    legacy['page.url'] = url;
    try {
      const { pathname, search, hash, hostname } = new URL(url);
      legacy['page.route'] = pathname;
      legacy['page.search'] = search;
      legacy['page.hash'] = hash;
      legacy['page.hostname'] = hostname;
      // On fetch and XHR spans, url.* describes the request, so url.path is left to them.
      if (attributes['url.full'] === undefined) {
        legacy['url.path'] = pathname;
      }
    } catch {
      // A sanitized URL may not parse; page.url still carries it.
    }
  }

  const visibility = attributes['browser.document.visibility'];
  if (visibility !== undefined) {
    legacy['browser.page.visibility'] = visibility;
  }

  return legacy;
}

/**
 * Also writes each v2 attribute under the v1 name it replaces, on spans and
 * log records, so queries can move to the new names before the old ones stop.
 * It runs after the document and browser processors, which set the v2 names.
 */
export class LegacyAttributesProcessor
  implements SpanProcessor, LogRecordProcessor
{
  onStart(span: Span): void {
    span.setAttributes(legacyAttributes(span.attributes));
  }

  onEmit(logRecord: ReadWriteLogRecord): void {
    logRecord.setAttributes(legacyAttributes(logRecord.attributes));
  }

  onEnd(): void {}

  forceFlush(): Promise<void> {
    return Promise.resolve();
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}
