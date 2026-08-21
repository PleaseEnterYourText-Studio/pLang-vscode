'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from '../client';
import { plangDocumentSelector } from '../languageConfig';
import { toVscodeRange } from '../utils';
import { logger } from '../../logger';

/** 跳转定义 —— 对应 cpptools 的 LanguageServer/Providers/goToDefinitionProvider.ts */
export function registerGoToDefinitionProvider(context: vscode.ExtensionContext, client: PlangLanguageClient): void {
    context.subscriptions.push(vscode.languages.registerDefinitionProvider(plangDocumentSelector, {
        provideDefinition: async (document, position, _token) => {
            const result = await client.request<any>('textDocument/definition', {
                textDocument: { uri: document.uri.toString() },
                position: { line: position.line, character: position.character },
            });
            if (!result) return undefined;
            // lsp-server 可能返回单个 Location，也可能是 Location 数组
            const locs: any[] = Array.isArray(result) ? result : [result];
            const first = locs[0];
            if (!first || !first.uri || !first.range) return undefined;
            return new vscode.Location(vscode.Uri.parse(first.uri), toVscodeRange(first.range));
        },
    }));
    logger.debug('definition provider registered');
}
