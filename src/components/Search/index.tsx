import type {ReactElement} from 'react';
import type {SearchConfig, SearchData, WorkerApi, WorkerConfig} from './types';

import {createContext, useContext, useEffect, useMemo} from 'react';
import {Provider} from '@gravity-ui/uikit';
import {Lang, SUPPORTED_LANGS, configure} from '@diplodoc/components';

import {RouterProvider} from '../Router';
import {LangProvider} from '../../hooks/useLang';
import {getDirection, updateRootClassName, updateThemeClassName} from '../../utils';
import {useSettings} from '../App/useSettings';
import {useMobile} from '../App/useMobile';

import {Page} from './Page';
import {SearchLayout} from './SearchLayout';
import {prepareSearchPage} from './navigation';

export type {SearchConfig, WorkerConfig, WorkerApi};

export const SearchContext = createContext<SearchConfig | SearchData | null | undefined>(null);

SearchContext.displayName = 'SearchContext';

export const SearchProvider = SearchContext.Provider;

export interface SearchProps {
    data: SearchConfig;
    url: URL;
}

export function Search(props: SearchProps): ReactElement {
    const {data, url} = props;

    const {search: searchData, navigation} = useMemo(
        () => prepareSearchPage(data.search),
        [data.search],
    );
    const lang = (searchData?.lang as Lang) || Lang.En;
    const settings = useSettings();
    const mobileView = useMobile();
    const fixedLang = SUPPORTED_LANGS.includes(lang) ? lang : Lang.En;
    const direction = getDirection(fixedLang);

    configure({
        lang: fixedLang,
        localeCode: fixedLang,
    });

    const routerConfig = useMemo(() => ({pathname: url.pathname, depth: 3}), [url.pathname]);

    const {theme, wideFormat} = settings;

    useEffect(() => {
        updateRootClassName({mobileView, wideFormat});
        updateThemeClassName({theme});
    }, [theme, mobileView, wideFormat]);

    return (
        <Provider theme={theme} direction={direction}>
            <LangProvider value={fixedLang}>
                <RouterProvider value={routerConfig}>
                    <SearchProvider value={searchData}>
                        {navigation ? (
                            <SearchLayout
                                navigation={navigation}
                                controls={{
                                    mobileView,
                                    lang: fixedLang,
                                    langs: [fixedLang],
                                    theme,
                                    onChangeTheme: settings.onChangeTheme,
                                }}
                            />
                        ) : (
                            <Page />
                        )}
                    </SearchProvider>
                </RouterProvider>
            </LangProvider>
        </Provider>
    );
}

export function useSearch() {
    return useContext(SearchContext);
}
