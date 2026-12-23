#!/usr/bin/env bats

load test_helpers/utilities

CONTAINER_NAME="app-hello-world-web"
DOCUMENT_LOAD_SCOPE="@opentelemetry/browser-instrumentation/document-load"
WEB_VITALS_SCOPE="@opentelemetry/browser-instrumentation/web-vitals"
FETCH_SCOPE="@opentelemetry/browser-instrumentation/fetch"
XHR_SCOPE="@opentelemetry/browser-instrumentation/xhr"
USER_ACTION_SCOPE="@opentelemetry/browser-instrumentation/user-action"
NAVIGATION_SCOPE="@opentelemetry/browser-instrumentation/navigation"
ELEMENT_TIMING_SCOPE="@opentelemetry/browser-instrumentation/element-timing"
CONSOLE_SCOPE="@opentelemetry/browser-instrumentation/console"
ERRORS_SCOPE="@opentelemetry/browser-instrumentation/errors"

CUSTOM_TRACER_NAME="click-tracer"

setup_file() {
  echo "# 🚧 preparing test" >&3
}
teardown_file() {
  cp collector/data.json collector/data-results/data-${CONTAINER_NAME}.json
}

## mostly automatic tests first ##

@test "SDK telemetry includes service.name in resource attributes" {
  result=$(resource_attributes_received | jq "select(.key == \"service.name\").value.stringValue" | uniq)
  assert_equal "$result" '"hny-web-distro-example:custom-with-collector-ts"'
}

@test "SDK telemetry includes service.version in resource attributes" {
  result=$(resource_attributes_received | jq "select(.key == \"service.version\").value.stringValue" | uniq)
  assert_equal "$result" '"1.0.0"'
}

@test "SDK telemetry includes default resource attributes" {
  name=$(resource_attributes_received | jq "select(.key == \"telemetry.sdk.name\").value.stringValue" | uniq)
  assert_equal "$name" '"opentelemetry"'

  language=$(resource_attributes_received | jq "select(.key == \"telemetry.sdk.language\").value.stringValue" | uniq)
  assert_equal "$language" '"webjs"'

  # We want to check that the version attribute exists but not specifically what it is to avoid smoke tests breaking everytime we upgrade OTel packages
  version=$(resource_attributes_received | jq "select(.key == \"telemetry.sdk.version\").value.stringValue" | uniq)
  assert_not_empty "$version"
}

@test "SDK telemetry includes Honeycomb distro version" {
  version=$(resource_attributes_received | jq "select(.key == \"honeycomb.distro.version\").value.stringValue" | uniq)
  assert_not_empty "$version"

  runtime_version=$(resource_attributes_received | jq "select(.key == \"honeycomb.distro.runtime_version\").value.stringValue" | uniq)
  assert_equal "$runtime_version" '"browser"'

  version=$(resource_attributes_received | jq "select(.key == \"telemetry.distro.version\").value.stringValue" | uniq)
  assert_not_empty "$version"

  name=$(resource_attributes_received | jq "select(.key == \"telemetry.distro.name\").value.stringValue" | uniq)
  assert_equal "$name" '"@honeycombio/opentelemetry-web"'
}

@test "SDK telemetry includes browser attributes" {
  platform=$(resource_attributes_received | jq "select(.key == \"browser.platform\").value.stringValue" | uniq)
  assert_not_empty "$platform"

  mobile=$(resource_attributes_received | jq "select(.key == \"browser.mobile\").value.boolValue" | uniq)
  assert_equal "$mobile" 'false'

  language=$(resource_attributes_received | jq "select(.key == \"browser.language\").value.stringValue" | uniq)
  assert_equal "$language" '"en-US"'
}

# Cypress visits index.html?token=secret; the example's sanitizeUrl drops the query.
@test "Every span and log record carries the sanitized page URL" {
  span_urls=$(spans_received | jq -r '.scopeSpans[].spans[] | ([.attributes[]? | select(.key == "browser.document.url.full").value.stringValue] | first // "missing")' | sort -u)
  assert_equal "$span_urls" 'http://localhost:1234/index.html'
  log_urls=$(logs_received | jq -r '.scopeLogs[].logRecords[] | ([.attributes[]? | select(.key == "browser.document.url.full").value.stringValue] | first // "missing")' | sort -u)
  assert_equal "$log_urls" 'http://localhost:1234/index.html'
}

@test "SDK telemetry includes SampleRate key on spans" {
  result=$(span_attributes_for ${DOCUMENT_LOAD_SCOPE} | jq "select(.key == \"SampleRate\").value.intValue")
  assert_equal "$result" '"1"'
}

@test "Document load instrumentation produces one documentLoad span" {
  result=$(span_names_for ${DOCUMENT_LOAD_SCOPE})
  assert_equal "$result" '"documentLoad"'
}

@test "Auto instrumentation adds session.id attribute" {
  result=$(span_attributes_for ${DOCUMENT_LOAD_SCOPE} | jq "select(.key == \"session.id\").value.stringValue")
  assert_not_empty "$result"
}

@test "Every span and log record carries the same session.id" {
  span_missing=$(spans_received | jq '.scopeSpans[].spans[] | select([.attributes[]? | select(.key == "session.id")] | length == 0) | .name')
  assert_equal "$span_missing" ''
  log_missing=$(logs_received | jq '.scopeLogs[].logRecords[] | select([.attributes[]? | select(.key == "session.id")] | length == 0) | .eventName')
  assert_equal "$log_missing" ''

  ids=$( (spans_received | jq -r '.scopeSpans[].spans[].attributes[]'; logs_received | jq -r '.scopeLogs[].logRecords[].attributes[]') | jq -r 'select(.key == "session.id").value.stringValue' | sort -u)
  assert_equal "$(echo "$ids" | wc -l | tr -d ' ')" '1'
}

@test "Every span and log record carries the viewport, visibility, network type and entry page" {
  for key in browser.width browser.height browser.document.visibility network.effectiveType entry_page.path; do
    span_missing=$(spans_received | jq --arg k "$key" '.scopeSpans[].spans[] | select([.attributes[]? | select(.key == $k)] | length == 0) | .name')
    assert_equal "$span_missing" ''
    log_missing=$(logs_received | jq --arg k "$key" '.scopeLogs[].logRecords[] | select([.attributes[]? | select(.key == $k)] | length == 0) | .eventName')
    assert_equal "$log_missing" ''
  done

  entry=$( (spans_received | jq -r '.scopeSpans[].spans[].attributes[]'; logs_received | jq -r '.scopeLogs[].logRecords[].attributes[]') | jq -r 'select(.key == "entry_page.path").value.stringValue' | sort -u)
  assert_equal "$entry" '/index.html'
}

@test "SDK telemetry includes screen attributes in resource attributes" {
  size=$(resource_attributes_received | jq -r 'select(.key == "screen.size").value.stringValue' | uniq)
  assert_not_empty "$size"
  touch=$(resource_attributes_received | jq -r 'select(.key == "browser.touch_screen_enabled").value.boolValue' | uniq)
  assert_equal "$touch" 'false'
}

@test "legacyAttributes dual-writes v1 page names on every span and log record" {
  span_urls=$(spans_received | jq -r '.scopeSpans[].spans[] | ([.attributes[]? | select(.key == "page.url").value.stringValue] | first // "missing")' | sort -u)
  assert_equal "$span_urls" 'http://localhost:1234/index.html'
  log_routes=$(logs_received | jq -r '.scopeLogs[].logRecords[] | ([.attributes[]? | select(.key == "page.route").value.stringValue] | first // "missing")' | sort -u)
  assert_equal "$log_routes" '/index.html'
  visibility=$(logs_received | jq -r '.scopeLogs[].logRecords[] | ([.attributes[]? | select(.key == "browser.page.visibility").value.stringValue] | first // "missing")' | { grep -c missing || true; })
  assert_equal "$visibility" '0'
  fetch_path=$(span_attributes_for ${FETCH_SCOPE} | jq -r 'select(.key == "url.path").value.stringValue')
  assert_equal "$fetch_path" ''
}

@test "Auto instrumentation produces fetch span" {
  result=$(span_names_for ${FETCH_SCOPE})
  assert_equal "$result" '"GET"'
}

@test "Auto instrumentation produces XHR span" {
  result=$(span_names_for ${XHR_SCOPE})
  assert_equal "$result" '"GET"'
}

@test "User action instrumentation emits a click log event per button click" {
  result=$(log_event_names_for ${USER_ACTION_SCOPE} | uniq)
  assert_equal "$result" '"browser.user_action.click"'

  selectors=$(log_attributes_for ${USER_ACTION_SCOPE} | jq -r 'select(.key == "browser.css_selector").value.stringValue' | tr '\n' ' ')
  assert_equal "$selectors" '#button-trace #button-log #button-error #loadDadJokeFetch #loadDadJokeXHR '
}

@test "Navigation instrumentation emits a browser.navigation log event for the page load" {
  result=$(log_event_names_for ${NAVIGATION_SCOPE})
  assert_equal "$result" '"browser.navigation"'
}

@test "Element timing instrumentation emits a browser.element_timing log event for the elementtiming header" {
  result=$(log_event_names_for ${ELEMENT_TIMING_SCOPE} | uniq)
  assert_equal "$result" '"browser.element_timing"'

  identifier=$(log_attributes_for ${ELEMENT_TIMING_SCOPE} | jq -r 'select(.key == "browser.element_timing.identifier").value.stringValue')
  assert_equal "$identifier" 'header'
}

@test "Console instrumentation emits browser.console log events for console.log only" {
  result=$(log_event_names_for ${CONSOLE_SCOPE} | uniq)
  assert_equal "$result" '"browser.console"'

  bodies=$(log_bodies_for ${CONSOLE_SCOPE} | uniq)
  assert_equal "$bodies" '"important things are happening"'
}

## tests on custom instrumentation ##

@test "SDK telemetry includes custom resource attributes" {
  result=$(resource_attributes_received | jq "select(.key == \"app.environment\").value.stringValue" | uniq)
  assert_equal "$result" '"development"'
}

@test "Custom instrumentation produces spans with custom names" {
  result=$(span_names_for ${CUSTOM_TRACER_NAME})
  assert_equal "$result" '"calculating stuff"
"did a thing"
"clicked the button"'
}

@test "Custom instrumentation adds custom attribute" {
  result=$(span_attributes_for ${CUSTOM_TRACER_NAME} | jq "select(.key == \"message\").value.stringValue")
  assert_equal "$result" '"important message"'
}

@test "BaggageSpanProcessor: key-values added to baggage appear on child spans" {
  result=$(span_attributes_for ${CUSTOM_TRACER_NAME} | jq "select(.key == \"username\").value.stringValue")
  assert_equal "$result" '"alice"
"alice"'
}

# LCP is final at the first click. CLS and INP depend on when Chrome reports
# them, so they are not asserted.
@test "Web vitals instrumentation emits browser.web_vital log events for FCP, LCP and TTFB" {
  result=$(log_event_names_for ${WEB_VITALS_SCOPE} | uniq)
  assert_equal "$result" '"browser.web_vital"'

  names=$(log_attributes_for ${WEB_VITALS_SCOPE} | jq -r 'select(.key == "browser.web_vital.name").value.stringValue' | grep -E '^(fcp|lcp|ttfb)$' | sort | uniq | tr '\n' ' ')
  assert_equal "$names" 'fcp lcp ttfb '
}

@test "Errors instrumentation emits an exception log event for an uncaught error" {
  result=$(log_event_names_for ${ERRORS_SCOPE})
  assert_equal "$result" '"exception"'

  attrs=$(log_attributes_for ${ERRORS_SCOPE})
  assert_equal "$(echo "$attrs" | jq -r 'select(.key == "exception.type").value.stringValue')" 'TypeError'
  assert_equal "$(echo "$attrs" | jq -r 'select(.key == "exception.message").value.stringValue')" 'This is an uncaught error.'
  assert_not_empty "$(echo "$attrs" | jq -r 'select(.key == "exception.stacktrace").value.stringValue')"
}

## tests for logs ##

@test "Custom logs" {
  result=$(log_bodies_for "logger")
  assert_equal "$result" '"This is a log."'
}

## tests for non-browser consumers ##

@test "A CommonJS consumer outside a browser resolves and imports the inert build" {
  run node -e '
    const resolved = require.resolve("@honeycombio/opentelemetry-web");
    if (!resolved.endsWith("/dist/cjs/node.js")) {
      console.error("resolved to " + resolved);
      process.exit(1);
    }
    const sdk = require("@honeycombio/opentelemetry-web");
    new sdk.HoneycombWebSDK({ apiKey: "x".repeat(32), serviceName: "smoke" }).start();
    sdk.recordException(new Error("smoke"));
  '
  assert_command_finished_successfully
}

@test "An ESM consumer outside a browser resolves and imports the inert build" {
  run node --input-type=module -e '
    const resolved = import.meta.resolve("@honeycombio/opentelemetry-web");
    if (!resolved.endsWith("/dist/esm/node.js")) {
      console.error("resolved to " + resolved);
      process.exit(1);
    }
    const sdk = await import("@honeycombio/opentelemetry-web");
    new sdk.HoneycombWebSDK({ apiKey: "x".repeat(32), serviceName: "smoke" }).start();
  '
  assert_command_finished_successfully
}
