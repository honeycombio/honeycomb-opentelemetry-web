import { HoneycombOptions } from './types';
import { HoneycombWebSDK } from './honeycomb-otel-sdk';

import { DocumentLoadInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/document-load';
import {
  FetchInstrumentation,
  FetchInstrumentationConfig,
} from '@opentelemetry/browser-instrumentation/experimental/fetch';
import { UserActionInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/user-action';
import {
  XhrInstrumentation,
  XhrInstrumentationConfig,
} from '@opentelemetry/browser-instrumentation/experimental/xhr';
import {
  context,
  Context,
  propagation,
  SpanOptions,
  trace,
} from '@opentelemetry/api';
import { startDefaultSessionManager } from './session';
/**
 * This is a proof of concept for how you might generate a bundle suitable for hosting on a CDN.
 * If you needed to support this in production, you'd want to create a similar file that exposes the functionality you
 * need for you use cases.
 *
 * The getOtel* functions are provided for ease of exploration. Your CDN wrapper should expose only what you intend to use.
 *
 * Here we're making the assumption that we need to be able to:
 * - Initialize the HoneycombWebSDK
 * - We want document load, fetch, XHR and user action instrumentation
 * - Create a custom span.
 */
export function configureHoneycombSDK(
  options: HoneycombOptions,
  instrumentationOptions: {
    fetch?: FetchInstrumentationConfig;
    xhr?: XhrInstrumentationConfig;
  } = {},
  tracerName = options.serviceName || 'tracer',
) {
  const sessionManager = options.sessionProvider
    ? undefined
    : startDefaultSessionManager();
  const sessionProvider = options.sessionProvider ?? sessionManager!;
  options.sessionProvider = sessionProvider;
  options.instrumentations = [
    ...(options.instrumentations || []),
    new DocumentLoadInstrumentation(),
    new FetchInstrumentation(instrumentationOptions.fetch),
    new XhrInstrumentation(instrumentationOptions.xhr),
    new UserActionInstrumentation(),
  ];

  const honeycombWebSDK = new HoneycombWebSDK(options);
  const tracer = trace.getTracer(tracerName);

  return {
    start: () => honeycombWebSDK.start(),
    shutdown: () => {
      sessionManager?.shutdown();
      return honeycombWebSDK.shutdown();
    },
    startSpan: (name: string, options?: SpanOptions, context?: Context) => {
      return tracer.startSpan(name, options, context);
    },
    getSessionId: () => sessionProvider.getSessionId(),
    getOtelTrace: () => trace,
    getOtelContext: () => context,
    getOtelPropagation: () => propagation,
  };
}
