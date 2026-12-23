import {useCallback, useEffect, useMemo, useState} from 'react';

import {readSearchParams, searchLink} from '@/client/entities/local-search/params';
import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import type {SearchOptions, SearchResults} from '@/client/entities/local-search/types';
import {useSearchComponents} from '@/client/shared/hooks/use-components';
import {useLocation, useNavigate} from '@/client/shared/libs/router';
import {getLocale} from '@/client/shared/locale';
import {useLang} from '@/client/shared/uikit';
import {SearchForm} from '@/client/widgets/search-form';

import styles from './search.module.css';

const itemsPerPage = 10;

export function LocalSearchPage({search}: {readonly search: SearchOptions}) {
    const [failed, setFailed] = useState(false);
    const onFailure = useCallback(() => setFailed(true), []);
    const components = useSearchComponents(onFailure);
    const {lang} = useLang();
    const {query} = readSearchParams(useLocation().search);

    return (
        <main className={styles.search} data-search-ready={components ? 'true' : undefined}>
            <h1>{getLocale(lang).messages.search.search_placeholder}</h1>
            {components ? (
                <Results search={search} components={components} />
            ) : (
                <>
                    <SearchForm href={search.link} defaultQuery={query} />
                    {failed && (
                        <p role="alert">
                            {lang === 'ru'
                                ? 'Не удалось загрузить поиск. Проверьте соединение и повторите запрос позже.'
                                : 'Search failed to load. Check your connection and try again later.'}
                        </p>
                    )}
                </>
            )}
        </main>
    );
}

interface ResultsProps {
    search: SearchOptions;
    components: NonNullable<ReturnType<typeof useSearchComponents>>;
}

function Results({search, components: {SearchPage, TagsFilter}}: Readonly<ResultsProps>) {
    const {lang} = useLang();
    const location = useLocation();
    const navigate = useNavigate();
    const {query, page, tags} = useMemo(() => readSearchParams(location.search), [location.search]);
    const provider = useMemo(() => new LocalSearchProvider(search), [search]);
    const [results, setResults] = useState<SearchResults | null>();
    const availableTags = [...new Set(search.tags?.filter((tag) => !tag.startsWith('_')))];
    const hasRequest = Boolean(query.trim() || tags.length);
    // The local index returns per-tag totals for an empty query.
    const loadCounts = availableTags.length > 0 && (search.provider ?? 'local') === 'local';

    useEffect(() => provider.init(), [provider]);

    useEffect(() => {
        let cancelled = false;
        setResults(undefined);
        if (hasRequest || loadCounts) {
            provider.search(query, page, itemsPerPage, tags).then(
                (data) => {
                    if (cancelled) return;

                    setResults(hasRequest ? data : {...data, items: [], total: 0});
                },
                () => {
                    if (!cancelled && hasRequest) setResults(null);
                },
            );
        }

        return () => {
            cancelled = true;
        };
    }, [provider, hasRequest, loadCounts, query, page, tags]);

    const update = (text: string, nextPage: number, nextTags: string[]) => {
        navigate({search: searchLink('', text, nextPage, nextTags)});
    };

    const filters =
        availableTags.length || tags.length ? (
            <TagsFilter
                tags={availableTags}
                selectedTags={tags}
                tagCounts={results?.tagCounts}
                onChange={(value) => update(query, 1, value)}
            />
        ) : null;

    const {messages, localeCode} = getLocale(lang);
    const total = results?.total ?? 0;
    // SearchPage only uses totalItems for pagination. Its filters slot precedes the result list.
    const showTotal = hasRequest && Boolean(results?.items?.length) && total > 0;

    return (
        <>
            {results === null && (
                <p role="alert">{lang === 'ru' ? 'Поиск недоступен' : 'Search unavailable'}</p>
            )}
            <SearchPage
                query={query}
                items={(results?.items ?? []).map(({title, link, description}) => ({
                    title,
                    url: link,
                    description,
                }))}
                page={page}
                totalItems={total}
                itemsPerPage={itemsPerPage}
                onPageChange={(value) => update(query, value, tags)}
                onSubmit={(value) => update(value, 1, tags)}
                loading={hasRequest && results === undefined}
                hasRequest={hasRequest}
                selectedTags={tags}
                onResetFilters={() => update(query, 1, [])}
                filters={
                    showTotal ? (
                        <>
                            {filters}
                            <h2 className={styles.resultsTitle}>
                                {messages.search['search_request-query']} (
                                {total.toLocaleString(localeCode)})
                            </h2>
                        </>
                    ) : (
                        filters
                    )
                }
            />
        </>
    );
}
