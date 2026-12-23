import type {ComponentProps, PropsWithChildren} from 'react';
import type {
    ConsentPopup,
    Feedback,
    NeuroExpertModal,
    PdfControl,
    SearchSuggest,
} from '@diplodoc/components';

import {createContext} from 'react';
import {renderToString} from 'react-dom/server';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';
import {LocalSearchSuggest} from '@/client/widgets/local-search-suggest';

import {
    type StandardFeatures,
    StandardFeedback,
    StandardPdfControl,
    StandardTocHeader,
} from './index';
import {StandardFeaturesProvider} from './provider';

const initialize = vi.fn();

vi.mock('@/client/shared/hooks/components-runtime', () => ({
    configure: vi.fn(),
    FeedbackView: {Wide: 'wide'},
    Feedback: ({onSendFeedback}: ComponentProps<typeof Feedback>) => (
        <button
            onClick={() => onSendFeedback({type: 'like'} as Parameters<typeof onSendFeedback>[0])}
        >
            Like
        </button>
    ),
    ControlSizes: {M: 'm', L: 'l', XL: 'xl'},
    PdfControl: ({pdfLink, icon, size}: ComponentProps<typeof PdfControl>) => (
        <a href={pdfLink} data-size={size}>
            <img src={icon} alt="Download PDF" />
        </a>
    ),
    AiIcon: () => null,
    SearchSuggest: ({onAiAction}: ComponentProps<typeof SearchSuggest>) => (
        <button disabled={!onAiAction} onClick={() => onAiAction?.('How?')}>
            Ask
        </button>
    ),
    NeuroExpertModal: ({
        open,
        query,
        projectId,
        onClose,
    }: ComponentProps<typeof NeuroExpertModal>) =>
        open ? (
            <button onClick={onClose}>
                {projectId} {query}
            </button>
        ) : null,
    Widgets: ({children}: PropsWithChildren) => <div id="dc-widgets">{children}</div>,
    YandexMetrikaAdapter: class {
        readonly options: unknown;

        constructor(options: unknown) {
            this.options = options;
        }
    },
    Analytics: class {
        readonly options: unknown;

        constructor(options: unknown) {
            this.options = options;
        }

        init() {
            initialize(this.options);
        }
    },
    AnalyticsProvider: createContext(null).Provider,
    ConsentPopup: ({router, consentMode, gtmId}: ComponentProps<typeof ConsentPopup>) => (
        <div>
            {gtmId} {consentMode} {router.pathname}
        </div>
    ),
}));

function Controls({features}: {features: StandardFeatures}) {
    return (
        <UIKitProvider lang="en">
            <StandardFeaturesProvider features={features}>
                <article>Article</article>
                <header>
                    <StandardPdfControl position="header" />
                </header>
                <nav>
                    <StandardTocHeader />
                    <StandardPdfControl position="toc" />
                </nav>
                <StandardFeedback />
            </StandardFeaturesProvider>
        </UIKitProvider>
    );
}

afterEach(() => {
    vi.unstubAllGlobals();
    initialize.mockClear();
});

describe('standard page controls', () => {
    it('serves a usable PDF link and a label before the controls load and keeps the selected placement', async () => {
        const features = {
            pdf: {href: 'doc.pdf', icon: '_assets/pdf.svg', position: 'header'},
            tocLabel: {title: 'Preview', description: 'Limited access', theme: 'info'},
        } as const;

        const server = new DOMParser().parseFromString(
            renderToString(<Controls features={features} />),
            'text/html',
        );
        expect(server.querySelector('header a')?.getAttribute('href')).toBe('doc.pdf');
        expect(server.querySelector('nav button[type="button"]')?.textContent).toBe('Preview');
        expect(server.querySelectorAll('a')).toHaveLength(1);

        render(<Controls features={features} />);
        const icon = await screen.findByAltText('Download PDF');
        expect(icon).toHaveAttribute('src', '_assets/pdf.svg');
        expect(icon.closest('header')).not.toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Preview'}));
        expect(await screen.findByText('Limited access')).toBeVisible();
        expect(screen.getAllByRole('link')).toHaveLength(1);
    });

    it.each([
        ['toc', 'S', 'm'],
        ['header', 'M', 'l'],
        ['toc', 'L', 'xl'],
        ['header', undefined, 'm'],
        ['toc', undefined, 'l'],
    ] as const)('renders the %s PDF with size %s as %s', async (position, size, expected) => {
        const pdf = {href: 'guide.pdf', icon: '_assets/pdf.svg', position, size};
        const server = new DOMParser().parseFromString(
            renderToString(<Controls features={{pdf}} />),
            'text/html',
        );
        const initial = server.querySelector('a[aria-label="PDF"]');
        expect(initial?.classList.contains('g-button_size_' + expected)).toBe(true);
        expect(initial?.querySelector('img')?.getAttribute('src')).toBe(pdf.icon);
        expect(initial?.querySelector('img')?.width).toBe(expected === 'm' ? 16 : 20);

        render(<Controls features={{pdf}} />);

        const icon = await screen.findByAltText('Download PDF');
        const link = screen.getByRole('link');
        expect(link.closest(position === 'toc' ? 'nav' : 'header')).not.toBeNull();
        expect(link).toHaveAttribute('href', pdf.href);
        expect(link).toHaveAttribute('data-size', expected);
        expect(icon).toHaveAttribute('src', pdf.icon);
    });

    it('rejects non-web PDF links', () => {
        render(<Controls features={{pdf: {position: 'toc', href: 'data:text/html,test'}}} />);
        expect(screen.queryByRole('link')).toBeNull();
    });

    it('initializes the selected counters once and loads consent without replacing the article', async () => {
        const features = {
            analytics: {
                metrika: [{id: 42, params: {trackLinks: true}}],
                gtm: {id: 'GTM-ABC', mode: 'notification', pathname: 'ru/guide'},
            },
        } as const;
        const {rerender} = render(<Controls features={features} />);
        const initial = screen.getByRole('article');

        await screen.findByText('GTM-ABC notification ru/guide');
        rerender(<Controls features={features} />);
        expect(screen.getByRole('article')).toBe(initial);
        expect(initialize).toHaveBeenCalledTimes(1);
        expect(initialize).toHaveBeenCalledWith({
            adapters: [{options: features.analytics.metrika[0]}],
        });
    });

    it('sends the rating with the source pathname and a timestamp', async () => {
        const post = vi.fn().mockResolvedValue({});
        vi.stubGlobal('fetch', post);
        render(<Controls features={{feedback: {url: '/feedback', page: 'ru/guide'}}} />);

        fireEvent.click(await screen.findByText('Like'));
        expect(post).toHaveBeenCalledWith(
            '/feedback',
            expect.objectContaining({
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
            }),
        );
        expect(JSON.parse(post.mock.calls[0][1].body)).toEqual({
            type: 'like',
            page: 'ru/guide',
            timestamp: expect.stringMatching(/^\d{4}-.*Z$/),
        });
    });

    it('separates the standalone widget from the search action and sends the selected query', async () => {
        const ready = vi.fn(() => Boolean(document.getElementById('dc-widgets')));
        document.addEventListener('diplodoc:neuroexpert-ready', ready);
        const {rerender} = render(<Controls features={{neuroExpert: {type: 'widget'}}} />);
        expect(ready).not.toHaveBeenCalled();
        await waitFor(() => expect(ready).toHaveReturnedWith(true));

        rerender(
            <UIKitProvider lang="en">
                <StandardFeaturesProvider
                    features={{neuroExpert: {type: 'search', projectId: 'my-project'}}}
                >
                    <LocalSearchSuggest
                        search={{api: 'api.js', worker: 'worker.js', link: '_search/en/'}}
                    />
                </StandardFeaturesProvider>
            </UIKitProvider>,
        );
        fireEvent.click(await screen.findByText('Ask'));
        await waitFor(() => expect(ready).toHaveBeenCalledTimes(2));
        document.removeEventListener('diplodoc:neuroexpert-ready', ready);
        expect(ready).toHaveLastReturnedWith(false);
        fireEvent.click(screen.getByText('my-project How?'));
        expect(screen.queryByText('my-project How?')).toBeNull();
    });
});
