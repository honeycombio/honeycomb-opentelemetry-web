/**
 * Custom semantic attribute constants for the Honeycomb OpenTelemetry Web SDK.
 * These attributes extend the standard OpenTelemetry semantic conventions with
 * Honeycomb-specific and browser-specific attributes.
 *
 * https://github.com/open-telemetry/semantic-conventions/tree/main/model/browser
 */

// =============================================================================
// Browser Attributes
// =============================================================================

/**
 * The name of the browser.
 * @example "Chrome", "Firefox", "Safari"
 */
export const ATTR_BROWSER_NAME = 'browser.name';

/**
 * The version of the browser.
 * @example "95.0.4638.54"
 */
export const ATTR_BROWSER_VERSION = 'browser.version';

/**
 * Whether the browser has touch screen capabilities.
 * @example true, false
 */
export const ATTR_BROWSER_TOUCH_SCREEN_ENABLED = 'browser.touch_screen_enabled';

/**
 * The current width of the browser viewport in pixels.
 * @example 1024
 */
export const ATTR_BROWSER_WIDTH = 'browser.width';

/**
 * The current height of the browser viewport in pixels.
 * @example 768
 */
export const ATTR_BROWSER_HEIGHT = 'browser.height';

/**
 * The visibility state of the page.
 * @example "visible", "hidden"
 */
export const ATTR_BROWSER_PAGE_VISIBILITY = 'browser.page.visibility';

// =============================================================================
// Device Attributes
// =============================================================================

/**
 * The type of device.
 * @example "desktop", "mobile", "tablet"
 */
export const ATTR_DEVICE_TYPE = 'device.type';

// =============================================================================
// Network Attributes
// =============================================================================

/**
 * The effective network connection type.
 * @example "4g", "3g", "2g", "slow-2g", "unknown"
 */
export const ATTR_NETWORK_EFFECTIVE_TYPE = 'network.effectiveType';

// =============================================================================
// Screen Attributes
// =============================================================================

/**
 * The width of the screen in pixels.
 * @example 1920
 */
export const ATTR_SCREEN_WIDTH = 'screen.width';

/**
 * The height of the screen in pixels.
 * @example 1080
 */
export const ATTR_SCREEN_HEIGHT = 'screen.height';

/**
 * The computed screen size category based on width.
 * @example "small", "medium", "large", "unknown"
 */
export const ATTR_SCREEN_SIZE = 'screen.size';

// =============================================================================
// Page Attributes
// =============================================================================

/**
 * The current page URL hash fragment.
 * @example "#section1"
 */
export const ATTR_PAGE_HASH = 'page.hash';

/**
 * The current page full URL.
 * @example "https://example.com/path?query=value#hash"
 */
export const ATTR_PAGE_URL = 'page.url';

/**
 * The current page route/pathname.
 * @example "/products/123"
 */
export const ATTR_PAGE_ROUTE = 'page.route';

/**
 * The current page hostname.
 * @example "example.com"
 */
export const ATTR_PAGE_HOSTNAME = 'page.hostname';

/**
 * The current page search parameters.
 * @example "?query=value&sort=asc"
 */
export const ATTR_PAGE_SEARCH = 'page.search';

// =============================================================================
// URL Attributes
// =============================================================================

/**
 * The current URL path.
 * @example "/products/123"
 */
export const ATTR_URL_PATH = 'url.path';

// =============================================================================
// Entry Page Attributes
// =============================================================================

/**
 * The URL of the entry page (page where the session started).
 * @example "https://example.com/landing?utm_source=google"
 */
export const ATTR_ENTRY_PAGE_URL = 'entry_page.url';

/**
 * The path of the entry page (page where the session started).
 * @example "/landing"
 */
export const ATTR_ENTRY_PAGE_PATH = 'entry_page.path';

/**
 * The search parameters of the entry page.
 * @example "?utm_source=google&utm_medium=cpc"
 */
export const ATTR_ENTRY_PAGE_SEARCH = 'entry_page.search';

/**
 * The hash fragment of the entry page.
 * @example "#welcome"
 */
export const ATTR_ENTRY_PAGE_HASH = 'entry_page.hash';

/**
 * The hostname of the entry page.
 * @example "example.com"
 */
export const ATTR_ENTRY_PAGE_HOSTNAME = 'entry_page.hostname';

/**
 * The referrer URL that led to the entry page.
 * @example "https://google.com/search?q=example"
 */
export const ATTR_ENTRY_PAGE_REFERRER = 'entry_page.referrer';

// =============================================================================
// Honeycomb Distro Attributes
// =============================================================================

/**
 * The version of the Honeycomb distribution.
 * @example "1.2.3"
 */
export const ATTR_HONEYCOMB_DISTRO_VERSION = 'honeycomb.distro.version';

/**
 * The runtime version of the Honeycomb distribution.
 * @example "browser"
 */
export const ATTR_HONEYCOMB_DISTRO_RUNTIME_VERSION =
  'honeycomb.distro.runtime_version';
