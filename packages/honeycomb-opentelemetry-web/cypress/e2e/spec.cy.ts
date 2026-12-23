describe('Smoke Tests', () => {
  beforeEach(() => {
    cy.visit('index.html?token=secret', {
      onBeforeLoad(win) {
        cy.stub(win.console, 'debug').as('consoleDebug');
        cy.spy(win.console, 'log').as('consoleLog');
      },
    });
    cy.get('[data-cy="button-trace"]').should('be.visible');
    cy.get('[data-cy="button-trace"]').click();
    cy.get('[data-cy="button-log"]').should('be.visible');
    cy.get('[data-cy="button-log"]').click();
    // The error button throws on purpose; the SDK, not Cypress, should handle it.
    cy.on('uncaught:exception', () => false);
    cy.get('[data-cy="button-error"]').should('be.visible');
    cy.get('[data-cy="button-error"]').click();
    cy.get('[data-cy="dad-joke-button-fetch"]').should('be.visible');
    cy.get('[data-cy="dad-joke-button-fetch"]').click();
    cy.get('[data-cy="dad-joke-button-xhr"]').should('be.visible');
    cy.get('[data-cy="dad-joke-button-xhr"]').click();
    // we need to wait to let the request complete and allow time for spans to be sent
    cy.wait(5000);
    // The SDK flushes its batches when the page is hidden.
    cy.document().then((doc) => {
      Object.defineProperty(doc, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      doc.dispatchEvent(new Event('visibilitychange'));
    });
  });
  it('initializes the OpenTelemetry API and logs honeycomb config with debug enabled', () => {
    cy.get('@consoleDebug')
      .should(
        'be.calledWithMatch',
        '@opentelemetry/api: Registered a global for diag',
      )
      .and(
        'be.calledWithMatch',
        '@opentelemetry/api: Registered a global for trace',
      )
      .and(
        'be.calledWithMatch',
        '@opentelemetry/api: Registered a global for context',
      )
      .and('be.calledWithMatch', 'Honeycomb Web SDK Debug Mode Enabled')
      .and('be.calledWithMatch', '@honeycombio/opentelemetry-web')
      .and('be.calledWithMatch', 'button clicked')
      .and('be.calledWithMatch', 'export response success');
  });
});
