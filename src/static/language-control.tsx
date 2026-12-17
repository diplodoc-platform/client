import {type ArticleAlternate, usePage} from '../client/ui';
import {isWebUrl} from '../client/shared/web-url';
import {type Language, StandardLanguageControl} from '../client/standard';

import type {staticRouting} from './application';

function translationUrl({href, type}: ArticleAlternate) {
    const mime = type?.split(';', 1)[0].trim().toLowerCase();
    if (mime && mime !== 'text/html' && mime !== 'application/xhtml+xml') return undefined;
    if (!href?.trim()) return undefined;

    try {
        const url = new URL(href, document.baseURI);
        const local = url.protocol === 'file:' && location.protocol === 'file:';
        if (!local && url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
        // The publication may be hosted under a directory named after another locale.
        const base = new URL('.', document.baseURI);
        const path = decodeURI(
            url.href.startsWith(base.href)
                ? url.pathname.slice(base.pathname.length)
                : url.pathname,
        );
        if (/\.(?:md|mdx|markdown|ya?ml|rss|xml|atom)$/iu.test(path)) return undefined;
        return {href: url.href, path};
    } catch {
        return undefined;
    }
}

function translations(langs: readonly Language[], alternates: readonly ArticleAlternate[]) {
    const codes = langs.map((item) => (typeof item === 'string' ? item : item.lang));
    const locales = new Map(codes.map((code) => [code.toLowerCase(), code]));
    const targets = new Map<string, {href: string; explicit: boolean}>();

    for (const alternate of alternates) {
        const url = translationUrl(alternate);
        if (!url) continue;

        const explicit = alternate.hrefLang?.trim();
        const code =
            explicit || url.path.split('/').find((part) => locales.has(part.toLowerCase()));
        const lang = code && locales.get(code.toLowerCase());
        if (!lang) continue;

        const previous = targets.get(lang);
        if (!previous || (explicit && !previous.explicit)) {
            targets.set(lang, {href: url.href, explicit: Boolean(explicit)});
        }
    }
    return targets;
}

export function staticLanguageUrl(
    location: string,
    current: string,
    lang: string,
    options?: {href?: string; tld?: string},
) {
    if (options?.href) {
        return isWebUrl(options.href) ? new URL(options.href, location).href : undefined;
    }

    const target = new URL(location);
    const segments = target.pathname.split('/');
    const index = segments.lastIndexOf(current);
    if (index >= 0) segments.splice(index, 1, lang);
    target.pathname = segments.join('/');

    if (options?.tld && target.hostname.includes('.')) {
        const origin = target.origin;
        target.hostname = target.hostname.replace(/\.[^.]+$/u, '.' + options.tld);
        if (target.origin !== origin) {
            target.search = '';
            target.hash = '';
        }
    }

    return target.href;
}

export function StaticLanguageControl({
    langs,
    lang,
    routing,
}: Readonly<{routing: typeof staticRouting; langs: readonly Language[]; lang: string}>) {
    const {article} = usePage(routing);
    if (typeof document === 'undefined') return null;

    const {canonical, alternates} = article.metadata;
    const targets = translations(langs, alternates ?? []);
    const availableLangs = canonical ? [...new Set([lang, ...targets.keys()])] : [];

    return (
        <StandardLanguageControl
            langs={langs}
            lang={lang}
            availableLangs={availableLangs}
            onChangeLang={(next, options) => {
                const alternate = targets.get(next);
                if (options?.href || options?.tld || (!alternate && !canonical)) {
                    const href = staticLanguageUrl(location.href, lang, next, options);
                    if (href) location.replace(href);
                    return;
                }
                if (!alternate) return;

                const url = new URL(alternate.href);
                if (url.origin === location.origin && url.host === location.host) {
                    url.search ||= location.search;
                    url.hash ||= location.hash;
                }
                location.replace(url.href);
            }}
        />
    );
}
