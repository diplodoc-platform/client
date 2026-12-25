import {renderToString} from 'react-dom/server';

import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {PageError, PageErrorProvider, type PageErrorViewProps} from './page-error';

function HostError({status, details, fallback}: PageErrorViewProps) {
    if (status !== 404) return fallback;

    return (
        <section>
            <h1>{details?.text}</h1>
            {details?.navigation && <a href={details.navigation.href}>Docs</a>}
            {details?.access && <a href={details.access.href}>Access</a>}
            {details?.alternatives?.map(({label, href}) => (
                <a key={href} href={href}>
                    {label}
                </a>
            ))}
        </section>
    );
}

describe('PageErrorProvider', () => {
    it('scopes the custom view to the host document and filters links before SSR', () => {
        const error = (
            <PageError
                status={404}
                details={{
                    text: 'Missing article',
                    navigation: {href: 'ftp://invalid.test', label: 'Docs'},
                    access: {href: '/request-access'},
                    alternatives: [
                        {href: '/en/article', label: 'English'},
                        {href: 'data:text/html,test', label: 'Unsafe'},
                    ],
                }}
            />
        );
        const custom = renderToString(
            <PageErrorProvider value={HostError}>{error}</PageErrorProvider>,
        );
        expect(custom).toContain('<h1>Missing article</h1>');
        expect(custom).toContain('href="/en/article"');
        expect(custom).not.toContain('ftp:');
        expect(custom).not.toContain('data:text');
        expect(custom).not.toContain('/request-access');

        expect(renderToString(error)).toContain('data-status="404"');
    });

    it('lets the host keep the standard presentation and access link for other codes', () => {
        render(
            <PageErrorProvider value={HostError}>
                <PageError
                    status={403}
                    details={{access: {href: '/access', label: 'Get access'}}}
                />
            </PageErrorProvider>,
        );

        expect(screen.getByRole('main')).toHaveAttribute('data-status', '403');
        expect(screen.getByRole('link', {name: 'Get access'})).toHaveAttribute('href', '/access');
    });
});
