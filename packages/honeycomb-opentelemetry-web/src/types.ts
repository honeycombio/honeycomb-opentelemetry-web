// Once it is released as a package, this distro will depend directly on the upstream package.
// https://github.com/open-telemetry/opentelemetry-js/pull/4325
/*
 * Copyright The OpenTelemetry Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { ContextManager, DiagLogLevel } from '@opentelemetry/api';
import { TextMapPropagator } from '@opentelemetry/api';
import { Instrumentation } from '@opentelemetry/instrumentation';
import type { Instrumentation as BrowserInstrumentation } from '@opentelemetry/browser-api';
import {
  DetectedResourceAttributes,
  Resource,
  ResourceDetector,
} from '@opentelemetry/resources';
import {
  IdGenerator,
  Sampler,
  SpanExporter,
  SpanLimits,
  SpanProcessor,
} from '@opentelemetry/sdk-trace';
import { PushMetricExporter } from '@opentelemetry/sdk-metrics';
import { LogRecordExporter, LogRecordProcessor } from '@opentelemetry/sdk-logs';
import { SessionProvider } from '@opentelemetry/web-common';
import { WebVitalsInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/web-vitals';
import { ErrorsInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/errors';
import { ConsoleInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/console';
import { NavigationInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/navigation';
import { LongAnimationFrameInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/long-animation-frame';
import { ResourceTimingInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/resource-timing';

export interface WebSDKConfiguration {
  autoDetectResources: boolean;
  contextManager: ContextManager;
  textMapPropagator: TextMapPropagator;
  instrumentations: (
    Instrumentation | Instrumentation[] | BrowserInstrumentation
  )[];
  resource: Resource;
  resourceDetectors: Array<ResourceDetector>;
  sampler: Sampler;
  serviceName?: string;
  serviceVersion?: string;
  spanProcessor?: SpanProcessor;
  spanProcessors?: SpanProcessor[];
  timeout?: number;
  tracesTimeout?: number;
  metricsTimeout?: number;
  disableDefaultMetricExporter?: boolean;
  logsTimeout?: number;
  disableDefaultLogExporter?: boolean;
  traceExporter: SpanExporter;
  spanLimits: SpanLimits;
  idGenerator: IdGenerator;
  metricExporters: PushMetricExporter[];
  logExporters: LogRecordExporter[];
  logRecordProcessors?: LogRecordProcessor[];
}

/**
 * The options used to configure the Honeycomb Web SDK.
 */
export interface HoneycombOptions extends Partial<WebSDKConfiguration> {
  /** Honeycomb API key for sending traces directly to Honeycomb */
  apiKey?: string;

  /** Honeycomb API key for sending traces telemetry to Honeycomb. Defaults to apiKey if not set. */
  tracesApiKey?: string;

  /** Honeycomb API key for sending metrics telemetry to Honeycomb. Defaults to apiKey if not set. */
  metricsApiKey?: string;

  /** Honeycomb API key for sending logs telemetry to Honeycomb. Defaults to apiKey if not set. */
  logsApiKey?: string;

  /** The API endpoint where telemetry is sent. Defaults to 'https://api.honeycomb.io/v1/traces'.
   * Appends `/v1/traces` to the endpoint provided.
   */
  endpoint?: string;

  /** The API endpoint where traces telemetry is sent. Defaults to endpoint if not set. */
  tracesEndpoint?: string;

  /** The API endpoint where metrics telemetry is sent. Defaults to endpoint if not set. */
  metricsEndpoint?: string;

  /** The API endpoint where logs telemetry is sent. Defaults to endpoint if not set. */
  logsEndpoint?: string;

  /** Optionally pass extra headers to the exporter. Commonly used if sending to a collector that requires authentication */
  headers?: { [key: string]: string };

  /** Optionally pass extra headers to the exporter. Commonly used if sending to a collector that requires authentication */
  tracesHeaders?: { [key: string]: string };

  /** Optionally pass extra headers to the exporter. Commonly used if sending to a collector that requires authentication */
  metricsHeaders?: { [key: string]: string };

  /** Optionally pass extra headers to the exporter. Commonly used if sending to a collector that requires authentication */
  logsHeaders?: { [key: string]: string };

  /** The dataset where traces telemetry is stored in Honeycomb. Only required when using a classic API key.
   * https://docs.honeycomb.io/honeycomb-classic/#am-i-using-honeycomb-classic
   */
  dataset?: string;

  /** The dataset where metrics telemetry is stored in Honeycomb. Only required when using a classic API key.
   * https://docs.honeycomb.io/honeycomb-classic/#am-i-using-honeycomb-classic
   */
  metricsDataset?: string;

  /** The service name of the application and where traces telemetry is stored in Honeycomb.
   * Defaults to `unknown_service`
   */
  serviceName?: string;

  /** Optionally pass the service version of the application. */
  serviceVersion?: string;

  /** Provide an array of span processors that should be applied to all spans.
   * Use this to specify synchronous hooks that can add to a span once the span is started or ended.
   * The processors will be applied in the order they are specified.
   * E.g. adding attributes to a span.
   */
  spanProcessors?: SpanProcessor[];

  /** Timeout used by exporters when sending data. Defaults to 10000ms (10 seconds). */
  timeout?: number;

  /** Timeout used by the traces exporter when sending data. Overrides timeout for trace data. */
  tracesTimeout?: number;

  /** Timeout used by the metrics exporter when sending data. Overrides timeout for metric data. */
  metricsTimeout?: number;

  /** Timeout used by the logs exporter when sending data. Overrides timeout for log data. */
  logsTimeout?: number;

  /** Provide an array of metric exporters
   * Use this to configure custom tracing services in addition
   * to the default Honeycomb one.
   * E.g. You want to send data to another service.
   */
  metricExporters?: PushMetricExporter[];

  /** Disable the default Honeycomb MetricExporter
   * `true` Disables the default Honeycomb metric exporter, `false` enables.
   * Defaults to 'false'.
   */
  disableDefaultMetricExporter?: boolean;

  /** Provide an array of exporters
   * Use this to configure custom tracing services in addition
   * to the default Honeycomb one.
   * E.g. You want to send data to another service.
   */
  traceExporters?: SpanExporter[];

  /** Disable the default Honeycomb SpanExporters
   * `true` Disables the default Honeycomb span exporter, `false` enables.
   * in this case you should provide other exporters in the `traceExporters` field.
   * Defaults to 'false'.
   */
  disableDefaultTraceExporter?: boolean;

  /** Provide an array of log record exporters
   * Use this to configure custom logging services in addition
   * to the default Honeycomb one.
   * E.g. You want to send data to another service.
   */
  logExporters?: LogRecordExporter[];

  /** Disable the default Honeycomb LogRecordExporter
   * `true` Disables the default Honeycomb log exporter, `false` enables.
   * in this case you should provide other exporters in the `logExporters` field.
   * Defaults to 'false'.
   */
  disableDefaultLogExporter?: boolean;

  /** Provide an array of log record processors that should be applied to all log records.
   * These are applied in addition to the default `BatchLogRecordProcessor` that wraps each
   * configured log exporter. To replace the default batching behavior entirely, also set
   * `disableDefaultLogExporter` to `true`.
   * The processors will be applied in the order they are specified.
   */
  logRecordProcessors?: LogRecordProcessor[];

  /** The sample rate used to determine whether a trace is exported.
   * This must be a whole positive number. Only 1 out of every `sampleRate` traces will be randomly selected to be sent.
   * Set to 0 to drop everything.
   * Defaults to 1 (send everything).
   */
  sampleRate?: number;

  /** The debug flag enables additional logging that is useful when debugging your application. Do not use in production.
   * Defaults to 'false'.
   */
  debug?: boolean;

  /** Additional attributes, will be included as fields on all data */
  resourceAttributes?: DetectedResourceAttributes;

  /** Prevents attaching automatically-derived browser-derived attributes to signals. */
  disableBrowserAttributes?: boolean;

  /** The local visualizations flag enables logging Honeycomb URLs for completed traces. Do not use in production.
   * Defaults to 'false'.
   */
  localVisualizations?: boolean;

  /** Skip options validation warnings (eg no API key configured). This is useful when the SDK is being
   * used in conjunction with an OpenTelemetry Collector (which will handle the API key and dataset configuration).
   * Defaults to 'false'.
   */
  skipOptionsValidation?: boolean;

  /** Configuration for entry page attributes: set to false to disable entirely, or pass in a custom config
   * to fine-tune the included attributes.
   *
   * Defaults to
   * ```
   * {
   *  path: true,
   *  hash: true,
   *  hostname: true,
   *  referrer: true,
   *  url: false,
   *  search: false
   * }
   * ```
   */
  entryPageAttributes?: false | EntryPageConfig;

  /**
   * Config options for web vitals instrumentation. Enabled by default.
   *
   * Emits a `browser.web_vital` log event for each of CLS, INP, LCP, FCP and TTFB.
   */
  webVitalsInstrumentationConfig?: WebVitalsInstrumentationConfig & {
    enabled?: boolean;
  };
  /**
   * Config options for errors instrumentation. Enabled by default.
   *
   * Emits an `exception` log event for each error or unhandled rejection that reaches the window.
   */
  globalErrorsInstrumentationConfig?: ErrorsInstrumentationConfig & {
    enabled?: boolean;
  };

  /**
   * Config options for navigation instrumentation. Enabled by default.
   *
   * Emits a `browser.navigation` log event for the page load and each soft navigation.
   */
  navigationInstrumentationConfig?: NavigationInstrumentationConfig & {
    enabled?: boolean;
  };

  /**
   * Config options for long animation frame instrumentation. Enabled by default.
   *
   * Emits a `browser.long_animation_frame` log event for each frame that took longer than 50ms.
   */
  longAnimationFrameInstrumentationConfig?: LongAnimationFrameInstrumentationConfig & {
    enabled?: boolean;
  };

  /**
   * Config options for element timing instrumentation. Enabled by default.
   *
   * Emits a `browser.element_timing` log event when an element with an `elementtiming` attribute renders.
   */
  elementTimingInstrumentationConfig?: { enabled?: boolean };

  /**
   * Config options for console instrumentation. Disabled by default;
   * set `enabled: true` to turn it on.
   *
   * Emits a `browser.console` log event for each call to the console methods in `logMethods`,
   * which defaults to all of `log`, `info`, `warn`, `error` and `debug`.
   */
  consoleInstrumentationConfig?: ConsoleInstrumentationConfig & {
    enabled?: boolean;
  };

  /**
   * Config options for navigation timing instrumentation. Disabled by default;
   * set `enabled: true` to turn it on.
   *
   * Emits a `browser.navigation_timing` log record per page load with the PerformanceNavigationTiming.
   */
  navigationTimingInstrumentationConfig?: { enabled?: boolean };

  /**
   * Config options for resource timing instrumentation. Disabled by default;
   * set `enabled: true` to turn it on.
   *
   * Emits a `browser.resource_timing` log record per resource the browser
   * loads. See the types `initiatorTypes` and `ignoreUrls` for configuration options.
   * This SDK's own export endpoints are always ignored.
   */
  resourceTimingInstrumentationConfig?: ResourceTimingInstrumentationConfig & {
    enabled?: boolean;
  };

  /**
   * Controls the verbosity of logs. Utilizes OpenTelemetry's `DiagLogLevel` enum. Defaults to 'DEBUG'.
   * Current options include 'NONE', 'ERROR', 'WARN', 'INFO', 'DEBUG', 'VERBOSE', and 'ALL'.
   */
  logLevel?: DiagLogLevel;

  /** Optionally provide a session provider to generate session ids for the session span processor. */
  sessionProvider?: SessionProvider;
}

/* Configure which fields to include in the `entry_page` resource attributes. By default,
 * does not include attributes that could expose search params (url, search) */
export type EntryPageConfig = {
  /** Include the path: '/working-with-your-data/overview/'
   * Defaults to 'true' */
  path?: boolean;

  /** Include the hash: '#view-events'
   * Defaults to 'true' */
  hash?: boolean;

  /** Include the hostname: 'docs.honeycomb.io'
   * Defaults to 'true' */
  hostname?: boolean;

  /** Include the document.referrer: 'https://example.com/page-with-referring-link'
   * Defaults to 'true' */
  referrer?: boolean;

  /** Include the full url.
   * 'https://docs.honeycomb.io/working-with-your-data/overview/#view-events?page=2'
   *
   * Defaults to 'false' */
  url?: boolean;

  /** Include the search params: '?page=2'
   * Defaults to 'false' */
  search?: boolean;
};
