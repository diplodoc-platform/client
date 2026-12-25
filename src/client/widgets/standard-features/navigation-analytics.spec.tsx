import {type ReactNode, createContext, useContext} from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import {AdjacentArticles} from '@/client/pages/article/ui/adjacent-articles';
import {ReadingSettings} from '@/client/pages/article/ui/reading-settings';
import {HeaderSettingsContext} from '@/client/shared/reading-layout';
import {UIKitProvider} from '@/client/shared/uikit';
import {StandardLanguageControl} from '@/client/widgets/language-control';
import {SiteNavigation} from '@/client/widgets/site-navigation';
import {Toc} from '@/client/widgets/toc';

import {StandardFeaturesProvider} from './provider';

const init = vi.fn();
const track = vi.fn();
const AnalyticsContext = createContext<{track: typeof track} | null>(null);

function Control({name}: {name: string}) {
    const analytics = useContext(AnalyticsContext);
    return <button onClick={() => analytics?.track(name)}>{name}</button>;
}

const components = {
    YandexMetrikaAdapter: class {},
    Analytics: class {
        init = init;
        track = track;
    },
    AnalyticsProvider: AnalyticsContext.Provider,
    ControlsLayout: ({children}: {children: ReactNode}) => <>{children}</>,
    ControlSizes: {L: 'l'},
    Theme: {Light: 'light'},
    TextSizes: {M: 'm'},
    SettingsControl: () => <Control name="DOCS_HEADER-SETTINGS_CLICK" />,
    LangControl: () => <Control name="DOCS_LANG_CLICK" />,
};

vi.mock('@/client/shared/hooks/use-components', () => ({useComponents: () => components}));

async function renderWithAnalytics(children: ReactNode) {
    render(
        <UIKitProvider lang="en">
            <StandardFeaturesProvider features={{analytics: {metrika: [{id: 42}]}}}>
                {children}
            </StandardFeaturesProvider>
        </UIKitProvider>,
    );
    await waitFor(() => expect(init).toHaveBeenCalledOnce());
}

describe('standard navigation analytics', () => {
    beforeEach(() => {
        init.mockClear();
        track.mockReset();
    });

    it('sends one goal for each adjacent article without passing its private query', async () => {
        const onNavigate = vi.fn((_href, event) => event.preventDefault());
        await renderWithAnalytics(
            <AdjacentArticles
                activeItemId="current"
                items={[
                    {id: 'first', text: 'Intro', href: '/first'},
                    {id: 'current', text: 'Notes', href: '/notes'},
                    {id: 'last', text: 'Guide', href: '/guide?form-name=private'},
                ]}
                onNavigate={onNavigate}
            />,
        );

        fireEvent.click(screen.getByRole('link', {name: /Guide/u}));
        fireEvent.click(screen.getByRole('link', {name: /Intro/u}));
        expect(onNavigate).toHaveBeenCalledTimes(2);
        expect(track.mock.calls).toEqual([['DOCS_FOOTER-NEXT_CLICK'], ['DOCS_FOOTER-PREV_CLICK']]);
    });

    it('stops tracking when the host withdraws the counter and keeps the link usable', () => {
        const view = (allowed: boolean) => (
            <UIKitProvider lang="en">
                <StandardFeaturesProvider
                    features={allowed ? {analytics: {metrika: [{id: 42}]}} : undefined}
                >
                    <Toc
                        ariaLabel="Contents"
                        items={[{id: 'intro', text: 'Intro', href: '#intro'}]}
                    />
                </StandardFeaturesProvider>
            </UIKitProvider>
        );
        const {rerender} = render(view(true));
        const link = screen.getByRole('link', {name: 'Intro'});
        expect(fireEvent.click(link)).toBe(true);
        expect(track).toHaveBeenCalledOnce();

        rerender(view(false));
        expect(screen.getByRole('link', {name: 'Intro'})).toBe(link);
        expect(fireEvent.click(link)).toBe(true);
        expect(track).toHaveBeenCalledOnce();
    });

    it('tracks TOC activation once and preserves the original link for the router', async () => {
        const href = '/guide?preview=draft#section';
        const navigate = vi.fn();
        await renderWithAnalytics(
            <Toc
                ariaLabel="Contents"
                items={[
                    {
                        id: 'group',
                        text: 'Group',
                        items: [{id: 'guide', text: 'Guide', href, items: [{id: 'a', text: 'A'}]}],
                    },
                ]}
                onItemClick={(item, event) => {
                    navigate(item.href, event.currentTarget, event.defaultPrevented);
                    event.preventDefault();
                }}
            />,
        );

        fireEvent.click(screen.getByRole('button', {name: 'Group'}));
        fireEvent.click(screen.getByRole('button', {name: 'Guide'}));
        expect(track.mock.calls).toEqual([['DOCS_TOC_ITEM_CLICK']]);
        expect(navigate).not.toHaveBeenCalled();

        const link = screen.getByRole('link', {name: 'Guide'});
        fireEvent.click(link);
        expect(track.mock.calls[1]).toEqual([
            'DOCS_TOC_ITEM_CLICK',
            {target: '/guide', type: 'default-event'},
        ]);
        expect(track).toHaveBeenCalledTimes(2);
        expect(navigate.mock.calls).toEqual([[href, link, false]]);

        track.mockImplementationOnce(() => {
            throw new Error('Unavailable counter');
        });
        fireEvent.click(link);
        expect(navigate).toHaveBeenCalledTimes(2);
    });

    it('counts menu openings and header links without cancelling native navigation', async () => {
        await renderWithAnalytics(
            <SiteNavigation
                showLayout
                navigation={{
                    logo: {text: 'Docs', url: '#home'},
                    header: {
                        leftItems: [
                            {type: 'link', url: '/guide', target: '_blank', text: 'Guide'},
                            {type: 'button', url: '/start', text: 'Start', target: '_blank'},
                        ],
                    },
                }}
                headerControls={<button>Host action</button>}
            />,
        );

        fireEvent.click(screen.getByText('Host action'));
        expect(fireEvent.click(screen.getByText('Docs'), {ctrlKey: true})).toBe(true);
        const menu = screen.getByRole('button', {name: 'Menu'});
        fireEvent.click(menu);
        fireEvent.click(menu);
        expect(menu).toHaveAttribute('aria-expanded', 'false');
        expect(fireEvent.click(screen.getByText('Guide'))).toBe(true);
        expect(fireEvent.click(screen.getByText('Start'))).toBe(true);
        expect(track.mock.calls).toEqual([
            ['DOCS_HEADER-LOGO_CLICK'],
            ['DOCS_HEADER-SANDWICH-MENU_CLICK'],
            ['link-click', {target: '/guide', type: 'default-event', context: 'navigation'}],
            ['button-click', {target: '/start', type: 'default-event', context: 'navigation'}],
        ]);
    });

    it('tracks opening the compact reading settings only once', async () => {
        await renderWithAnalytics(
            <ReadingSettings
                compact
                showLayoutSettings
                hasHeadings
                value={{textSize: 'm', wide: false, showMiniToc: true}}
                onChange={vi.fn()}
            />,
        );

        const summary = screen.getByTitle('Reading settings');
        fireEvent.click(summary);
        await waitFor(() => expect(track.mock.calls).toEqual([['DOCS_HEADER-SETTINGS_CLICK']]));
        fireEvent.click(summary);
        expect(summary.parentElement).not.toHaveAttribute('open');
        expect(track).toHaveBeenCalledOnce();
    });

    it('shares the configured counter with header controls that already track their actions', async () => {
        await renderWithAnalytics(
            <HeaderSettingsContext.Provider
                value={[{textSize: 'm', wide: false, showMiniToc: true}, vi.fn()]}
            >
                <SiteNavigation
                    showLayout
                    navigation={{header: {rightItems: [{type: 'controls'}]}}}
                    languageControl={
                        <StandardLanguageControl
                            lang="en"
                            langs={['en', 'fr']}
                            onChangeLang={vi.fn()}
                        />
                    }
                />
            </HeaderSettingsContext.Provider>,
        );

        fireEvent.click(await screen.findByText('DOCS_HEADER-SETTINGS_CLICK'));
        fireEvent.click(await screen.findByText('DOCS_LANG_CLICK'));
        expect(track.mock.calls).toEqual([['DOCS_HEADER-SETTINGS_CLICK'], ['DOCS_LANG_CLICK']]);
    });
});
