declare const applicationTokenType: unique symbol;
// ESM and CommonJS adapters can be bundled as separate copies. Share only
// protocol keys across formats, never a request's values or providers.
const applicationProviderType: unique symbol = Symbol.for('@diplodoc/client/v6/provider');
const builtinKey: unique symbol = Symbol.for('@diplodoc/client/v6/builtin');

export interface ApplicationToken<T> {
    readonly debugName: string;
    readonly [builtinKey]?: symbol;
    readonly [applicationTokenType]?: (value: T) => T;
}

export interface ApplicationScope {
    get<T>(token: ApplicationToken<T>): T | undefined;
    get<T>(token: ApplicationToken<T>, defaultValue: NoInfer<T>): T;
    getOrThrow<T>(token: ApplicationToken<T>): T;
}

export interface ApplicationProvider {
    readonly [applicationProviderType]: (scope: MutableApplicationScope) => void;
}

export interface MutableApplicationScope extends ApplicationScope {
    set<T>(token: ApplicationToken<T>, value: NoInfer<T>): void;
}

export function createBuiltinToken<T>(debugName: string): ApplicationToken<T> {
    return Object.freeze({debugName, [builtinKey]: Symbol.for('@diplodoc/client/v6/' + debugName)});
}

function tokenKey<T>(token: ApplicationToken<T>) {
    const {[builtinKey]: key} = token;
    return key ?? token;
}

class DefaultApplicationScope implements MutableApplicationScope {
    private readonly _values = new Map<object | symbol, unknown>();
    private _sealed = false;

    get<T>(token: ApplicationToken<T>): T | undefined;
    get<T>(token: ApplicationToken<T>, defaultValue: NoInfer<T>): T;
    get<T>(token: ApplicationToken<T>, defaultValue?: NoInfer<T>): T | undefined {
        const key = tokenKey(token);
        if (!this._values.has(key)) {
            return defaultValue;
        }

        return this._values.get(key) as T | undefined;
    }

    getOrThrow<T>(token: ApplicationToken<T>): T {
        const key = tokenKey(token);
        if (!this._values.has(key)) {
            throw new Error(`Application token "${token.debugName}" is not provided.`);
        }

        return this._values.get(key) as T;
    }

    set<T>(token: ApplicationToken<T>, value: NoInfer<T>): void {
        if (this._sealed) {
            throw new Error('Application scope is sealed.');
        }

        const key = tokenKey(token);
        if (this._values.has(key)) {
            throw new Error(`Application token "${token.debugName}" is already provided.`);
        }

        this._values.set(key, value);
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
    return Object.freeze({[applicationProviderType]: resolver});
}

export function createApplicationScope(): MutableApplicationScope {
    return new DefaultApplicationScope();
}

export function applyApplicationProviders(
    scope: MutableApplicationScope,
    providers: readonly ApplicationProvider[],
): void {
    for (const provider of providers) {
        const {[applicationProviderType]: resolver} = provider;

        if (typeof resolver !== 'function') {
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
