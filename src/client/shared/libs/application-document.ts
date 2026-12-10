import {createContext, useContext} from 'react';

import type {Manifest} from '@/client/shared/types';

export interface ApplicationDocumentContextValue {
    manifest?: Manifest;
    nonce?: string;
}

const ApplicationDocumentContext = createContext<ApplicationDocumentContextValue>({});

export const ApplicationDocumentProvider = ApplicationDocumentContext.Provider;

export function useApplicationDocument(): ApplicationDocumentContextValue {
    return useContext(ApplicationDocumentContext);
}
