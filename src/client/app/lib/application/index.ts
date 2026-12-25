export {
    provideApplicationDocument,
    provideRootProvider,
    resolveApplicationDocument,
    resolveRootProvider,
} from './application-bindings';
export {
    createApplicationToken,
    createBuiltinToken,
    provide,
    provideFactory,
    type ApplicationProvider,
    type ApplicationScope,
    type ApplicationToken,
} from './application-scope';
export {
    bootstrapApplication,
    type ApplicationBootstrap,
    type ApplicationConfig,
    type ApplicationRuntime,
    type BootstrapContext,
    type InitializedApplication,
    type InitializedApplicationOptions,
} from './application';
