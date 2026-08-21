#!/usr/bin/env node
// pdb DAP 适配器 wrapper：VSCode 用 debuggers.program 启动本脚本，
// 脚本转发到 pdb --dap（stdio 直通）。
// 优先级：环境变量 PDB_PATH > 默认路径。
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');

const candidates = [
    process.env.PDB_PATH,
    '/Users/mac/Documents/pLang-db/cmake-build-debug/pdb',
    '/usr/local/bin/pdb'
].filter(Boolean);

let pdbPath = candidates.find(p => fs.existsSync(p));
if (!pdbPath) {
    console.error('[plang] pdb not found. Set PDB_PATH or plang.debuggerPath.');
    process.exit(1);
}

const child = spawn(pdbPath, ['--dap'], { stdio: 'inherit' });
child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exit(code === null ? 0 : code);
});
