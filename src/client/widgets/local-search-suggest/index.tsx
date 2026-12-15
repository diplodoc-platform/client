import type {ISearchProvider} from '@diplodoc/components';

import {useMemo, useState} from 'react';

import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import type {SearchOptions as PublicationSearch} from '@/client/entities/local-search/types';
import {useComponents} from '@/client/shared/hooks/use-components';
import {useStandardFeatures} from '@/client/shared/standard-features';
import {SearchForm} from '@/client/widgets/search-form';

import styles from './suggest.module.css';

/** Host providers stay in the application closure, never in the transferred page model. */
export type SearchOptions =
    | PublicationSearch
    | {
          provider: 'custom';
          link: string;
          adapter: ISearchProvider;
      };

export function LocalSearchSuggest({search}: {readonly search: SearchOptions}) {
    const provider = useMemo(
        () => (search.provider === 'custom' ? search.adapter : new LocalSearchProvider(search)),
        [search],
    );
    const {features, analytics, components: shared} = useStandardFeatures();
    const standalone = useComponents(!features);
    const components = shared ?? standalone;

    const [query, setQuery] = useState<string>();
    const expert = features?.neuroExpert;
    const projectId = expert?.type === 'search' ? expert.projectId : undefined;

    if (!components) {
        return (
            <div className={styles.search}>
                <SearchForm href={search.link} />
            </div>
        );
    }

    const control = (
        <div className={styles.search}>
            <components.SearchSuggest
                provider={provider}
                hasClear
                startContent={projectId ? <components.AiIcon /> : undefined}
                focusFirstSearchResult={Boolean(projectId)}
                onAiAction={projectId ? setQuery : undefined}
            />
            {projectId && (
                <components.NeuroExpertModal
                    open={query !== undefined}
                    query={query ?? ''}
                    projectId={projectId}
                    onClose={() => setQuery(undefined)}
                />
            )}
        </div>
    );

    return analytics ? (
        <components.AnalyticsProvider value={analytics}>{control}</components.AnalyticsProvider>
    ) : (
        control
    );
}
