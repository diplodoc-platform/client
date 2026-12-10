export interface ArticleHeading {
    readonly id: string;
    readonly text: string;
    readonly href: string;
    readonly level: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface ArticleAlternate {
    readonly href: string;
    readonly hrefLang?: string;
    readonly type?: string;
    readonly title?: string;
}

export interface ArticleOpenGraph {
    readonly title?: string;
    readonly description?: string;
    readonly image?: string;
}

export interface ArticleMetadata {
    readonly title: string;
    readonly canonical?: string;
    readonly alternates?: readonly ArticleAlternate[];
    readonly description?: string;
    readonly keywords?: string;
    readonly robots?: string;
    readonly openGraph?: ArticleOpenGraph;
    /** Public tags prepared by the host. */
    readonly tags?: readonly string[];
}

export interface PreparedArticle {
    readonly id: string;
    readonly title: string;
    /** URL of the published Markdown companion, when provided by the host. */
    readonly markdownHref?: string;
    /** HTML transformed and sanitized by the data-source owner. */
    readonly html: string;
    readonly headings: readonly ArticleHeading[];
    readonly galleryEnabled?: boolean;
    readonly metadata: ArticleMetadata;
}
