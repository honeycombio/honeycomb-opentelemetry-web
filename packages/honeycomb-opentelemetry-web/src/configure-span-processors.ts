import { HoneycombOptions } from './types';
import { BaggageSpanProcessor } from './baggage-span-processor';
import { SpanProcessor } from '@opentelemetry/sdk-trace';

/**
 * Builds and returns an array of Span Processors that includes the
 * BaggageSpanProcessor and optionally user provided Span Processors.
 * @param options The {@link HoneycombOptions}
 * @returns {@link SpanProcessor[]}
 */
export const configureSpanProcessors = (
  options?: HoneycombOptions,
): SpanProcessor[] => {
  return [new BaggageSpanProcessor(), ...(options?.spanProcessors || [])];
};
