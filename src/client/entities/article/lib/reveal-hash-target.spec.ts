import {afterEach, describe, expect, it, vi} from 'vitest';

import {readHashId, revealHashTarget} from './reveal-hash-target';

const originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

afterEach(() => {
    document.body.innerHTML = '';
    if (originalScroll) {
        Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll);
    } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
});

describe('article hash targets', () => {
    it('keeps an already revealed radio panel open with the published Tabs controller', async () => {
        const container = document.createElement('div');
        container.innerHTML = `<div class="yfm-tabs yfm-tabs-vertical" data-diplodoc-group="hash-radio" data-diplodoc-variant="radio">
            <div class="yfm-tab yfm-tab-group yfm-vertical-tab" role="tab" data-diplodoc-id="radio-one" data-diplodoc-key="one" data-diplodoc-vertical-tab="true"><input type="radio"><label>One</label></div>
            <div class="yfm-tab-panel" role="tabpanel" aria-labelledby="radio-one"><h2 id="radio-target">Target</h2></div>
            <div class="yfm-tab yfm-tab-group yfm-vertical-tab" role="tab" data-diplodoc-id="radio-two" data-diplodoc-key="two" data-diplodoc-vertical-tab="true"><input type="radio"><label>Two</label></div>
            <div class="yfm-tab-panel" role="tabpanel" aria-labelledby="radio-two">Second</div>
        </div>`;
        document.body.append(container);
        HTMLElement.prototype.scrollIntoView = vi.fn();
        await import('@diplodoc/tabs-extension/runtime');
        const controller = Reflect.get(window, Symbol.for('diplodocTabs')) as {
            onPageChanged(): void;
            selectTabById(id: string, options: {scrollToElement: boolean}): void;
        };
        controller.onPageChanged();
        const panel = container.querySelector('[role="tabpanel"]');
        const visibilityAtScroll: boolean[] = [];
        const target = document.getElementById('radio-target');
        if (!panel || !target) throw new Error('Expected radio fixture');
        target.scrollIntoView = () => {
            visibilityAtScroll.push(panel.classList.contains('active'));
        };
        const select = vi.fn(controller.selectTabById.bind(controller));

        revealHashTarget(container, '#radio-target', select);
        revealHashTarget(container, '#radio-target', select);

        expect(panel).toHaveClass('active');
        expect(select).toHaveBeenCalledTimes(1);
        expect(visibilityAtScroll).toEqual([true, true]);
    });

    it('opens ancestors before selecting the containing tab and scrolling', () => {
        const container = document.createElement('div');
        container.innerHTML =
            '<details><summary>Outer</summary><div role="tabpanel" aria-labelledby="tab-two"><details><summary>Inner</summary><h2 id="раздел">Target</h2></details></div></details>';
        document.body.append(container);
        const target = document.getElementById('раздел');
        if (!target) throw new Error('Expected hash target');
        const scroll = vi.fn();
        target.scrollIntoView = scroll;
        const select = vi.fn(() => {
            expect(container.querySelector('details')).toHaveAttribute('open');
            expect(scroll).not.toHaveBeenCalled();
        });

        revealHashTarget(container, '#%D1%80%D0%B0%D0%B7%D0%B4%D0%B5%D0%BB', select);

        expect(select).toHaveBeenCalledExactlyOnceWith('tab-two', {scrollToElement: false});
        expect(container.querySelectorAll('details[open]')).toHaveLength(2);
        expect(scroll).toHaveBeenCalledExactlyOnceWith({block: 'start'});
    });

    it('restores focus on a linked summary without stealing it from the reader', () => {
        const container = document.createElement('div');
        container.innerHTML =
            '<input /><details><summary id="cut">Read more</summary>Content</details>';
        document.body.append(container);
        const summary = container.querySelector('summary');
        const input = container.querySelector('input');
        if (!summary || !input) throw new Error('Expected focus targets');
        summary.scrollIntoView = vi.fn();

        revealHashTarget(container, '#cut', vi.fn());

        expect(summary).toHaveFocus();
        expect(container.querySelector('details')).toHaveAttribute('open');

        input.focus();
        revealHashTarget(container, '#cut', vi.fn());
        expect(input).toHaveFocus();
    });

    it('does not target another article, a missing id or a malformed hash', () => {
        const container = document.createElement('div');
        const outside = document.createElement('h2');
        outside.id = 'outside';
        outside.scrollIntoView = vi.fn();
        document.body.append(container, outside);
        const select = vi.fn();

        for (const hash of ['#outside', '#missing', '#%invalid', '', '#']) {
            revealHashTarget(container, hash, select);
        }

        expect(select).not.toHaveBeenCalled();
        expect(outside.scrollIntoView).not.toHaveBeenCalled();
        expect(readHashId('#a%20b')).toBe('a b');
    });
});
