import type {PageContent} from '@gravity-ui/page-constructor';
import type {NavigationData} from '../ConstructorPage/navigationTypes';
import type {Props as HeaderControlsProps} from '../HeaderControls';
import type {SearchConfig} from '../Search';
import type {RouterConfig} from '../Router';
import type {ReactElement} from 'react';
import type {
    DocContentPageData as DocContentPageDataBase,
    DocLeadingPageData,
    DocPageData,
    RenderBodyHook,
    ViewerInterface,
} from '@diplodoc/components';
import type {AnalyticsConfig, UserAnalyticsConfig} from '../../types';

import React, {useEffect, useMemo} from 'react';
import {ThemeProvider} from '@gravity-ui/uikit';
import {
    BackToTop,
    ConsentPopup,
    Gallery,
    InterfaceProvider,
    Lang,
    RenderBodyHooksContext,
    SUPPORTED_LANGS,
    Widgets,
    configure,
} from '@diplodoc/components';
import '@diplodoc/transform/dist/js/yfm';

import {SearchProvider} from '../Search';
import {RouterProvider} from '../Router';
import {NeuroExpertProvider} from '../NeuroExpert';
import {
    getDirection,
    getLandingPage,
    scrollToHash,
    updateRootClassName,
    updateThemeClassName,
} from '../../utils';
import {LangProvider} from '../../hooks/useLang';
import {useFeedback} from '../../hooks/useFeedback';
import {useEmbed} from '../../hooks/useEmbed';
import '../../interceptors/leading-page-links';

import {withAnalyticsProvider} from './withAnalyticsProvider';
import {HeaderControlsProvider} from './CustomControls';
import {Page} from './Page';
import {Runtime} from './Runtime';
import {useLangs} from './useLangs';
import {useSettings} from './useSettings';
import {useMobile} from './useMobile';
import {useAvailableLangs} from './useAvailableLangs';
import {withMdxInit} from './withMdxInit';
import './App.scss';

export type DocAnalytics = UserAnalyticsConfig;

export type FeedbackConfig = {
    url?: string;
};

export interface AppProps {
    lang: `${Lang}` | Lang;
    langs: (`${Lang}` | Lang)[];
    router: RouterConfig;
    search?: SearchConfig;
    analytics?: AnalyticsConfig;
    feedback?: FeedbackConfig;
    viewerInterface?: ViewerInterface;
    neuroExpert?: {
        projectId?: string;
    };
    data: PageData;
}

export type WithNavigation = {
    navigation?: NavigationData;
};

export type DocContentPageData = DocContentPageDataBase<PageContent>;

export type PageData = DocPageData | DocLeadingPageData | DocContentPageData;

export type DocInnerProps<Data extends PageData = PageData> = {
    data: Data;
    analytics?: DocAnalytics;
} & Omit<AppProps, 'analytics'>;

export type {DocLeadingPageData, DocPageData};

function AppBase(props: AppProps): ReactElement {
    const {data, router, lang, langs, search, analytics, feedback, viewerInterface, neuroExpert} =
        props;
    const settings = useSettings();
    const isEmbed = useEmbed();
    const langData = useLangs(props);
    const mobileView = useMobile();
    const availableLangs = useAvailableLangs(data, langs) as (`${Lang}` | Lang)[];
    const fixedLang = SUPPORTED_LANGS.includes(lang) ? lang : Lang.En;

    configure({
        lang: fixedLang,
        localeCode: fixedLang,
    });

    const renderHooks = useMemo(() => {
        const hooks: RenderBodyHook[] = [];
        const getMdxInitProps = global && 'getMdxInitProps' in global && global.getMdxInitProps;
        if (typeof getMdxInitProps === 'function') {
            hooks.push(withMdxInit(getMdxInitProps({dependencies: {react: React}})));
        }
        return hooks;
    }, []);

    const {theme, textSize, wideFormat, fullScreen, showMiniToc} = settings;

    const onSendFeedback = useFeedback({
        feedbackUrl: feedback?.url,
        router,
        viewerInterface,
    });

    const page = useMemo(
        () => ({
            router,
            theme,
            textSize,
            wideFormat,
            fullScreen: isEmbed || fullScreen,
            showMiniToc: isEmbed ? false : showMiniToc,
            isMobile: mobileView,
        }),
        [router, theme, textSize, wideFormat, fullScreen, showMiniToc, mobileView, isEmbed],
    );
    const controls: HeaderControlsProps = useMemo(
        () => ({
            ...settings,
            ...langData,
            mobileView,
            availableLangs,
            onSendFeedback,
        }),
        [langData, settings, mobileView, availableLangs, onSendFeedback],
    );
    const direction = getDirection(lang);
    const landingPage = getLandingPage(data);

    useEffect(() => {
        updateRootClassName({mobileView, wideFormat, fullScreen, landingPage});
        updateThemeClassName({theme});
        scrollToHash();

        // Apply wide mode after render for static builds
        if (typeof window !== 'undefined' && window.patchAfterRender) {
            window.patchAfterRender();
        }
    }, [theme, mobileView, wideFormat, fullScreen, landingPage, lang]);

    useEffect(() => {
        globalThis.addEventListener('hashchange', scrollToHash);

        return () => globalThis.removeEventListener('hashchange', scrollToHash);
    }, []);

    return (
        <div className="App">
            <ThemeProvider theme={theme} direction={direction}>
                <LangProvider value={lang}>
                    <RouterProvider value={router}>
                        <SearchProvider value={search}>
                            <NeuroExpertProvider value={neuroExpert}>
                                <InterfaceProvider interface={viewerInterface || {}}>
                                    <RenderBodyHooksContext.Provider value={renderHooks}>
                                        <HeaderControlsProvider value={controls}>
                                            <Page data={data} props={page} controls={controls} />
                                        </HeaderControlsProvider>
                                    </RenderBodyHooksContext.Provider>
                                    {analytics?.gtm && (
                                        <ConsentPopup
                                            router={router}
                                            gtmId={analytics.gtm.id}
                                            consentMode={analytics.gtm.mode}
                                        />
                                    )}
                                    <BackToTop isMobile={mobileView} />
                                    <Widgets />
                                    <Runtime />
                                    <Gallery />
                                </InterfaceProvider>
                            </NeuroExpertProvider>
                        </SearchProvider>
                    </RouterProvider>
                </LangProvider>
            </ThemeProvider>
        </div>
    );
}

export const App = withAnalyticsProvider(AppBase);
