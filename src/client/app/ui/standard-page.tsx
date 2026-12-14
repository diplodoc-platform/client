import {type ComponentType, useContext} from 'react';
import {useTheme} from '@gravity-ui/uikit';

import {loadArticleGallery} from '@/client/entities/article/lib/gallery-runtime';
import {ArticleRoute, type ArticleRouteProps} from '@/client/pages/article';
import {StructuredPageContent} from '@/client/pages/article/ui/structured-page-content';
import {useComponents} from '@/client/shared/hooks/use-components';
import {HeaderSettingsContext, useReadingLayout} from '@/client/shared/reading-layout';
import {LocalSearchSuggest, type SearchOptions} from '@/client/widgets/local-search-suggest';
import {SiteFooter, SiteNavigation} from '@/client/widgets/site-navigation';
import {type StandardNavigation, hasHeaderControls} from '@/client/widgets/site-navigation/model';
import {SearchForm} from '@/client/widgets/search-form';
import type {StandardFeatures} from '@/client/widgets/standard-features';
import {StandardFeaturesProvider} from '@/client/widgets/standard-features/provider';

import {App} from './app';

export type StandardArticleRouteProps<Request> = Omit<
    ArticleRouteProps<Request>,
    'loadGallery' | 'structuredPageContent' | 'stageLabel'
>;

function StageLabel({stage}: {readonly stage: string}) {
    const components = useComponents();

    const label = stage === 'tech-preview' ? 'preview' : stage;
    if (!components || (label !== 'preview' && label !== 'new')) return null;

    return <components.StageLabel stage={label} />;
}

/** The standard article can also run inside a host's own layout. */
export function StandardArticleRoute<Request>(props: Readonly<StandardArticleRouteProps<Request>>) {
    return (
        <ArticleRoute
            {...props}
            loadGallery={loadArticleGallery}
            stageLabel={StageLabel}
            structuredPageContent={StructuredPageContent}
        />
    );
}

export interface StandardPageProps<Request> extends StandardArticleRouteProps<Request> {
    /** A GET endpoint that accepts the search term in the query parameter. */
    searchHref?: string;
    search?: SearchOptions;
    /** Initializes content extensions shipped by this host after hydration. */
    contentRuntime?: ComponentType<{theme: string}>;
    /** Public navigation data, separate from the individual article's table of contents. */
    navigation?: StandardNavigation;
    features?: StandardFeatures;
}

export function StandardPage<Request>({
    contentRuntime: ContentRuntime,
    searchHref,
    search,
    navigation,
    features,
    ...route
}: Readonly<StandardPageProps<Request>>) {
    const theme = useTheme();
    const headerSettings = useContext(HeaderSettingsContext);
    const localSettings = useReadingLayout(true);
    const searchControl = search ? (
        <LocalSearchSuggest search={search} />
    ) : (
        searchHref && <SearchForm href={searchHref} />
    );
    const content = (
        <StandardFeaturesProvider features={features}>
            <App className={navigation && 'App'}>
                {navigation?.header || navigation?.logo ? (
                    <SiteNavigation
                        navigation={navigation}
                        search={searchControl}
                        showLayout={route.showLayoutSettings ?? true}
                    />
                ) : (
                    searchControl
                )}
                <StandardArticleRoute {...route} />
                {navigation?.footer && <SiteFooter footer={navigation.footer} />}
                {ContentRuntime && <ContentRuntime theme={theme} />}
            </App>
        </StandardFeaturesProvider>
    );

    if (headerSettings || !navigation || !hasHeaderControls(navigation)) return content;

    return (
        <HeaderSettingsContext.Provider value={localSettings}>
            {content}
        </HeaderSettingsContext.Provider>
    );
}
