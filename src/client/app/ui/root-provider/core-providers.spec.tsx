import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {CoreProviders} from './core-providers';

describe('CoreProviders', () => {
    it('applies updated provider properties', () => {
        const {rerender} = render(
            <CoreProviders mobile={false} lang="en" theme="light">
                <div />
            </CoreProviders>,
        );

        rerender(
            <CoreProviders mobile lang="ru" theme="dark">
                <div />
            </CoreProviders>,
        );

        expect(document.body).toHaveClass('g-root_theme_dark');
        expect(document.body).toHaveClass('g-root_mobile');
    });
});
