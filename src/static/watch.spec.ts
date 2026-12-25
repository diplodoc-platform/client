import {afterEach, describe, expect, it, vi} from 'vitest';

import {watchEntry} from './watch';

describe('Static publication watch preview', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('uses the supplied endpoint and reloads only when its decoded page changes', () => {
        const path = "ru/a & b's.md";
        const endpoint = new URL('https://preview.example.org:9001/events?project=docs');
        endpoint.searchParams.set('page', path);

        const reload = vi.fn();
        const close = vi.fn();
        const connection = {onmessage: vi.fn(), close};
        const eventSource = vi.fn(function (_url: URL) {
            return connection;
        });
        vi.stubGlobal('EventSource', eventSource);
        vi.stubGlobal('window', {location: {reload}});

        watchEntry(endpoint.href);

        expect(eventSource).toHaveBeenCalledOnce();
        expect(eventSource.mock.calls[0][0].href).toBe(endpoint.href);

        connection.onmessage({data: 'other.md'});
        expect(reload).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();

        connection.onmessage({data: path});
        expect(close).toHaveBeenCalledOnce();
        expect(reload).toHaveBeenCalledOnce();
    });

    it('does not subscribe to a preview without a page identifier', () => {
        const eventSource = vi.fn();
        vi.stubGlobal('EventSource', eventSource);

        watchEntry('https://preview.example.org/events?project=docs');

        expect(eventSource).not.toHaveBeenCalled();
    });
});
