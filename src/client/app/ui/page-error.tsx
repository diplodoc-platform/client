import {useEffect, useState} from 'react';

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

export function PageError({
    status,
    message,
    details,
}: {
    status: number;
    message?: string;
    details?: PageErrorDetails;
}) {
    const {lang} = useLang();
    const text = lang === 'ru' ? messages.ru : messages.en;
    const title = usePageErrorTitle(status);
    const navigation = details?.navigation;
    const access = status === 403 ? details?.access : undefined;
    const alternatives = details?.alternatives?.filter(({href}) => isWebLink(href));
    const [ready, setReady] = useState(false);

    useEffect(() => setReady(true), []);

    return (
        <main className={styles.page} data-page-error data-status={status} data-ready={ready}>
            {navigation && isWebLink(navigation.href) && (
                <nav aria-label={text.documentation} data-error-documentation-header>
                    <a href={navigation.href}>{navigation.label}</a>
                </nav>
            )}
            <div role="alert">
                <h1>{title}</h1>
                <p>{details?.text || message || text.instructions}</p>
            </div>
            {access && isWebLink(access.href) && (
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
}
