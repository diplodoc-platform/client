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
    const App = () => react.createElement(ui.App, null, react.createElement('h1', null, 'CJS SSR'));
    const response = await server.renderToStreamApplication(
        (context) => client.bootstrapApplication(App, {}, context),
        {
            runtime,
            createErrorResponse(error) {
                throw error;
            },
        },
    );

    assert.equal(response.status, 200);
    assert.match(await response.text(), /<h1>CJS SSR<\/h1>/u);
}

export = renderCjs();
