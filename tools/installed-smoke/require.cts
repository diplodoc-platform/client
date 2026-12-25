import assert = require('node:assert/strict');
import react = require('react');
import client = require('@diplodoc/client');
import ui = require('@diplodoc/client/ui');
import server = require('@diplodoc/client/server');

async function renderCjs() {
    const manifest: client.Manifest = {preload: [], styles: [], headScripts: [], bodyScripts: []};
    const runtime = server.createServerRuntime({
        request: new Request('http://localhost/'),
        manifest,
    });

    // Exercise the default icon imports in the installed CommonJS renderer.
    const App = () =>
        react.createElement(
            ui.App,
            null,
            react.createElement(ui.DocumentPage, {
                navigation: 'Getting started',
                mobileNavigation: {
                    label: 'Sections',
                    pageKey: 'intro',
                    section: 'Introduction',
                    outlineLabel: 'Outline',
                },
                children: react.createElement('h1', null, 'CJS SSR'),
            }),
        );

    const response = await server.renderToStreamApplication(
        (context) => client.bootstrapApplication(App, {}, context),
        {
            runtime,
            createErrorResponse(error) {
                throw error;
            },
        },
    );

    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /<h1>CJS SSR<\/h1>/u);
    assert.match(html, /<summary[^>]*aria-label="Sections"[^>]*><svg\b/u);
    assert.match(html, /<summary[^>]*aria-label="Outline"[^>]*><svg\b/u);
    assert.match(html, /<button[^>]*aria-label="Share"[^>]*><svg\b/u);
}

export = renderCjs();
