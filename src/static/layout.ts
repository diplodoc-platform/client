import {plainText, prepareArticleDocument, publicHref} from './article';
import {prepareStaticFeatures} from './features';
import type {StaticArticleSource, StaticPage, StaticPerson, StaticPublication} from './types';

function publicPerson(person: StaticArticleSource['author']): StaticPerson | undefined {
    const name =
        (typeof person?.name === 'string' && person.name.trim()) ||
        (typeof person?.login === 'string' && person.login.trim());
    if (!name) return undefined;
    return {name, url: publicHref(person?.url), avatar: publicHref(person?.avatar)};
}

function articleByline(source: StaticArticleSource, beforeArticle: boolean) {
    if (source.structuredPage) return undefined;
    const author = publicPerson(source.author);
    const contributors = Array.isArray(source.contributors)
        ? source.contributors.map(publicPerson).filter((person) => person !== undefined)
        : [];
    if (!author && !contributors.length) return undefined;
    return {author, contributors, beforeArticle};
}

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
            byline: articleByline(source, !data.article.headingHtml),
            editHref:
                interactive &&
                !source.structuredPage &&
                source.stage !== 'preview' &&
                source.stage !== 'tech-preview'
                    ? publicHref(source.editHref)
                    : undefined,
            tocTitle: showToc && source.tocTitle ? plainText(source.tocTitle).trim() : undefined,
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
