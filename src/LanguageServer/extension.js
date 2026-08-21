// 对应 cpptools 的 src/LanguageServer/extension.ts：LSP 与语言命令
'use strict';

const vscode = require('vscode');
const { LanguageClient, TransportKind } = require('vscode-languageclient/node');
const { PlangSettings } = require('./settings');

// 对应 cpptools 的 configPrefix
const configPrefix = 'pLang: ';

let client = null;
let languageServiceDisabled = false;

// 激活语言服务（对应 LanguageServer.activate：启动 LSP 客户端）
async function activate() {
    const settings = new PlangSettings(
        vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0 ? vscode.workspace.workspaceFolders[0].uri : undefined);
    if (settings.intelliSenseEngine === 'disabled' || !settings.lspEnabled) {
        languageServiceDisabled = true;
        await registerCommands(false);
        return;
    }

    const serverPath = settings.lspServerPath;
    const serverOptions = {
        run: { command: serverPath, transport: TransportKind.stdio },
        debug: { command: serverPath, transport: TransportKind.stdio }
    };
    const clientOptions = {
        documentSelector: [{ scheme: 'file', language: 'plang' }],
        synchronize: {}
    };
    client = new LanguageClient('plang', 'PLang Language Server', serverOptions, clientOptions);
    client.start();
    await registerCommands(true);
}

async function deactivate() {
    if (client) {
        await client.stop();
        client = null;
    }
}

// 对应 cpptools 的 registerCommands：命令（禁用时用 onDisabledCommand 占位）
async function registerCommands(enabled) {
    const onDisabledCommand = () => vscode.window.showErrorMessage('pLang language features are disabled. Enable plang.lspEnabled to use them.');

    // 配置命令（对应 C_Cpp.ConfigurationEditUI / ConfigurationEditJSON）
    vscode.commands.registerCommand('plang.ConfigurationEditUI', enabled ? onEditConfigurationUI : onDisabledCommand);
    vscode.commands.registerCommand('plang.ConfigurationEditJSON', enabled ? onEditConfigurationJSON : onDisabledCommand);

    // 错误波浪线（对应 C_Cpp.EnableErrorSquiggles / DisableErrorSquiggles）
    vscode.commands.registerCommand('plang.EnableErrorSquiggles', enabled ? onEnableSquiggles : onDisabledCommand);
    vscode.commands.registerCommand('plang.DisableErrorSquiggles', enabled ? onDisableSquiggles : onDisabledCommand);

    // 重新分析（对应 C_Cpp.RestartIntelliSenseForFile / RescanWorkspace）
    vscode.commands.registerCommand('plang.RestartAnalysisForFile', enabled ? onRestartAnalysis : onDisabledCommand);
    vscode.commands.registerCommand('plang.RescanWorkspace', enabled ? onRescanWorkspace : onDisabledCommand);

    // 选择配置（对应 C_Cpp.SelectIntelliSenseConfiguration）
    vscode.commands.registerCommand('plang.SelectConfiguration', enabled ? onSelectConfiguration : onDisabledCommand);

    // 生成注释（对应 C_Cpp.GenerateDoxygenComment）
    vscode.commands.registerCommand('plang.GenerateComment', enabled ? onGenerateComment : onDisabledCommand);
}

// 对应 cpptools 的 onEditConfigurationUI：打开设置面板
function onEditConfigurationUI() {
    vscode.commands.executeCommand('workbench.action.openSettings', 'plang');
}

// 对应 onEditConfigurationJSON：打开 workspace settings.json
function onEditConfigurationJSON() {
    const root = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
    if (!root) { vscode.window.showWarningMessage('请先打开一个文件夹'); return; }
    const fs = require('fs');
    const path = require('path');
    const vsDir = path.join(root.uri.fsPath, '.vscode');
    fs.mkdirSync(vsDir, { recursive: true });
    const sf = path.join(vsDir, 'settings.json');
    if (!fs.existsSync(sf)) {
        const settings = new PlangSettings(root.uri);
        fs.writeFileSync(sf, JSON.stringify({ 'plang.compilerPath': settings.compilerPath, 'plang.debuggerPath': settings.debuggerPath }, null, 2) + '\n');
    }
    vscode.workspace.openTextDocument(sf).then(d => vscode.window.showTextDocument(d));
}

// 对应 onEnableSquiggles / onDisableSquiggles
function onEnableSquiggles() {
    const settings = new PlangSettings();
    settings.settings.update('errorSquiggles', 'enabled', vscode.ConfigurationTarget.Global);
    if (client) client.sendNotification('workspace/didChangeConfiguration', { settings: null });
}
function onDisableSquiggles() {
    const settings = new PlangSettings();
    settings.settings.update('errorSquiggles', 'disabled', vscode.ConfigurationTarget.Global);
    if (client) client.sendNotification('workspace/didChangeConfiguration', { settings: null });
}

// 对应 onRestartIntelliSenseForFile：重开文档触发重新分析
function onRestartAnalysis() {
    const editor = vscode.window.activeTextEditor;
    if (editor && editor.document.languageId === 'plang' && client) {
        const doc = editor.document;
        client.sendNotification('textDocument/didClose', { textDocument: { uri: doc.uri.toString() } });
        client.sendNotification('textDocument/didOpen', { textDocument: { uri: doc.uri.toString(), languageId: 'plang', version: doc.version + 1, text: doc.getText() } });
    }
}

function onRescanWorkspace() {
    if (!client) return;
    for (const doc of vscode.workspace.textDocuments) {
        if (doc.languageId === 'plang') {
            client.sendNotification('textDocument/didClose', { textDocument: { uri: doc.uri.toString() } });
            client.sendNotification('textDocument/didOpen', { textDocument: { uri: doc.uri.toString(), languageId: 'plang', version: doc.version + 1, text: doc.getText() } });
        }
    }
}

// 对应 onSelectIntelliSenseConfiguration：快速选择编译器
async function onSelectConfiguration() {
    const { execSync } = require('child_process');
    const candidates = [];
    try { const r = execSync('which plc', { encoding: 'utf8' }).trim(); if (r) candidates.push(r); } catch (e) {}
    const settings = new PlangSettings();
    candidates.push(settings.compilerPath);
    const pick = await vscode.window.showQuickPick(candidates, { placeHolder: '选择 plc 编译器' });
    if (!pick) return;
    await settings.settings.update('compilerPath', pick, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage('编译器已设置为: ' + pick);
}

// 对应 onGenerateDoxygenComment：插入注释
function onGenerateComment() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    const settings = new PlangSettings();
    const fmt = settings.getAsString('commentFormat', 'doc');
    const snippet = fmt === 'doc' ? '/*\n * $0\n */' : '// $0';
    editor.insertSnippet(new vscode.SnippetString(snippet), editor.selection.active);
}

module.exports = { activate, deactivate, registerCommands, configPrefix };
