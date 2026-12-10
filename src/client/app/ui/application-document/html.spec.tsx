import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';

import {Html} from './html';

describe('Html', () => {
    it('uses provider values and forwards native html attributes', () => {
        render(
            <UIKitProvider direction="rtl" lang="ru">
                <Html className="custom-html" data-edition="preview">
                    <head />
                    <body />
                </Html>
            </UIKitProvider>,
            {container: document},
        );

        expect(document.documentElement).toHaveAttribute('dir', 'rtl');
        expect(document.documentElement).toHaveAttribute('lang', 'ru');
        expect(document.documentElement).toHaveClass('custom-html');
        expect(document.documentElement).toHaveAttribute('data-edition', 'preview');
    });

    it('lets explicit lang and dir override provider values', () => {
        render(
            <UIKitProvider direction="rtl" lang="ru">
                <Html dir="ltr" lang="en">
                    <head />
                    <body />
                </Html>
            </UIKitProvider>,
            {container: document},
        );

        expect(document.documentElement).toHaveAttribute('dir', 'ltr');
        expect(document.documentElement).toHaveAttribute('lang', 'en');
    });
});
