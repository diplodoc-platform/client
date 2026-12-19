import {type ComponentType, type ReactNode, useContext, useState} from 'react';
import {useTheme} from '@gravity-ui/uikit';

import {loadArticleGallery} from '@/client/entities/article/lib/gallery-runtime';
import {ArticleRoute, type ArticleRouteProps} from '@/client/pages/article';
import {ReadingSettings} from '@/client/pages/article/ui/reading-settings';
import {type DocumentMenu, DocumentMenuContext} from '@/client/shared/document-menu';
import {StructuredPageContent} from '@/client/pages/article/ui/structured-page-content';
import {useComponents} from '@/client/shared/hooks/use-components';
import {
    ArticleSettingsContext,
    HeaderSettingsContext,
    useReadingLayout,
    useReadingMode,
} from '@/client/shared/reading-layout';
import {LocalSearchSuggest, type SearchOptions} from '@/client/widgets/local-search-suggest';
import {SiteFooter, SiteNavigation} from '@/client/widgets/site-navigation';
import {type StandardNavigation, hasHeaderControls} from '@/client/widgets/site-navigation/model';
import {SearchForm} from '@/client/widgets/search-form';
import type {StandardFeatures} from '@/client/widgets/standard-features';
import {StandardFeaturesProvider} from '@/client/widgets/standard-features/provider';

import {App} from './app';

export type StandardArticleRouteProps<Request> = Omit<
    ArticleRouteProps<Request>,
    'loadGallery' | 'structuredPageContent' | 'stageLabel'
>;

function StageLabel({stage}: {readonly stage: string}) {
    const components = useComponents();

    const label = stage === 'tech-preview' ? 'preview' : stage;
    if (!components || (label !== 'preview' && label !== 'new')) return null;

    return <components.StageLabel stage={label} />;
}

/** The standard article can also run inside a host's own layout. */
export function StandardArticleRoute<Request>(props: Readonly<StandardArticleRouteProps<Request>>) {
    return (
        <ArticleRoute
            {...props}
            loadGallery={loadArticleGallery}
            stageLabel={StageLabel}
            structuredPageContent={StructuredPageContent}
        />
    );
}

export interface StandardPageProps<Request> extends StandardArticleRouteProps<Request> {
    /** A GET endpoint that accepts the search term in the query parameter. */
    searchHref?: string;
    /** The GET parameter understood by the host search endpoint. Defaults to query. */
    searchQueryName?: string;
    /** Compact prompt for a host search form. The accessible name is unchanged. */
    searchPlaceholder?: string;
    /** Enhance the searchHref form in place, keeping native GET available during SSR. */
    renderSearchControl?: (control: ReactNode) => ReactNode;
    /** Move the document tree into the compact site menu, keeping the article outline inline. */
    combineMobileMenus?: boolean;
    search?: SearchOptions;
    /** Initializes content extensions shipped by this host after hydration. */
    contentRuntime?: ComponentType<{theme: string}>;
    /** Public navigation data, separate from the individual article's table of contents. */
    navigation?: StandardNavigation;
    /** Host controls beside the reader settings, outside the collapsible site menu. */
    headerControls?: ReactNode;
    /** Actions for the current documentation project, next to its logo. */
    projectActions?: ReactNode;
    /** Initial reading width when the host does not supply a settings provider. */
    initialWide?: boolean;
    /** Use the standard side toolbar for reading preferences and optional article actions. */
    readerToolbar?: {readonly actions?: ReactNode};
    /** Place the host's document actions beside the article or inside the header. */
    readerActionsPosition?: 'header' | 'aside';
    /** Place inline reading settings in a host menu instead of the header. */
    renderReadingSettings?: (settings: ReactNode) => ReactNode;
    /** Supply controls which share the document's reading mode. */
    renderReaderActions?: (mode: ReadingModeProps) => ReactNode;
    /** Language selection follows the reading controls into the compact menu. */
    languageControl?: ReactNode;
    features?: StandardFeatures;
}

interface ReadingModeProps {
    fullScreen: boolean;
    onChangeFullScreen: (value: boolean) => void;
}

function ReadingMode({
    fullScreen,
    onChangeFullScreen,
    settings,
    actions,
}: ReadingModeProps & {settings?: ReactNode; actions?: ReactNode}) {
    const components = useComponents();
    const hasTools = Boolean(settings || actions);
    if (!components && !hasTools) return null;

    return (
        <div
            className="dc-reader-tools"
            data-reading-mode={fullScreen}
            data-article-tools={hasTools || undefined}
        >
            <div className="dc-controls">
                {components && (
                    <components.ControlsLayout
                        controlSize={components.ControlSizes.M}
                        isVerticalView
                    >
                        <components.FullScreenControl
                            value={fullScreen}
                            onChange={onChangeFullScreen}
                        />
                    </components.ControlsLayout>
                )}
                {settings}
                {actions}
            </div>
        </div>
    );
}

function readingControls({
    mode,
    toolbar,
    headerSettings,
    settings,
    showButton,
    showHeader,
}: {
    mode: ReadingModeProps;
    toolbar: StandardPageProps<unknown>['readerToolbar'];
    headerSettings: boolean;
    settings: ReactNode;
    showButton: boolean;
    showHeader: boolean;
}) {
    const showTools = showButton && Boolean(toolbar || showHeader);
    const sideSettings = showTools && toolbar && !headerSettings;

    return {
        Settings: headerSettings || sideSettings ? HeaderSettingsContext : ArticleSettingsContext,
        tools: showTools && (
            <ReadingMode {...mode} settings={sideSettings && settings} actions={toolbar?.actions} />
        ),
    };
}

function readerActions(
    controls: ReactNode,
    render: StandardPageProps<unknown>['renderReaderActions'],
    position: StandardPageProps<unknown>['readerActionsPosition'],
    mode: ReadingModeProps,
    showLayout: boolean,
) {
    const actions = showLayout && render?.(mode);
    if (!actions) return {header: controls, showReaderButton: true};

    if (position === 'aside') {
        return {
            header: controls,
            toolbar: (
                <div className="dc-reader-tools" data-reading-mode={mode.fullScreen}>
                    {actions}
                </div>
            ),
        };
    }

    // Reading mode hides the header. Keep an exit button in the document.
    return {
        header: (
            <>
                {controls}
                {actions}
            </>
        ),
        showReaderButton: mode.fullScreen,
    };
}

function renderSearch(
    search?: SearchOptions,
    href?: string,
    queryName?: string,
    placeholder?: string,
    enhance?: (control: ReactNode) => ReactNode,
) {
    if (search) return <LocalSearchSuggest search={search} />;
    if (!href) return null;

    const form = <SearchForm href={href} queryName={queryName} placeholder={placeholder} />;
    return enhance ? enhance(form) : form;
}

function hasHeader(navigation?: StandardNavigation, controls?: ReactNode, language?: ReactNode) {
    return Boolean(navigation?.header || navigation?.logo || controls || language);
}

function renderHeaderControls(
    header: ReactNode,
    settings: ReactNode,
    renderSettings?: (settings: ReactNode) => ReactNode,
) {
    if (!settings) return header;

    return (
        <>
            {header}
            {renderSettings ? renderSettings(settings) : settings}
        </>
    );
}

function usePageSettings(initialWide = false) {
    const headerSettings = useContext(HeaderSettingsContext);
    const localSettings = useReadingLayout(initialWide);
    const layout = headerSettings ?? localSettings;
    const {staticPage, ...mode} = useReadingMode(layout);

    return {layout, mode, staticPage, headerSettings};
}

export function StandardPage<Request>({
    contentRuntime: ContentRuntime,
    searchHref,
    searchQueryName,
    searchPlaceholder,
    renderSearchControl,
    renderReadingSettings,
    combineMobileMenus,
    search,
    navigation,
    headerControls,
    projectActions,
    readerActionsPosition,
    readerToolbar,
    initialWide,
    renderReaderActions,
    languageControl,
    features,
    ...route
}: Readonly<StandardPageProps<Request>>) {
    const theme = useTheme();
    const [menu, setMenu] = useState<DocumentMenu | null>(null);
    const {layout, mode, staticPage, headerSettings} = usePageSettings(initialWide);
    const controls = navigation && hasHeaderControls(navigation);
    const inlineSettings =
        !controls && [headerControls, languageControl, renderReadingSettings].some(Boolean);
    const [settings, change] = layout;
    const showLayout = route.showLayoutSettings ?? true;
    const searchControl = renderSearch(
        search,
        searchHref,
        searchQueryName,
        searchPlaceholder,
        renderSearchControl,
    );
    const {header, toolbar, showReaderButton} = readerActions(
        headerControls,
        renderReaderActions,
        readerActionsPosition,
        mode,
        showLayout,
    );
    const showHeader = inlineSettings || hasHeader(navigation, header, languageControl);
    const readingSettings = (
        <ReadingSettings
            compact
            value={settings}
            onChange={change}
            hasHeadings
            showLayoutSettings={showLayout}
        />
    );

    const {tools, Settings} = readingControls({
        mode,
        toolbar: readerToolbar,
        headerSettings: Boolean(controls || inlineSettings || headerSettings),
        settings: readingSettings,
        showButton: Boolean(showLayout && showReaderButton),
        showHeader: showHeader || staticPage,
    });

    const content = (
        <StandardFeaturesProvider features={features} mobileMenu={Boolean(menu)}>
            <App className={navigation && 'App'}>
                {showHeader ? (
                    <SiteNavigation
                        navigation={navigation ?? {}}
                        projectActions={projectActions}
                        registerMenu={combineMobileMenus ? setMenu : undefined}
                        headerControls={renderHeaderControls(
                            header,
                            inlineSettings && readingSettings,
                            renderReadingSettings,
                        )}
                        languageControl={languageControl}
                        search={searchControl}
                        showLayout={showLayout}
                    />
                ) : (
                    searchControl
                )}
                {toolbar}
                {tools}
                <DocumentMenuContext.Provider value={menu}>
                    <StandardArticleRoute {...route} />
                </DocumentMenuContext.Provider>
                {navigation?.footer && <SiteFooter footer={navigation.footer} />}
                {ContentRuntime && <ContentRuntime theme={theme} />}
            </App>
        </StandardFeaturesProvider>
    );

    if (headerSettings) return content;

    return <Settings.Provider value={layout}>{content}</Settings.Provider>;
}
