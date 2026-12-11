import {type FC, type ReactNode, createContext, useContext} from 'react';

import {act, within} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {
    type ApplicationProvider,
    applyApplicationProviders,
    createApplicationScope,
    createApplicationToken,
    provide,
    sealApplicationScope,
} from '@/client/app/lib/application/application-scope';
import {provideApplicationDocument, provideRootProvider} from '@/client/app/lib/application';
import type {Manifest} from '@/client/shared/types';

import {createDocumentRoot} from '../../../../test/create-document-root';
import {createRoutes} from '../../routes';
import type {ApplicationDocumentProps} from '../application-document';
import {CoreProviders, type RootProviderProps} from '../root-provider';

function createScope(providers: readonly ApplicationProvider[] = []) {
    const scope = createApplicationScope();

    applyApplicationProviders(scope, providers);
    sealApplicationScope(scope);

    return scope;
}

let cleanup: (() => void) | undefined;

afterEach(() => {
    cleanup?.();
    cleanup = undefined;
});

function renderRoutes(options: Parameters<typeof createRoutes>[0]) {
    const router = createMemoryRouter(createRoutes(options));
    const root = createDocumentRoot();
    cleanup = () => {
        act(() => root.unmount());
        router.dispose();
    };

    act(() => root.render(<RouterProvider router={router} />));
}

describe('Root', () => {
    it('owns one complete document around route content', () => {
        const Page = () => <article>documentation page</article>;

        renderRoutes({App: Page, scope: createScope()});

        expect(document.querySelectorAll('html')).toHaveLength(1);
        expect(document.querySelectorAll('head')).toHaveLength(1);
        expect(document.querySelectorAll('body')).toHaveLength(1);
        expect(document.head.querySelector('title')).not.toBeInTheDocument();
        expect(within(document.body).getByRole('article')).toHaveTextContent('documentation page');
        expect(document.body).toContainElement(within(document.body).getByRole('article'));
    });

    it('lets a custom document configure Body without changing the route component', () => {
        const Page = () => <article>custom document content</article>;
        const CustomDocument: FC<ApplicationDocumentProps> = (props) => {
            const {Body: CustomBody, children, Head, Html} = props;

            return (
                <Html className="custom-html">
                    <Head>
                        <meta name="custom-document" content="true" />
                    </Head>
                    <CustomBody className="custom-document">{children}</CustomBody>
                </Html>
            );
        };

        renderRoutes({
            App: Page,
            scope: createScope([provideApplicationDocument(CustomDocument)]),
        });

        expect(document.documentElement).toHaveClass('custom-html');
        expect(document.head.querySelector('meta[name="custom-document"]')).toHaveAttribute(
            'content',
            'true',
        );
        expect(document.body).toHaveClass('custom-document');
        expect(within(document.body).getByRole('article')).toHaveTextContent(
            'custom document content',
        );
    });

    it('provides the base CoreProvider to a custom RootProvider', () => {
        const CustomRootProvider = vi.fn((props: RootProviderProps) => {
            const {children, CoreProvider} = props;

            return <CoreProvider>{children}</CoreProvider>;
        });
        const Page = () => <article>documentation page</article>;

        renderRoutes({
            App: Page,
            scope: createScope([provideRootProvider(CustomRootProvider)]),
        });

        expect(CustomRootProvider.mock.calls[0]?.[0].CoreProvider).toBe(CoreProviders);
    });

    it('makes scope values available to the full document through RootProvider', () => {
        const serviceToken = createApplicationToken<string>('service');
        const ServiceContext = createContext<string | undefined>(undefined);

        const CustomRootProvider: FC<RootProviderProps> = (props) => {
            const {children, CoreProvider, scope: currentScope} = props;

            return (
                <CoreProvider>
                    <ServiceContext.Provider value={currentScope.getOrThrow(serviceToken)}>
                        {children}
                    </ServiceContext.Provider>
                </CoreProvider>
            );
        };
        const Page = () => {
            const value = useContext(ServiceContext);

            return <article>{value}</article>;
        };
        const CustomDocument: FC<ApplicationDocumentProps> = (props) => {
            const {Body: CustomBody, children, Head, Html} = props;

            return (
                <Html>
                    <Head />
                    <CustomBody>
                        <div data-testid="document-provider-value">
                            {useContext(ServiceContext)}
                        </div>
                        {children}
                    </CustomBody>
                </Html>
            );
        };

        renderRoutes({
            App: Page,
            scope: createScope([
                provide(serviceToken, 'scope-value'),
                provideRootProvider(CustomRootProvider),
                provideApplicationDocument(CustomDocument),
            ]),
        });

        expect(within(document.body).getByTestId('document-provider-value')).toHaveTextContent(
            'scope-value',
        );
        expect(within(document.body).getByRole('article')).toHaveTextContent('scope-value');
    });

    it('keeps manifest resources in the head and body', () => {
        const manifest: Manifest = {
            preload: [{href: '/chunk.js', rel: 'modulepreload'}],
            styles: [{href: '/styles.css', rel: 'stylesheet'}],
            headScripts: [{src: '/head.js'}],
            bodyScripts: [{src: '/body.js'}],
        };
        const Page = (props: {children?: ReactNode}) => <article>{props.children}</article>;

        renderRoutes({App: Page, manifest, scope: createScope()});

        expect(document.head.querySelector('link[href="/chunk.js"]')).toHaveAttribute(
            'rel',
            'modulepreload',
        );
        expect(document.head.querySelector('link[href="/styles.css"]')).toHaveAttribute(
            'rel',
            'stylesheet',
        );
        expect(document.head.querySelector('script[src="/head.js"]')).toBeInTheDocument();
        expect(document.body.querySelector('script[src="/body.js"]')).toBeInTheDocument();
    });
});
