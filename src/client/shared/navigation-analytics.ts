import type {CommonAnalyticsEvent, DefaultAnalyticsEventNames} from '@diplodoc/components';
import type {DefaultEventNames} from '@gravity-ui/page-constructor';

import {useStandardFeatures} from './standard-features';

// Keep the event names checked against the lazy components without importing their UI.
type NavigationEvent =
    | `${CommonAnalyticsEvent}`
    | typeof DefaultAnalyticsEventNames.DOCS_TOC_ITEM_CLICK
    | `${DefaultEventNames.Link | DefaultEventNames.Button}`;

export function useNavigationAnalytics() {
    const {analytics} = useStandardFeatures();

    return (name: NavigationEvent, href?: string) => {
        if (!analytics) return;

        try {
            if (href === undefined) {
                analytics.track(name);
                return;
            }

            // Host links can include credentials, private queries and fragments.
            const url = new URL(href, document.baseURI);
            const target = ['https:', 'http:'].includes(url.protocol) ? url.pathname : undefined;
            analytics.track(name, {
                type: 'default-event',
                ...(name !== 'DOCS_TOC_ITEM_CLICK' && {context: 'navigation'}),
                target,
            });
        } catch {
            // A failing analytics adapter must not interrupt the host's navigation.
        }
    };
}
