import {createElement} from 'react';
import {StaticLanguageControl} from './language-control';
import type {ArticlePageData} from '../client/ui';
import type {StaticDocumentOptions} from './types';

import {type ApplicationBootstrap, createPageRouting, createTransferredStateKey} from '../client';
import {bootstrapStandardPage, bootstrapStandardSearchPage} from '../client/standard';
import {PageConstructorRuntime} from '@diplodoc/page-constructor-extension/react';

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

    return bootstrapStandardPage(
        {
            routing: staticRouting,
            contentRuntime: pageConstructor ? PageConstructorRuntime : undefined,
            onContentMount: refreshFragmentLinks,
            shouldHandleLink: (url) =>
                url.pathname === window.location.pathname &&
                url.search === window.location.search &&
                Boolean(url.hash),
            features,
            navigation,
            search,
            languageControl:
                !pdfPage && langs && langs.length > 1
                    ? createElement(StaticLanguageControl, {
                          langs,
                          lang: options.lang,
                          routing: staticRouting,
                      })
                    : undefined,
            searchHref: search?.link,
            theme: staticReadingTheme,
            document,
        },
        context,
    );
};
