import type {PageService} from '@/client/entities/page';
import {useLocation, useMatches} from '@/client/shared/libs/router';

export function usePageRouteRequest(service: PageService, origin: string, enabled = true) {
    const {pathname, search} = useLocation();
    const match = useMatches().find(({id}) => id === service.id);

    if (!enabled || !match) return undefined;

    return {
        request: service.resolveRequest({
            url: new URL(pathname + search, origin),
            params: match.params,
        }),
    };
}
