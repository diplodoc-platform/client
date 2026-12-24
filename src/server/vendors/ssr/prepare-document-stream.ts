import {Buffer} from 'node:buffer';
import {randomUUID} from 'node:crypto';

import type {RenderToReadableStreamOptions} from 'react-dom/server';

import {
    CLOSING_TAGS,
    type SerializeStateStreamOptions,
    createStateTransformer,
    escapeAttribute,
} from './serialize-state-stream';

const closingTags = Buffer.from(CLOSING_TAGS);

export function prepareDocumentStream(
    options: Pick<RenderToReadableStreamOptions, 'nonce' | 'bootstrapScriptContent'> & {
        getState: NonNullable<SerializeStateStreamOptions['getState']>;
    },
) {
    const {nonce, bootstrapScriptContent} = options;
    const state = createStateTransformer(options);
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

    // The marker scan already retains the possible closing tags. Only a fragment
    // without a marked or adjacent postamble needs the trailing suffix check.
    function writeAfterMarker(
        chunk: Uint8Array,
        controller: TransformStreamDefaultController<Uint8Array>,
    ) {
        if (movedPostamble) {
            controller.enqueue(chunk);
        } else {
            state.transform(chunk, controller);
        }
    }

    const transformer: Transformer<Uint8Array, Uint8Array> = {
        transform(chunk, controller) {
            if (found) {
                writeAfterMarker(chunk, controller);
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
            writeAfterMarker(
                bytes.subarray(start, adjacentPostamble ? closeOffset : markerOffset),
                controller,
            );
            if (hasBootstrapContent) {
                writeAfterMarker(Buffer.from(script), controller);
            }
            writeAfterMarker(bytes.subarray(markerOffset + boundary.length), controller);
            found = true;
            tail = Buffer.alloc(0);
        },
        flush(controller) {
            if (!found) {
                throw new Error('React SSR did not emit the document bootstrap marker');
            }

            return state.flush(controller);
        },
    };

    return {
        bootstrapScriptContent: `${marker}${bootstrapScriptContent ?? ''}`,
        transformer,
        postambleId,
    };
}
