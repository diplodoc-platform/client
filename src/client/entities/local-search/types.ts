import type {SearchProject, SearchSuggestPageItem} from '@diplodoc/components';

/** Paths are relative to the publication base URL, including nested static sites. */
interface PublicationSearchOptions {
    worker: string;
    link: string;
    tags?: readonly string[];
}

export interface LocalSearchOptions extends PublicationSearchOptions {
    provider?: 'local';
    api: string;
    confidence?: string;
    tolerance?: number;
}

/** Endpoint options are public query parameters, not credentials. */
export interface ExternalSearchOptions extends PublicationSearchOptions {
    provider: 'external';
    api: string;
    endpoint: string;
    lang: string;
    options?: Record<string, string | number | boolean>;
}

/** The Algolia extension ships its own classic worker. Only the search key is public. */
export interface AlgoliaSearchOptions extends PublicationSearchOptions {
    provider: 'algolia';
    appId: string;
    indexName: string;
    searchApiKey?: string;
    querySettings?: Record<string, unknown>;
}

export type SearchOptions = LocalSearchOptions | ExternalSearchOptions | AlgoliaSearchOptions;

export interface SearchResources {
    index: string;
    registry: string;
    language?: string;
    groups?: SearchProject[];
}

export interface SearchResults {
    items: (SearchSuggestPageItem & {tags?: string[]})[];
    total: number;
    tagCounts?: Record<string, number>;
}

interface IndexConfig extends Pick<LocalSearchOptions, 'provider' | 'confidence' | 'tolerance'> {
    base: string;
    mark: string;
    resources: SearchResources;
}

type HttpConfig = Pick<ExternalSearchOptions, 'provider' | 'endpoint' | 'lang' | 'options'> & {
    base: string;
};

export type SearchConfig = IndexConfig | HttpConfig;

export type SearchRequest =
    | {type: 'init'; api: string; config: SearchConfig}
    | {type: 'suggest'; query: string; count: number; group?: string}
    | {type: 'search'; query: string; count: number; page: number; tags: string[]; group?: string};
