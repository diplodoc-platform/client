import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

describe('Static RTL styles', () => {
    it('uses the inherited direction of each element and preserves nested LTR content', () => {
        expect(readFileSync('src/static/styles.css', 'utf8')).toContain("@import './rtl.css'");
        const styles = document.createElement('style');
        styles.textContent = readFileSync('src/static/rtl.css', 'utf8');
        const fixture = document.createElement('div');
        const content = `
            <div class="dc-doc-leading-page__links-left"></div>
            <div class="pc-icon-wrapper__icon_icon-position_left"></div>
            <div class="yfm"><blockquote></blockquote><div class="yfm-note"></div></div>
        `;
        fixture.innerHTML = `<section>${content}</section><section dir="ltr">${content}</section>`;
        const original = document.documentElement.getAttribute('dir');
        try {
            document.documentElement.dir = 'rtl';
            document.head.append(styles);
            document.body.append(fixture);
            function values(selector: string, property: string) {
                return Array.from(fixture.querySelectorAll(selector), (element) =>
                    getComputedStyle(element).getPropertyValue(property),
                );
            }
            expect(values('.dc-doc-leading-page__links-left', 'padding-inline')).toEqual([
                '0 10px',
                '',
            ]);
            expect(values('.pc-icon-wrapper__icon_icon-position_left', 'margin-inline')).toEqual([
                '0 12px',
                '',
            ]);
            expect(values('blockquote', 'padding-inline')).toEqual(['12px 0', '']);
            expect(values('.yfm-note', 'padding-inline')).toEqual(['64px 20px', '']);
        } finally {
            styles.remove();
            fixture.remove();
            if (original === null) document.documentElement.removeAttribute('dir');
            else document.documentElement.dir = original;
        }
    });
});
