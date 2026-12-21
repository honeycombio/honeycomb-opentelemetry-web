import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  SpanProcessor,
  TracerProvider,
} from '@opentelemetry/sdk-trace';
import { trace } from '@opentelemetry/api';

export const setupTestExporter = (spanProcessors?: SpanProcessor[]) => {
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({
    spanProcessors: [
      ...(spanProcessors || []),
      new SimpleSpanProcessor({ exporter: exporter }),
    ],
  });

  trace.setGlobalTracerProvider(provider);

  return exporter;
};
