import type {PreparedArticle} from '@/client/entities/article';
import type {TocItem} from '@/client/widgets/toc';

import type {StructuredPage} from './structured-page';

export interface ArticlePageData {
    readonly structuredPage?: StructuredPage;
    readonly article: PreparedArticle;
    readonly navigation: {
        readonly items: readonly TocItem[];
        readonly activeItemId?: string;
        readonly header?: {readonly text: string; readonly href?: string};
        /** Complete, script-independent directory for a partial navigation tree. */
        readonly overviewHref?: string;
        readonly breadcrumbs?: readonly {readonly name: string; readonly url?: string}[];
    };
}
