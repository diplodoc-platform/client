import {type PropsWithChildren, type ReactNode, createContext, useContext} from 'react';

import {useSuspenseQuery} from '@/client/shared/libs/query';

import type {PageRouting} from '../model/types';
import type {PageService} from '../lib/page-service';

const PageContext = createContext<{service: PageService; page: unknown} | null>(null);

export interface PageProviderProps extends PropsWithChildren {
    service: PageService;
    request: unknown;
    fallback: ReactNode;
}

export function PageProvider({children, service, request, fallback}: PageProviderProps) {
    const {data} = useSuspenseQuery(service.queryOptions(request));
    if (data.kind !== 'page') return fallback;

    return (
        <PageContext.Provider value={{service, page: data.data}}>{children}</PageContext.Provider>
    );
}

export function usePage<Request, Page>(routing: PageRouting<Request, Page>): Page {
    const context = useContext(PageContext);

    if (!context || context.service.id !== routing.id) {
        throw new Error(`Page routing "${routing.id}" is not connected to this application`);
    }

    return context.page as Page;
}
