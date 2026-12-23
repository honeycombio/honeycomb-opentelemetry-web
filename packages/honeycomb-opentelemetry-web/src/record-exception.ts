import { Attributes, logs, SeverityNumber } from '@opentelemetry/api';
import {
  ATTR_EXCEPTION_MESSAGE,
  ATTR_EXCEPTION_STACKTRACE,
  ATTR_EXCEPTION_TYPE,
} from '@opentelemetry/semantic-conventions';
import { VERSION } from './version';

/**
 * Emits an `exception` log event for an error the app caught itself, in the
 * same shape as the errors instrumentation's events for uncaught errors.
 */
export function recordException(error: Error, attributes: Attributes = {}) {
  const errorAttributes: Attributes = {
    [ATTR_EXCEPTION_MESSAGE]: error.message,
  };
  if (typeof error.name === 'string') {
    errorAttributes[ATTR_EXCEPTION_TYPE] = error.name;
  }
  if (typeof error.stack === 'string') {
    errorAttributes[ATTR_EXCEPTION_STACKTRACE] = error.stack;
  }

  logs.getLogger('@honeycombio/opentelemetry-web', VERSION).emit({
    eventName: 'exception',
    severityNumber: SeverityNumber.ERROR,
    attributes: { ...errorAttributes, ...attributes },
  });
}
