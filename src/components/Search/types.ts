import type {ISearchResult, SearchProject, SearchSuggestPageItem} from '@diplodoc/components';
import type {NavigationData} from '../ConstructorPage/navigationTypes';

export interface AlgoliaQuerySettings {
    hitsPerPage?: number;
    facetFilters?: string[];
    attributesToRetrieve?: string[];
    attributesToHighlight?: string[];
    [key: string]: unknown;
}

export interface SearchData {
    resources?: {groups?: SearchProject[]};
    api: string;
    link: string;
    lang: string;
    provider?: 'local' | 'algolia';
    tags?: string[];
}

export interface SearchConfig extends SearchData {
    depth: number;
    appId?: string;
    indexName?: string;
    searchKey?: string;
    querySettings?: AlgoliaQuerySettings;
    search?: SearchData & {
        showPageNavigation?: boolean;
        navigation?: {
            logo?: Partial<NavigationData['logo']>;
            header?: Partial<NavigationData['header']>;
        };
    };
}

export interface WorkerConfig {
    api?: string;
    base: string;
    mark: string;
    provider?: 'local' | 'algolia';

    appId?: string;
    indexName?: string;
    searchKey?: string;
    querySettings?: {
        [key: string]: unknown;
    };
}

export interface SearchResultItem {
    type: 'page';
    link: string;
    title: string;
    section?: string;
    description: string;
}

export interface WorkerApi {
    init?(): void | Promise<void>;
    suggest(
        query: string,
        count: number,
        group?: string,
    ): Promise<SearchSuggestPageItem[] | SearchResultItem[]>;
    search(
        query: string,
        count: number,
        page: number,
        tags?: string[],
        group?: string,
    ): Promise<{items: ISearchResult[]; total: number; tagCounts?: Record<string, number>}>;
}

export type InitMessage = {
    type: 'init';
} & WorkerConfig;

export type SuggestMessage = {
    type: 'suggest';
    group?: string;
    query: string;
    count?: number;
};

export type SearchMessage = {
    type: 'search';
    group?: string;
    query: string;
    page?: number;
    count?: number;
    tags?: string[];
};

export interface SearchProviderExtended {
    init(): void;
    suggest(query: string, group?: string): Promise<ISearchResult[]>;
    search(
        query: string,
        page?: number,
        count?: number,
        tags?: string[],
        group?: string,
    ): Promise<{items: ISearchResult[]; total: number; tagCounts?: Record<string, number>}>;
    link(query: string, page?: number, tags?: string[], group?: string): string | null;
}

export type Message = InitMessage | SuggestMessage | SearchMessage;

export type MessageType = Message['type'];

export type SearchResultData = Partial<ISearchResult> & {
    title?: string;
    url?: string;
    link?: string;
    description?: string;
    content?: string;
    text?: string;
    section?: string;
    hierarchy?: {
        lvl0?: string;
        lvl1?: string;
    };
};

export interface FormattedSearchResultItem {
    source?: string;
    tags?: string[];
    title: string;
    url: string;
    description: string;
    section: string;
}

export type FormattedSearchResultData = FormattedSearchResultItem[];
