'use strict';

import * as vscode from 'vscode';
import { setExtensionContext } from './common';
import { logger } from './logger';
import { Commands, ContextKeys, LanguageId } from './constants';
import { PlangSettings } from './LanguageServer/settings';
import { initializeTasks, installCompiler, createNewFile, openDocumentation } from './LanguageServer/taskProvider';
import { editConfigurationsJson, selectConfiguration, resetDatabase, logDiagnostics } from './LanguageServer/configurations';
import { editConfigurationsUI } from './LanguageServer/settingsPanel';
import { initializeReferencesView } from './LanguageServer/referencesView';
import {
    activateLanguageService,
    deactivateLanguageService,
    restartLanguageService,
} from './LanguageServer/extension';
import { initializeDebugger } from './Debugger/extension';
import { initializeSsh } from './SSH/commands';

let extensionContext: vscode.ExtensionContext | undefined;

// 对应 cpptools 的 main.ts：扩展激活入口
export async function activate(context: vscode.ExtensionContext): Promise<void> {
    extensionContext = context;
    setExtensionContext(context);

    const settings = new PlangSettings();
    logger.init(settings.loggingLevel);
    logger.info('pLang extension activating');

    // 语言服务开关（对应 intelliSenseEngine 设置）
    let currentEngine = settings.intelliSenseEngine;
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('plang.intelliSenseEngine')) {
            const newEngine = new PlangSettings().intelliSenseEngine;
            if (newEngine !== currentEngine) {
                currentEngine = newEngine;
                if (newEngine === 'disabled') {
                    void deactivateLanguageService();
                    void vscode.window.showInformationMessage('pLang IntelliSense 已禁用。');
                } else {
                    void restartLanguageService();
                }
            }
        }
    }));

    // 初始化调试器（对应 DebuggerExtension.initialize）
    initializeDebugger(context);

    // 初始化构建任务与构建/运行/调试命令
    initializeTasks(context);

    // 激活语言服务
    if (settings.intelliSenseEngine !== 'disabled') {
        await activateLanguageService(context);
    }

    // 引用视图
    initializeReferencesView(context);

    // SSH 目标视图
    initializeSsh(context);

    // 语言模型工具（Copilot Chat，可选）
    const { registerLanguageModelToolsSafe } = require('./LanguageServer/extension') as typeof import('./LanguageServer/extension');
    registerLanguageModelToolsSafe(context);

    // 配置命令
    context.subscriptions.push(vscode.commands.registerCommand(Commands.EditConfigurationsUI, () => editConfigurationsUI()));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.EditConfigurationsJSON, () => void editConfigurationsJson()));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.SelectConfiguration, () => void selectConfiguration()));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.ResetDatabase, () => resetDatabase()));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.LogDiagnostics, () => logDiagnostics()));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.ShowOutputChannel, () => logger.show()));
    context.subscriptions.push(vscode.commands.registerCommand(Commands.RenameSymbol, () => void vscode.commands.executeCommand('editor.action.rename')));
    // 注意：InstallCompiler / CreateNewFile / OpenDocumentation 由 initializeTasks 注册，避免重复

    // 自测钩子（环境变量 PLANG_SELFTEST=1 时启用）
    const { maybeRunSelfTest } = require('./testHook') as typeof import('./testHook');
    maybeRunSelfTest(context);
    // 设置 plang.isSourceFile 上下文（编辑标题栏 运行/调试 按钮显示条件）
    const updateSourceFileContext = () => {
        const editor = vscode.window.activeTextEditor;
        const isPlang = !!editor && editor.document.languageId === LanguageId;
        void vscode.commands.executeCommand('setContext', ContextKeys.IsSourceFile, isPlang);
    };
    updateSourceFileContext();
    context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(() => updateSourceFileContext()));
    context.subscriptions.push(vscode.workspace.onDidOpenTextDocument(() => updateSourceFileContext()));
    context.subscriptions.push(vscode.workspace.onDidCloseTextDocument(() => updateSourceFileContext()));

    // SSH 目标视图开关
    void vscode.commands.executeCommand('setContext', ContextKeys.EnableSshTargetsView, settings.enableSshTargetsView);
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('plang.enableSshTargetsView')) {
            void vscode.commands.executeCommand('setContext', ContextKeys.EnableSshTargetsView, new PlangSettings().enableSshTargetsView);
        }
    }));

    logger.info('pLang extension activated');
}

export async function deactivate(): Promise<void> {
    logger.info('pLang extension deactivating');
    await deactivateLanguageService();
}
