import type {ComponentType, ReactElement} from 'react';

import type {TransferredState} from '@/client/shared/libs/transfer-storage';
import {
    type ApplicationProvider,
    type ApplicationScope,
    applyApplicationProviders,
    createApplicationScope,
    sealApplicationScope,
} from './application-scope';

export interface ApplicationConfig {
    providers?: readonly ApplicationProvider[];
}

export interface InitializedApplicationOptions {
    App: ComponentType;
    scope: ApplicationScope;
    nonce?: string;
}

export interface InitializedApplication {
    element: ReactElement;
}

export interface ApplicationRuntime<Result = InitializedApplication> {
    readonly transferredState: TransferredState;
    initialize(options: InitializedApplicationOptions): PromiseLike<Result> | Result;
}

export interface BootstrapContext<Result = InitializedApplication> {
    runtime: ApplicationRuntime<Result>;
    providers?: readonly ApplicationProvider[];
    nonce?: string;
}

export type ApplicationBootstrap = <Result>(context: BootstrapContext<Result>) => Promise<Result>;

export async function bootstrapApplication<Result>(
    App: ComponentType,
    config: ApplicationConfig,
    context: BootstrapContext<Result>,
): Promise<Result> {
    const {providers: applicationProviders = []} = config;
    const {runtime, providers: contextProviders = [], nonce} = context;
    const providers = [...contextProviders, ...applicationProviders];

    const scope = createApplicationScope();

    applyApplicationProviders(scope, providers);
    sealApplicationScope(scope);

    return runtime.initialize({
        App,
        scope,
        nonce,
    });
}
