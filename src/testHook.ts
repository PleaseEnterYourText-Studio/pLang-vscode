'use strict';

import * as vscode from 'vscode';
import * as fs from 'fs';
import { logger } from './logger';

/**
 * 自测钩子 —— 对应 cpptools 的 testHook.ts。
 * 仅当环境变量 PLANG_SELFTEST=1 时激活：自动打开测试文件、构建、启动调试会话，
 * 把结果写入 PLANG_SELFTEST_OUT 指定文件。用于无 UI 交互的自动化验证。
 */
export function maybeRunSelfTest(context: vscode.ExtensionContext): void {
    // 无条件记录钩子是否被调用（诊断用）
    try {
        fs.writeFileSync('/tmp/plang-selftest-marker.txt', `called env=${process.env.PLANG_SELFTEST}`);
    } catch { /* ignore */ }
    if (process.env.PLANG_SELFTEST !== '1') return;
    const outFile = process.env.PLANG_SELFTEST_OUT ?? '/tmp/plang-selftest.txt';
    const file = process.env.PLANG_SELFTEST_FILE ?? '';
    logger.info('self-test hook activated');

    const write = (data: Record<string, unknown>) => {
        try {
            fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
        } catch (e) {
            logger.error(`self-test write failed: ${e}`);
        }
    };

    void (async () => {
        const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
        try {
            write({ phase: 'started' });
            if (!file || !fs.existsSync(file)) {
                write({ phase: 'error', error: `file not found: ${file}` });
                return;
            }
            const doc = await vscode.workspace.openTextDocument(file);
            await vscode.window.showTextDocument(doc);
            // 等待语言服务器就绪
            for (let i = 0; i < 20; ++i) {
                const diags = vscode.languages.getDiagnostics(doc.uri);
                if (diags.length > 0) break;
                await sleep(500);
            }
            const diags = vscode.languages.getDiagnostics(doc.uri);
            write({ phase: 'lsp', diagnostics: diags.map(d => d.message) });

            const { buildFile } = require('./LanguageServer/taskProvider') as typeof import('./LanguageServer/taskProvider');
            const output = process.env.PLANG_SELFTEST_PROGRAM ?? file.replace(/\.plang$/, '_bin');
            const buildCode = await buildFile(doc, output);
            write({ phase: 'build', code: buildCode, exists: fs.existsSync(output) });
            if (buildCode !== 0) return;

            // ---- 对比基准：VS Code 内置 node 调试器 ----
            try {
                const nodeEvents: string[] = [];
                const nodeStarted = new Promise<void>(resolve => {
                    const sub = vscode.debug.onDidStartDebugSession(s => {
                        nodeEvents.push(`started:${s.type}`);
                        if (s.type === 'node') { sub.dispose(); resolve(); }
                    });
                });
                const nodeTerm = new Promise<void>(resolve => {
                    const sub = vscode.debug.onDidTerminateDebugSession(s => {
                        nodeEvents.push(`terminated:${s.type}`);
                        if (s.type === 'node') { sub.dispose(); resolve(); }
                    });
                });
                const nodeOk = await vscode.debug.startDebugging(undefined, {
                    type: 'node',
                    name: 'node-compare',
                    request: 'launch',
                    program: '/tmp/plang-ws/test.js',
                });
                await Promise.race([
                    nodeStarted.then(() => nodeTerm),
                    sleep(30000).then(() => { nodeEvents.push('TIMEOUT'); }),
                ]);
                write({ phase: 'node-compare', nodeOk, nodeEvents });
            } catch (e) {
                write({ phase: 'node-compare-error', error: String(e) });
            }

            const sessionEvents: string[] = [];
            const started = new Promise<void>(resolve => {
                const sub = vscode.debug.onDidStartDebugSession(s => {
                    sessionEvents.push(`started:${s.type}`);
                    if (s.type === 'plang') { sub.dispose(); resolve(); }
                });
            });
            const terminated = new Promise<void>(resolve => {
                const sub = vscode.debug.onDidTerminateDebugSession(s => {
                    sessionEvents.push(`terminated:${s.type}`);
                    if (s.type === 'plang') { sub.dispose(); resolve(); }
                });
            });

            const ok = await vscode.debug.startDebugging(undefined, {
                type: 'plang',
                name: 'self-test',
                request: 'launch',
                program: output,
                args: [],
                cwd: vscode.Uri.file(file).fsPath.split('/').slice(0, -1).join('/'),
                console: process.env.PLANG_SELFTEST_CONSOLE ?? 'internalConsole',
            });
            write({ phase: 'debug-start', ok, sessionEvents });
            await Promise.race([
                started.then(() => terminated),
                sleep(60000).then(() => { sessionEvents.push('TIMEOUT'); }),
            ]);
            write({ phase: 'debug-done', sessionEvents });
        } catch (e) {
            write({ phase: 'error', error: String(e) });
        }
    })();
}
