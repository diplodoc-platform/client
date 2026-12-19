import {act, renderHook} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {useReadingLayout, useReadingMode} from './reading-layout';

function useSettings() {
    const layout = useReadingLayout(false);
    return {layout, mode: useReadingMode(layout)};
}

afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset.clientRenderer;
    delete document.documentElement.dataset.pdfPage;
    sessionStorage.clear();
});

describe('Reading preferences', () => {
    it.each(['viewer', 'pdf'])('leaves %s settings and storage to the host', (host) => {
        if (host === 'pdf') {
            document.documentElement.dataset.clientRenderer = 'new-cli';
            document.documentElement.dataset.pdfPage = 'true';
        }
        const read = vi.spyOn(Storage.prototype, 'getItem');
        const write = vi.spyOn(Storage.prototype, 'setItem');
        const {result} = renderHook(useSettings);
        expect(result.current.layout[0].wide).toBe(false);
        act(() => {
            result.current.layout[1]((value) => ({...value, textSize: 'l'}));
            result.current.mode.onChangeFullScreen(true);
        });
        expect(result.current.layout[0].textSize).toBe('l');
        expect(result.current.mode.fullScreen).toBe(true);
        expect(read).not.toHaveBeenCalled();
        expect(write).not.toHaveBeenCalled();
    });

    it('uses v5 defaults for invalid strings without rewriting them', () => {
        document.documentElement.dataset.clientRenderer = 'new-cli';
        sessionStorage.setItem('textSize', '"l"');
        sessionStorage.setItem('wideFormat', '0');
        sessionStorage.setItem('showMiniToc', 'no');
        sessionStorage.setItem('fullScreen', '1');
        const write = vi.spyOn(Storage.prototype, 'setItem');
        const {result} = renderHook(useSettings);
        expect(result.current.layout[0]).toEqual({textSize: 'm', wide: true, showMiniToc: true});
        expect(result.current.mode.fullScreen).toBe(false);
        expect(write).not.toHaveBeenCalled();
    });

    it('keeps controls usable with session storage disabled', () => {
        document.documentElement.dataset.clientRenderer = 'new-cli';
        vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
            throw new DOMException('Denied', 'SecurityError');
        });
        const {result} = renderHook(useSettings);
        act(() => result.current.mode.onChangeFullScreen(true));
        expect(result.current.mode.fullScreen).toBe(true);
    });
});
