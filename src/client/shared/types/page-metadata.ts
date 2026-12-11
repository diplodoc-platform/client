export interface PageAlternate {
    readonly href: string;
    readonly hrefLang?: string;
    readonly type?: string;
    readonly title?: string;
}

export interface PageOpenGraph {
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
    readonly openGraph?: PageOpenGraph;
    /** Public tags prepared by the host. */
    readonly tags?: readonly string[];
}
