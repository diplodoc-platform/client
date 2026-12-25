import {render, waitFor} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';

import {createApplicationScope} from '@/client/app/lib/application/application-scope';
import {CoreProviders} from '@/client/app/ui/root-provider/core-providers';
import {createStandardRootProvider} from '@/client/app/ui/root-provider/standard-root-provider';
import {useDirection, useLang} from '@/client/shared/uikit';

import {useComponents, useSearchComponents} from './use-components';

const controls = vi.hoisted(() => vi.fn());
const search = vi.hoisted(() => vi.fn());
vi.mock('./components-runtime', () => ({configure: controls}));
vi.mock('./search-runtime', () => ({configure: search}));

const onFailure = vi.fn();

function Probe() {
    useComponents();
    useSearchComponents(onFailure);
    return <span lang={useLang().lang} dir={useDirection()} />;
}

describe('Standard interface locale', () => {
    it.each([
        {language: 'he', lang: 'he', dir: 'rtl'},
        {language: 'ar', lang: 'ar', dir: 'ltr', direction: 'ltr' as const},
        {language: 'pt-BR', lang: 'pt', dir: 'ltr'},
        {language: 'zh-TW', lang: 'zhTw', dir: 'ltr'},
        {language: 'uz_AF', lang: 'uz', dir: 'rtl'},
        {language: 'fa', lang: 'en', dir: 'rtl'},
        {language: 'constructor', lang: 'en', dir: 'ltr'},
    ])(
        'configures both lazy runtimes for $language only in the browser',
        async ({language, lang, dir, direction}) => {
            controls.mockClear();
            search.mockClear();
            const Provider = createStandardRootProvider({
                initial: 'light',
                available: ['light'],
                lang: language,
                direction,
            });
            const element = (
                <Provider CoreProvider={CoreProviders} scope={createApplicationScope()}>
                    <Probe />
                </Provider>
            );
            const localeCode = lang === 'zhTw' ? 'zh-TW' : lang;
            expect(renderToString(element)).toContain(`lang="${localeCode}" dir="${dir}"`);
            expect(controls).not.toHaveBeenCalled();
            expect(search).not.toHaveBeenCalled();

            render(element);
            await waitFor(() => {
                expect(controls).toHaveBeenCalledWith({lang, localeCode});
                expect(search).toHaveBeenCalledWith({lang, localeCode});
            });
            expect(onFailure).not.toHaveBeenCalled();
        },
    );
});
