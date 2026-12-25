import {createContext} from 'react';

// The server removes this request-specific framing marker before emitting HTML.
export const DocumentPostambleContext = createContext<string | undefined>(undefined);
