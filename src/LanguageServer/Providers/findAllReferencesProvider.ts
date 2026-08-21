'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from '../client';
import { plangDocumentSelector } from '../languageConfig';
import { toVscodeRange } from '../utils';
import { logger } from '../../logger';

/** 查找引用 —— 对应 cpptools 的 LanguageServer/Providers/findAllReferencesProvider.ts */
export function registerFindAllReferencesProvider(context: vscode.ExtensionContext, client: PlangLanguageClient): void {
    context.subscriptions.push(vscode.languages.registerReferenceProvider(plangDocumentSelector, {
        provideReferences: async (document, position, refContext, _token) => {
            const result = await client.request<any[]>('textDocument/references', {
                textDocument: { uri: document.uri.toString() },
                position: { line: position.line, character: position.character },
                context: { includeDeclaration: refContext.includeDeclaration },
            });
            if (!result) return [];
            return result.map(r => new vscode.Location(vscode.Uri.parse(r.uri), toVscodeRange(r.range)));
        },
    }));
    logger.debug('references provider registered');
}
