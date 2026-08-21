'use strict';

import * as vscode from 'vscode';
import { ClientCollection } from './clientCollection';
import { PlangLanguageClient } from './client';
import { resolveToolchainPath } from './configurations';
import { PlangSettings } from './settings';
import { logger } from '../logger';
import { LanguageId } from '../constants';
import { getWorkspaceFolder } from '../common';

import { registerHoverProvider } from './Providers/HoverProvider';
import { registerGoToDefinitionProvider } from './Providers/goToDefinitionProvider';
import { registerRenameProvider } from './Providers/renameProvider';
import { registerDocumentSymbolProvider } from './Providers/documentSymbolProvider';
import { registerFindAllReferencesProvider } from './Providers/findAllReferencesProvider';
import { registerSemanticTokensProvider } from './Providers/semanticTokensProvider';
import { registerDocumentFormattingEditProvider } from './Providers/documentFormattingEditProvider';

/**
 * 语言服务 —— 对应 cpptools 的 LanguageServer/extension.ts。
 * 启动 lsp-server，同步文档，发布诊断，注册各 Provider。
 */
let collection: ClientCollection | undefined;
let diagnostics: vscode.DiagnosticCollection | undefined;
let disposables: vscode.Disposable[] = [];
let active = false;
let contextRef: vscode.ExtensionContext | undefined;

export async function activateLanguageService(context: vscode.ExtensionContext): Promise<void> {
    contextRef = context;
    const settings = new PlangSettings();
    if (settings.intelliSenseEngine === 'disabled') {
        logger.info('IntelliSense engine disabled via plang.intelliSenseEngine');
        return;
    }
    const serverPath = resolveToolchainPath('lsp');
    if (!serverPath) {
        logger.warning('lsp-server not found; IntelliSense disabled. Configure plang.lspServerPath.');
        void vscode.window.showWarningMessage(
            '未找到 pLang 语言服务器 (lsp-server)。请在设置中配置 plang.lspServerPath。',
            '打开设置',
        ).then(choice => {
            if (choice === '打开设置') void vscode.commands.executeCommand('workbench.action.openSettings', 'plang.lspServerPath');
        });
        return;
    }

    diagnostics = vscode.languages.createDiagnosticCollection('plang');
    context.subscriptions.push(diagnostics);

    collection = new ClientCollection(serverPath);
    const folder = getWorkspaceFolder();
    const rootUri = folder ? folder.uri.toString() : undefined;
    await collection.start(rootUri);
    active = true;
    logger.info(`language server started: ${serverPath}`);

    const client = collection.current!;
    client.onNotification('textDocument/publishDiagnostics', (params: any) => {
        onPublishDiagnostics(params);
    });

    // 文档同步（全量）
    disposables.push(vscode.workspace.onDidOpenTextDocument(doc => {
        if (doc.languageId !== LanguageId) return;
        collection?.getClient()?.sendDidOpen(doc.uri.toString(), doc.getText(), doc.version);
    }));
    disposables.push(vscode.workspace.onDidChangeTextDocument(ev => {
        if (ev.document.languageId !== LanguageId) return;
        collection?.getClient()?.sendDidChange(ev.document.uri.toString(), ev.document.getText(), ev.document.version);
    }));
    disposables.push(vscode.workspace.onDidCloseTextDocument(doc => {
        if (doc.languageId !== LanguageId) return;
        collection?.getClient()?.sendDidClose(doc.uri.toString());
        diagnostics?.delete(doc.uri);
    }));
    context.subscriptions.push(...disposables);

    // 注册 Providers
    registerHoverProvider(context, client);
    registerGoToDefinitionProvider(context, client);
    registerRenameProvider(context, client);
    registerDocumentSymbolProvider(context, client);
    registerFindAllReferencesProvider(context, client);
    registerSemanticTokensProvider(context, client);
    registerDocumentFormattingEditProvider(context);

    logger.info('pLang language service activated');
}

/** 注册语言模型工具（Copilot Chat），API 不可用时静默跳过 */
export function registerLanguageModelToolsSafe(context: vscode.ExtensionContext): void {
    const { registerLanguageModelTools } = require('./lmTool') as typeof import('./lmTool');
    registerLanguageModelTools(context);
}

export async function deactivateLanguageService(): Promise<void> {
    active = false;
    for (const d of disposables) { d.dispose(); }
    disposables = [];
    collection?.stop();
    collection = undefined;
    diagnostics?.clear();
    logger.info('pLang language service deactivated');
}

export async function restartLanguageService(): Promise<void> {
    logger.info('restarting language service');
    await deactivateLanguageService();
    if (contextRef) {
        await activateLanguageService(contextRef);
    }
}

export function languageServiceRunning(): boolean {
    return active && !!collection?.isRunning;
}

export function getLanguageClient(): PlangLanguageClient | undefined {
    return collection?.getClient();
}

function onPublishDiagnostics(params: any): void {
    if (!diagnostics) return;
    const uri = params?.uri as string | undefined;
    if (!uri) return;
    const diags: vscode.Diagnostic[] = (params.diagnostics ?? []).map((d: any) => {
        const { toVscodeRange, lspSeverityToVscode } = require('./utils') as typeof import('./utils');
        const diagnostic = new vscode.Diagnostic(
            toVscodeRange(d.range),
            d.message ?? '未知错误',
            lspSeverityToVscode(d.severity),
        );
        if (d.code !== undefined) diagnostic.code = String(d.code);
        diagnostic.source = 'plang';
        return diagnostic;
    });
    diagnostics.set(vscode.Uri.parse(uri), diags);
    logger.trace(`publishDiagnostics: ${uri} (${diags.length})`);
}
