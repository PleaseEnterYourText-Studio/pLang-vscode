'use strict';

import * as vscode from 'vscode';

/** 命令注册辅助 —— 对应 cpptools 的 LanguageServer/ui.ts */

export interface CommandInfo {
    id: string;
    handler: (...args: any[]) => any;
    thisArg?: any;
}

export function createCommand(info: CommandInfo): vscode.Disposable {
    return vscode.commands.registerCommand(info.id, info.handler, info.thisArg);
}

export function registerCommands(context: vscode.ExtensionContext, commands: CommandInfo[]): void {
    for (const info of commands) {
        context.subscriptions.push(createCommand(info));
    }
}

/** 在状态栏显示一条短消息 */
export function showStatusMessage(message: string): void {
    void vscode.window.setStatusBarMessage(message);
}
