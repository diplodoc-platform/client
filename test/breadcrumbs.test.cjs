'use strict';

const {describe, it} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const {transpileModule, ModuleKind, ScriptTarget} = require('typescript');

const breadcrumbsPath = path.join(__dirname, '..', 'src', 'components', 'App', 'breadcrumbs.ts');

function loadBreadcrumbs() {
    const source = fs.readFileSync(breadcrumbsPath, 'utf8');
    const {outputText} = transpileModule(source, {
        compilerOptions: {module: ModuleKind.CommonJS, target: ScriptTarget.ES2020},
    });

    const module = {exports: {}};

    vm.runInNewContext(outputText, {
        module,
        exports: module.exports,
        require,
    });

    return module.exports;
}

const {getBreadcrumbs} = loadBreadcrumbs();

const toc = {
    title: 'Documentation',
    href: 'index',
    items: [
        {name: 'Overview', href: 'overview'},
        {
            name: 'Syntax',
            href: 'syntax',
            items: [
                {name: 'Tables', href: 'syntax/tables'},
                {name: 'Overview', href: 'syntax/overview'},
            ],
        },
    ],
};

describe('getBreadcrumbs', () => {
    it('returns the trail from the toc root to the current page', () => {
        assert.deepEqual(getBreadcrumbs(toc, '/en/syntax/overview'), [
            {name: 'Documentation', url: 'index'},
            {name: 'Syntax', url: 'syntax'},
            {name: 'Overview', url: 'syntax/overview'},
        ]);
    });

    it('matches toc hrefs without a language or base-path prefix', () => {
        assert.deepEqual(getBreadcrumbs(toc, 'syntax/tables'), [
            {name: 'Documentation', url: 'index'},
            {name: 'Syntax', url: 'syntax'},
            {name: 'Tables', url: 'syntax/tables'},
        ]);
    });

    it('returns an empty trail for pages missing from the toc', () => {
        assert.deepEqual(getBreadcrumbs(toc, '/en/missing-page'), []);
        assert.deepEqual(getBreadcrumbs(undefined, '/en/syntax/overview'), []);
    });
});
