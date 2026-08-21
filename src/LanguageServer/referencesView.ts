'use strict';

import * as vscode from 'vscode';
import { ReferencesModel } from './referencesModel';
import { ReferencesTreeDataProvider } from './referencesTreeDataProvider';
import { getLanguageClient } from './extension';
import { logger } from '../logger';
import { Commands, ContextKeys, Views, LanguageId } from '../constants';
import { toVscodeRange } from './utils';

/**
 * 引用视图 —— 对应 cpptools 的 LanguageServer/referencesView.ts。
 * 在侧边栏“引用”容器展示最近一次查找引用的结果。
 */
export function initializeReferencesView(context: vscode.ExtensionContext): void {
    const model = new ReferencesModel();
    const provider = new ReferencesTreeDataProvider(model);

    const treeView = vscode.window.createTreeView(Views.ReferencesView, { treeDataProvider: provider, showCollapseAll: true });
    context.subscriptions.push(treeView);

    // 命令
    context.subscriptions.push(vscode.commands.registerCommand(Commands.ShowReferences, async () => {
        await showReferences(context, model, provider, treeView, false);
    }));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.PeekReferences, async () => {
        await showReferences(context, model, provider, treeView, true);
    }));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.ClearReferences, () => {
        model.clear();
        provider.refresh();
        void vscode.commands.executeCommand('setContext', ContextKeys.HasReferencesResults, false);
    }));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.OpenReferencesView, () => {
        void vscode.commands.executeCommand('workbench.view.extension.references-view');
    }));

    context.subscriptions.push(treeView.onDidChangeSelection(e => {
        const node = e.selection[0] as any;
        if (node?.location) {
            void vscode.window.showTextDocument(node.location.uri, { selection: node.location.range, preview: true });
        }
    }));
}

async function showReferences(
    context: vscode.ExtensionContext,
    model: ReferencesModel,
    provider: ReferencesTreeDataProvider,
    treeView: vscode.TreeView<any>,
    peekOnly: boolean,
): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== LanguageId) {
        void vscode.window.showInformationMessage('请将光标放在 pLang 文件的符号上。');
        return;
    }
    const client = getLanguageClient();
    if (!client) {
        void vscode.window.showWarningMessage('语言服务器未运行，无法查找引用。');
        return;
    }
    const position = editor.selection.active;
    const word = editor.document.getWordRangeAtPosition(position);
    const symbolName = word ? editor.document.getText(word) : '';
    if (!symbolName) {
        void vscode.window.showInformationMessage('请将光标放在符号上。');
        return;
    }

    logger.info(`查找引用: ${symbolName}`);
    let locations: vscode.Location[];
    try {
        const result = await client.request<any[]>('textDocument/references', {
            textDocument: { uri: editor.document.uri.toString() },
            position: { line: position.line, character: position.character },
            context: { includeDeclaration: true },
        });
        locations = (result ?? []).map(r => new vscode.Location(vscode.Uri.parse(r.uri), toVscodeRange(r.range)));
    } catch (e) {
        logger.error(`references request failed: ${e}`);
        void vscode.window.showErrorMessage(`查找引用失败: ${e}`);
        return;
    }

    if (peekOnly) {
        void vscode.commands.executeCommand('editor.action.peekLocations', editor.document.uri, position, locations, 'peek');
        return;
    }

    model.setReferences(symbolName, locations);
    provider.refresh();
    void vscode.commands.executeCommand('setContext', ContextKeys.HasReferencesResults, true);
    void vscode.commands.executeCommand('workbench.view.extension.references-view');
}
