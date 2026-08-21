'use strict';

import * as vscode from 'vscode';
import * as fs from 'fs';
import { getWorkspaceFolder } from '../common';
import { DebugType } from '../constants';

/**
 * 调试配置管理 —— 对应 cpptools 的 Debugger/configurations.ts。
 * 在 launch.json 中添加 plang 调试配置。
 */
export async function addDebugConfiguration(): Promise<void> {
    const folder = getWorkspaceFolder();
    if (!folder) {
        void vscode.window.showInformationMessage('请先打开一个文件夹。');
        return;
    }
    const ws = vscode.Uri.joinPath(folder.uri, '.vscode', 'launch.json');
    const config = {
        name: 'pLang 启动',
        type: DebugType,
        request: 'launch',
        program: '${workspaceFolder}/a.out',
        args: [],
        cwd: '${workspaceFolder}',
    };

    let launchJson: any;
    try {
        const text = fs.readFileSync(ws.fsPath, 'utf8');
        launchJson = JSON.parse(text);
    } catch {
        launchJson = undefined;
    }

    if (!launchJson) {
        launchJson = { version: '0.2.0', configurations: [config] };
    } else {
        if (!Array.isArray(launchJson.configurations)) launchJson.configurations = [];
        launchJson.configurations.push(config);
    }

    await vscode.workspace.fs.writeFile(ws, Buffer.from(JSON.stringify(launchJson, null, 4) + '\n', 'utf8'));
    const doc = await vscode.workspace.openTextDocument(ws);
    void vscode.window.showTextDocument(doc);
}
