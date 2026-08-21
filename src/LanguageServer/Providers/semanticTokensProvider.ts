'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from '../client';
import { plangDocumentSelector } from '../languageConfig';
import { buildSemanticTokensLegend, semanticTokenModifiers, semanticTokenTypes } from '../utils';
import { logger } from '../../logger';

/**
 * 语义着色 —— 对应 cpptools 的 LanguageServer/Providers/semanticTokensProvider.ts。
 * lsp-server 返回 delta 编码的 token 数据，解码后交给 SemanticTokensBuilder。
 */
export function registerSemanticTokensProvider(context: vscode.ExtensionContext, client: PlangLanguageClient): void {
    const legend = buildSemanticTokensLegend();
    context.subscriptions.push(vscode.languages.registerDocumentSemanticTokensProvider(plangDocumentSelector, {
        provideDocumentSemanticTokens: async (document, _token) => {
            const result = await client.request<any>('textDocument/semanticTokens/full', {
                textDocument: { uri: document.uri.toString() },
            });
            const data: number[] = result?.data ?? [];
            const builder = new vscode.SemanticTokensBuilder(legend);
            let prevLine = 0;
            let prevChar = 0;
            for (let i = 0; i + 4 < data.length; i += 5) {
                const deltaLine = data[i];
                const deltaChar = data[i + 1];
                const length = data[i + 2];
                const typeIdx = data[i + 3];
                const modIdx = data[i + 4];
                prevLine += deltaLine;
                prevChar = deltaLine === 0 ? prevChar + deltaChar : deltaChar;
                builder.push(prevLine, prevChar, length, typeIdx, modIdx);
            }
            return builder.build();
        },
    }, legend));
    logger.debug('semantic tokens provider registered');
}
