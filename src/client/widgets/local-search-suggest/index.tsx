import {useMemo} from 'react';

import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import type {LocalSearchOptions} from '@/client/entities/local-search/types';
import {useComponents} from '@/client/shared/hooks/use-components';
import {SearchForm} from '@/client/widgets/search-form';

import styles from './suggest.module.css';

export type {LocalSearchOptions} from '@/client/entities/local-search/types';

export function LocalSearchSuggest({search}: {readonly search: LocalSearchOptions}) {
    const provider = useMemo(() => new LocalSearchProvider(search), [search]);
    const components = useComponents();

    return (
        <div className={styles.search}>
            {components ? (
                <components.SearchSuggest provider={provider} hasClear />
            ) : (
                <SearchForm href={search.link} />
            )}
        </div>
    );
}
