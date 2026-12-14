import {type DefaultTreeAdapterMap, html as htmlSpec, parseFragment} from 'parse5';

/**
 * With a publication-wide <base>, bare fragments must point back to this file.
 * Replace only href source ranges so the rest of the generated HTML stays intact.
 */
export function qualifyFragmentLinks(html: string, outputPath: string): string {
    if (!/\bhref\s*=\s*["']?[#&]/iu.test(html)) {
        return html;
    }

    const documentPath = outputPath.split('/').map(encodeURIComponent).join('/');
    const replacements: {start: number; end: number; value: string}[] = [];

    function visit(node: DefaultTreeAdapterMap['node']) {
        if ('childNodes' in node) {
            node.childNodes.forEach(visit);
        }

        if (
            !('tagName' in node) ||
            node.tagName !== 'a' ||
            node.namespaceURI !== htmlSpec.NS.HTML
        ) {
            return;
        }

        const href = node.attrs.find(({name}) => name === 'href')?.value;
        const location = node.sourceCodeLocation?.attrs?.href;
        if (!href?.startsWith('#') || !location) {
            return;
        }

        const value = (documentPath + href).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
        const marked = node.attrs.some(({name}) => name === 'data-cli-fragment');
        replacements.push({
            start: location.startOffset,
            end: location.endOffset,
            value: `href="${value}"${marked ? '' : ' data-cli-fragment'}`,
        });
    }

    visit(parseFragment(html, {sourceCodeLocationInfo: true}));

    // HTML error recovery can reorder nodes or create several nodes for one source tag.
    replacements.sort((a, b) => a.start - b.start);

    const fragments: string[] = [];
    let cursor = 0;
    for (const {start, end, value} of replacements) {
        if (start < cursor) {
            continue;
        }

        fragments.push(html.slice(cursor, start), value);
        cursor = end;
    }

    return fragments.join('') + html.slice(cursor);
}
