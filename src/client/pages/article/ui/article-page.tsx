import {type ComponentType, type ReactNode, createContext, useContext} from 'react';
import {Breadcrumbs, Link} from '@gravity-ui/uikit';

import {
    Article,
    ArticleContent,
    type ArticleContentProps,
    type ArticleGalleryLoader,
    type ArticleLinkHandler,
    ArticleTags,
} from '@/client/entities/article';
import {DocumentMenuContext} from '@/client/shared/document-menu';
import {HeaderSettingsContext, useReadingLayout} from '@/client/shared/reading-layout';
import {useStandardFeatures} from '@/client/shared/standard-features';
import {useLang} from '@/client/shared/uikit';
import {DocumentPage} from '@/client/widgets/document-page';
import {MiniToc} from '@/client/widgets/mini-toc';
import {
    StandardFeedback,
    StandardPdfControl,
    StandardTocHeader,
} from '@/client/widgets/standard-features';
import {Toc, type TocItem} from '@/client/widgets/toc';

import type {StructuredPageContentProps} from '../model/structured-page';
import type {ArticlePageData} from '../model/types';
import {AdjacentArticles} from './adjacent-articles';
import {ReadingSettings} from './reading-settings';

export interface ArticlePageProps extends ArticlePageData {
    structuredPageContent?: ComponentType<StructuredPageContentProps>;
    stageLabel?: ComponentType<{stage: string}>;
    /** Content above the document breadcrumbs and title. */
    beforeArticle?: ReactNode;
    /** Return a host search URL for a public tag. A missing URL leaves the label as text. */
    getTagLink?: (tag: string) => string | undefined;
    articleByline?: ArticleContentProps['articleByline'];
    /** Replaces the standard article feedback. Pass null to hide it. */
    feedback?: ReactNode;
    /** Optional action attached to the prepared title alongside mobile sharing. */
    headingAction?: ReactNode;
    pathname?: string;
    hash?: string;
    loadGallery?: ArticleGalleryLoader;
    mermaidLightTheme?: ArticleContentProps['mermaidLightTheme'];
    navigationKey?: string;
    activeHeadingId?: string;
    tocLabel?: string;
    miniTocLabel?: string;
    showLayoutSettings?: boolean;
    onNavigate?: ArticleLinkHandler;
    onContentMount?: ArticleContentProps['onContentMount'];
}

function renderStructuredContent({
    article,
    structuredPage,
    structuredPageContent: StructuredPageContent,
    pathname = article.id,
    loadGallery,
    onNavigate,
}: ArticlePageProps) {
    if (!structuredPage) return null;
    if (!StructuredPageContent) {
        throw new Error(
            'Structured pages require the renderer from @diplodoc/client/structured-page',
        );
    }

    return (
        <StructuredPageContent
            page={structuredPage}
            articleId={article.id}
            pathname={pathname}
            loadGallery={article.galleryEnabled === false ? undefined : loadGallery}
            onLinkClick={onNavigate}
        />
    );
}

function mobileNavigation(
    {navigation, navigationKey, article, activeHeadingId}: ArticlePageProps,
    label: string,
    outlineLabel: string,
    showOutline: boolean,
) {
    if (!navigation.items.length) return undefined;

    const section =
        showOutline && article.headings.length > 1
            ? (article.headings.find(({id}) => id === activeHeadingId) ?? article.headings[0])?.text
            : undefined;

    return {label, pageKey: navigationKey ?? article.id, section, outlineLabel};
}

function useHeadingAction(
    article: ArticlePageProps['article'],
    mobile: ReturnType<typeof mobileNavigation>,
    action?: ReactNode,
) {
    const menu = useContext(DocumentMenuContext);
    const enabled = Boolean(menu && !mobile?.section && article.headingHtml);
    const {components: controls} = useStandardFeatures();

    if (!enabled || !controls) return action;

    return (
        <>
            {action}
            <controls.ShareButton className="dc-doc-page__share-button" title={article.title} />
        </>
    );
}

export const ArticleTocContext = createContext<readonly TocItem[] | undefined>(undefined);

function useArticleToc({navigation, beforeArticle}: ArticlePageProps, lang: string) {
    const {items, overviewHref} = navigation;
    const completeToc = useContext(ArticleTocContext);

    if (overviewHref && !completeToc) {
        return {
            items,
            overviewHref,
            beforeArticle: (
                <>
                    {beforeArticle}
                    <Link href={overviewHref}>
                        {lang === 'ru' ? 'Полное оглавление' : 'Full table of contents'}
                    </Link>
                </>
            ),
        };
    }

    return {items: overviewHref && completeToc ? completeToc : items, beforeArticle};
}

export function ArticlePage(props: ArticlePageProps) {
    const {
        article,
        navigation,
        feedback = <StandardFeedback />,
        structuredPage,
        stageLabel: StageLabel,
        hash,
        loadGallery,
        navigationKey,
        activeHeadingId,
        tocLabel = 'Documentation',
        miniTocLabel = 'Article navigation',
        showLayoutSettings = true,
        onNavigate,
    } = props;

    const {lang} = useLang();
    const {items, overviewHref, beforeArticle} = useArticleToc(props, lang);
    const headerSettings = useContext(HeaderSettingsContext);
    const localSettings = useReadingLayout(false);
    const [settings, setSettings] = headerSettings ?? localSettings;

    const mobile = mobileNavigation(props, tocLabel, miniTocLabel, settings.showMiniToc);
    const headingAction = useHeadingAction(article, mobile, props.headingAction);
    const structuredContent = renderStructuredContent(props);
    const contentOwnsMain = structuredPage?.kind === 'constructor';

    // Page Constructor owns the full-width layout and its main landmark.
    if (contentOwnsMain && structuredPage.fullScreen) {
        return structuredContent;
    }

    return (
        <DocumentPage
            contentId="article-content"
            contentOwnsMain={contentOwnsMain}
            wide={settings.wide}
            mobileNavigation={mobile}
            beforeArticle={
                <>
                    {beforeArticle}
                    {navigation.breadcrumbs && navigation.breadcrumbs.length > 0 && (
                        <nav
                            className="dc-doc-page__breadcrumbs"
                            aria-label={lang === 'ru' ? 'Хлебные крошки' : 'Breadcrumbs'}
                        >
                            <Breadcrumbs>
                                {navigation.breadcrumbs.map(({name, url}, index) => (
                                    <Breadcrumbs.Item
                                        key={`${index}:${name}`}
                                        href={url}
                                        disabled={!url}
                                        onClick={(event) => {
                                            if (url) {
                                                onNavigate?.(url, event, event.currentTarget);
                                            }
                                        }}
                                    >
                                        {name}
                                    </Breadcrumbs.Item>
                                ))}
                            </Breadcrumbs>
                        </nav>
                    )}
                    {!headerSettings && (
                        <ReadingSettings
                            value={settings}
                            onChange={setSettings}
                            hasHeadings={article.headings.length > 0}
                            showLayoutSettings={showLayoutSettings}
                        />
                    )}
                    <StandardPdfControl position="header" />
                    {article.markdownHref && (
                        <Link href={article.markdownHref} target="_blank" rel="noopener noreferrer">
                            {lang === 'ru' ? 'Открыть как Markdown' : 'Open as Markdown'}
                        </Link>
                    )}
                </>
            }
            navigation={
                <>
                    <StandardTocHeader />
                    <Toc
                        key={overviewHref}
                        items={items}
                        activeItemId={navigation.activeItemId}
                        ariaLabel={tocLabel}
                        onItemClick={(item, event) => {
                            if (item.href) {
                                onNavigate?.(item.href, event, event.currentTarget);
                            }
                        }}
                    />
                    <div className="dc-doc-page__toc-footer">
                        <StandardPdfControl position="toc" />
                    </div>
                </>
            }
            afterArticle={
                <AdjacentArticles
                    items={navigation.items}
                    activeItemId={navigation.activeItemId}
                    onNavigate={onNavigate}
                />
            }
            aside={
                settings.showMiniToc &&
                article.headings.length > 0 && (
                    <MiniToc
                        items={article.headings}
                        activeItemId={activeHeadingId}
                        ariaLabel={miniTocLabel}
                        onItemClick={(item, event) =>
                            onNavigate?.(item.href, event, event.currentTarget)
                        }
                    />
                )
            }
        >
            <Article
                contentOwnsMain={contentOwnsMain}
                aria-label={article.title}
                className={`dc-doc-page__content text-size_${settings.textSize}`}
            >
                {article.stage && StageLabel && (
                    <span className="dc-doc-page__stage">
                        <StageLabel stage={article.stage} />
                    </span>
                )}
                {structuredContent ?? (
                    <ArticleContent
                        html={article.html}
                        headingHtml={article.headingHtml}
                        headingAction={headingAction}
                        articleByline={props.articleByline}
                        updatedAt={article.updatedAt}
                        textSize={settings.textSize}
                        galleryEnabled={article.galleryEnabled}
                        loadGallery={loadGallery}
                        mermaidLightTheme={props.mermaidLightTheme}
                        articleId={article.id}
                        hash={hash}
                        navigationKey={navigationKey}
                        onLinkClick={onNavigate}
                        onContentMount={props.onContentMount}
                    />
                )}
                <ArticleTags tags={article.metadata.tags} getTagLink={props.getTagLink} />
                {feedback}
            </Article>
        </DocumentPage>
    );
}
