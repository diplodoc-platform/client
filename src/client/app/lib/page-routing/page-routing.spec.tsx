import {useState} from 'react';
import {type Root, hydrateRoot} from 'react-dom/client';
import {useRevalidator} from 'react-router';

import {act, fireEvent, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {type ApplicationBootstrap, bootstrapApplication} from '@/client/app/lib/application';
import {type BrowserRuntime, createBrowserRuntime} from '@/client/app/lib/browser-runtime';
import {APPLICATION_STATE_ID} from '@/client/app/model/application-state';
import {type PageDataSource, type PageResult, usePage} from '@/client/entities/page';
import {createQueryClient} from '@/client/shared/libs/query';
import {PageLink, useLocation} from '@/client/shared/libs/router';
import {createServerRuntime} from '@/server/create-server-runtime';
import {renderToStreamApplication} from '@/server/render';

import {createDocumentRoot} from '../../../../test/create-document-root';
import {createPageRouting} from './page-routing';

interface RequestIdentity {
    resource: string;
    edition: string;
    origin: string;
}

interface FixturePage {
    title: string;
}

const routing = createPageRouting<RequestIdentity, FixturePage>({
    id: 'content',
    selectMetadata: ({title}) => ({title}),
    path: '/docs/*',
    resolveRequest: ({url}) => ({
        resource: url.pathname.slice('/docs/'.length),
        edition: url.searchParams.get('edition') ?? 'stable',
        origin: url.origin,
    }),
});

const manifest = {bodyScripts: [], headScripts: [], preload: [], scripts: [], styles: []};
const runtimes: BrowserRuntime[] = [];
const roots: Root[] = [];
let unexpectedErrors: unknown[][] = [];
const bootstrap: ApplicationBootstrap = (context) => bootstrapApplication(FixtureApp, {}, context);

function FixtureApp() {
    const page = usePage(routing);
    const location = useLocation();
    const revalidator = useRevalidator();
    const [clicks, setClicks] = useState(0);

    return (
        <main>
            <h1>{page.title}</h1>
            <button onClick={() => setClicks(clicks + 1)}>Clicks: {clicks}</button>
            <button onClick={() => revalidator.revalidate()}>Revalidate</button>
            <PageLink to="/docs/next?edition=preview">Next</PageLink>
            <PageLink to="/docs/slow">Slow</PageLink>
            <PageLink to="/docs/fast">Fast</PageLink>
            <PageLink to="/docs/old#one">Fallback one</PageLink>
            <PageLink to="/docs/old#two">Fallback two</PageLink>
            <PageLink to="/docs/old">Fallback without fragment</PageLink>
            <PageLink to={{search: location.search, hash: '#details'}}>Details</PageLink>
        </main>
    );
}

async function renderServer(
    source: PageDataSource<RequestIdentity, FixturePage>,
    url = 'http://localhost:3000/docs/start?edition=preview',
    queryClient?: ReturnType<typeof createQueryClient>,
) {
    const runtime = createServerRuntime({request: new Request(url), manifest, queryClient});
    const createErrorResponse = vi.fn(() => new Response('Host failure', {status: 503}));
    const response = await renderToStreamApplication(bootstrap, {
        runtime,
        createErrorResponse,
        providers: [routing.provideDataSource(source)],
    });

    return {response, runtime, createErrorResponse};
}

async function renderBrowser(
    source: PageDataSource<RequestIdentity, FixturePage>,
    html?: string,
    queryClient?: ReturnType<typeof createQueryClient>,
) {
    if (html) {
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        document.documentElement.innerHTML = parsed.documentElement.innerHTML;
        for (const attribute of Array.from(parsed.documentElement.attributes)) {
            document.documentElement.setAttribute(attribute.name, attribute.value);
        }
        const hydrationScript = Array.from(document.scripts).find((script) =>
            script.textContent?.startsWith('window.__staticRouterHydrationData'),
        );
        const encoded = hydrationScript?.textContent?.match(/JSON\.parse\((.*)\);/)?.[1];

        if (!encoded) {
            throw new Error('Missing React Router hydration state in server HTML');
        }

        window.__staticRouterHydrationData = JSON.parse(JSON.parse(encoded));
    }

    const runtime = createBrowserRuntime({queryClient});
    runtimes.push(runtime);
    const initialized = await bootstrap({
        runtime,
        providers: [routing.provideDataSource(source)],
    });
    const recoverableErrors = vi.fn();

    await act(async () => {
        const root = html
            ? hydrateRoot(document, initialized.element, {onRecoverableError: recoverableErrors})
            : createDocumentRoot();
        roots.push(root);

        if (!html) {
            root.render(initialized.element);
        }
    });

    return {runtime, recoverableErrors};
}

beforeEach(() => {
    unexpectedErrors = [];
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
        const [message, stack] = args;

        // SSR and DOM renderers share module contexts only in this single-process integration test.
        if (
            typeof message === 'string' &&
            /^(?:Warning: )?Detected multiple renderers concurrently rendering the same context provider\. This is currently unsupported\.(?:%s)?$/u.test(
                message,
            )
        ) {
            return;
        }
        // These libraries select browser layout effects because JSDOM is present during SSR.
        if (
            typeof message === 'string' &&
            message.startsWith('Warning: useLayoutEffect does nothing on the server,') &&
            typeof stack === 'string' &&
            /^\s*at (?:ScrollRestoration|LayoutProvider|ThemeProvider|FloatingDelayGroup) \(/u.test(
                stack,
            )
        ) {
            return;
        }

        unexpectedErrors.push(args);
    });
    const root = document.documentElement ?? document.appendChild(document.createElement('html'));
    root.innerHTML = '<head></head><body></body>';
    delete window.__staticRouterHydrationData;
    window.history.replaceState(null, '', '/docs/start?edition=preview');
});

afterEach(async () => {
    await act(async () => {
        roots.splice(0).forEach((root) => root.unmount());
        runtimes.splice(0).forEach((runtime) => runtime.dispose());
    });
    vi.restoreAllMocks();
    expect(unexpectedErrors).toEqual([]);
});

describe('page routing', () => {
    it.each([
        'https://docs.test:8443//guide/start?edition=preview%2B1',
        'file:///docs/guide/start.html?edition=preview%2B1',
    ])('reuses the wildcard loader result in the SSR head and body for %s', async (expectedUrl) => {
        const wildcard = createPageRouting<string, FixturePage>({
            id: 'wildcard',
            path: '*',
            resolveRequest: ({url}) => url.href,
            selectMetadata: ({title}) => ({title}),
        });
        const load = vi.fn(
            async (request: string): Promise<PageResult<FixturePage>> => ({
                kind: 'page',
                data: {title: request},
            }),
        );
        function Page() {
            return <h1>{usePage(wildcard).title}</h1>;
        }

        const response = await renderToStreamApplication(
            (context) => bootstrapApplication(Page, {}, context),
            {
                runtime: createServerRuntime({
                    request: new Request(expectedUrl + '#details'),
                    manifest,
                }),
                createErrorResponse(error) {
                    throw error;
                },
                providers: [wildcard.provideDataSource({load})],
            },
        );
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');

        expect(response.status).toBe(200);
        expect(load).toHaveBeenCalledTimes(1);
        expect(load.mock.calls[0][0]).toBe(expectedUrl);
        expect(html.title).toBe(expectedUrl);
        expect(html.body.querySelector('h1')?.textContent).toBe(expectedUrl);
    });

    it('preserves the host dehydrate predicate for private queries', async () => {
        const queryClient = createQueryClient();
        queryClient.setDefaultOptions({
            ...queryClient.getDefaultOptions(),
            dehydrate: {shouldDehydrateQuery: (query) => query.queryKey[0] !== 'host.private'},
        });
        queryClient.setQueryData(['host.private'], {secret: 'private-host-secret'});
        queryClient.setQueryData(['host.public'], {setting: 'public-host-setting'});
        const {response} = await renderServer(
            {load: async () => ({kind: 'page', data: {title: 'Public page'}})},
            undefined,
            queryClient,
        );
        const html = await response.text();

        expect(html).not.toContain('private-host-secret');
        expect(html).toContain('public-host-setting');
        expect(html).toContain('Public page');
        queryClient.clear();
    });
    it('keeps transport-only cookies out of HTML while preserving unrelated host queries', async () => {
        const queryClient = createQueryClient();
        queryClient.setQueryData(['host.config'], {setting: 'keep host state'});
        const {response} = await renderServer(
            {
                load: async () => ({
                    kind: 'error',
                    status: 401,
                    message: 'Authentication required',
                    headers: {'set-cookie': 'session=secret-token; HttpOnly; Secure'},
                }),
            },
            undefined,
            queryClient,
        );

        expect(response.status).toBe(401);
        expect(response.headers.get('set-cookie')).toContain('secret-token');
        const html = await response.text();
        expect(html).not.toContain('secret-token');
        expect(html).not.toContain('set-cookie');
        expect(html).toContain('keep host state');
        queryClient.clear();
    });

    it.each([
        'source failed',
        {reason: 'source failed'},
        new Response(null, {status: 302, headers: {location: '/unexpected'}}),
    ])(
        'delegates every unexpected thrown value to the host without changing it',
        async (failure) => {
            const {response, createErrorResponse} = await renderServer({
                load() {
                    throw failure;
                },
            });

            expect(response.status).toBe(503);
            expect(await response.text()).toBe('Host failure');
            expect(createErrorResponse).toHaveBeenCalledExactlyOnceWith(failure);
        },
    );

    it('treats expected error messages as text even with a JSON transport content-type', async () => {
        const {response, createErrorResponse} = await renderServer({
            load: async () => ({
                kind: 'error',
                status: 404,
                message: 'Plain text missing page',
                headers: {'content-type': 'application/json', 'cache-control': 'no-store'},
            }),
        });

        expect(response.status).toBe(404);
        expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.text()).toContain('Plain text missing page');
        expect(createErrorResponse).not.toHaveBeenCalled();
    });
    it('returns a complete 404 document for a URL outside the configured path', async () => {
        const load = vi.fn(
            async (): Promise<PageResult<FixturePage>> => ({kind: 'page', data: {title: 'Unused'}}),
        );
        const {response} = await renderServer({load}, 'http://localhost:3000/outside');

        expect(response.status).toBe(404);
        const html = await response.text();
        expect(html).toContain('<!DOCTYPE html><html');
        expect(html).toContain('<body');
        expect(html).toMatch(/Not Found[\s\S]*<\/body><\/html>$/);
        expect(load).not.toHaveBeenCalled();
    });
    it('hydrates the server page without a second request and performs SPA/hash/Back navigation', async () => {
        const load = vi.fn(
            async (request: RequestIdentity): Promise<PageResult<FixturePage>> => ({
                kind: 'page',
                data: {title: `${request.resource}:${request.edition}`},
            }),
        );
        const {response} = await renderServer({load});
        const html = await response.text();

        expect(response.status).toBe(200);
        expect(html).toContain('<h1>start:preview</h1>');
        expect(load).toHaveBeenCalledTimes(1);
        expect(load.mock.calls[0][0]).toEqual({
            resource: 'start',
            edition: 'preview',
            origin: 'http://localhost:3000',
        });

        const browserLoad = vi.fn(async (request: RequestIdentity) => load(request));
        expect(browserLoad).not.toHaveBeenCalled();
        const {recoverableErrors} = await renderBrowser({load: browserLoad}, html);

        expect(within(document.documentElement).getByRole('heading')).toHaveTextContent(
            'start:preview',
        );
        expect(browserLoad).not.toHaveBeenCalled();
        expect(recoverableErrors).not.toHaveBeenCalled();
        expect(window.__staticRouterHydrationData?.loaderData).toEqual({content: null});

        fireEvent.click(within(document.documentElement).getByRole('button', {name: 'Clicks: 0'}));
        expect(
            within(document.documentElement).getByRole('button', {name: 'Clicks: 1'}),
        ).toHaveTextContent('Clicks: 1');
        fireEvent.click(within(document.documentElement).getByRole('link', {name: 'Next'}));
        await waitFor(() =>
            expect(within(document.documentElement).getByRole('heading')).toHaveTextContent(
                'next:preview',
            ),
        );

        expect(window.location.pathname).toBe('/docs/next');
        expect(
            within(document.documentElement).getByRole('button', {name: 'Clicks: 1'}),
        ).toHaveTextContent('Clicks: 1');
        expect(browserLoad).toHaveBeenCalledTimes(1);
        expect(browserLoad.mock.calls[0][0].resource).toBe('next');

        fireEvent.click(within(document.documentElement).getByRole('link', {name: 'Details'}));
        await waitFor(() => expect(window.location.hash).toBe('#details'));
        expect(browserLoad).toHaveBeenCalledTimes(1);

        window.history.back();
        await waitFor(() => expect(window.location.hash).toBe(''));
        window.history.back();
        await waitFor(() =>
            expect(within(document.documentElement).getByRole('heading')).toHaveTextContent(
                'start:preview',
            ),
        );

        expect(window.location.pathname).toBe('/docs/start');
        expect(window.location.search).toBe('?edition=preview');
        expect(browserLoad).toHaveBeenCalledTimes(1);
        expect(recoverableErrors).not.toHaveBeenCalled();
    }, 15_000);

    it('loads the same model for a browser launch without SSR', async () => {
        const load = vi.fn(
            async (): Promise<PageResult<FixturePage>> => ({
                kind: 'page',
                data: {title: 'Browser page'},
            }),
        );

        await renderBrowser({load});
        await waitFor(() =>
            expect(within(document.documentElement).getByRole('heading')).toHaveTextContent(
                'Browser page',
            ),
        );

        expect(load).toHaveBeenCalledTimes(1);
        expect(document.getElementById(APPLICATION_STATE_ID)).toBeNull();
    });

    it('preserves pending fragments after cached redirects and on an initial browser launch', async () => {
        window.history.replaceState(null, '', '/docs/old#initial');
        const load = vi.fn(async (request: RequestIdentity): Promise<PageResult<FixturePage>> => {
            if (request.resource === 'old') {
                return {kind: 'redirect', location: '/docs/target', preserveFragment: true};
            }

            return {kind: 'page', data: {title: request.resource}};
        });
        await renderBrowser({load});
        await waitFor(() => expect(window.location.pathname).toBe('/docs/target'));
        expect(window.location.hash).toBe('#initial');
        const sourceCalls = load.mock.calls.length;

        for (const [name, hash] of [
            ['Fallback one', '#one'],
            ['Fallback two', '#two'],
            ['Fallback without fragment', ''],
        ]) {
            fireEvent.click(within(document.documentElement).getByRole('link', {name}));
            await waitFor(() => expect(window.location.hash).toBe(hash));
            expect(window.location.pathname).toBe('/docs/target');
        }
        expect(load).toHaveBeenCalledTimes(sourceCalls);
    });

    it.each(['error', 'redirect'] as const)(
        'handles a refreshed %s through the route loader',
        async (kind) => {
            window.history.replaceState(null, '', '/docs/start#current');
            const queryClient = createQueryClient();
            let starts = 0;
            const load = vi.fn(
                async (request: RequestIdentity): Promise<PageResult<FixturePage>> => {
                    if (request.resource === 'start' && ++starts > 1) {
                        return kind === 'error'
                            ? {
                                  kind,
                                  status: 403,
                                  message: 'Forbidden',
                                  details: {text: 'Restricted resource'},
                              }
                            : {kind, location: '/docs/fast', preserveFragment: true};
                    }

                    return {kind: 'page', data: {title: request.resource}};
                },
            );

            await renderBrowser({load}, undefined, queryClient);
            await waitFor(() => expect(document.querySelector('h1')).toHaveTextContent('start'));
            await act(async () => {
                await queryClient.invalidateQueries({queryKey: ['diplodoc.page']});
            });

            if (kind === 'error') {
                await waitFor(() =>
                    expect(document.querySelector('[data-status="403"]')).toHaveTextContent(
                        'Restricted resource',
                    ),
                );
            } else {
                await waitFor(() => expect(document.querySelector('h1')).toHaveTextContent('fast'));
                expect(window.location.hash).toBe('#current');
            }
            expect(starts).toBe(2);
        },
    );

    it('refreshes title and content for the same URL with a single request', async () => {
        window.history.replaceState(null, '', '/docs/start');
        const queryClient = createQueryClient();
        let count = 0;
        const load = async (): Promise<PageResult<FixturePage>> => ({
            kind: 'page',
            data: {title: 'Revision ' + ++count},
        });
        await renderBrowser({load}, undefined, queryClient);
        await waitFor(() => expect(document.title).toBe('Revision 1'));
        await act(async () => {
            await queryClient.invalidateQueries({queryKey: ['diplodoc.page']});
        });
        await waitFor(() => expect(document.title).toBe('Revision 2'));
        expect(document.querySelector('h1')).toHaveTextContent('Revision 2');
        expect(count).toBe(2);
    });

    it('preserves the committed fragment during idle revalidation without pending location', async () => {
        window.history.replaceState(null, '', '/docs/start#current');
        const queryClient = createQueryClient();
        let starts = 0;
        const load = vi.fn(async (request: RequestIdentity): Promise<PageResult<FixturePage>> => {
            if (request.resource === 'start' && ++starts > 1) {
                return {kind: 'redirect', location: '/docs/fast', preserveFragment: true};
            }

            return {kind: 'page', data: {title: request.resource}};
        });
        await renderBrowser({load}, undefined, queryClient);
        await waitFor(() =>
            expect(within(document.documentElement).getByRole('heading')).toHaveTextContent(
                'start',
            ),
        );
        queryClient.removeQueries({queryKey: ['diplodoc.page']});
        fireEvent.click(within(document.documentElement).getByRole('button', {name: 'Revalidate'}));
        await waitFor(() => expect(window.location.pathname).toBe('/docs/fast'));

        expect(window.location.hash).toBe('#current');
        expect(starts).toBe(2);
        queryClient.clear();
    });

    it('isolates simultaneous server requests and never serializes adapters', async () => {
        const first = renderServer({
            load: async () => ({kind: 'page', data: {title: 'First user'}}),
        });
        const second = renderServer({
            load: async () => ({kind: 'page', data: {title: 'Second user'}}),
        });
        const [one, two] = await Promise.all([first, second]);
        const [oneHtml, twoHtml] = await Promise.all([one.response.text(), two.response.text()]);

        expect(oneHtml).toContain('First user');
        expect(oneHtml).not.toContain('Second user');
        expect(twoHtml).toContain('Second user');
        expect(twoHtml).not.toContain('First user');
        expect(one.runtime.serializeState()).not.toMatch(/"load"\s*:/u);
        expect(one.runtime.serializeState()).not.toContain('AbortSignal');
    });

    it('returns redirects with their original status and headers', async () => {
        const {response, createErrorResponse} = await renderServer({
            load: async () => ({
                kind: 'redirect',
                location: 'https://elsewhere.test/docs/',
                status: 307,
                headers: {'x-page-result': 'redirect'},
            }),
        });

        expect(response.status).toBe(307);
        expect(response.headers.get('location')).toBe('https://elsewhere.test/docs/');
        expect(response.headers.get('x-page-result')).toBe('redirect');
        expect(await response.text()).toBe('');
        expect(createErrorResponse).not.toHaveBeenCalled();
    });

    it('renders expected errors with status and headers on the final HTML Response', async () => {
        const {response, createErrorResponse} = await renderServer({
            load: async () => ({
                kind: 'error',
                status: 404,
                message: 'Page unavailable',
                headers: {'cache-control': 'private, no-store', 'x-page-result': 'missing'},
            }),
        });

        expect(response.status).toBe(404);
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        expect(response.headers.get('x-page-result')).toBe('missing');
        expect(await response.text()).toContain('Page unavailable');
        expect(createErrorResponse).not.toHaveBeenCalled();
    });

    it('delegates unexpected source exceptions to the host error response', async () => {
        const failure = new Error('private source failure');
        const {response, createErrorResponse} = await renderServer({
            load() {
                throw failure;
            },
        });

        expect(response.status).toBe(503);
        expect(await response.text()).toBe('Host failure');
        expect(createErrorResponse).toHaveBeenCalledExactlyOnceWith(failure);
    });

    it('cancels stale navigation and keeps the later page when a source ignores abort', async () => {
        let slowSignal: AbortSignal | undefined;
        let finishSlow!: (result: PageResult<FixturePage>) => void;
        const pending = new Promise<PageResult<FixturePage>>((resolve) => {
            finishSlow = resolve;
        });
        const load = vi.fn(async (request: RequestIdentity, {signal}: {signal: AbortSignal}) => {
            if (request.resource === 'slow') {
                slowSignal = signal;
                return pending;
            }

            return {kind: 'page', data: {title: request.resource}} as const;
        });
        await renderBrowser({load});
        await waitFor(() =>
            expect(within(document.documentElement).getByRole('heading')).toHaveTextContent(
                'start',
            ),
        );

        fireEvent.click(within(document.documentElement).getByRole('link', {name: 'Slow'}));
        await waitFor(() => expect(slowSignal).toBeDefined());
        fireEvent.click(within(document.documentElement).getByRole('link', {name: 'Fast'}));
        await waitFor(() =>
            expect(within(document.documentElement).getByRole('heading')).toHaveTextContent('fast'),
        );

        expect(slowSignal?.aborted).toBe(true);
        await act(async () => {
            finishSlow({kind: 'page', data: {title: 'stale slow page'}});
        });
        expect(within(document.documentElement).getByRole('heading')).toHaveTextContent('fast');
        expect(window.location.pathname).toBe('/docs/fast');
    });

    it('stores only page results in QueryClient and no page payload in router loaderData', async () => {
        const queryClient = createQueryClient();
        const runtime = createServerRuntime({
            request: new Request('https://docs.test/docs/start'),
            manifest,
            queryClient,
        });
        const result = await bootstrap({
            runtime,
            providers: [
                routing.provideDataSource({
                    load: async () => ({kind: 'page', data: {title: 'Only in QueryClient'}}),
                }),
            ],
        });

        expect(result).not.toBeInstanceOf(Response);
        expect(queryClient.getQueriesData({queryKey: ['diplodoc.page']})).toHaveLength(1);
        const serialized = runtime.serializeState();
        expect(serialized).toContain('Only in QueryClient');
        expect(serialized).not.toContain('loaderData');
    });
});
