import { context, logs, metrics, propagation, trace } from '@opentelemetry/api';
import { HoneycombWebSDK } from '@honeycombio/opentelemetry-web';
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

const metricButton = () => {
  const button = document.getElementById('button-metric') as HTMLButtonElement;

  button.onclick = () => {
    metrics.getMeter('meter').createCounter('clicks').add(1);
  };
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

const flushButton = (flush: () => void) => {
  const button = document.getElementById('button-flush') as HTMLButtonElement;

  button.onclick = flush;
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
  const sdk = tracing();
  trackButton(onClick);
  metricButton();
  logButton();
  errorButton();
  flushButton(() => {
    sdk.forceFlush().catch((e) => console.error(e));
  });
  setupFetchCall();
  setupXHRCall();
};
main();
