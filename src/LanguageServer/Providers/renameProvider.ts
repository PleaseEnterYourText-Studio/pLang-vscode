'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from '../client';
import { plangDocumentSelector } from '../languageConfig';
import { toVscodeRange } from '../utils';
import { logger } from '../../logger';

/** 重命名 —— 对应 cpptools 的 LanguageServer/Providers/renameProvider.ts */
export function registerRenameProvider(context: vscode.ExtensionContext, client: PlangLanguageClient): void {
    context.subscriptions.push(vscode.languages.registerRenameProvider(plangDocumentSelector, {
        prepareRename: (document, position) => {
            const word = document.getWordRangeAtPosition(position);
            if (!word) return undefined;
            return { range: word, placeholder: document.getText(word) };
        },
        provideRenameEdits: async (document, position, newName) => {
            const result = await client.request<any>('textDocument/rename', {
                textDocument: { uri: document.uri.toString() },
                position: { line: position.line, character: position.character },
                newName,
            });
            if (!result) return undefined;
            const edit = new vscode.WorkspaceEdit();
            const changes = result.changes ?? {};
            for (const uri of Object.keys(changes)) {
                for (const e of changes[uri]) {
                    edit.replace(vscode.Uri.parse(uri), toVscodeRange(e.range), e.newText);
                }
            }
            return edit;
        },
    }));
    logger.debug('rename provider registered');
}
