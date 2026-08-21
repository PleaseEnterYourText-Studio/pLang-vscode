'use strict';

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { runProcess as runProcessImpl, ProcessResult } from './Utility/Process/process';

let extensionContext: vscode.ExtensionContext | undefined;

export function setExtensionContext(context: vscode.ExtensionContext): void {
    extensionContext = context;
}

export function getExtensionContext(): vscode.ExtensionContext | undefined {
    return extensionContext;
}

export function getExtensionPath(): string | undefined {
    return extensionContext?.extensionPath;
}

/** 当前工作区根目录（单根或多根的第一个） */
export function getWorkspaceFolder(uri?: vscode.Uri): vscode.WorkspaceFolder | undefined {
    if (uri) {
        const folder = vscode.workspace.getWorkspaceFolder(uri);
        if (folder) return folder;
    }
    const folders = vscode.workspace.workspaceFolders;
    return folders && folders.length > 0 ? folders[0] : undefined;
}

/** 当前活动编辑器中的 pLang 文件 */
export function getActivePlangDocument(): vscode.TextDocument | undefined {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return undefined;
    return editor.document.languageId === 'plang' ? editor.document : undefined;
}

export function fileExists(p: string): boolean {
    try {
        return fs.existsSync(p) && fs.statSync(p).isFile();
    } catch {
        return false;
    }
}

export function isExecutable(p: string): boolean {
    if (!fileExists(p)) return false;
    try {
        fs.accessSync(p, fs.constants.X_OK);
        return true;
    } catch {
        return false;
    }
}

/** 用 execFile 运行外部程序，返回 stdout/stderr（实现位于 Utility/Process/process.ts） */
export function runProcess(
    executable: string,
    args: string[],
    cwd?: string,
    env?: NodeJS.ProcessEnv,
): Promise<ProcessResult> {
    return runProcessImpl(executable, args, cwd, env);
}

export function isPlangFile(uri: vscode.Uri): boolean {
    return uri.fsPath.toLowerCase().endsWith('.plang');
}

