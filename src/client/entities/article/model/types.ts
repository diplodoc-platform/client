import type {PageMetadata} from '@/client/shared/types';

export type {
    PageAlternate as ArticleAlternate,
    PageMetadata as ArticleMetadata,
    PageOpenGraph as ArticleOpenGraph,
} from '@/client/shared/types';

export interface ArticleHeading {
    readonly id: string;
    readonly text: string;
    readonly href: string;
    readonly level: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface PreparedArticle {
    readonly id: string;
    readonly title: string;
    /** Sanitized inline title, only when the source separates it from the article body. */
    readonly headingHtml?: string;
    /** Plain text displayed above the article outline. */
    readonly summary?: string;
    /** ISO date of the last public modification when supplied by the publisher. */
    readonly updatedAt?: string;
    /** URL of the published Markdown companion, when provided by the host. */
    readonly markdownHref?: string;
    /** HTML transformed and sanitized by the data-source owner. */
    readonly html: string;
    /** A standalone embedded renderer provides the page's main landmark. */
    readonly contentOwnsMain?: boolean;
    readonly headings: readonly ArticleHeading[];
    readonly galleryEnabled?: boolean;
    readonly stage?: string;
    readonly metadata: PageMetadata;
}
