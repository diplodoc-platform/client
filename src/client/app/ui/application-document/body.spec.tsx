import type {ReactNode} from 'react';

import {render, screen} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {describe, expect, it, vi} from 'vitest';

import {ThemeProvider} from '@/client/shared/uikit';

import {ThrowError} from '../../../../test/throw-error';
import {Body} from './body';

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

    return render(<RouterProvider router={router} />, {container: document});
}

describe('Body', () => {
    it('merges the host class and forwards body attributes', () => {
        renderBody(
            <Body className="host-shell" data-owner="internal-host">
                documentation content
            </Body>,
        );

        expect(document.body).toHaveClass('g-root', 'g-root_theme_light', 'host-shell');
        expect(document.body).toHaveAttribute('data-owner', 'internal-host');
        expect(screen.getByText('documentation content')).toBeVisible();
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

            expect(screen.getByRole('alert')).toHaveTextContent('Application error');
            expect(screen.getByRole('alert')).toHaveTextContent('content render failed');
            expect(document.querySelector('body html')).not.toBeInTheDocument();
        } finally {
            consoleError.mockRestore();
        }
    });
});
