import {type PropsWithChildren, createContext, useContext} from 'react';

import {useSuspenseQuery} from '@/client/shared/libs/query';

import type {PageRouting} from '../model/types';
import type {PageService} from '../lib/page-service';

const PageContext = createContext<{service: PageService; request: unknown} | null>(null);

export interface PageProviderProps extends PropsWithChildren {
    service: PageService;
    request: unknown;
}

export function PageProvider({children, service, request}: PageProviderProps) {
    return <PageContext.Provider value={{service, request}}>{children}</PageContext.Provider>;
}

export function usePage<Request, Page>(routing: PageRouting<Request, Page>): Page {
    const context = useContext(PageContext);

    if (!context || context.service.id !== routing.id) {
        throw new Error(`Page routing "${routing.id}" is not connected to this application`);
    }

    const {data} = useSuspenseQuery(context.service.queryOptions(context.request));

    if (data.kind !== 'page') {
        throw new Error('The current route does not contain a page');
    }

    return data.data as Page;
}
