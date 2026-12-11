import type {ReactNode} from 'react';
import {type Root, createRoot} from 'react-dom/client';
import {act} from '@testing-library/react';

export function createDocumentRoot(): Root {
    // React DOM 18 supports a Document at runtime, but createRoot's types omit it.
    const root = createRoot(document as Document & Element);
    const html = document.documentElement.cloneNode(true);

    return {
        render: root.render.bind(root),
        unmount() {
            root.unmount();

            // Full-document unmount can remove the HTML element in React 18.
            if (document.documentElement) {
                document.documentElement.replaceWith(html);
            } else {
                document.appendChild(html);
            }
        },
    };
}

export function renderDocument(element: ReactNode): () => void {
    const root = createDocumentRoot();
    act(() => root.render(element));

    return () => act(() => root.unmount());
}
