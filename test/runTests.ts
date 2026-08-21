'use strict';

import * as path from 'path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
    try {
        const extensionDevelopmentPath = path.resolve(__dirname, '..', '..');
        const extensionTestsPath = path.resolve(__dirname, 'suite', 'index');
        const workspacePath = path.resolve(__dirname, '..', 'test', 'fixtures');

        await runTests({
            extensionDevelopmentPath,
            extensionTestsPath,
            launchArgs: [
                workspacePath,
                '--disable-extensions',
                '--disable-gpu',
                '--skip-welcome',
                '--user-data-dir=/tmp/vscode-test-keep',
                '--log=verbose',
            ],
            timeout: 120000,
        });
        console.log('All integration tests passed.');
    } catch (err) {
        console.error('Integration tests failed:', err);
        process.exit(1);
    }
}

main();
