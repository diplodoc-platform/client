import type {ISearchProvider} from '@diplodoc/components';

import {useCallback, useMemo, useRef, useState} from 'react';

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

function useSearchUpgrade() {
    const source = useRef<HTMLInputElement | null>(null);
    const focused = useRef(false);

    // Read focus on detach, before React removes the native form. The DOM also
    // contains text entered before hydration, when no change handler was active.
    const remember = useCallback((input: HTMLInputElement | null) => {
        if (input) {
            source.current = input;
        } else if (source.current) {
            focused.current = source.current === source.current.ownerDocument.activeElement;
        }
    }, []);

    const restore = useCallback((container: HTMLDivElement | null) => {
        const previous = source.current;
        if (!container || !previous) return;
        source.current = null;

        const input = container.querySelector<HTMLInputElement>('input[role="combobox"]');
        if (!input) return;

        if (focused.current) input.focus({preventScroll: true});

        // SearchSuggest controls its own value and has no initial query prop.
        // Deliver the edit through its input handler to start suggestions too.
        if (previous.value) {
            input.setRangeText(previous.value, 0, input.value.length, 'end');
            input.dispatchEvent(new Event('input', {bubbles: true}));
        }

        if (focused.current && previous.value) {
            // The controlled input applies the edit after this commit.
            queueMicrotask(() => {
                if (input === input.ownerDocument.activeElement && input.value === previous.value) {
                    input.setSelectionRange(
                        previous.selectionStart,
                        previous.selectionEnd,
                        previous.selectionDirection ?? undefined,
                    );
                }
            });
        }
    }, []);

    return {remember, restore};
}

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

    const {remember, restore} = useSearchUpgrade();
    const [composing, setComposing] = useState(false);

    if (!components || composing) {
        return (
            <div
                className={styles.search}
                onCompositionStart={() => setComposing(true)}
                onCompositionEnd={() => setComposing(false)}
            >
                <SearchForm href={search.link} inputRef={remember} />
            </div>
        );
    }

    const control = (
        <div ref={restore} className={styles.search}>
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
