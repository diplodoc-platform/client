import './article.css';
import {Fragment, createElement} from 'react';
import {StaticLanguageControl} from './language-control';
import {type ArticlePageData, usePage} from '../client/ui';
import type {StaticArticleOptions, StaticDocumentOptions} from './types';
import {ArticleByline, EditLink} from './article-byline';

import {type BootstrapContext, createPageRouting, createTransferredStateKey} from '../client';
import {searchLink} from '../client/entities/local-search/params';
import {isWebUrl} from '../client/shared/web-url';
import {StandardFeedback} from '../client/widgets/standard-features';
import {bootstrapStandardPage, bootstrapStandardSearchPage} from '../client/standard';
import {StaticContentRuntime} from './content-runtime';

import {refreshFragmentLinks} from './browser-fragment-links';
import {staticReadingTheme} from './reading-theme';

// The state keys are part of the serialized format of existing static publications.
export const staticDocumentKey = createTransferredStateKey<
    StaticDocumentOptions & StaticArticleOptions
>('cli.document');

// Each generated HTML is a complete document and owns an isolated transferred QueryClient.
// Native links load the next document, so there is no shared page-data source.
export const staticRouting = createPageRouting<{document: 'current'}, ArticlePageData>({
    id: 'cli-article',
    path: '*',
    resolveRequest: () => ({document: 'current'}),
});

function articleTagLinks(link: string) {
    // Keep publication-relative paths intact, including the host's search scope.
    const [target] = link.split('#', 1);
    const fragment = link.slice(target.length);
    const [path] = target.split('?', 1);
    const params = new URLSearchParams(target.slice(path.length));
    params.delete('tags');
    params.delete('page');
    const scope = params.toString();

    return (tag: string) => {
        const value = tag.trim();
        if (!value || value.startsWith('_')) return undefined;
        const filter = searchLink('', '', 1, [tag]);
        return path + (scope ? '?' + scope + '&' + filter.slice(1) : filter) + fragment;
    };
}

function StaticByline({
    byline,
    lang,
}: {
    byline: NonNullable<StaticArticleOptions['byline']>;
    lang: string;
}) {
    const {article} = usePage(staticRouting);
    const updatedAt = byline.beforeArticle ? undefined : article.updatedAt;
    return createElement(ArticleByline, {byline, lang, updatedAt});
}

function articleSlots({byline, tocTitle, lang}: StaticArticleOptions & StaticDocumentOptions) {
    const details = byline && createElement(StaticByline, {byline, lang});
    return {
        ...(tocTitle && {tocLabel: tocTitle}),
        articleByline: byline?.beforeArticle ? undefined : details,
        beforeArticle: byline?.beforeArticle ? details : undefined,
    };
}

function articleActions(
    editHref: string | undefined,
    lang: string,
    features: StaticDocumentOptions['features'],
) {
    const edit = editHref && createElement(EditLink, {href: editHref, lang});
    const feedback = features?.feedback;
    if (!feedback || feedback.showAside === false) return edit;

    return createElement(Fragment, null, edit, createElement(StandardFeedback, {aside: true}));
}

export function bootstrap<Result>(context: BootstrapContext<Result> & {embedded?: boolean}) {
    const options = context.runtime.transferredState.get(staticDocumentKey);
    if (!options) {
        throw new Error('Static document configuration was not transferred');
    }

    const {byline, ...transferred} = options;
    // The byline under the heading hydrates from the article DOM along with the body.
    if (byline && !byline.beforeArticle) {
        context.runtime.transferredState.set(staticDocumentKey, transferred);
    }
    const {
        tocTitle,
        editHref,
        search,
        searchPage,
        langs,
        navigation,
        pageConstructor,
        features,
        watchUrl: _watchUrl,
        pdfPage,
        ...head
    } = transferred;
    const document = {
        ...head,
        scrollRestoration: 'browser' as const,
        htmlAttributes: {
            'data-client-renderer': 'new-cli',
            ...(context.embedded && {'data-static-embed': 'true'}),
            ...(pdfPage && {'data-pdf-page': 'true'}),
            ...(tocTitle && {'data-toc-title': 'true'}),
        },
    };

    if (searchPage && search) {
        return bootstrapStandardSearchPage({document, search, theme: staticReadingTheme}, context);
    }

    const articleSearch = !pdfPage && search && isWebUrl(search.link) ? search : undefined;
    return bootstrapStandardPage(
        {
            routing: staticRouting,
            initialWide: true,
            readerToolbar: pdfPage
                ? undefined
                : {actions: articleActions(editHref, options.lang, features)},
            // The static publisher uses the output path as the article ID, including
            // extensionless links and directory indexes. Other hosts use opaque IDs.
            getArticleHref: (path) =>
                path.startsWith('/') ? '' : path.split('/').map(encodeURIComponent).join('/'),
            ...articleSlots(options),
            contentRuntime: ({theme}) =>
                createElement(StaticContentRuntime, {theme, pageConstructor}),
            onContentMount: refreshFragmentLinks,
            shouldHandleLink: (url) =>
                url.pathname === window.location.pathname &&
                url.search === window.location.search &&
                Boolean(url.hash),
            features,
            navigation,
            search: articleSearch,
            searchHref: articleSearch?.link,
            getTagLink: articleSearch && articleTagLinks(articleSearch.link),
            languageControl:
                !pdfPage && langs && langs.length > 1
                    ? createElement(StaticLanguageControl, {
                          langs,
                          lang: options.lang,
                          routing: staticRouting,
                      })
                    : undefined,
            theme: staticReadingTheme,
            document,
        },
        context,
    );
}
