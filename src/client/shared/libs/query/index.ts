import {QueryClient} from '@tanstack/react-query';

export {
    QueryClientProvider,
    defaultShouldDehydrateQuery,
    dehydrate,
    hydrate,
    useQuery,
    useSuspenseQuery,
} from '@tanstack/react-query';
export type {DehydratedState, Query} from '@tanstack/react-query';
export {QueryClient};

export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false, staleTime: Infinity},
        },
    });
}
