import '@diplodoc/mermaid-extension/styles/zoom.css';

import type {useMermaid} from '@diplodoc/mermaid-extension/react';

export type MermaidLightTheme = 'neutral' | 'default';

type MermaidArguments = Parameters<ReturnType<typeof useMermaid>>;

interface MermaidRuntime {
    initialize(config: MermaidArguments[0]): void;
    run(options: MermaidArguments[1]): Promise<void>;
}

type MermaidWindow = Window & {
    mermaidJsonp?: Array<(runtime: MermaidRuntime) => Promise<void>>;
};

function enableKeyboardActivation(node: HTMLElement, signal: AbortSignal) {
    const svg = node.querySelector<SVGSVGElement>(':scope > svg');
    if (!svg || node.dataset.mermaidZoomAllowed !== '1') return;

    svg.tabIndex = 0;
    svg.addEventListener(
        'keydown',
        (event) => {
            if (event.target !== svg || event.repeat || !['Enter', ' '].includes(event.key)) return;

            event.preventDefault();
            if (node.dataset.mermaidZoomEnabled === '1') return;

            svg.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        },
        {signal},
    );
}

export async function renderMermaid(
    nodes: HTMLElement[],
    dark: boolean,
    nonce: string | undefined,
    signal: AbortSignal,
    lightTheme: MermaidLightTheme = 'neutral',
) {
    if (signal.aborted) return;

    const queue = ((window as MermaidWindow).mermaidJsonp ??= []);
    await import('@diplodoc/mermaid-extension/runtime');

    // Keep initialize and run together in the extension's queue, which owns a single configuration.
    await new Promise<void>((resolve, reject) => {
        queue.push(async (runtime) => {
            try {
                if (!signal.aborted) {
                    runtime.initialize({
                        theme: dark ? 'dark' : lightTheme,
                        zoom: {bindKeys: true, showMenu: true, inlineStyle: false},
                    });
                    await runtime.run({nodes, nonce, signal});
                    if (!signal.aborted) {
                        for (const node of nodes) enableKeyboardActivation(node, signal);
                    }
                }
                resolve();
            } catch (error) {
                reject(error);
            }
        });
    });
}
