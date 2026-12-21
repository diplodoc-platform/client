import {type ReactNode, createContext, useContext} from 'react';

import type {Manifest} from '@/client/shared/types';

export interface ApplicationDocumentContextValue {
    manifest?: Manifest;
    metadata?: ReactNode;
    nonce?: string;
}

const ApplicationDocumentContext = createContext<ApplicationDocumentContextValue>({});

export const ApplicationDocumentProvider = ApplicationDocumentContext.Provider;

export function useApplicationDocument(): ApplicationDocumentContextValue {
    return useContext(ApplicationDocumentContext);
}

/** The nonce belongs to the current document, including after client-side navigation. */
export function useDocumentNonce(): string | undefined {
    return useApplicationDocument().nonce;
}
