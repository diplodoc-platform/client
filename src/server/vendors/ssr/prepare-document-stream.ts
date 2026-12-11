import {Buffer} from 'node:buffer';
import {randomUUID} from 'node:crypto';

import type {RenderToPipeableStreamOptions} from 'react-dom/server';

import {CLOSING_TAGS, escapeAttribute} from './serialize-state-stream';

const closingTags = Buffer.from(CLOSING_TAGS);

export function prepareDocumentStream(
    options: Pick<RenderToPipeableStreamOptions, 'nonce' | 'bootstrapScriptContent'>,
) {
    const {nonce, bootstrapScriptContent} = options;
    // React 18 emits the document close tags before any streamed Suspense
    // chunks. React's inline bootstrap script marks the end of the shell.
    // Only move the postamble adjacent to our unique marker, since identical
    // text may occur inside article HTML or in scripts.
    const marker = `/*diplodoc-${randomUUID()}*/`;
    const script = nonce === undefined ? '<script>' : `<script nonce="${escapeAttribute(nonce)}">`;
    const hasBootstrapContent = bootstrapScriptContent !== undefined;
    const boundary = Buffer.from(`${script}${marker}${hasBootstrapContent ? '' : '</script>'}`);
    const keep = closingTags.length + boundary.length - 1;
    let tail: Buffer<ArrayBufferLike> = Buffer.alloc(0);
    let found = false;
    let movedPostamble = false;

    const movePostamble = new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
            if (found) {
                controller.enqueue(chunk);
                return;
            }

            const bytes = Buffer.concat([tail, chunk]);
            const markerOffset = bytes.indexOf(boundary);
            if (markerOffset === -1) {
                const emit = Math.max(0, bytes.length - keep);
                if (emit > 0) {
                    controller.enqueue(bytes.subarray(0, emit));
                }
                tail = bytes.subarray(emit);
                return;
            }

            const closeOffset = markerOffset - closingTags.length;
            movedPostamble =
                closeOffset >= 0 && bytes.subarray(closeOffset, markerOffset).equals(closingTags);
            controller.enqueue(bytes.subarray(0, movedPostamble ? closeOffset : markerOffset));
            if (hasBootstrapContent) {
                controller.enqueue(Buffer.from(script));
            }
            controller.enqueue(bytes.subarray(markerOffset + boundary.length));
            found = true;
            tail = Buffer.alloc(0);
        },
        flush(controller) {
            if (!found) {
                throw new Error('React SSR did not emit the document bootstrap marker');
            }
            if (movedPostamble) {
                controller.enqueue(closingTags);
            }
        },
    });

    return {bootstrapScriptContent: `${marker}${bootstrapScriptContent ?? ''}`, movePostamble};
}
