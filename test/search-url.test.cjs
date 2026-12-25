const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const ts = require('typescript');

function loadSearchModule(file) {
    const source = fs.readFileSync(path.join(__dirname, '../src/components/Search', file), 'utf8');
    const {outputText} = ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
    });
    const context = {exports: {}, URLSearchParams};
    vm.runInNewContext(outputText, context);
    return context.exports;
}

const {prepareSearchPage} = loadSearchModule('navigation.ts');
const {buildSearchUrl, parseSearchParams} = loadSearchModule('searchParams.ts');
const {localSearchGroups, resolveSearchGroup, withSearchGroup} =
    loadSearchModule('provider/groups.ts');

test('search navigation requires an explicit opt-in and visible content', () => {
    const logo = {text: 'Docs'};
    for (const showPageNavigation of [undefined, false, 'true']) {
        const {navigation} = prepareSearchPage({showPageNavigation, navigation: {logo}});
        assert.equal(navigation, undefined);
    }

    for (const navigation of [
        undefined,
        {},
        {logo: {}},
        {logo: {url: './'}},
        {header: {leftItems: [{type: 'search'}]}},
    ]) {
        assert.equal(
            prepareSearchPage({showPageNavigation: true, navigation}).navigation,
            undefined,
        );
    }
});

test('a standalone search logo links to the docs root and preserves configured links', () => {
    const light = {icon: 'light.svg'};
    const dark = {icon: 'dark.svg'};
    const withLogo = (logo) => prepareSearchPage({showPageNavigation: true, navigation: {logo}});
    const {logo} = withLogo({light, dark}).navigation;

    assert.equal(logo.light, light);
    assert.equal(logo.dark, dark);
    assert.equal(
        new URL(logo.url, 'https://docs.example.test/product/v1/').pathname,
        '/product/v1/',
    );
    assert.equal(withLogo({text: 'Docs', url: 'guide/'}).navigation.logo.url, 'guide/');
});

test('search keeps menu items without forwarding page navigation to the worker', () => {
    const link = {type: 'link', url: 'index.html'};
    const controls = {type: 'controls'};
    const leftItems = Object.freeze([{type: 'search'}, link]);
    const rightItems = Object.freeze([controls, {type: 'search'}]);
    const resources = {groups: [{value: 'api', title: 'API'}]};
    const tags = ['guide'];
    const {navigation, search} = prepareSearchPage({
        provider: 'local',
        resources,
        tags,
        showPageNavigation: true,
        navigation: {header: {leftItems, rightItems}, footer: {}},
    });

    assert.deepEqual(navigation.header.leftItems, [link]);
    assert.deepEqual(navigation.header.rightItems, [controls]);
    assert.equal(navigation.footer, undefined);
    assert.deepEqual({...search}, {provider: 'local', resources, tags});
});

for (const pathname of ['/product/v1/_search/en/index.html', '/product/v1/_search/en/']) {
    test(`pagination preserves ${pathname} with a documentation-root base href`, () => {
        const result = buildSearchUrl(pathname, 'guide & api', 2, ['guide']);
        const resolved = new URL(result, 'https://docs.example.test/product/v1/');
        assert.equal(resolved.pathname, pathname);
        assert.equal(resolved.searchParams.get('query'), 'guide & api');
        assert.equal(resolved.searchParams.get('page'), '2');
        assert.equal(resolved.searchParams.get('tags'), 'guide');
    });
}

test('clearing a query keeps the search page path and removes stale parameters', () => {
    assert.equal(
        buildSearchUrl('/product/v1/_search/en/index.html', '', 1, []),
        '/product/v1/_search/en/index.html',
    );
});

test('tag parsing decodes spaces and preserves malformed percent escapes', () => {
    const {tags} = parseSearchParams('?tags=a+b+c,c%2Bd,broken%ZZ+tag');
    assert.deepEqual(Array.from(tags), ['a b c', 'c+d', 'broken%zz tag']);
});

test('keeps the selected guide with query, tags and pagination', () => {
    const url = buildSearchUrl('/_search/en/', 'API', 3, ['guide'], 'a+b');
    const params = parseSearchParams(new URL(url, 'https://example.test/').search);
    assert.equal(params.group, 'a+b');
    assert.equal(params.page, 3);
    assert.deepEqual(Array.from(params.tags), ['guide']);
    assert.equal(parseSearchParams('?query=test').group, '');
});

test('only local search exposes the guide filter', () => {
    const resources = {groups: [{value: 'api', title: 'API'}]};
    assert.equal(localSearchGroups({provider: 'local', resources}), resources.groups);
    assert.equal(localSearchGroups({provider: 'local'}), undefined);
    assert.equal(localSearchGroups({provider: 'algolia', resources}), undefined);
    assert.equal(localSearchGroups({provider: 'custom', resources}), undefined);
});

test('unknown or unavailable guides fall back to all guides', () => {
    const groups = [{value: 'api', title: 'API'}];
    const {group} = parseSearchParams('?query=test&searchGroup=api');

    assert.equal(resolveSearchGroup(group, groups), 'api');
    assert.equal(resolveSearchGroup(group, []), '');
    assert.equal(resolveSearchGroup(group, undefined), '');
    assert.equal(resolveSearchGroup('removed', groups), '');
    assert.equal(resolveSearchGroup('API', groups), '');
});

test('the scoped provider shares the worker and forwards the guide to every operation', () => {
    const base = {
        init: () => {},
        suggest: (...args) => args,
        search: (...args) => args,
        link: (...args) => args,
    };
    const scoped = withSearchGroup(base, 'api');
    assert.equal(withSearchGroup(null, 'api'), null);
    assert.equal(withSearchGroup(base, ''), base);
    assert.notEqual(scoped, withSearchGroup(base, 'cli'));
    assert.equal(scoped.init, base.init);
    assert.deepEqual(scoped.suggest('token'), ['token', 'api']);
    assert.deepEqual(scoped.search('token', 2, 10, ['auth']), ['token', 2, 10, ['auth'], 'api']);
    assert.deepEqual(scoped.link('token', 2, ['auth']), ['token', 2, ['auth'], 'api']);
});
