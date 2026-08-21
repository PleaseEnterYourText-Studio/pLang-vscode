'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from '../client';
import { plangDocumentSelector } from '../languageConfig';
import { toVscodeRange, lspSymbolKindToVscode, nestSymbols } from '../utils';
import { LspSymbol } from '../commonTypes';
import { logger } from '../../logger';

/** 文档符号（outline） —— 对应 cpptools 的 LanguageServer/Providers/documentSymbolProvider.ts */
export function registerDocumentSymbolProvider(context: vscode.ExtensionContext, client: PlangLanguageClient): void {
    context.subscriptions.push(vscode.languages.registerDocumentSymbolProvider(plangDocumentSelector, {
        provideDocumentSymbols: async (document, _token) => {
            const result = await client.request<LspSymbol[]>('textDocument/documentSymbol', {
                textDocument: { uri: document.uri.toString() },
            });
            if (!result) return [];
            const convert = (sym: LspSymbol): vscode.DocumentSymbol => {
                const ds = new vscode.DocumentSymbol(
                    sym.name,
                    '',
                    lspSymbolKindToVscode(sym.kind),
                    toVscodeRange(sym.range),
                    toVscodeRange(sym.selectionRange ?? sym.range),
                );
                if (sym.children) {
                    ds.children = sym.children.map(convert);
                }
                return ds;
            };
            return nestSymbols(result).map(convert);
        },
    }));
    logger.debug('document symbol provider registered');
}
