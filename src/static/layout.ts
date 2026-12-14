import type {StandardFeatures} from '../client/standard';

import {prepareStaticArticle} from './article';
import type {StaticPage, StaticPublication} from './types';

function visibleFeatures(
    features: StandardFeatures | undefined,
    showToc: boolean,
    singlePage: boolean,
): StandardFeatures | undefined {
    if (!features) return undefined;

    const {pdf, tocLabel, feedback, ...other} = features;
    const visible = {
        ...other,
        ...(pdf && (showToc || pdf.position === 'header') && {pdf}),
        ...(showToc && tocLabel && {tocLabel}),
        ...(!singlePage && feedback && {feedback}),
    };

    return Object.keys(visible).length ? visible : undefined;
}

/** Resolve presentation once, before both SSR and transfer to the browser. */
export function prepareStaticPage(page: StaticPublication): StaticPage {
    const {source, document, singlePage = false, ...rest} = page;
    const {navigation, pdfPage} = document;
    const showToc = !pdfPage && source.showToc !== false;
    const data = prepareStaticArticle({...source, showToc});
    const fullScreen =
        data.structuredPage?.kind === 'constructor' && data.structuredPage.fullScreen;

    const siteNavigation =
        navigation && fullScreen ? {header: navigation.header, logo: navigation.logo} : navigation;

    return {
        ...rest,
        data,
        document: {
            ...document,
            navigation: pdfPage ? undefined : siteNavigation,
            features: pdfPage ? undefined : visibleFeatures(document.features, showToc, singlePage),
            search: pdfPage ? undefined : document.search,
        },
    };
}
