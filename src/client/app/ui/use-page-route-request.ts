import type {PageService} from '@/client/entities/page';
import {useLocation, useMatches} from '@/client/shared/libs/router';

export function usePageRouteRequest(service: PageService, origin: string, enabled = true) {
    const {pathname, search} = useLocation();
    const match = useMatches().find(({id}) => id === service.id);

    if (!enabled || !match) return undefined;

    // Resolving a leading "//" as a relative URL would replace the host.
    const url = new URL(origin === 'null' ? 'file:///' : origin);
    url.pathname = pathname;
    url.search = search;

    return {
        request: service.resolveRequest({url, params: match.params}),
    };
}
