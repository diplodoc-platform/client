import type {SearchSuggestPageItem} from '@diplodoc/components';

/** Paths are relative to the publication base URL, including nested static sites. */
export interface LocalSearchOptions {
    api: string;
    worker: string;
    link: string;
    tags?: readonly string[];
    confidence?: string;
    tolerance?: number;
}

export interface SearchResources {
    index: string;
    registry: string;
    language?: string;
}

export interface SearchResults {
    items: SearchSuggestPageItem[];
    total: number;
    tagCounts?: Record<string, number>;
}

export interface SearchConfig extends Pick<LocalSearchOptions, 'confidence' | 'tolerance'> {
    base: string;
    mark: string;
    resources: SearchResources;
}

export type SearchRequest =
    | {type: 'init'; api: string; config: SearchConfig}
    | {type: 'suggest'; query: string; count: number}
    | {type: 'search'; query: string; count: number; page: number; tags: string[]};
