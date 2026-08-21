'use strict';

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

/** 调试工具 —— 对应 cpptools 的 Debugger/utils.ts */

/** 从 launch.json 中查找给定配置 */
export function findLaunchConfiguration(name: string, folder?: vscode.WorkspaceFolder): vscode.DebugConfiguration | undefined {
    const wsFolder = folder ?? vscode.workspace.workspaceFolders?.[0];
    if (!wsFolder) return undefined;
    const launchPath = path.join(wsFolder.uri.fsPath, '.vscode', 'launch.json');
    if (!fs.existsSync(launchPath)) return undefined;
    try {
        const launchJson = JSON.parse(fs.readFileSync(launchPath, 'utf8')) as { configurations?: vscode.DebugConfiguration[] };
        return launchJson.configurations?.find(c => c.name === name);
    } catch {
        return undefined;
    }
}

/** 解析环境变量文件（.env 风格，保留字段） */
export function parseEnvironmentFile(filePath: string): Record<string, string> {
    const env: Record<string, string> = {};
    if (!fs.existsSync(filePath)) return env;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq < 0) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        env[key] = value;
    }
    return env;
}
