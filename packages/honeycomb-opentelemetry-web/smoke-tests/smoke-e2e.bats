#!/usr/bin/env bats

load test_helpers/utilities

CONTAINER_NAME="app-hello-world-web"
DOCUMENT_LOAD_SCOPE="@opentelemetry/instrumentation-document-load"
USER_INTERACTION_SCOPE="@opentelemetry/instrumentation-user-interaction"
WEB_VITALS_SCOPE="@honeycombio/instrumentation-web-vitals"
FETCH_SCOPE="@opentelemetry/instrumentation-fetch"
XHR_SCOPE="@opentelemetry/instrumentation-xml-http-request"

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

@test "SDK telemetry includes entry_page attributes" {
  url=$(resource_attributes_received | jq "select(.key == \"entry_page.url\").value.stringValue" | uniq)
  assert_not_empty "$url"

  path=$(resource_attributes_received | jq "select(.key == \"entry_page.path\").value.boolValue" | uniq)
  assert_not_empty "$path"

  hostname=$(resource_attributes_received | jq "select(.key == \"entry_page.hostname\").value.stringValue" | uniq)
  assert_not_empty "$hostname"
}

@test "SDK telemetry includes SampleRate key on spans" {
  result=$(span_attributes_for ${DOCUMENT_LOAD_SCOPE} | jq "select(.key == \"SampleRate\").value.intValue")
  assert_equal "$result" '"1"
"1"
"1"
"1"'
}

@test "Auto instrumentation produces user interaction click span" {
  result=$(span_names_for ${USER_INTERACTION_SCOPE})
  assert_equal "$result" '"click"
"click"
"click"
"click"
"click"
"click"'
}
@test "Auto instrumentation produces 4 document load spans" {
  result=$(span_names_for ${DOCUMENT_LOAD_SCOPE})
  assert_equal "$result" '"documentFetch"
"resourceFetch"
"resourceFetch"
"documentLoad"'
}

@test "Auto instrumentation adds session.id attribute" {
  result=$(span_attributes_for ${DOCUMENT_LOAD_SCOPE} | jq "select(.key == \"session.id\").value.stringValue")
  assert_not_empty "$result"
}

@test "Auto instrumentation produces fetch span" {
  result=$(span_names_for ${FETCH_SCOPE})
  assert_equal "$result" '"HTTP GET"'
}

@test "Auto instrumentation produces XHR span" {
  result=$(span_names_for ${XHR_SCOPE})
  assert_equal "$result" '"GET"'
}

# The SDK 3.x instrumentations emit only stable HTTP semconv; these come from
# LegacySemconvSpanProcessor and must keep their 1.x shape.
@test "Fetch and XHR spans keep the HTTP 1.7.0 attributes" {
  for scope in ${FETCH_SCOPE} ${XHR_SCOPE}; do
    attrs=$(span_attributes_for ${scope})
    assert_equal "$(echo "$attrs" | jq -r 'select(.key == "http.method").value.stringValue')" 'GET'
    assert_equal "$(echo "$attrs" | jq -r 'select(.key == "http.url").value.stringValue')" 'https://icanhazdadjoke.com/'
    assert_equal "$(echo "$attrs" | jq -r 'select(.key == "http.host").value.stringValue')" 'icanhazdadjoke.com'
    assert_equal "$(echo "$attrs" | jq -r 'select(.key == "http.scheme").value.stringValue')" 'https'
    assert_equal "$(echo "$attrs" | jq -r 'select(.key == "http.status_code").value.intValue')" '200'
    assert_not_empty "$(echo "$attrs" | jq -r 'select(.key == "http.user_agent").value.stringValue')"
    # The value is "" over HTTP/2, so this checks only that the key is set.
    assert_equal "$(echo "$attrs" | jq -r 'select(.key == "http.status_text").key')" 'http.status_text'
  done
  component=$(span_attributes_for ${FETCH_SCOPE} | jq -r 'select(.key == "component").value.stringValue')
  assert_equal "$component" 'fetch'
}

@test "Document load and click spans keep http.url" {
  result=$(span_attributes_for ${DOCUMENT_LOAD_SCOPE} | jq -r 'select(.key == "http.url").value.stringValue' | wc -l | tr -d ' ')
  assert_equal "$result" '4'
  result=$(span_attributes_for ${USER_INTERACTION_SCOPE} | jq -r 'select(.key == "http.url").value.stringValue' | wc -l | tr -d ' ')
  assert_equal "$result" '6'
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

@test "Auto instrumentation produces web vitals spans" {
  result=$(span_names_for ${WEB_VITALS_SCOPE})
  assert_not_empty "$result"
}

## tests for metrics ##

@test "Custom metrics" {
  result=$(metric_names_for "meter" | uniq)
  assert_equal "$result" '"clicks"'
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
