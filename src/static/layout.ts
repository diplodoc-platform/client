import {prepareArticleDocument} from './article';
import {prepareStaticFeatures} from './features';
import type {StaticPage, StaticPublication} from './types';

/** Hosts can skip preparing navigation and search resources when the page cannot use them. */
export function supportsNavigation({pdfPage}: {pdfPage?: boolean}): boolean {
    return !pdfPage;
}

/** Resolve presentation once, before both SSR and transfer to the browser. */
export function prepareStaticPage(page: StaticPublication): StaticPage {
    const {source, document, singlePage = false, ...rest} = page;
    const {navigation} = document;
    const interactive = supportsNavigation(document);
    const showToc = interactive && source.showToc !== false;
    const {data, extraMeta} = prepareArticleDocument({...source, showToc}, document.extraMeta);
    const fullScreen =
        data.structuredPage?.kind === 'constructor' && data.structuredPage.fullScreen;

    const siteNavigation =
        navigation && fullScreen ? {header: navigation.header, logo: navigation.logo} : navigation;

    return {
        ...rest,
        data,
        document: {
            ...document,
            extraMeta,
            langs: interactive
                ? document.langs?.map((item) =>
                      typeof item === 'string'
                          ? item
                          : {lang: item.lang, href: item.href, tld: item.tld},
                  )
                : undefined,
            navigation: interactive ? siteNavigation : undefined,
            features: interactive
                ? prepareStaticFeatures(document.features, showToc, singlePage)
                : undefined,
            search: interactive ? document.search : undefined,
        },
    };
}
