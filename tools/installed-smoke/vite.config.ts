import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: [
            {find: /^~/, replacement: ''},
            {find: /^lodash\/([a-z][A-Za-z0-9]*)$/, replacement: 'lodash/$1.js'},
        ],
        dedupe: ['react', 'react-dom', '@gravity-ui/uikit'],
    },
    ssr: {
        noExternal: ['@diplodoc/client', 'lodash', /@gravity-ui\/(?!date-utils(?:$|\/))/],
    },
});
