export {
    createApplicationToken,
    provide,
    provideFactory,
    type ApplicationProvider,
    type ApplicationScope,
    type ApplicationToken,
} from './app/lib/application';
export {
    bootstrapApplication,
    type ApplicationBootstrap,
    type ApplicationConfig,
    type ApplicationRuntime,
    type BootstrapContext,
    type InitializedApplication,
    type InitializedApplicationOptions,
} from './app/lib/application';
export {
    createBrowserRuntime,
    type BrowserRuntime,
    type CreateBrowserRuntimeOptions,
} from './app/lib/browser-runtime';
export {
    createTransferredStateKey,
    type TransferredState,
    type TransferredStateKey,
} from './shared/libs/transfer-storage';
export type {Manifest} from './shared/types';
export {createPageRouting} from './app/lib/page-routing';
export {createQueryClient, QueryClient, QueryClientProvider} from './shared/libs/query';
export type {
    PageDataSource,
    PageErrorDetails,
    PageRedirectStatus,
    PageResult,
    PageRouteLocation,
    PageRouting,
    PageRoutingOptions,
} from './entities/page';
export type {
    SearchProviderConfig as ISearchProviderConfig,
    SearchWorkerConfig as ISearchWorkerConfig,
    SearchWorkerApi as ISearchWorkerApi,
} from './entities/local-search/worker-api';
