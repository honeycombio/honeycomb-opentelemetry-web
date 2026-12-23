const { HoneycombWebSDK } = require('@honeycombio/opentelemetry-web');
const {
  DocumentLoadInstrumentation,
} = require('@opentelemetry/browser-instrumentation/experimental/document-load');
const {
  FetchInstrumentation,
} = require('@opentelemetry/browser-instrumentation/experimental/fetch');
const {
  UserActionInstrumentation,
} = require('@opentelemetry/browser-instrumentation/experimental/user-action');
const {
  XhrInstrumentation,
} = require('@opentelemetry/browser-instrumentation/experimental/xhr');

const main = () => {
  // Initialize base OTel WebSDK
  const sdk = new HoneycombWebSDK({
    // endpoint: 'http://localhost:4318', // send to collector
    // To send to collector, comment out API Key
    apiKey: 'api-key',
    serviceName: 'hny-web-distro-example:hello-world-cjs',
    debug: true,
    instrumentations: [
      new DocumentLoadInstrumentation(),
      new FetchInstrumentation(),
      new XhrInstrumentation(),
      new UserActionInstrumentation(),
    ], // add auto-instrumentation
  });
  sdk.start();
};

main();
