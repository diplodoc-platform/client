import {Buffer} from 'node:buffer';
import {randomUUID} from 'node:crypto';

import type {RenderToReadableStreamOptions} from 'react-dom/server';

import {CLOSING_TAGS, escapeAttribute} from './serialize-state-stream';

const closingTags = Buffer.from(CLOSING_TAGS);

export function prepareDocumentStream(
    options: Pick<RenderToReadableStreamOptions, 'nonce' | 'bootstrapScriptContent'>,
) {
    const {nonce, bootstrapScriptContent} = options;
    // React 18 emits closing tags before streamed Suspense chunks. The SDK Body
    // marks that exact pair because Router can emit arbitrary-length hydration
    // data after it. The inline bootstrap marker also supports plain documents.
    const postambleId = `diplodoc-postamble-${randomUUID()}`;
    const bodyBoundary = Buffer.from(`<template id="${postambleId}"></template>${CLOSING_TAGS}`);
    const marker = `/*${postambleId}*/`;
    const script = nonce === undefined ? '<script>' : `<script nonce="${escapeAttribute(nonce)}">`;
    const hasBootstrapContent = bootstrapScriptContent !== undefined;
    const boundary = Buffer.from(`${script}${marker}${hasBootstrapContent ? '' : '</script>'}`);
    const keep = Math.max(bodyBoundary.length, closingTags.length + boundary.length) - 1;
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
            const bodyOffset = movedPostamble ? -1 : bytes.indexOf(bodyBoundary);
            let start = 0;
            if (bodyOffset !== -1) {
                controller.enqueue(bytes.subarray(0, bodyOffset));
                start = bodyOffset + bodyBoundary.length;
                movedPostamble = true;
            }

            const markerOffset = bytes.indexOf(boundary, start);
            if (markerOffset === -1) {
                const emit = Math.max(start, bytes.length - keep);
                if (emit > start) {
                    controller.enqueue(bytes.subarray(start, emit));
                }
                tail = bytes.subarray(emit);
                return;
            }

            const closeOffset = markerOffset - closingTags.length;
            const adjacentPostamble =
                !movedPostamble &&
                closeOffset >= start &&
                bytes.subarray(closeOffset, markerOffset).equals(closingTags);
            movedPostamble ||= adjacentPostamble;
            controller.enqueue(
                bytes.subarray(start, adjacentPostamble ? closeOffset : markerOffset),
            );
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

    return {
        bootstrapScriptContent: `${marker}${bootstrapScriptContent ?? ''}`,
        movePostamble,
        postambleId,
    };
}
