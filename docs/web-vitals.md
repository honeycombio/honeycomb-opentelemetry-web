# Web Vitals

The `HoneycombWebSDK` reports [Core Web Vitals](https://web.dev/articles/vitals) by default: CLS, INP and LCP, plus FCP and TTFB. They come from the upstream [web vitals instrumentation](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation/src/web-vitals) in `@opentelemetry/browser-instrumentation`, which uses Google's [`web-vitals`](https://github.com/GoogleChrome/web-vitals) library.

Each vital is a `browser.web_vital` log event with severity `INFO`. The event's timestamp is when the vital happened, such as the LCP render time or the INP interaction.

## Configure the instrumentation

`webVitalsInstrumentationConfig` accepts upstream's options, plus `enabled`:

```js
import { HoneycombWebSDK } from '@honeycombio/opentelemetry-web';

const sdk = new HoneycombWebSDK({
  serviceName: 'my-app',
  webVitalsInstrumentationConfig: {
    includeAttribution: true,
    reportSoftNavs: true,
  },
});
```

| name                  | type                     | default | description                                                                                                                      |
|-----------------------|--------------------------|---------|----------------------------------------------------------------------------------------------------------------------------------|
| enabled               | boolean                  | `true`  | Set to `false` to turn the instrumentation off.                                                                                  |
| includeAttribution    | boolean                  | `false` | Experimental. Adds the `browser.web_vital.inp.*` attributes to INP events.                                                       |
| includeRawAttribution | boolean                  | `false` | Experimental. Sets the event body to the JSON of `web-vitals`' attribution object, for every vital.                              |
| reportAllChanges      | boolean                  | `false` | Reports CLS, INP and LCP each time their value changes. `web-vitals` recommends this for debugging only.                         |
| reportSoftNavs        | boolean                  | `false` | Reports vitals again after each soft navigation, and adds `browser.web_vital.navigation_url`. Chromium 151+; others ignore it.   |
| sanitizeUrl           | `(url: string) => string` | n/a    | Rewrites `browser.web_vital.navigation_url` and INP script URLs before they're sent.                                             |

## Attributes

Every `browser.web_vital` event has:

| name                                 | description                                                                  | example                  |
|--------------------------------------|------------------------------------------------------------------------------|--------------------------|
| `browser.web_vital.name`             | The vital, in lowercase.                                                     | `lcp`                    |
| `browser.web_vital.value`            | The vital's value, in milliseconds, or unitless for CLS.                     | `1840.5`                 |
| `browser.web_vital.delta`            | The change since the last report for the same `id`.                          | `1840.5`                 |
| `browser.web_vital.rating`           | `good`, `needs-improvement` or `poor`.                                       | `good`                   |
| `browser.web_vital.id`               | A unique ID for this vital on this page.                                     |                          |
| `browser.web_vital.navigation_type`  | How the page was reached.                                                    | `navigate`               |
| `browser.web_vital.navigation_id`    | The browser's navigation ID, when it exposes one.                            |                          |
| `browser.web_vital.navigation_url`   | The URL of the soft navigation, with `reportSoftNavs` only.                  | `https://example.com/a`  |

With `includeAttribution`, INP events also have:

| name                                                       | description                                                  |
|------------------------------------------------------------|--------------------------------------------------------------|
| `browser.web_vital.inp.interaction_target`                 | CSS selector of the element the user interacted with.        |
| `browser.web_vital.inp.interaction_type`                   | `pointer` or `keyboard`.                                     |
| `browser.web_vital.inp.input_delay`                        | Time from the interaction to the start of its handlers.      |
| `browser.web_vital.inp.processing_duration`                | Time the event handlers ran.                                 |
| `browser.web_vital.inp.presentation_delay`                 | Time from the end of the handlers to the next paint.         |
| `browser.web_vital.inp.next_paint_time`                    | When the next paint happened.                                |
| `browser.web_vital.inp.load_state`                         | The document's load state at the interaction.                |
| `browser.web_vital.inp.longest_script.invoker`             | What started the longest script during the interaction.      |
| `browser.web_vital.inp.longest_script.source_url`          | The longest script's URL.                                    |
| `browser.web_vital.inp.longest_script.source_function_name`| The longest script's function name.                          |
| `browser.web_vital.inp.longest_script.duration`            | How long the longest script ran.                             |
| `browser.web_vital.inp.longest_script.subpart`             | Which INP phase the longest script ran in.                   |
| `browser.web_vital.inp.longest_script.intersecting_duration` | How much of the longest script overlapped the interaction. |

The events also carry the SDK's resource attributes, listed as static in the [README](../packages/honeycomb-opentelemetry-web/README.md#fields-emitted).
