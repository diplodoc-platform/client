import {createContext} from 'react';

/** A host header can accommodate the document tree independently of the section toolbar. */
export interface DocumentMenu {
    container: HTMLElement;
    close: () => void;
}

export const DocumentMenuContext = createContext<DocumentMenu | null>(null);
