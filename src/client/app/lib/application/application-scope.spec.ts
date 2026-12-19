import {describe, expect, expectTypeOf, it, vi} from 'vitest';

import {
    type ApplicationProvider,
    type ApplicationScope,
    applyApplicationProviders,
    createApplicationScope,
    createApplicationToken,
    provide,
    provideFactory,
    sealApplicationScope,
} from './application-scope';

describe('ApplicationScope', () => {
    it('accepts adapters from a second SDK module without sharing request state', async () => {
        const first = await import('./application-bindings');
        const otherRouting = await import('../page-routing/page-routing');
        vi.resetModules();
        const second = await import('./application-bindings');
        const {resolvePageService} = await import('../page-routing/page-routing');
        const secondModule = await import('./application-scope');

        const scope = secondModule.createApplicationScope();
        const root = () => null;
        const routing = otherRouting.createPageRouting({id: 'mixed', resolveRequest: () => 'page'});
        secondModule.applyApplicationProviders(scope, [
            first.provideRootProvider(root),
            routing.provideDataSource({load: async () => ({kind: 'page', data: 'ok'})}),
        ]);

        expect(second.resolveRootProvider(scope, () => null)).toBe(root);
        expect(resolvePageService(scope)?.id).toBe('mixed');
        expect(resolvePageService(secondModule.createApplicationScope())).toBeUndefined();
        expect(scope.get(createApplicationToken('application.page-service'))).toBeUndefined();
    });

    it('provides ready values by their typed token', () => {
        const token = createApplicationToken<{name: string}>('service');
        const value = {name: 'ready'};
        const scope = createApplicationScope();

        applyApplicationProviders(scope, [provide(token, value)]);

        expect(scope.get(token)).toBe(value);
        expect(scope.getOrThrow(token)).toBe(value);
        expectTypeOf(scope.get(token)).toEqualTypeOf<{name: string} | undefined>();
    });

    it('returns a typed fallback only when the token is missing', () => {
        const missingToken = createApplicationToken<string>('missing');
        const providedToken = createApplicationToken<string | undefined>('provided');
        const scope = createApplicationScope();

        applyApplicationProviders(scope, [provide(providedToken, undefined)]);

        expect(scope.get(missingToken, 'fallback')).toBe('fallback');
        expect(scope.get(providedToken, 'fallback')).toBeUndefined();
        expectTypeOf(scope.get(missingToken, 'fallback')).toEqualTypeOf<string>();
    });

    it('resolves factories once in declaration order', () => {
        const sourceToken = createApplicationToken<number>('source');
        const resultToken = createApplicationToken<string>('result');
        const factory = vi.fn((scope: ApplicationScope) => {
            return `value-${scope.getOrThrow(sourceToken)}`;
        });
        const scope = createApplicationScope();

        applyApplicationProviders(scope, [
            provide(sourceToken, 42),
            provideFactory(resultToken, factory),
        ]);

        expect(scope.getOrThrow(resultToken)).toBe('value-42');
        expect(factory).toHaveBeenCalledOnce();
    });

    it('does not expose providers declared after a factory', () => {
        const sourceToken = createApplicationToken<number>('source');
        const resultToken = createApplicationToken<string>('result');
        const scope = createApplicationScope();

        expect(() => {
            applyApplicationProviders(scope, [
                provideFactory(resultToken, (currentScope) => {
                    return String(currentScope.getOrThrow(sourceToken));
                }),
                provide(sourceToken, 42),
            ]);
        }).toThrow('source');
    });

    it('keeps tokens with the same debug name independent', () => {
        const firstToken = createApplicationToken<number>('value');
        const secondToken = createApplicationToken<number>('value');
        const scope = createApplicationScope();

        applyApplicationProviders(scope, [provide(firstToken, 1), provide(secondToken, 2)]);

        expect(scope.getOrThrow(firstToken)).toBe(1);
        expect(scope.getOrThrow(secondToken)).toBe(2);
    });

    it('rejects duplicate providers instead of replacing a value', () => {
        const token = createApplicationToken<number>('duplicate');
        const scope = createApplicationScope();

        expect(() => {
            applyApplicationProviders(scope, [provide(token, 1), provide(token, 2)]);
        }).toThrow('duplicate');
        expect(scope.getOrThrow(token)).toBe(1);
    });

    it('distinguishes a provided undefined value from a missing token', () => {
        const providedToken = createApplicationToken<undefined>('provided');
        const missingToken = createApplicationToken<undefined>('missing');
        const scope = createApplicationScope();

        applyApplicationProviders(scope, [provide(providedToken, undefined)]);

        expect(scope.getOrThrow(providedToken)).toBeUndefined();
        expect(() => scope.getOrThrow(missingToken)).toThrow('missing');
    });

    it('rejects writes after the scope is sealed', () => {
        const token = createApplicationToken<number>('sealed');
        const scope = createApplicationScope();

        sealApplicationScope(scope);

        expect(() => scope.set(token, 1)).toThrow('sealed');
    });

    it('uses the token type for values and keeps provider internals opaque', () => {
        const token = createApplicationToken<number>('typed');
        const scope: ApplicationScope = createApplicationScope();
        const provider: ApplicationProvider = provide(token, 1);

        expectTypeOf(scope.get(token)).toEqualTypeOf<number | undefined>();
        expect(provider).toBeDefined();

        const assertTypeSafety = () => {
            // @ts-expect-error The token determines the accepted value type.
            provide(token, 'wrong');
            // @ts-expect-error The factory result must match the token type.
            provideFactory(token, () => 'wrong');
            // @ts-expect-error A read-only scope cannot be mutated by consumers.
            scope.set(token, 2);
            // @ts-expect-error Provider internals are not part of the public contract.
            return provider.token;
        };

        expectTypeOf(assertTypeSafety).toBeFunction();
    });
});
