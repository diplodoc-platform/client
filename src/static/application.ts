import {createElement} from 'react';
import {StaticLanguageControl} from './language-control';
import type {ArticlePageData} from '../client/ui';
import type {StaticDocumentOptions} from './types';

import {type ApplicationBootstrap, createPageRouting, createTransferredStateKey} from '../client';
import {searchLink} from '../client/entities/local-search/params';
import {isWebUrl} from '../client/shared/web-url';
import {bootstrapStandardPage, bootstrapStandardSearchPage} from '../client/standard';
import {StaticContentRuntime} from './content-runtime';

import {refreshFragmentLinks} from './browser-fragment-links';
import {staticReadingTheme} from './reading-theme';

// The state keys are part of the serialized format of existing static publications.
export const staticDocumentKey = createTransferredStateKey<StaticDocumentOptions>('cli.document');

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

export const bootstrap: ApplicationBootstrap = (context) => {
    const options = context.runtime.transferredState.get(staticDocumentKey);
    if (!options) {
        throw new Error('Static document configuration was not transferred');
    }

    const {
        search,
        searchPage,
        langs,
        navigation,
        pageConstructor,
        features,
        watchUrl: _watchUrl,
        pdfPage,
        ...head
    } = options;
    const document = {
        ...head,
        scrollRestoration: 'browser' as const,
        htmlAttributes: {
            'data-client-renderer': 'new-cli',
            ...(pdfPage && {'data-pdf-page': 'true'}),
        },
    };

    if (searchPage && search) {
        return bootstrapStandardSearchPage({document, search, theme: staticReadingTheme}, context);
    }

    const articleSearch = !pdfPage && search && isWebUrl(search.link) ? search : undefined;
    return bootstrapStandardPage(
        {
            routing: staticRouting,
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
};
