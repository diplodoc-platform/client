import {createContext} from 'react';

/** A host header can accommodate the document tree when there is no section toolbar. */
export interface DocumentMenu {
    container: HTMLElement;
    close: () => void;
}

export const DocumentMenuContext = createContext<DocumentMenu | null>(null);
