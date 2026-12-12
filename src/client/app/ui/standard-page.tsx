import {loadArticleGallery} from '@/client/entities/article/lib/gallery-runtime';
import {ArticleRoute, type ArticleRouteProps} from '@/client/pages/article';
import {StructuredPageContent} from '@/client/pages/article/ui/structured-page-content';
import {SearchForm} from '@/client/widgets/search-form';

import {App} from './app';

export type StandardArticleRouteProps<Request> = Omit<
    ArticleRouteProps<Request>,
    'loadGallery' | 'structuredPageContent'
>;

/** The standard article can also run inside a host's own layout. */
export function StandardArticleRoute<Request>(props: Readonly<StandardArticleRouteProps<Request>>) {
    return (
        <ArticleRoute
            {...props}
            loadGallery={loadArticleGallery}
            structuredPageContent={StructuredPageContent}
        />
    );
}

export interface StandardPageProps<Request> extends StandardArticleRouteProps<Request> {
    /** A GET endpoint that accepts the search term in the query parameter. */
    searchHref?: string;
}

export function StandardPage<Request>({
    searchHref,
    ...route
}: Readonly<StandardPageProps<Request>>) {
    return (
        <App>
            {searchHref && <SearchForm href={searchHref} />}
            <StandardArticleRoute {...route} />
        </App>
    );
}
