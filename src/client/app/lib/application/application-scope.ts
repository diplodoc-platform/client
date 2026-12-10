declare const applicationTokenType: unique symbol;
const applicationProviderType: unique symbol = Symbol('ApplicationProvider');

export interface ApplicationToken<T> {
    readonly debugName: string;
    readonly [applicationTokenType]?: (value: T) => T;
}

export interface ApplicationScope {
    get<T>(token: ApplicationToken<T>): T | undefined;
    get<T>(token: ApplicationToken<T>, defaultValue: NoInfer<T>): T;
    getOrThrow<T>(token: ApplicationToken<T>): T;
}

export interface ApplicationProvider {
    readonly [applicationProviderType]: true;
}

export interface MutableApplicationScope extends ApplicationScope {
    set<T>(token: ApplicationToken<T>, value: NoInfer<T>): void;
}

const applicationProviderResolvers = new WeakMap<
    ApplicationProvider,
    (scope: MutableApplicationScope) => void
>();

class DefaultApplicationScope implements MutableApplicationScope {
    private readonly _values = new Map<object, unknown>();
    private _sealed = false;

    get<T>(token: ApplicationToken<T>): T | undefined;
    get<T>(token: ApplicationToken<T>, defaultValue: NoInfer<T>): T;
    get<T>(token: ApplicationToken<T>, defaultValue?: NoInfer<T>): T | undefined {
        if (!this._values.has(token)) {
            return defaultValue;
        }

        return this._values.get(token) as T | undefined;
    }

    getOrThrow<T>(token: ApplicationToken<T>): T {
        if (!this._values.has(token)) {
            throw new Error(`Application token "${token.debugName}" is not provided.`);
        }

        return this._values.get(token) as T;
    }

    set<T>(token: ApplicationToken<T>, value: NoInfer<T>): void {
        if (this._sealed) {
            throw new Error('Application scope is sealed.');
        }

        if (this._values.has(token)) {
            throw new Error(`Application token "${token.debugName}" is already provided.`);
        }

        this._values.set(token, value);
    }

    seal(): void {
        this._sealed = true;
    }
}

export function createApplicationToken<T>(debugName: string): ApplicationToken<T> {
    return Object.freeze({debugName});
}

export function provide<T>(token: ApplicationToken<T>, value: NoInfer<T>): ApplicationProvider {
    return createApplicationProvider((scope) => {
        scope.set(token, value);
    });
}

export function provideFactory<T>(
    token: ApplicationToken<T>,
    factory: (scope: ApplicationScope) => NoInfer<T>,
): ApplicationProvider {
    return createApplicationProvider((scope) => {
        scope.set(token, factory(scope));
    });
}

function createApplicationProvider(
    resolver: (scope: MutableApplicationScope) => void,
): ApplicationProvider {
    const provider: ApplicationProvider = Object.freeze({
        [applicationProviderType]: true as const,
    });

    applicationProviderResolvers.set(provider, resolver);

    return provider;
}

export function createApplicationScope(): MutableApplicationScope {
    return new DefaultApplicationScope();
}

export function applyApplicationProviders(
    scope: MutableApplicationScope,
    providers: readonly ApplicationProvider[],
): void {
    for (const provider of providers) {
        const resolver = applicationProviderResolvers.get(provider);

        if (!resolver) {
            throw new Error('Unknown application provider.');
        }

        resolver(scope);
    }
}

export function sealApplicationScope(scope: MutableApplicationScope): void {
    if (scope instanceof DefaultApplicationScope) {
        scope.seal();
        return;
    }

    throw new Error('Unknown application scope implementation.');
}
