const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const {resolvePageConstructor, resolveReactRuntime} = require('../scripts/shared-runtime.cjs');

function packageAt(directory, name, version) {
    fs.mkdirSync(directory, {recursive: true});
    fs.writeFileSync(
        path.join(directory, 'package.json'),
        JSON.stringify({name, version, main: 'index.js'}),
    );
    fs.writeFileSync(
        path.join(directory, 'index.js'),
        'throw new Error("Resolution must not execute package code");',
    );
    return fs.realpathSync(path.join(directory, 'index.js'));
}

test('navigation uses the components-owned constructor rather than a different hoisted context', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'client-constructor-context-'));
    try {
        const components = path.join(root, 'node_modules/@diplodoc/components');
        const entry = packageAt(components, '@diplodoc/components', '5.24.1');
        const hoisted = packageAt(
            path.join(root, 'node_modules/@gravity-ui/page-constructor'),
            '@gravity-ui/page-constructor',
            '8.23.2',
        );
        const selected = packageAt(
            path.join(components, 'node_modules/@gravity-ui/page-constructor'),
            '@gravity-ui/page-constructor',
            '8.23.1',
        );
        assert.equal(resolvePageConstructor(entry), selected);
        assert.notEqual(resolvePageConstructor(entry), hoisted);
        const config = fs.readFileSync(path.join(__dirname, '../rspack/config.ts'), 'utf8');
        assert.match(config, /'@gravity-ui\/page-constructor\$': resolvePageConstructor\(\)/);
    } finally {
        fs.rmSync(root, {recursive: true, force: true});
    }
});

test('flat installations keep the shared hoisted constructor', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'client-constructor-flat-'));
    try {
        const entry = packageAt(
            path.join(root, 'node_modules/@diplodoc/components'),
            '@diplodoc/components',
            '5.24.1',
        );
        const selected = packageAt(
            path.join(root, 'node_modules/@gravity-ui/page-constructor'),
            '@gravity-ui/page-constructor',
            '8.23.2',
        );
        assert.equal(resolvePageConstructor(entry), selected);
    } finally {
        fs.rmSync(root, {recursive: true, force: true});
    }
});

test('the shared constructor retains its ESM layout CSS imports', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'client-constructor-styles-'));
    try {
        const components = path.join(root, 'node_modules/@diplodoc/components');
        const entry = packageAt(components, '@diplodoc/components', '5.24.1');
        const constructor = path.join(components, 'node_modules/@gravity-ui/page-constructor');
        const cjs = packageAt(constructor, '@gravity-ui/page-constructor', '8.23.1');
        fs.writeFileSync(
            path.join(constructor, 'package.json'),
            JSON.stringify({
                name: '@gravity-ui/page-constructor',
                version: '8.23.1',
                main: 'index.js',
                module: './browser.js',
            }),
        );
        fs.writeFileSync(
            path.join(constructor, 'browser.js'),
            'import "./layout.css"; throw new Error("Resolution must not execute package code");',
        );
        const browser = fs.realpathSync(path.join(constructor, 'browser.js'));
        assert.equal(resolvePageConstructor(entry), browser);
        assert.notEqual(resolvePageConstructor(entry), cjs);
        fs.unlinkSync(browser);
        assert.throws(() => resolvePageConstructor(entry), {code: 'ENOENT'});
    } finally {
        fs.rmSync(root, {recursive: true, force: true});
    }
});

test('client pins the renderer and React together across nested package installations', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'client-renderer-'));
    try {
        for (const [directory, version] of [
            ['', '19.0.0'],
            ['client', '18.3.1'],
        ]) {
            const modules = path.join(root, directory, 'node_modules');
            packageAt(path.join(modules, 'react'), 'react', version);
            packageAt(path.join(modules, 'react-dom'), 'react-dom', version);
            for (const file of [
                'react/jsx-runtime.js',
                'react-dom/client.js',
                'react-dom/server.js',
                'react-dom/server.browser.js',
            ]) {
                fs.writeFileSync(path.join(modules, file), '');
            }
        }
        const aliases = resolveReactRuntime(true, path.join(root, 'client', 'index.js'));
        assert.match(
            resolveReactRuntime(false, path.join(root, 'client', 'index.js'))['react-dom/server$'],
            /server[.]browser[.]js$/,
        );
        for (const name of [
            'react',
            'react/jsx-runtime',
            'react-dom$',
            'react-dom/client$',
            'react-dom/server$',
        ]) {
            assert.ok(
                aliases[name].startsWith(
                    fs.realpathSync(path.join(root, 'client', 'node_modules')) + path.sep,
                ),
            );
        }
    } finally {
        fs.rmSync(root, {recursive: true, force: true});
    }
});
