import type {ComponentType} from 'react';

import {describe, expect, expectTypeOf, it, vi} from 'vitest';

import type {RootProviderProps} from '@/client/app/ui/root-provider';
import {TransferStorage} from '@/client/shared/libs/transfer-storage';

import {provideApplicationDocument, provideRootProvider} from './application-bindings';
import {createApplicationToken, provide, provideFactory} from './application-scope';
import {
    type ApplicationBootstrap,
    type ApplicationRuntime,
    type InitializedApplicationOptions,
    bootstrapApplication,
} from './application';

const App = () => null;
const Document = () => null;
const RootProvider = (props: RootProviderProps) => props.children;

function createRuntime<Result>(result: Result) {
    const initialize = vi.fn((_options: InitializedApplicationOptions) => result);
    const runtime: ApplicationRuntime<Result> = {
        initialize,
        transferredState: new TransferStorage(),
    };

    return {initialize, runtime};
}

describe('bootstrapApplication', () => {
    it('resolves run providers before application providers', async () => {
        const environmentToken = createApplicationToken<number>('environment');
        const serviceToken = createApplicationToken<string>('service');
        const {initialize, runtime} = createRuntime('initialized');

        const result = await bootstrapApplication(
            App,
            {
                providers: [
                    provideRootProvider(RootProvider),
                    provideApplicationDocument(Document),
                    provideFactory(serviceToken, (scope) => {
                        return `service-${scope.getOrThrow(environmentToken)}`;
                    }),
                ],
            },
            {
                runtime,
                providers: [provide(environmentToken, 42)],
            },
        );

        expect(result).toBe('initialized');
        expect(initialize).toHaveBeenCalledOnce();

        const options = initialize.mock.calls[0]?.[0];

        expect(options?.App).toBe(App);
        expect(options?.scope.getOrThrow(serviceToken)).toBe('service-42');
    });

    it('seals the scope before runtime initialization', async () => {
        const token = createApplicationToken<number>('sealed');
        const runtime: ApplicationRuntime<void> = {
            transferredState: new TransferStorage(),
            initialize(options) {
                const mutableScope = options.scope as typeof options.scope & {
                    set<T>(currentToken: typeof token, value: T): void;
                };

                expect(() => mutableScope.set(token, 2)).toThrow('sealed');
            },
        };

        await bootstrapApplication(App, {providers: [provide(token, 1)]}, {runtime});
    });

    it('creates isolated scopes and factory values for concurrent runs', async () => {
        const serviceToken = createApplicationToken<{id: number}>('service');
        let nextId = 0;
        const config = {
            providers: [
                provideFactory(serviceToken, () => {
                    nextId += 1;

                    return {id: nextId};
                }),
            ],
        };
        const firstRuntime: ApplicationRuntime<{id: number}> = {
            transferredState: new TransferStorage(),
            initialize(options) {
                return options.scope.getOrThrow(serviceToken);
            },
        };
        const secondRuntime: ApplicationRuntime<{id: number}> = {
            transferredState: new TransferStorage(),
            initialize(options) {
                return options.scope.getOrThrow(serviceToken);
            },
        };

        const [first, second] = await Promise.all([
            bootstrapApplication(App, config, {runtime: firstRuntime}),
            bootstrapApplication(App, config, {runtime: secondRuntime}),
        ]);

        expect(first).toEqual({id: 1});
        expect(second).toEqual({id: 2});
        expect(first).not.toBe(second);
    });

    it('does not call runtime when providers fail to resolve', async () => {
        const duplicateToken = createApplicationToken<number>('duplicate');
        const {initialize, runtime} = createRuntime('unused');

        await expect(
            bootstrapApplication(
                App,
                {providers: [provide(duplicateToken, 2)]},
                {runtime, providers: [provide(duplicateToken, 1)]},
            ),
        ).rejects.toThrow('duplicate');

        expect(initialize).not.toHaveBeenCalled();
    });

    it('does not call runtime when an application factory throws', async () => {
        const token = createApplicationToken<number>('factory');
        const {initialize, runtime} = createRuntime('unused');

        await expect(
            bootstrapApplication(
                App,
                {
                    providers: [
                        provideFactory(token, () => {
                            throw new Error('factory failed');
                        }),
                    ],
                },
                {runtime},
            ),
        ).rejects.toThrow('factory failed');

        expect(initialize).not.toHaveBeenCalled();
    });

    it('does not observe providers appended while bootstrap is running', async () => {
        const triggerToken = createApplicationToken<number>('trigger');
        const lateToken = createApplicationToken<number>('late');
        const providers = [
            provideFactory(triggerToken, () => {
                providers.push(provide(lateToken, 2));

                return 1;
            }),
        ];
        const runtime: ApplicationRuntime<boolean> = {
            transferredState: new TransferStorage(),
            initialize(options) {
                return options.scope.get(lateToken) !== undefined;
            },
        };

        const hasLateValue = await bootstrapApplication(App, {providers}, {runtime});

        expect(hasLateValue).toBe(false);
    });

    it('supports an application without providers or custom root components', async () => {
        const {initialize, runtime} = createRuntime('initialized');

        await expect(bootstrapApplication(App, {}, {runtime})).resolves.toBe('initialized');

        const options = initialize.mock.calls[0]?.[0];

        expect(options?.App).toBe(App);
    });

    it('uses one generic bootstrap function with runtimes returning different results', async () => {
        const bootstrap: ApplicationBootstrap = (context) => {
            return bootstrapApplication(App, {}, context);
        };
        const browserRuntime: ApplicationRuntime<'browser'> = {
            transferredState: new TransferStorage(),
            initialize() {
                return 'browser';
            },
        };
        const serverRuntime: ApplicationRuntime<Response> = {
            transferredState: new TransferStorage(),
            initialize() {
                return new Response(null, {status: 204});
            },
        };

        const browserResult = await bootstrap({runtime: browserRuntime});
        const serverResult = await bootstrap({runtime: serverRuntime});

        expect(browserResult).toBe('browser');
        expect(serverResult.status).toBe(204);
        expectTypeOf(browserResult).toEqualTypeOf<'browser'>();
        expectTypeOf(serverResult).toEqualTypeOf<Response>();
    });

    it('requires root components to match their public contracts', () => {
        expectTypeOf(RootProvider).toMatchTypeOf<ComponentType<RootProviderProps>>();
    });
});
