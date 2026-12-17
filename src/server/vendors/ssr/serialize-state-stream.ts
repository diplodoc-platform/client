export const CLOSING_TAGS = '</body></html>';
const encoder = new TextEncoder();
const closingBytes = encoder.encode(CLOSING_TAGS);

export interface StateEntry {
    content: string;
    id: string;
}

export interface SerializeStateStreamOptions {
    getState?: () => PromiseLike<StateEntry> | StateEntry;
    nonce?: string;
}

export function serializeStateScript(state: StateEntry, nonce?: string) {
    const nonceAttribute = nonce ? ` nonce="${escapeAttribute(nonce)}"` : '';
    return `<script type="application/json" id="${escapeAttribute(state.id)}"${nonceAttribute}>${state.content}</script>`;
}

export class SerializeStateStream extends TransformStream<Uint8Array, Uint8Array> {
    constructor(options: SerializeStateStreamOptions = {}) {
        const {getState, nonce} = options;
        let tail = new Uint8Array(0);

        super({
            transform(chunk, controller) {
                if (!getState) {
                    controller.enqueue(chunk);
                    return;
                }

                // React ends a full document with these tags. Hold only the suffix:
                // chunk boundaries and matching text in scripts must not affect it.
                const content = new Uint8Array(tail.length + chunk.length);
                content.set(tail);
                content.set(chunk, tail.length);
                const boundary = Math.max(0, content.length - closingBytes.length);

                if (boundary > 0) {
                    controller.enqueue(content.subarray(0, boundary));
                }

                tail = content.slice(boundary);
            },
            // The upstream is React's full-document stream, ending exactly with
            // CLOSING_TAGS. Any transform inserted before this one must preserve
            // that suffix without adding trailing bytes, including whitespace.
            async flush(controller) {
                if (!getState) {
                    return;
                }

                const hasClosingTags =
                    tail.length === closingBytes.length &&
                    tail.every((byte, index) => byte === closingBytes.at(index));

                if (!hasClosingTags && tail.length > 0) {
                    controller.enqueue(tail);
                }

                const state = await getState();
                controller.enqueue(encoder.encode(serializeStateScript(state, nonce)));
                controller.enqueue(closingBytes);
            },
        });
    }
}

export function escapeAttribute(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}
