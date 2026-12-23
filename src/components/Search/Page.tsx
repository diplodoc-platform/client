import type {FormattedSearchResultData, SearchProviderExtended, SearchResultData} from './types';

import {type FC, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
    SearchPage,
    SearchResultCard,
    SearchScopeFilter,
    SearchTagsSelect,
    TagsFilter,
} from '@diplodoc/components';
import block from 'bem-cn-lite';

import {useSearch} from '../index';
import {useRouter} from '../Router';

import {useProvider} from './useProvider';
import {buildSearchUrl, parseSearchParams} from './searchParams';
import './Page.scss';

const b = block('Search');

function setUrlParams(query: string, page: number, tags: string[], group: string) {
    const url = buildSearchUrl(window.location.pathname, query, page, tags, group);

    window.history.pushState({}, '', url);
}

function formatResults(searchResults: SearchResultData[]): FormattedSearchResultData {
    if (!Array.isArray(searchResults)) {
        return [];
    }

    return searchResults.map((result) => ({
        title: result?.title || result?.hierarchy?.lvl0 || result?.hierarchy?.lvl1 || '',
        url: result?.url || result?.link || '#',
        description: result?.description || result?.content || result?.text || '',
        source: result?.source,
        tags: result?.tags,
        section: result?.section || result?.hierarchy?.lvl1 || '',
    }));
}

const ITEMS_PER_PAGE = 10;

export const Page: FC = () => {
    const provider = useProvider();
    const router = useRouter();
    const search = useSearch();

    const groups = search?.resources?.groups;
    const [group, setGroup] = useState('');
    const [query, setQuery] = useState<string>('');
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [page, setPage] = useState<number>(1);
    const [results, setResults] = useState<FormattedSearchResultData>([]);
    const [total, setTotal] = useState<number>(0);
    const [tagCounts, setTagCounts] = useState<Record<string, number>>();
    const [loading, setLoading] = useState<boolean>(false);

    const providerRef = useRef<SearchProviderExtended | null>(null);

    useEffect(() => {
        providerRef.current = provider as SearchProviderExtended;
        provider?.init?.();
    }, [provider]);

    useEffect(() => {
        const readLocation = () => {
            const params = parseSearchParams(window.location.search);
            setQuery(params.query);
            setPage(params.page);
            setSelectedTags(params.tags);
            setGroup(groups?.some(({value}) => value === params.group) ? params.group : '');
        };

        readLocation();
        window.addEventListener('popstate', readLocation);
        return () => window.removeEventListener('popstate', readLocation);
    }, [router, groups]);

    useEffect(() => {
        let cancelled = false;

        if (providerRef.current) {
            setLoading(true);
            setTagCounts(undefined);

            providerRef.current
                .search(query, page, ITEMS_PER_PAGE, selectedTags, group)
                .then((searchResults) => {
                    if (cancelled) {
                        return;
                    }

                    const {items, total, tagCounts} = searchResults;
                    const formatted = formatResults(items ?? []);

                    setResults(formatted);
                    setTotal(total);
                    setTagCounts(tagCounts);
                })
                .catch(() => {
                    if (cancelled) {
                        return;
                    }

                    setResults([]);
                    setTotal(0);
                })
                .finally(() => {
                    if (!cancelled) {
                        setLoading(false);
                    }
                });
        } else {
            setResults([]);
            setTotal(0);
            setLoading(false);
        }

        return () => {
            cancelled = true;
        };
    }, [query, page, provider, selectedTags, group]);

    const handlePageChange = useCallback(
        (newPage: number) => {
            setUrlParams(query, newPage, selectedTags, group);
            setPage(newPage);
        },
        [query, selectedTags, group],
    );

    const handleQueryChange = useCallback(
        (newQuery: string) => {
            setUrlParams(newQuery, 1, selectedTags, group);
            setQuery(newQuery);
            setPage(1);
        },
        [selectedTags, group],
    );

    const handleTagsChange = useCallback(
        (tags: string[]) => {
            setUrlParams(query, 1, tags, group);
            setSelectedTags(tags);
            setPage(1);
        },
        [query, group],
    );

    const handleGroupChange = (next: string) => {
        setUrlParams(query, 1, selectedTags, next);
        setPage(1);
        setGroup(next);
    };

    const availableTags = useMemo(
        () => [...new Set((search?.tags || []).filter((tag) => !tag.startsWith('_')))],
        [search?.tags],
    );
    const hasRequest = Boolean(query.trim() || group || selectedTags.length);

    const tagsFilter = groups?.length ? (
        <SearchTagsSelect
            tags={availableTags}
            selected={selectedTags}
            counts={tagCounts}
            onChange={handleTagsChange}
        />
    ) : (
        <TagsFilter
            tags={availableTags}
            selectedTags={selectedTags}
            tagCounts={tagCounts}
            onChange={handleTagsChange}
        />
    );
    const filters = availableTags.length || selectedTags.length ? tagsFilter : null;
    const tagLink = (tag: string) => buildSearchUrl(window.location.pathname, '', 1, [tag], group);

    return (
        <div className={b({scoped: Boolean(groups?.length)})}>
            <SearchPage
                query={query}
                items={results}
                renderItem={
                    groups?.length
                        ? (item) => <SearchResultCard item={item} tagLink={tagLink} />
                        : undefined
                }
                page={page}
                totalItems={total}
                onPageChange={handlePageChange}
                onSubmit={handleQueryChange}
                loading={loading}
                hasRequest={hasRequest}
                selectedTags={selectedTags}
                onResetFilters={() => handleTagsChange([])}
                filters={
                    groups?.length ? (
                        <div className="dc-search-scopes">
                            <SearchScopeFilter
                                groups={groups}
                                value={group}
                                onChange={handleGroupChange}
                            />
                            {filters}
                        </div>
                    ) : (
                        filters
                    )
                }
            />
        </div>
    );
};
