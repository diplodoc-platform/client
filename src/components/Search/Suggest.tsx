import type {ISearchProvider, SearchSuggestApi} from '@diplodoc/components';

import {useCallback, useMemo, useRef, useState} from 'react';
import {
    AiIcon,
    NeuroExpertModal,
    SearchScopeFilter,
    SearchSuggest,
    useInterface,
} from '@diplodoc/components';
import {Icon} from '@gravity-ui/uikit';
import {Magnifier} from '@gravity-ui/icons';
import block from 'bem-cn-lite';

import {updateRootClassName} from '../../utils';
import {useNeuroExpert} from '../NeuroExpert';
import {useSearch} from '../index';

import {DefaultSearchProvider} from './provider';
import {useProvider} from './useProvider';
import './Suggest.scss';

const b = block('Suggest');

function SearchButton() {
    return <Icon data={Magnifier} className={b('end')} size={24} />;
}

export function Suggest() {
    const base = useProvider();
    const groups = useSearch()?.resources?.groups;
    const [group, setGroup] = useState('');
    // Reuse the worker when switching the scope. Each scope has its own suggestion cache.
    const provider = useMemo<ISearchProvider | null>(() => {
        if (!group || !(base instanceof DefaultSearchProvider)) {
            return base;
        }

        return {
            init: base.init,
            suggest: (query) => base.suggest(query, group),
            search: (query, page, count, tags) => base.search(query, page, count, tags, group),
            link: (query, page, tags) => base.link(query, page, tags, group),
        };
    }, [base, group]);
    const suggest = useRef<SearchSuggestApi>(null);
    const isSearchHidden = useInterface('search');

    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [modalQuery, setModalQuery] = useState<string>('');

    const neuroExpertProjectId = useNeuroExpert()?.projectId;

    const onAiAction = useMemo(
        () =>
            neuroExpertProjectId
                ? (query: string) => {
                      setModalQuery(query);
                      setModalOpen(true);
                  }
                : undefined,
        [neuroExpertProjectId],
    );

    const onModalClose = useCallback(() => {
        setModalOpen(false);
    }, []);

    const onFocus = useCallback(() => {
        updateRootClassName({focusSearch: true});
    }, []);

    const onBlur = useCallback(() => {
        updateRootClassName({focusSearch: false});
        setTimeout(() => {
            if (suggest.current) {
                suggest.current.close();
            }
        }, 100);
    }, []);

    if (!provider || isSearchHidden) {
        return null;
    }

    return (
        <>
            <SearchSuggest
                ref={suggest}
                provider={provider}
                popupHeader={
                    groups?.length ? (
                        <SearchScopeFilter groups={groups} value={group} onChange={setGroup} />
                    ) : undefined
                }
                onFocus={onFocus}
                onBlur={onBlur}
                endContent={<SearchButton />}
                className={b('input')}
                classNameContainer={`${b({scoped: Boolean(groups?.length)})} ${onAiAction ? b('with-ai') : ''}`}
                classNameClose={b('close')}
                closeButton={true}
                startContent={onAiAction ? <AiIcon /> : undefined}
                focusFirstSearchResult={Boolean(onAiAction)}
                onAiAction={onAiAction}
            />
            {neuroExpertProjectId && (
                <NeuroExpertModal
                    open={modalOpen}
                    query={modalQuery}
                    projectId={neuroExpertProjectId}
                    onClose={onModalClose}
                />
            )}
        </>
    );
}
