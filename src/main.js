// 对应 cpptools 的 src/main.ts：扩展激活入口
'use strict';

const vscode = require('vscode');
const DebuggerExtension = require('./Debugger/extension');
const LanguageServer = require('./LanguageServer/extension');
const util = require('./common');
const { PlangSettings } = require('./LanguageServer/settings');
const { PlangBuildTaskProvider } = require('./LanguageServer/taskProvider');

const disposables = [];
let languageServiceDisabled = false;

// 对应 main.ts 的 activate
async function activate(context) {
    util.setExtensionContext(context);

    // 初始化调试扩展（对应 DebuggerExtension.initialize）
    await DebuggerExtension.initialize(context);

    // 设置检查（对应 CppSettings + intelliSenseEngine 判断）
    const settings = new PlangSettings(
        vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0 ? vscode.workspace.workspaceFolders[0].uri : undefined);

    // 语言服务开关（对应 intelliSenseEngine === 'disabled'）
    let currentIntelliSenseEngineValue = settings.intelliSenseEngine;
    disposables.push(vscode.workspace.onDidChangeConfiguration(() => {
        const newSettings = new PlangSettings(
            vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0 ? vscode.workspace.workspaceFolders[0].uri : undefined);
        if (newSettings.intelliSenseEngine !== currentIntelliSenseEngineValue) {
            if (currentIntelliSenseEngineValue === 'disabled') {
                currentIntelliSenseEngineValue = newSettings.intelliSenseEngine;
                languageServiceDisabled = false;
                LanguageServer.activate();
            } else {
                languageServiceDisabled = true;
                vscode.window.showInformationMessage('plang.intelliSenseEngine 已变更，请重新加载窗口生效。', '重新加载').then(choice => {
                    if (choice === '重新加载') vscode.commands.executeCommand('workbench.action.reloadWindow');
                });
            }
        }
    }));

    // 注册构建任务（对应 cppBuildTaskProvider）
    const buildTaskProvider = new PlangBuildTaskProvider();
    disposables.push(vscode.tasks.registerTaskProvider(PlangBuildTaskProvider.PlangBuildScriptType, buildTaskProvider));

    // 激活语言服务
    if (settings.intelliSenseEngine !== 'disabled' && settings.lspEnabled) {
        await LanguageServer.activate();
    } else {
        languageServiceDisabled = true;
        await LanguageServer.registerCommands(false);
    }
}

// 对应 main.ts 的 deactivate
async function deactivate() {
    DebuggerExtension.dispose();
    disposables.forEach(d => d.dispose());
    if (languageServiceDisabled) {
        return;
    }
    await LanguageServer.deactivate();
}

module.exports = { activate, deactivate };
