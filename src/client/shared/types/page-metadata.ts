export interface PageAlternate {
    readonly href: string;
    readonly hrefLang?: string;
    readonly type?: string;
    readonly title?: string;
}

export interface PageOpenGraph {
    readonly type?: 'article' | 'website';
    readonly url?: string;
    readonly locale?: string;
    readonly title?: string;
    readonly description?: string;
    readonly image?: string;
}

export interface PageMetadata {
    readonly title: string;
    readonly canonical?: string;
    readonly alternates?: readonly PageAlternate[];
    readonly description?: string;
    readonly keywords?: string;
    readonly robots?: string;
    /** Publication timestamp, supplied by the host for both modification tags. */
    readonly updatedAt?: string;
    /** Additional public name/content pairs selected by the host for this page. */
    readonly namedMeta?: Readonly<Record<string, string>>;
    readonly openGraph?: PageOpenGraph;
    /** Public tags prepared by the host. */
    readonly tags?: readonly string[];
}
