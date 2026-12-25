import {type ComponentType, type ReactNode, createContext, useContext, useEffect} from 'react';
import {Breadcrumbs, Link} from '@gravity-ui/uikit';

import {
    Article,
    ArticleContent,
    type ArticleContentProps,
    type ArticleGalleryLoader,
    type ArticleLinkHandler,
    ArticleTags,
    readHashId,
} from '@/client/entities/article';
import {DocumentMenuContext} from '@/client/shared/document-menu';
import {getLocale} from '@/client/shared/locale';
import {HeaderSettingsContext, useReadingLayout} from '@/client/shared/reading-layout';
import {useStandardFeatures} from '@/client/shared/standard-features';
import {useLang} from '@/client/shared/uikit';
import {isWebUrl} from '@/client/shared/web-url';
import {DocumentPage, SharePage} from '@/client/widgets/document-page';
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
    /** A publication-relative link to this document when the host uses a shared base. */
    articleHref?: string;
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

function hasArticleOutline(article: ArticlePageProps['article'], minHeadings: number) {
    return article.headings.length >= minHeadings || Boolean(article.summary?.trim());
}

function mobileNavigation(
    {navigationKey, article, activeHeadingId}: ArticlePageProps,
    items: readonly TocItem[],
    label: string,
    outlineLabel: string,
    showOutline: boolean,
) {
    if (!items.length) return undefined;

    const section =
        showOutline && hasArticleOutline(article, 2)
            ? article.headings.find(({id}) => id === activeHeadingId)?.text ||
              article.title ||
              article.headings[0]?.text ||
              outlineLabel
            : undefined;

    return {
        label,
        pageKey: navigationKey ?? article.id,
        title: article.title,
        section,
        outlineLabel,
    };
}

function useHeadingAction(
    article: ArticlePageProps['article'],
    mobile: ReturnType<typeof mobileNavigation>,
    action?: ReactNode,
) {
    const menu = useContext(DocumentMenuContext);
    const enabled = Boolean(menu && !mobile?.section && article.headingHtml);

    if (!enabled) return action;

    return (
        <>
            {action}
            <SharePage heading title={article.title} />
        </>
    );
}

export const ArticleTocContext = createContext<readonly TocItem[] | undefined>(undefined);

function useArticleToc(
    {navigation, beforeArticle, onNavigate}: ArticlePageProps,
    lang: string,
    tocLabel: string,
) {
    const completeToc = useContext(ArticleTocContext);
    const items = navigation.overviewHref && completeToc ? completeToc : navigation.items;
    const overviewHref = completeToc ? undefined : navigation.overviewHref;
    const {features} = useStandardFeatures();
    const hasNavigation =
        items.length > 0 ||
        Boolean(features?.tocLabel) ||
        (features?.pdf?.position === 'toc' && isWebUrl(features.pdf.href));

    return {
        items,
        panel: hasNavigation && (
            <>
                {navigation.header && (
                    <div className="dc-toc-header">
                        {isWebUrl(navigation.header.href) ? (
                            <Link href={navigation.header.href}>{navigation.header.text}</Link>
                        ) : (
                            navigation.header.text
                        )}
                    </div>
                )}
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
        ),
        beforeArticle: overviewHref ? (
            <>
                {beforeArticle}
                <Link href={overviewHref}>
                    {lang === 'ru' ? 'Полное оглавление' : 'Full table of contents'}
                </Link>
            </>
        ) : (
            beforeArticle
        ),
    };
}

function useStickyAnchor(hash?: string, navigationKey?: string) {
    useEffect(() => {
        if (!hash || document.documentElement.dataset.clientRenderer !== 'new-cli') return;
        const id = readHashId(hash);
        const target = id && document.getElementById(id);
        if (!target || !target.closest('#article-content')) return;

        // ArticleContent handles offscreen targets and opens hidden ancestors.
        // A target inside the viewport can still be covered by the sticky bars.
        const {top, bottom, height} = target.getBoundingClientRect();
        if (!height || top < 0 || bottom > window.innerHeight) return;
        const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop);
        if (top < margin - 1) target.scrollIntoView({block: 'start'});
    }, [hash, navigationKey]);
}

function renderOutline(
    {article, activeHeadingId, onNavigate}: ArticlePageProps,
    enabled: boolean,
    label: string,
) {
    if (!enabled || !hasArticleOutline(article, 1)) return null;

    return (
        <MiniToc
            items={article.headings}
            summary={article.summary}
            activeItemId={activeHeadingId ?? article.headings[0]?.id}
            ariaLabel={label}
            onItemClick={(item, event) => onNavigate?.(item.href, event, event.currentTarget)}
        />
    );
}

function contentProvidesMain({structuredPage, article}: ArticlePageProps) {
    return structuredPage ? structuredPage.kind === 'constructor' : article.contentOwnsMain;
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
        tocLabel = 'Documentation',
        miniTocLabel = 'Article navigation',
        showLayoutSettings = true,
        onNavigate,
    } = props;

    const {lang} = useLang();
    const locale = getLocale(lang);
    const {items, panel, beforeArticle} = useArticleToc(props, lang, tocLabel);
    const headerSettings = useContext(HeaderSettingsContext);
    const localSettings = useReadingLayout(false);
    const [settings, setSettings] = headerSettings ?? localSettings;
    useStickyAnchor(hash, navigationKey);

    const mobile = mobileNavigation(props, items, tocLabel, miniTocLabel, settings.showMiniToc);
    const headingAction = useHeadingAction(article, mobile, props.headingAction);
    const structuredContent = renderStructuredContent(props);
    const outline = renderOutline(props, settings.showMiniToc, miniTocLabel);
    const hasMiniToc = Boolean(outline) && hasArticleOutline(article, 2);
    const contentOwnsMain = contentProvidesMain(props);

    // Keep host notices above the constructor without adding document navigation or a second main.
    if (structuredPage?.kind === 'constructor' && structuredPage.fullScreen) {
        return (
            <>
                {props.beforeArticle}
                {structuredContent}
            </>
        );
    }

    return (
        <DocumentPage
            className={hasMiniToc ? 'document-mode dc-doc-page_has-mini-toc' : 'document-mode'}
            contentId="article-content"
            skipLinkHref={(props.articleHref ?? '') + '#article-content'}
            backToTop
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
                            hasHeadings={hasArticleOutline(article, 1)}
                            showLayoutSettings={showLayoutSettings}
                        />
                    )}
                    <StandardPdfControl position="header" />
                    {article.markdownHref && (
                        <Link href={article.markdownHref} target="_blank" rel="noopener noreferrer">
                            {locale.label(
                                'Open as Markdown',
                                'Открыть как Markdown',
                                locale.messages['markdown-button']['view-in-markdown'],
                            )}
                        </Link>
                    )}
                </>
            }
            navigation={panel}
            afterArticle={
                <AdjacentArticles
                    items={navigation.items}
                    activeItemId={navigation.activeItemId}
                    onNavigate={onNavigate}
                />
            }
            aside={outline}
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
