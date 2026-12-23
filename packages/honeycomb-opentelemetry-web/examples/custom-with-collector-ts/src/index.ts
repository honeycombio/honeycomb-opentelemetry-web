import { context, logs, propagation, trace } from '@opentelemetry/api';
import { HoneycombWebSDK } from '@honeycombio/opentelemetry-web';
import { createLocationDocumentProvider } from '@opentelemetry/browser-sdk/document';
import { DocumentLoadInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/document-load';
import { FetchInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/fetch';
import { UserActionInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/user-action';
import { XhrInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/xhr';

const tracing = (): HoneycombWebSDK => {
  const sdk = new HoneycombWebSDK({
    // To send direct to Honeycomb, set API Key and comment out endpoint
    // apiKey: 'api-key',
    endpoint: 'http://localhost:4318', // send to local collector
    serviceName: 'hny-web-distro-example:custom-with-collector-ts',
    serviceVersion: '1.0.0',
    debug: true,
    skipOptionsValidation: true,
    resourceAttributes: { 'app.environment': 'development' },
    consoleInstrumentationConfig: { enabled: true, logMethods: ['log'] },
    // Keep query strings, which can hold tokens, out of browser.document.url.full.
    // Also send v1's attribute names while queries move to the v2 names.
    legacyAttributes: true,
    documentProvider: createLocationDocumentProvider({
      sanitizeUrl: (url) => url.split('?')[0],
    }),
    instrumentations: [
      // add auto-instrumentation
      new DocumentLoadInstrumentation(),
      new FetchInstrumentation(),
      new XhrInstrumentation(),
      new UserActionInstrumentation(),
    ],
  });
  sdk.start();
  return sdk;
};

const trackButton = (onClick: { (): void; (): void }) => {
  const button = document.getElementById('button-trace') as HTMLButtonElement;

  button.onclick = () => {
    const tracer = trace.getTracer('click-tracer');
    return tracer.startActiveSpan(`clicked the button`, (span) => {
      onClick();
      span.end();
    });
  };
};

const onClick = () => {
  console.debug('button clicked');
  const ctx = propagation.setBaggage(
    context.active(),
    propagation.createBaggage({
      username: { value: 'alice' },
    }),
  );
  context.with(ctx, () => {
    const tracer = trace.getTracer('click-tracer');
    tracer.startActiveSpan('did a thing', (span) => {
      span.setAttribute('message', 'important message');
      tracer.startActiveSpan('calculating stuff', (childspan) => {
        console.log('important things are happening');
        childspan.end();
      });
      span.end();
    });
  });
};

const logButton = () => {
  const button = document.getElementById('button-log') as HTMLButtonElement;

  button.onclick = () => {
    logs.getLogger('logger').emit({
      body: 'This is a log.',
      attributes: {},
    });
  };
};

const errorButton = () => {
  const button = document.getElementById('button-error') as HTMLButtonElement;

  button.onclick = () => {
    throw new TypeError('This is an uncaught error.');
  };
};

const setupFetchCall = () => {
  document.getElementById('loadDadJokeFetch')!.onclick = () => {
    fetch('https://icanhazdadjoke.com/', {
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
    })
      .then((res) => {
        return res.json();
      })
      .then((data) => {
        document.getElementById('dadJokeText')!.innerText = data.joke;
      })
      .catch((e) => {
        console.error(e);
      });
  };
};

const setupXHRCall = () => {
  document.getElementById('loadDadJokeXHR')!.onclick = () => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', 'https://icanhazdadjoke.com/');
    xhr.setRequestHeader('content-type', 'application/json');
    xhr.setRequestHeader('accept', 'application/json');

    xhr.onload = function () {
      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText);
        document.getElementById('dadJokeText')!.innerText = data.joke;
      } else {
        console.error('Request failed:', xhr.status);
      }
    };

    xhr.onerror = function () {
      console.error('Request failed');
    };

    xhr.send();
  };
};

const main = () => {
  tracing();
  trackButton(onClick);
  logButton();
  errorButton();
  setupFetchCall();
  setupXHRCall();
};
main();
