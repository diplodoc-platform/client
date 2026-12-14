import {type ComponentType, useContext} from 'react';
import {Breadcrumbs, Link} from '@gravity-ui/uikit';

import {
    Article,
    ArticleContent,
    type ArticleContentProps,
    type ArticleGalleryLoader,
    type ArticleLinkHandler,
    ArticleTags,
} from '@/client/entities/article';
import {HeaderSettingsContext, useReadingLayout} from '@/client/shared/reading-layout';
import {useLang} from '@/client/shared/uikit';
import {DocumentPage} from '@/client/widgets/document-page';
import {MiniToc} from '@/client/widgets/mini-toc';
import {
    StandardFeedback,
    StandardPdfControl,
    StandardTocHeader,
} from '@/client/widgets/standard-features';
import {Toc} from '@/client/widgets/toc';

import type {StructuredPageContentProps} from '../model/structured-page';
import type {ArticlePageData} from '../model/types';
import {AdjacentArticles} from './adjacent-articles';
import {ReadingSettings} from './reading-settings';

export interface ArticlePageProps extends ArticlePageData {
    structuredPageContent?: ComponentType<StructuredPageContentProps>;
    stageLabel?: ComponentType<{stage: string}>;
    pathname?: string;
    hash?: string;
    loadGallery?: ArticleGalleryLoader;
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
            onLinkClick={onNavigate}
        />
    );
}

export function ArticlePage(props: ArticlePageProps) {
    const {
        article,
        navigation,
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
    const headerSettings = useContext(HeaderSettingsContext);
    const localSettings = useReadingLayout(false);
    const [settings, setSettings] = headerSettings ?? localSettings;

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
            beforeArticle={
                <>
                    {navigation.breadcrumbs && (
                        <nav aria-label={lang === 'ru' ? 'Хлебные крошки' : 'Breadcrumbs'}>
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
                        items={navigation.items}
                        activeItemId={navigation.activeItemId}
                        ariaLabel={tocLabel}
                        onItemClick={(item, event) => {
                            if (item.href) {
                                onNavigate?.(item.href, event, event.currentTarget);
                            }
                        }}
                    />
                    <StandardPdfControl position="toc" />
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
                className={`text-size_${settings.textSize}`}
            >
                {article.stage && StageLabel && <StageLabel stage={article.stage} />}
                {structuredContent ?? (
                    <ArticleContent
                        html={article.html}
                        headingHtml={article.headingHtml}
                        textSize={settings.textSize}
                        galleryEnabled={article.galleryEnabled}
                        loadGallery={loadGallery}
                        articleId={article.id}
                        hash={hash}
                        navigationKey={navigationKey}
                        onLinkClick={onNavigate}
                        onContentMount={props.onContentMount}
                    />
                )}
                <ArticleTags tags={article.metadata.tags} />
                <StandardFeedback />
            </Article>
        </DocumentPage>
    );
}
