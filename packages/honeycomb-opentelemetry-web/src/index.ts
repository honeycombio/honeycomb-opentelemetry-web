/**
 * Main entry point for the Honeycomb OpenTelemetry Web SDK.
 *
 * We use explicit named exports instead of wildcard exports (export * from './module')
 * for better:
 * - Tree-shaking: Bundlers can more easily determine which exports are actually used
 * - IDE support: Better autocomplete and IntelliSense for consumers
 * - Documentation: Clear visibility of what's being exported from this package
 * - Bundle analysis: Easier to track which exports contribute to bundle size
 */

export { WebSDK } from './base-otel-sdk';
export { HoneycombWebSDK } from './honeycomb-otel-sdk';
export { recordException } from './record-exception';
export { BaggageSpanProcessor } from './baggage-span-processor';
/* Navigation and resource timing come from upstream's browser instrumentation.
 * Re-exported so callers can type their config without depending on it directly. */
export type { NavigationTimingInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/navigation-timing';
export type { ResourceTimingInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/resource-timing';
export type { ErrorsInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/errors';
export type { WebVitalsInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/web-vitals';
export type { ConsoleInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/console';
export type { NavigationInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/navigation';
export type { LongAnimationFrameInstrumentationConfig } from '@opentelemetry/browser-instrumentation/experimental/long-animation-frame';
export type {
  WebSDKConfiguration,
  HoneycombOptions,
  EntryPageConfig,
} from './types';
export {
  // Browser Attributes
  ATTR_BROWSER_HEIGHT,
  ATTR_BROWSER_NAME,
  ATTR_BROWSER_TOUCH_SCREEN_ENABLED,
  ATTR_BROWSER_VERSION,
  ATTR_BROWSER_WIDTH,

  // Device Attributes
  ATTR_DEVICE_TYPE,

  // Network Attributes
  ATTR_NETWORK_EFFECTIVE_TYPE,

  // Screen Attributes
  ATTR_SCREEN_HEIGHT,
  ATTR_SCREEN_SIZE,
  ATTR_SCREEN_WIDTH,

  // Page Attributes
  ATTR_PAGE_HASH,
  ATTR_PAGE_HOSTNAME,
  ATTR_PAGE_ROUTE,
  ATTR_PAGE_SEARCH,
  ATTR_PAGE_URL,

  // URL Attributes
  ATTR_URL_PATH,

  // Entry Page Attributes
  ATTR_ENTRY_PAGE_HASH,
  ATTR_ENTRY_PAGE_HOSTNAME,
  ATTR_ENTRY_PAGE_PATH,
  ATTR_ENTRY_PAGE_REFERRER,
  ATTR_ENTRY_PAGE_SEARCH,
  ATTR_ENTRY_PAGE_URL,

  // Honeycomb Distro Attributes
  ATTR_HONEYCOMB_DISTRO_RUNTIME_VERSION,
  ATTR_HONEYCOMB_DISTRO_VERSION,
} from './semantic-attributes';
