import {
    type ComponentType,
    type ReactNode,
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react';

import type {PageErrorDetails} from '@/client/entities/page';
import {useLang} from '@/client/shared/uikit';

import styles from './page-error.module.css';

const messages = {
    en: {
        badRequest: 'Invalid request',
        forbidden: 'Access denied',
        notFound: 'Page not found',
        unavailable: 'Page unavailable',
        instructions: 'Check the address or try again later.',
        documentation: 'Documentation',
        similar: 'Similar pages',
        requestAccess: 'Request access',
    },
    ru: {
        badRequest: 'Некорректный запрос',
        forbidden: 'Нет доступа',
        notFound: 'Страница не найдена',
        unavailable: 'Страница недоступна',
        instructions: 'Проверьте адрес или попробуйте ещё раз позже.',
        documentation: 'Документация',
        similar: 'Похожие страницы',
        requestAccess: 'Запросить доступ',
    },
};

function isWebLink(href: string) {
    try {
        const {protocol} = new URL(href, 'https://docs.invalid/');
        return protocol === 'http:' || protocol === 'https:';
    } catch {
        return false;
    }
}

export function usePageErrorTitle(status: number) {
    const {lang} = useLang();
    const text = lang === 'ru' ? messages.ru : messages.en;
    const titles = new Map([
        [400, text.badRequest],
        [403, text.forbidden],
        [404, text.notFound],
    ]);

    return `${status} · ${titles.get(status) ?? text.unavailable}`;
}

/** A host can customize the route error inside its document and retain the standard fallback. */
export interface PageErrorViewProps {
    status: number;
    message?: string;
    details?: PageErrorDetails;
    fallback: ReactNode;
}

const PageErrorContext = createContext<ComponentType<PageErrorViewProps> | null>(null);
export const PageErrorProvider = PageErrorContext.Provider;

function sanitizeDetails(details: PageErrorDetails, status: number): PageErrorDetails {
    const navigation =
        details.navigation && isWebLink(details.navigation.href) ? details.navigation : undefined;
    const access =
        status === 403 && details.access && isWebLink(details.access.href)
            ? details.access
            : undefined;
    const alternatives = details.alternatives?.filter(({href}) => isWebLink(href));

    return {text: details.text, navigation, alternatives, access};
}

export function PageError({status, message, details}: Omit<PageErrorViewProps, 'fallback'>) {
    const View = useContext(PageErrorContext);
    const {lang} = useLang();
    const text = lang === 'ru' ? messages.ru : messages.en;
    const title = usePageErrorTitle(status);
    const safeDetails = details && sanitizeDetails(details, status);
    const {navigation, access, alternatives} = safeDetails ?? {};
    const [ready, setReady] = useState(false);

    useEffect(() => setReady(true), []);

    const fallback = (
        <main className={styles.page} data-page-error data-status={status} data-ready={ready}>
            {navigation && (
                <nav aria-label={text.documentation} data-error-documentation-header>
                    <a href={navigation.href}>{navigation.label}</a>
                </nav>
            )}
            <div role="alert">
                <h1>{title}</h1>
                <p>{details?.text || message || text.instructions}</p>
            </div>
            {access && (
                <a href={access.href} data-error-access-request>
                    {access.label || text.requestAccess}
                </a>
            )}
            {alternatives && alternatives.length > 0 && (
                <nav aria-label={text.similar}>
                    <ul>
                        {alternatives.map(({label, href}) => (
                            <li key={href}>
                                <a href={href}>{label}</a>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </main>
    );

    if (!View) return fallback;

    return <View status={status} message={message} details={safeDetails} fallback={fallback} />;
}
