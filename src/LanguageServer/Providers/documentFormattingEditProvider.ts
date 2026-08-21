'use strict';

import * as vscode from 'vscode';
import { plangDocumentSelector } from '../languageConfig';
import { PlangSettings } from '../settings';
import { logger } from '../../logger';

/**
 * 文档格式化 —— 对应 cpptools 的 LanguageServer/Providers/documentFormattingEditProvider.ts。
 * pLang 语言服务器不提供格式化，扩展实现基于花括号深度的缩进整理（保守，不改动 token）。
 */
export function registerDocumentFormattingEditProvider(context: vscode.ExtensionContext): void {
    if (!new PlangSettings().formattingEnabled) return;
    context.subscriptions.push(vscode.languages.registerDocumentFormattingEditProvider(plangDocumentSelector, {
        provideDocumentFormattingEdits: (document) => formatDocument(document),
    }));
    logger.debug('formatting provider registered');
}

export function formatDocument(document: vscode.TextDocument): vscode.TextEdit[] {
    const edits: vscode.TextEdit[] = [];
    let depth = 0;
    const lines = document.getText().split(/\r?\n/);
    for (let i = 0; i < lines.length; ++i) {
        const raw = lines[i];
        const trimmed = raw.trim();
        if (trimmed.startsWith('}') || trimmed.startsWith(')')) {
            depth = Math.max(0, depth - 1);
        }
        const indent = '\t'.repeat(depth);
        if (raw !== indent + trimmed && trimmed.length > 0) {
            const start = new vscode.Position(i, 0);
            const end = new vscode.Position(i, raw.length);
            edits.push(vscode.TextEdit.replace(new vscode.Range(start, end), indent + trimmed));
        }
        for (let c = 0; c < trimmed.length; ++c) {
            const ch = trimmed[c];
            if (ch === '{') depth++;
            else if (ch === '}') depth = Math.max(0, depth - 1);
        }
    }
    return edits;
}
