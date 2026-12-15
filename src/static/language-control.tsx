import {usePage} from '../client/ui';
import {type Language, StandardLanguageControl} from '../client/standard';

import type {staticRouting} from './application';

export function staticLanguageUrl(
    location: string,
    current: string,
    lang: string,
    options?: {href?: string; tld?: string},
) {
    if (options?.href) return new URL(options.href, location).href;

    const target = new URL(location);
    const segments = target.pathname.split('/');
    const index = segments.lastIndexOf(current);
    if (index >= 0) segments.splice(index, 1, lang);
    target.pathname = segments.join('/');

    if (options?.tld && target.hostname.includes('.')) {
        target.hostname = target.hostname.replace(/\.[^.]+$/u, '.' + options.tld);
    }

    return target.href;
}

export function StaticLanguageControl({
    langs,
    lang,
    routing,
}: Readonly<{routing: typeof staticRouting; langs: readonly Language[]; lang: string}>) {
    const {article} = usePage(routing);
    const {canonical, alternates} = article.metadata;
    const availableLangs = canonical
        ? [lang, ...(alternates ?? []).flatMap(({hrefLang}) => hrefLang ?? [])]
        : [];

    return (
        <StandardLanguageControl
            langs={langs}
            lang={lang}
            availableLangs={availableLangs}
            onChangeLang={(next, options) => {
                const alternate = alternates?.find((item) => item.hrefLang === next);
                if (alternate && !options?.href && !options?.tld) {
                    const url = new URL(alternate.href, document.baseURI);
                    if (
                        url.protocol === 'https:' ||
                        url.protocol === 'http:' ||
                        (url.protocol === 'file:' && location.protocol === 'file:')
                    ) {
                        url.search ||= location.search;
                        url.hash ||= location.hash;
                        location.replace(url.href);
                    }
                    return;
                }
                location.replace(staticLanguageUrl(location.href, lang, next, options));
            }}
        />
    );
}
