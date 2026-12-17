import '@diplodoc/tabs-extension/runtime/styles.css';

import {type ReactNode, useContext, useEffect, useMemo, useRef, useState} from 'react';

import {createPortal} from 'react-dom';

import {useApplicationDocument} from '@/client/shared/libs/application-document';
import {ThemeContext, useLang} from '@/client/shared/uikit';
import {loadTabsRuntime, useDiplodocTabs} from '@/client/shared/libs/tabs';

import {type ArticleLinkHandler, articleContentAttributes} from '../lib/article-content-attributes';
import type {MermaidLightTheme} from '../lib/render-mermaid';
import {revealHashTarget} from '../lib/reveal-hash-target';
import type {ArticleGalleryLoader} from '../model/gallery';

import {useArticleGallery} from './use-article-gallery';

export interface ArticleContentProps {
    /** Prepared and sanitized HTML, owned by the data source. */
    html: string;
    /** Sanitized inline HTML extracted from the source heading. */
    headingHtml?: string;
    headingAction?: ReactNode;
    /** Replaces the default update date below a separate heading. Omit for flat prepared HTML. */
    articleByline?: ReactNode;
    updatedAt?: string;
    articleId: string;
    galleryEnabled?: boolean;
    textSize?: 's' | 'm' | 'l';
    loadGallery?: ArticleGalleryLoader;
    /** Mermaid palette for light documents. Defaults to neutral. */
    mermaidLightTheme?: MermaidLightTheme;
    navigationKey?: string;
    hash?: string;
    onLinkClick?: ArticleLinkHandler;
    /** Runs the host interaction on the committed article, including query-only navigation. */
    onContentMount?: (container: HTMLElement) => void;
}

function updatedDate(value: string | undefined, lang: string) {
    if (!value) return '';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';

    // Format only the parsed timestamp. Never interpolate a raw metadata value in HTML.
    const formatted = new Intl.DateTimeFormat(lang === 'ru' ? 'ru' : 'en', {
        timeZone: 'Europe/Moscow',
        dateStyle: 'long',
    }).format(date);
    const label = lang === 'ru' ? 'Статья обновлена' : 'Updated';

    return `<time class="dc-doc-page__updated" datetime="${date.toISOString()}">${label} ${formatted}</time>\n`;
}

export function ArticleContent(props: ArticleContentProps) {
    const {
        html: body,
        headingHtml,
        articleId,
        galleryEnabled = true,
        textSize = 'm',
        loadGallery,
        mermaidLightTheme,
        navigationKey = articleId,
        hash = '',
        onLinkClick,
        onContentMount,
    } = props;
    const {nonce} = useApplicationDocument();
    const theme = useContext(ThemeContext)?.themeValue;
    const dark = theme === 'dark' || theme === 'dark-hc';
    // Keep React from replacing runtime-mutated HTML during readiness/hash state updates.
    const {lang} = useLang();
    const title = headingHtml ? `<h1 class="dc-doc-page__title">${headingHtml}</h1>\n` : '';
    const customByline = Boolean(headingHtml) && props.articleByline !== undefined;
    const html = customByline ? body : title + updatedDate(props.updatedAt, lang) + body;
    const container = useRef<HTMLDivElement>(null);
    const [heading, setHeading] = useState<HTMLElement | null>(null);
    const hasAction = Boolean(headingHtml && props.headingAction);

    // Keep the prepared markup stable when the mobile toolbar changes. React
    // owns only the control, not the heading's sanitized inline content.
    useEffect(() => {
        setHeading(
            hasAction
                ? (container.current?.querySelector<HTMLElement>(
                      ':scope > h1.dc-doc-page__title',
                  ) ?? null)
                : null,
        );
    }, [hasAction, html, headingHtml]);

    const {gallery, galleryClassName} = useArticleGallery(
        container,
        articleId,
        html,
        galleryEnabled ? loadGallery : undefined,
    );
    const preparedMarkup = useMemo(() => ({__html: html}), [html]);
    const headingMarkup = useMemo(() => ({__html: headingHtml ?? ''}), [headingHtml]);
    const [activation, setActivation] = useState<{
        html: string;
        navigationKey: string;
        hash: string;
    }>();
    const {
        configure,
        getTabsFromLocalStorage,
        getTabsFromSearchQuery,
        onPageChanged,
        restoreTabs,
        selectTabById,
    } = useDiplodocTabs();

    useEffect(() => {
        let active = true;

        loadTabsRuntime()
            .then(() => {
                if (!active || !container.current) {
                    return;
                }

                let savedTabs: ReturnType<typeof getTabsFromLocalStorage> | undefined;
                try {
                    savedTabs = getTabsFromLocalStorage();
                } catch (error) {
                    if (!(error instanceof DOMException && error.name === 'SecurityError')) {
                        throw error;
                    }
                }

                configure({
                    saveTabsToLocalStorage: savedTabs !== undefined,
                    saveTabsToQueryStateMode: 'page',
                });
                onPageChanged();
                restoreTabs({...savedTabs, ...getTabsFromSearchQuery()});
                revealHashTarget(container.current, hash, selectTabById);
                setActivation({html, navigationKey, hash});
            })
            .catch((error: unknown) => {
                if (!active || !container.current) return;

                console.warn('Article tabs could not initialize', error);
                // Keep the prepared article and native disclosure links usable.
                revealHashTarget(container.current, hash, () => {});
            });

        return () => {
            active = false;
        };
    }, [
        html,
        navigationKey,
        hash,
        configure,
        getTabsFromLocalStorage,
        getTabsFromSearchQuery,
        onPageChanged,
        restoreTabs,
        selectTabById,
    ]);

    useEffect(() => {
        const nodes = Array.from(
            container.current?.querySelectorAll<HTMLElement>('.yfm-latex') ?? [],
        );
        if (!nodes.length) {
            return;
        }

        const controller = new AbortController();
        import('../lib/render-latex')
            .then(({renderLatex}) => renderLatex(nodes, controller.signal))
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    console.warn('Article LaTeX could not render', error);
                }
            });

        return () => controller.abort();
    }, [html, navigationKey]);

    useEffect(() => {
        const nodes = Array.from(
            container.current?.querySelectorAll<HTMLElement>('.mermaid[data-content]') ?? [],
        );
        if (!nodes.length) return;

        const controller = new AbortController();
        import('../lib/render-mermaid')
            .then(({renderMermaid}) =>
                renderMermaid(nodes, dark, nonce, controller.signal, mermaidLightTheme),
            )
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    console.warn('Article Mermaid could not render', error);
                }
            });

        return () => controller.abort();
    }, [html, navigationKey, dark, nonce, mermaidLightTheme]);

    useEffect(() => {
        if (container.current) onContentMount?.(container.current);
    }, [html, navigationKey, onContentMount]);

    const ready =
        activation?.html === html &&
        activation.navigationKey === navigationKey &&
        activation.hash === hash;

    // Keep host components outside the prepared HTML. Updating the byline must
    // preserve runtime changes to the body (e.g. revealed details and tabs).
    const content = customByline
        ? {
              children: (
                  <>
                      <h1
                          key={headingHtml}
                          className="dc-doc-page__title"
                          dangerouslySetInnerHTML={headingMarkup}
                      />
                      {props.articleByline}
                      <div dangerouslySetInnerHTML={preparedMarkup} />
                  </>
              ),
          }
        : {dangerouslySetInnerHTML: preparedMarkup};

    return (
        <>
            <div
                ref={container}
                className={[
                    'yfm dc-doc-page__body',
                    `dc-doc-page__body_text-size_${textSize}`,
                    galleryClassName,
                ]
                    .filter(Boolean)
                    .join(' ')}
                {...articleContentAttributes({articleId, ready, onLinkClick})}
                {...content}
            />
            {hasAction && heading && createPortal(props.headingAction, heading)}
            {gallery}
        </>
    );
}
