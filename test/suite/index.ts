'use strict';

import * as path from 'path';
import Mocha = require('mocha');

export async function run(): Promise<void> {
    const mocha = new Mocha({
        ui: 'tdd',
        color: true,
        timeout: 60000,
    });

    const testsRoot = __dirname;
    const files = ['extension.test.js'];
    for (const f of files) {
        mocha.addFile(path.join(testsRoot, f));
    }

    return new Promise<void>((resolve, reject) => {
        mocha.run((failures: number) => {
            if (failures > 0) {
                reject(new Error(`${failures} tests failed.`));
            } else {
                resolve();
            }
        });
    });
}
