import type {ReactNode} from 'react';

import {within} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {ThemeProvider} from '@/client/shared/uikit';

import {renderDocument} from '../../../../test/create-document-root';
import {ThrowError} from '../../../../test/throw-error';
import {Body} from './body';

let cleanup: (() => void) | undefined;

afterEach(() => {
    cleanup?.();
    cleanup = undefined;
});

function renderBody(body: ReactNode) {
    const router = createMemoryRouter([
        {
            path: '/',
            element: (
                <ThemeProvider theme="light">
                    <html>
                        <head />
                        {body}
                    </html>
                </ThemeProvider>
            ),
        },
    ]);

    const unmount = renderDocument(<RouterProvider router={router} />);

    cleanup = () => {
        unmount();
        router.dispose();
    };
}

describe('Body', () => {
    it('merges the host class and forwards body attributes', () => {
        renderBody(
            <Body className="host-shell" data-owner="sample-host">
                documentation content
            </Body>,
        );

        expect(document.body).toHaveClass('g-root', 'g-root_theme_light', 'host-shell');
        expect(document.body).toHaveAttribute('data-owner', 'sample-host');
        expect(within(document.body).getByText('documentation content')).toBeVisible();
        expect(document.querySelector('.diplodoc-app')).not.toBeInTheDocument();
    });

    it('does not add empty class values without a host class', () => {
        renderBody(<Body>documentation content</Body>);

        expect(document.body).toHaveClass('g-root', 'g-root_theme_light');
        expect(document.body.classList).not.toContain('undefined');
        expect(document.body.classList).not.toContain('false');
    });

    it('renders a body-level fallback when child content throws', () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        try {
            renderBody(
                <Body>
                    <ThrowError error={new Error('content render failed')} />
                </Body>,
            );

            const alert = within(document.body).getByRole('alert');
            expect(alert).toHaveTextContent('Application error');
            expect(alert).toHaveTextContent('content render failed');
            expect(document.querySelector('body html')).not.toBeInTheDocument();
        } finally {
            consoleError.mockRestore();
        }
    });
});
