import {render} from '@testing-library/react';
import {expect, it, vi} from 'vitest';

import {ArticleContent} from './article-content';

it('detaches host interactions before a new activation and on unmount', () => {
    const cleanup = vi.fn();
    const mount = vi.fn(() => cleanup);
    const article = (key: string) => (
        <ArticleContent
            articleId="guide"
            html="<p>Guide</p>"
            navigationKey={key}
            onContentMount={mount}
        />
    );
    const view = render(article('first'));
    view.rerender(article('first'));
    expect(cleanup).not.toHaveBeenCalled();

    view.rerender(article('next'));
    expect(mount).toHaveBeenCalledTimes(2);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(cleanup.mock.invocationCallOrder[0]).toBeLessThan(mount.mock.invocationCallOrder[1]);

    view.unmount();
    expect(cleanup).toHaveBeenCalledTimes(2);
});
