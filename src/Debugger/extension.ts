'use strict';

import * as vscode from 'vscode';
import { PlangDebugAdapterDescriptorFactory } from './debugAdapterDescriptorFactory';
import { PlangDebugConfigurationProvider } from './configurationProvider';
import { addDebugConfiguration } from './configurations';
import { pickProcess } from './attachQuickPick';
import { Commands, ContextKeys, DebugType } from '../constants';
import { registerCommands, CommandInfo } from '../LanguageServer/ui';

/**
 * 调试器初始化 —— 对应 cpptools 的 Debugger/extension.ts。
 * 注册调试适配器描述工厂、配置提供器与调试相关命令。
 */
export function initializeDebugger(context: vscode.ExtensionContext): void {
    context.subscriptions.push(vscode.debug.registerDebugAdapterDescriptorFactory(DebugType, new PlangDebugAdapterDescriptorFactory()));
    context.subscriptions.push(vscode.debug.registerDebugConfigurationProvider(DebugType, new PlangDebugConfigurationProvider()));

    // 调试会话期间设置 plang.debugging（编辑标题栏按钮隐藏）
    context.subscriptions.push(vscode.debug.onDidStartDebugSession(session => {
        if (session.type === DebugType) {
            void vscode.commands.executeCommand('setContext', ContextKeys.Debugging, true);
            // 自动聚焦调试控制台（internalConsole 模式的程序输出可见）
            setTimeout(() => {
                void vscode.commands.executeCommand('workbench.debug.action.focusRepl');
            }, 500);
        }
    }));
    context.subscriptions.push(vscode.debug.onDidTerminateDebugSession(session => {
        if (session.type === DebugType) {
            void vscode.commands.executeCommand('setContext', ContextKeys.Debugging, false);
        }
    }));

    const commands: CommandInfo[] = [
        { id: Commands.AddDebugConfiguration, handler: () => void addDebugConfiguration() },
        { id: Commands.PickNativeProcess, handler: () => pickProcess(false) },
        { id: Commands.PickRemoteNativeProcess, handler: () => pickProcess(true) },
    ];
    registerCommands(context, commands);
}
