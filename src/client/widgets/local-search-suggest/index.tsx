import type {ISearchProvider, SearchProject, SearchSuggestProps} from '@diplodoc/components';

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {
    localSearchGroups,
    resolveSearchGroup,
    withSearchGroup,
} from '@/client/entities/local-search/groups';
import {readSearchParams} from '@/client/entities/local-search/params';
import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import type {SearchOptions as PublicationSearch} from '@/client/entities/local-search/types';
import {useComponents} from '@/client/shared/hooks/use-components';
import {useLocation} from '@/client/shared/libs/router';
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

interface GroupedSuggestProps extends SearchSuggestProps {
    components: NonNullable<ReturnType<typeof useComponents>>;
    groups: SearchProject[];
}

function GroupedSuggest({
    components,
    groups,
    provider: base,
    ...props
}: Readonly<GroupedSuggestProps>) {
    const location = useLocation();
    const [selection, setSelection] = useState(() => readSearchParams(location.search).group);
    const group = resolveSearchGroup(selection, groups);
    const provider = useMemo(() => withSearchGroup(base, group), [base, group]);

    // The popup selection is local to this article until the reader opens all results.
    useEffect(() => setSelection(readSearchParams(location.search).group), [location]);
    // SearchSuggest switches cache identities. Only the owner releases the shared worker.
    useEffect(() => base.init(), [base]);

    return (
        <components.SearchSuggest
            {...props}
            provider={provider}
            classNameContainer={styles.grouped}
            closeButton
            popupHeader={
                <components.SearchProjectFilter
                    groups={groups}
                    value={group}
                    onChange={setSelection}
                />
            }
        />
    );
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

    if (!components || composing || typeof window === 'undefined') {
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

    const groups = localSearchGroups(search);
    const props: SearchSuggestProps = {
        provider,
        hasClear: true,
        startContent: projectId ? <components.AiIcon /> : undefined,
        focusFirstSearchResult: Boolean(projectId),
        onAiAction: projectId ? setQuery : undefined,
    };
    const control = (
        <div ref={restore} className={styles.search}>
            {groups?.length ? (
                <GroupedSuggest {...props} groups={groups} components={components} />
            ) : (
                <components.SearchSuggest {...props} />
            )}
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
