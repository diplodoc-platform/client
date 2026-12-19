import {type RefObject, useContext, useEffect} from 'react';

import {useApplicationDocument} from '@/client/shared/libs/application-document';
import {ThemeContext} from '@/client/shared/uikit';

import type {MermaidLightTheme} from '../lib/render-mermaid';

export function usePreparedMarkdown(
    container: RefObject<HTMLElement> | null,
    content: string | object,
    navigationKey: string,
    mermaidLightTheme?: MermaidLightTheme,
) {
    const {nonce} = useApplicationDocument();
    const theme = useContext(ThemeContext)?.themeValue;
    const dark = theme === 'dark' || theme === 'dark-hc';

    useEffect(() => {
        const nodes = Array.from(
            container?.current?.querySelectorAll<HTMLElement>('.yfm-latex') ?? [],
        );
        if (!nodes.length) return undefined;

        const controller = new AbortController();
        const {signal} = controller;
        import('../lib/render-latex')
            .then(({renderLatex}) => (signal.aborted ? undefined : renderLatex(nodes, signal)))
            .catch((error: unknown) => {
                if (!signal.aborted) {
                    console.warn('Article LaTeX could not render', error);
                }
            });

        return () => controller.abort();
    }, [container, content, navigationKey]);

    useEffect(() => {
        const nodes = Array.from(
            container?.current?.querySelectorAll<HTMLElement>('.mermaid[data-content]') ?? [],
        );
        if (!nodes.length) return undefined;

        const controller = new AbortController();
        const {signal} = controller;
        import('../lib/render-mermaid')
            .then(({renderMermaid}) => {
                if (signal.aborted) return undefined;
                return renderMermaid(nodes, dark, nonce, signal, mermaidLightTheme);
            })
            .catch((error: unknown) => {
                if (!signal.aborted) {
                    console.warn('Article Mermaid could not render', error);
                }
            });

        return () => controller.abort();
    }, [container, content, navigationKey, dark, nonce, mermaidLightTheme]);
}
