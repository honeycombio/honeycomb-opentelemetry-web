import { HoneycombOptions } from './types';
import { BaggageSpanProcessor } from './baggage-span-processor';
import { BrowserAttributesSpanProcessor } from './browser-attributes-span-processor';
import { SpanProcessor } from '@opentelemetry/sdk-trace';
import { createSessionSpanProcessor } from '@opentelemetry/web-common';
import { defaultSessionProvider } from './default-session-provider';
import { LegacySemconvSpanProcessor } from './legacy-semconv-span-processor';

// TODO: we might not need this anymore if the top level tracer provider supports multiple span processors!
/**
 * Builds and returns an array of Span Processors that includes the BatchSpanProcessor, BrowserSpanProcessor,
 * BaggageSpanProcessor, and optionally user provided Span Processors.
 * @param options The {@link HoneycombOptions}
 * @returns {@link SpanProcessor[]}
 */
export const configureSpanProcessors = (
  options?: HoneycombOptions,
): SpanProcessor[] => {
  const processors: SpanProcessor[] = [];

  if (!options?.disableBrowserAttributes) {
    processors.push(new BrowserAttributesSpanProcessor());
  }

  if (!options?.disableLegacySemconvAttributes) {
    processors.push(new LegacySemconvSpanProcessor());
  }

  processors.push(
    new BaggageSpanProcessor(),
    createSessionSpanProcessor(
      options?.sessionProvider || defaultSessionProvider,
    ),
    ...(options?.spanProcessors || []),
  );

  return processors;
};
