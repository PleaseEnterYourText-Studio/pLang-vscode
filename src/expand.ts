'use strict';

import * as vscode from 'vscode';
import { getWorkspaceFolder } from './common';

/** 把 ${workspaceFolder} / ${workspaceFolderName} / ${workspaceRoot} / ${env:...} 展开 —— 对应 cpptools 的 expand.ts */
export function expandVariables(value: string, folder?: vscode.WorkspaceFolder): string {
    const ws = folder ?? getWorkspaceFolder();
    const workspaceFolder = ws ? ws.uri.fsPath : '';
    const workspaceFolderName = ws ? ws.name : '';
    return value
        .replace(/\$\{workspaceFolder\}/g, workspaceFolder)
        .replace(/\$\{workspaceFolderName\}/g, workspaceFolderName)
        .replace(/\$\{workspaceRoot\}/g, workspaceFolder)
        .replace(/\$\{env:([^}]+)\}/g, (_, name: string) => process.env[name] ?? '');
}

export function expandVariablesInArray(values: string[], folder?: vscode.WorkspaceFolder): string[] {
    return values.map(v => expandVariables(v, folder));
}

export function expandVariablesInObject<T>(obj: T, folder?: vscode.WorkspaceFolder): T {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'string') return expandVariables(obj, folder) as unknown as T;
    if (Array.isArray(obj)) return obj.map(o => expandVariablesInObject(o, folder)) as unknown as T;
    if (typeof obj === 'object') {
        const out: Record<string, unknown> = {};
        for (const key of Object.keys(obj as Record<string, unknown>)) {
            out[key] = expandVariablesInObject((obj as Record<string, unknown>)[key], folder);
        }
        return out as unknown as T;
    }
    return obj;
}
