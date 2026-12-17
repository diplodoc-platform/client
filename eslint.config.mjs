import common from '@gravity-ui/eslint-config';
import client from '@gravity-ui/eslint-config/client';
import prettier from '@gravity-ui/eslint-config/prettier';
import react from '@gravity-ui/eslint-config/react';
import server from '@gravity-ui/eslint-config/server';

const {security} = server.find(({plugins}) => plugins?.security).plugins;

export default [
    {ignores: ['build/**', 'dist/**', 'cache/**', 'tools/installed-smoke/dist/**']},
    ...common,
    ...react,
    ...client,
    ...prettier,
    {
        plugins: {security},
        rules: {
            'security/detect-non-literal-fs-filename': 'warn',
            'security/detect-object-injection': 'warn',
            'react/prop-types': 'off',
            'react/react-in-jsx-scope': 'off',
        },
    },
    {
        files: ['src/client/entities/article/ui/article-content.tsx'],
        rules: {'consistent-return': 'off'},
    },
    {
        files: ['tools/installed-smoke/**/*'],
        rules: {
            'import/no-extraneous-dependencies': 'off',
            'no-console': 'off',
        },
    },
    {
        files: ['tsdown.config.ts', 'tools/test-package.ts', 'tools/installed-smoke/verify.ts'],
        languageOptions: {globals: {Buffer: 'readonly', process: 'readonly'}},
    },
];
