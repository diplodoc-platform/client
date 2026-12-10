import type {RouterState} from 'react-router';

export type StaticRouterHydrationData = Pick<RouterState, 'loaderData' | 'actionData' | 'errors'>;

declare global {
    interface Window {
        __staticRouterHydrationData?: StaticRouterHydrationData;
    }
}
