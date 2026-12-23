import ArrowLeft from '@gravity-ui/icons/ArrowLeft';
import ArrowRight from '@gravity-ui/icons/ArrowRight';

import type {ArticleLinkHandler} from '@/client/entities/article';
import {getLocale} from '@/client/shared/locale';
import {useNavigationAnalytics} from '@/client/shared/navigation-analytics';
import {useLang} from '@/client/shared/uikit';
import type {TocItem} from '@/client/widgets/toc';

import styles from './adjacent-articles.module.css';

interface AdjacentArticlesProps {
    items: readonly TocItem[];
    activeItemId?: string;
    onNavigate?: ArticleLinkHandler;
}

type ArticleLink = Pick<TocItem, 'id' | 'text' | 'external'> & {href: string};

function adjacentArticles(items: readonly TocItem[], activeItemId: string) {
    const links: ArticleLink[] = [];

    function collect(nodes: readonly TocItem[]) {
        for (const {id, text, href, external, items: children} of nodes) {
            if (href && !/^[#?]/u.test(href)) links.push({id, text, href, external});
            if (children) collect(children);
        }
    }

    collect(items);
    const activeIndex = links.findIndex(({id}) => id === activeItemId);
    const active = links.at(activeIndex);
    if (activeIndex === -1 || !active || active.href.includes('#')) return {};

    const activePath = active.href.split(/[?#]/u, 1)[0];
    const isNeighbour = ({href, external}: ArticleLink) =>
        external || href.split(/[?#]/u, 1)[0] !== activePath;

    return {
        previous: links.slice(0, activeIndex).reverse().find(isNeighbour),
        next: links.slice(activeIndex + 1).find(isNeighbour),
    };
}

export function AdjacentArticles({items, activeItemId, onNavigate}: AdjacentArticlesProps) {
    const {lang} = useLang();
    const track = useNavigationAnalytics();
    const text = getLocale(lang).messages['toc-nav-panel'];
    if (activeItemId === undefined) return null;

    const {previous, next} = adjacentArticles(items, activeItemId);
    if (!previous && !next) return null;

    function renderLink(item: ArticleLink, direction: 'prev' | 'next', label: string) {
        const {external} = item;

        return (
            <a
                className={direction === 'prev' ? styles.previous : styles.next}
                href={item.href}
                data-adjacent-article={direction}
                rel={external ? 'noopener noreferrer' : direction}
                target={external ? '_blank' : undefined}
                onClick={(event) => {
                    track(
                        direction === 'prev' ? 'DOCS_FOOTER-PREV_CLICK' : 'DOCS_FOOTER-NEXT_CLICK',
                    );
                    onNavigate?.(item.href, event, event.currentTarget);
                }}
            >
                <span className={styles.direction}>{label}</span>{' '}
                <span className={styles.title}>
                    {direction === 'prev' && (
                        <ArrowLeft width={24} height={24} aria-hidden="true" />
                    )}
                    <span>{item.text}</span>
                    {direction === 'next' && (
                        <ArrowRight width={24} height={24} aria-hidden="true" />
                    )}
                </span>
            </a>
        );
    }

    return (
        <nav
            className={styles.navigation}
            aria-label={lang === 'ru' ? 'Соседние статьи' : 'Adjacent articles'}
        >
            {previous && renderLink(previous, 'prev', text.hint_previous)}
            {next && renderLink(next, 'next', text.hint_next)}
        </nav>
    );
}
