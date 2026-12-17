import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cp, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const npm = process.env.npm_execpath;
assert(npm, 'Run via npm run test:package after the build');

// Keep the consumer outside the checkout so missing peers cannot resolve from the project.
const directory = await mkdtemp(join(tmpdir(), 'diplodoc-client-'));
const cwd = join(directory, 'consumer');

function run(...args: string[]) {
    execFileSync(process.execPath, args, {cwd, stdio: 'inherit'});
}

try {
    const file = execFileSync(
        process.execPath,
        [npm, 'pack', '--silent', '--ignore-scripts', '--pack-destination', directory],
        {encoding: 'utf8'},
    ).trim();

    await cp(join(import.meta.dirname, 'installed-smoke'), cwd, {recursive: true});
    run(
        npm,
        'install',
        '--ignore-scripts',
        '--strict-peer-deps',
        '--no-audit',
        '--no-fund',
        join(directory, file),
    );
    run('node_modules/typescript/bin/tsc', '-p', 'tsconfig.static.json');
    run('node_modules/typescript/bin/tsc', '-p', 'tsconfig.json');
    run('node_modules/playwright/cli.js', 'install', 'chromium', '--only-shell');
    run('verify.ts');
} finally {
    await rm(directory, {force: true, recursive: true});
}
