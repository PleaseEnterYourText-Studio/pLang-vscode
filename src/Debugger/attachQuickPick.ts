'use strict';

import * as vscode from 'vscode';
import { runProcess } from '../common';
import { logger } from '../logger';

/**
 * 进程选择 —— 对应 cpptools 的 Debugger/attachQuickPick.ts。
 * 通过 ps 列出进程，供 attach 配置的 ${command:plang.pickNativeProcess} 使用。
 */
export async function pickProcess(remote: boolean = false): Promise<string | undefined> {
    if (remote) {
        void vscode.window.showInformationMessage('远程附加需要先配置 SSH 目标。');
        return undefined;
    }
    try {
        const { stdout } = await runProcess('ps', ['-axo', 'pid=,comm=']);
        const entries: Array<{ pid: string; name: string }> = [];
        for (const line of stdout.split('\n')) {
            const m = /^\s*(\d+)\s+(.+)$/.exec(line);
            if (m) entries.push({ pid: m[1], name: m[2] });
        }
        const pick = await vscode.window.showQuickPick(
            entries.map(e => ({ label: e.name, description: e.pid, pid: e.pid })),
            { placeHolder: '选择要附加的进程' },
        );
        return pick?.pid;
    } catch (e) {
        logger.error(`failed to list processes: ${e}`);
        return undefined;
    }
}
