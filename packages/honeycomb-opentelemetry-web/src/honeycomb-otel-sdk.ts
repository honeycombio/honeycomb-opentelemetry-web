import type { Instrumentation } from '@opentelemetry/browser-api';
import { startBrowserSdk, type WebSdk } from '@opentelemetry/browser-sdk';
import { browserDetector } from '@opentelemetry/browser-sdk/browser-detector';
import {
  createDocumentLogRecordProcessor,
  createDocumentSpanProcessor,
  createLocationDocumentProvider,
} from '@opentelemetry/browser-sdk/document';
import {
  createSessionLogRecordProcessor,
  createSessionSpanProcessor,
} from '@opentelemetry/browser-sdk/session';
import {
  BatchLogRecordProcessor,
  type LogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import {
  BatchSpanProcessor,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace';
import { HoneycombOptions } from './types';
import { configureDebug } from './honeycomb-debug';
import { configureSampler } from './deterministic-sampler';
import { validateOptionsWarnings } from './validate-options';
import { WebVitalsInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/web-vitals';
import { ErrorsInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/errors';
import { ConsoleInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/console';
import { ElementTimingInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/element-timing';
import { LongAnimationFrameInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/long-animation-frame';
import { NavigationInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/navigation';
import { NavigationTimingInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/navigation-timing';
import { ResourceTimingInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/resource-timing';
import {
  configureLogExporters,
  configureTraceExporters,
} from './composite-exporter';
import { configureSpanProcessors } from './configure-span-processors';
import { configureResourceTiming } from './configure-resource-timing';
import { configureResourceAttributes } from './configure-resource-attributes';
import { startDefaultSessionManager } from './session';
import { LegacyAttributesProcessor } from './legacy-attributes';
import {
  createEntryPageProcessor,
  createNetworkProcessor,
  createViewportProcessor,
  createVisibilityProcessor,
  deviceDetector,
} from './browser-attributes';

/**
 * Configures and starts the OpenTelemetry Browser SDK
 * (`@opentelemetry/browser-sdk`) to send traces and logs to Honeycomb.
 */
export class HoneycombWebSDK {
  private _options?: HoneycombOptions;
  private _instrumentations: Instrumentation[];
  private _sdk?: WebSdk;
  private _sessionManager?: ReturnType<typeof startDefaultSessionManager>;

  constructor(options?: HoneycombOptions) {
    const instrumentations = [...(options?.instrumentations || [])];
    // Automatically include web vitals instrumentation unless explicitly set to false
    if (options?.webVitalsInstrumentationConfig?.enabled !== false) {
      instrumentations.push(
        new WebVitalsInstrumentation(options?.webVitalsInstrumentationConfig),
      );
    }
    // Automatically include errors instrumentation unless explicitly set to false
    if (options?.globalErrorsInstrumentationConfig?.enabled !== false) {
      instrumentations.push(
        new ErrorsInstrumentation(options?.globalErrorsInstrumentationConfig),
      );
    }
    if (options?.navigationInstrumentationConfig?.enabled !== false) {
      instrumentations.push(
        new NavigationInstrumentation(options?.navigationInstrumentationConfig),
      );
    }
    if (options?.longAnimationFrameInstrumentationConfig?.enabled !== false) {
      instrumentations.push(
        new LongAnimationFrameInstrumentation(
          options?.longAnimationFrameInstrumentationConfig,
        ),
      );
    }
    if (options?.elementTimingInstrumentationConfig?.enabled !== false) {
      instrumentations.push(new ElementTimingInstrumentation());
    }
    // Include console instrumentation only when explicitly set to true
    if (options?.consoleInstrumentationConfig?.enabled === true) {
      instrumentations.push(
        new ConsoleInstrumentation(options.consoleInstrumentationConfig),
      );
    }
    // Include navigation timing instrumentation only when explicitly set to true
    if (options?.navigationTimingInstrumentationConfig?.enabled === true) {
      instrumentations.push(new NavigationTimingInstrumentation());
    }
    // Include resource timing instrumentation only when explicitly set to true
    if (options?.resourceTimingInstrumentationConfig?.enabled === true) {
      instrumentations.push(
        new ResourceTimingInstrumentation(configureResourceTiming(options)),
      );
    }

    this._options = options;
    this._instrumentations = instrumentations;

    validateOptionsWarnings(options);

    if (options?.debug) {
      configureDebug(options);
    }
  }

  /**
   * Starts the SDK: registers the global tracer and logger providers,
   * propagator and context manager, then enables the instrumentations.
   * Calling it again does nothing.
   */
  public start(): void {
    if (this._sdk) {
      return;
    }
    const options = this._options;

    if (!options?.sessionProvider) {
      this._sessionManager = startDefaultSessionManager();
    }
    const sessionProvider = options?.sessionProvider ?? this._sessionManager!;

    const browserAttributes = !options?.disableBrowserAttributes;
    const documentProvider =
      options?.documentProvider ?? createLocationDocumentProvider();
    // Each of these adds its attributes to both spans and log records.
    const browserProcessors: (SpanProcessor & LogRecordProcessor)[] =
      browserAttributes
        ? [
            createViewportProcessor(),
            createVisibilityProcessor(),
            createNetworkProcessor(),
            ...(options?.entryPageAttributes === false
              ? []
              : [
                  createEntryPageProcessor(
                    sessionProvider,
                    documentProvider,
                    options?.entryPageAttributes,
                  ),
                ]),
          ]
        : [];
    if (browserAttributes && options?.legacyAttributes) {
      browserProcessors.push(new LegacyAttributesProcessor());
    }

    // Session and browser processors run first so the exporters see their attributes.
    const spanProcessors = [
      createSessionSpanProcessor(sessionProvider),
      ...(browserAttributes
        ? [createDocumentSpanProcessor(documentProvider)]
        : []),
      ...browserProcessors,
      ...(options?.spanProcessor ? [options.spanProcessor] : []),
      ...configureSpanProcessors(options),
      new BatchSpanProcessor({ exporter: configureTraceExporters(options) }),
    ];
    const logRecordProcessors = [
      createSessionLogRecordProcessor(sessionProvider),
      ...(browserAttributes
        ? [createDocumentLogRecordProcessor(documentProvider)]
        : []),
      ...browserProcessors,
      ...(options?.logRecordProcessors ?? []),
      ...configureLogExporters(options).map(
        (exporter) => new BatchLogRecordProcessor({ exporter }),
      ),
    ];

    this._sdk = startBrowserSdk({
      // Upstream registers a console diag logger unless one is set. Keep the
      // console quiet unless the caller opts in with `debug` or `diag.setLogger`.
      logLevel: 'NONE',
      serviceName: options?.serviceName,
      serviceVersion: options?.serviceVersion,
      resourceAttributes: configureResourceAttributes(options).attributes,
      resourceDetectors:
        options?.autoDetectResources === false
          ? []
          : [
              ...(options?.resourceDetectors ?? [browserDetector]),
              ...(browserAttributes ? [deviceDetector] : []),
            ],
      instrumentations: this._instrumentations,
      traces: {
        processors: spanProcessors,
        sampler: configureSampler(options),
        spanLimits: options?.spanLimits,
        contextManager: options?.contextManager,
        propagators: options?.textMapPropagator
          ? [options.textMapPropagator]
          : undefined,
      },
      logs: { processors: logRecordProcessors },
    });
  }

  /* Experimental getter method: not part of the upstream SDK's API.
   * Returns an empty object until start() runs. */
  public getResourceAttributes() {
    return this._sdk?.resource?.attributes ?? {};
  }

  /** Disables the instrumentations and flushes and shuts down the providers. */
  public shutdown(): Promise<void> {
    this._sessionManager?.shutdown();
    return this._sdk?.shutdown() ?? Promise.resolve();
  }
}
