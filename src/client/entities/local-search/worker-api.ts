import type {ReactNode} from 'react';

/** Public extension contracts retained for search workers compiled against Client v5. */
export interface SearchWorkerConfig {
    base: string;
    mark: string;
    api?: string;
    provider?: 'local' | 'algolia';
    appId?: string;
    indexName?: string;
    searchKey?: string;
    querySettings?: Record<string, unknown>;
}

// Keep the worker contract usable without installing the browser UI package.
// Components string enum members are assignable to these discriminants.
interface ResultFields {
    title: string;
    description?: string;
    breadcrumbs?: {name: string; url?: string}[];
    icon?: ReactNode;
    hint?: ReactNode;
    source?: string;
    tags?: string[];
}

interface PageSuggestion extends ResultFields {
    type: 'page';
    link: string;
    section?: string;
    disabled?: boolean;
}

type SearchResult = ResultFields &
    (
        | {type: 'text' | 'page' | 'group' | 'delimiter' | 'link'; link: string}
        | {type: 'action'; onClick: () => void}
    );

export interface SearchWorkerApi {
    init?(): void | Promise<void>;
    suggest(query: string, count: number, group?: string): Promise<PageSuggestion[]>;
    search(
        query: string,
        count: number,
        page: number,
        tags?: string[],
        group?: string,
    ): Promise<{items: SearchResult[]; total: number; tagCounts?: Record<string, number>}>;
}

interface SearchData {
    api: string;
    link: string;
    lang: string;
    provider?: 'local' | 'algolia';
    tags?: string[];
}

/** Configuration consumed by v5 search extensions. New hosts use SearchOptions. */
export interface SearchProviderConfig extends SearchData {
    depth: number;
    appId?: string;
    indexName?: string;
    searchKey?: string;
    querySettings?: {
        hitsPerPage?: number;
        facetFilters?: string[];
        attributesToRetrieve?: string[];
        attributesToHighlight?: string[];
        [key: string]: unknown;
    };
    search?: SearchData;
}
