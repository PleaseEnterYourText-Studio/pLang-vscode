'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from '../client';
import { plangDocumentSelector } from '../languageConfig';
import { logger } from '../../logger';

/** 悬停 —— 对应 cpptools 的 LanguageServer/Providers/HoverProvider.ts */
export function registerHoverProvider(context: vscode.ExtensionContext, client: PlangLanguageClient): void {
    context.subscriptions.push(vscode.languages.registerHoverProvider(plangDocumentSelector, {
        provideHover: async (document, position, _token) => {
            const result = await client.request<any>('textDocument/hover', {
                textDocument: { uri: document.uri.toString() },
                position: { line: position.line, character: position.character },
            });
            if (!result) return undefined;
            const contents = result.contents;
            let md: vscode.MarkdownString;
            if (typeof contents === 'string') {
                md = new vscode.MarkdownString(contents);
            } else if (contents && contents.kind === 'markdown') {
                md = new vscode.MarkdownString(contents.value ?? '');
            } else {
                md = new vscode.MarkdownString(JSON.stringify(contents));
            }
            md.supportThemeIcons = true;
            return new vscode.Hover(md);
        },
    }));
    logger.debug('hover provider registered');
}
