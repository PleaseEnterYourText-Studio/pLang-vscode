'use strict';

import * as vscode from 'vscode';
import { SshTargetsProvider } from './TargetsView/sshTargetsProvider';
import { SshHostNode } from './TargetsView/targetNodes';
import { SshTargetsViewId } from './TargetsView/common';
import { interactivelyAddHost, removeSshHost } from './sshHosts';
import { runRemoteCommand, remoteBuildActiveFile } from './sshCommandRunner';
import { PlangSettings } from '../LanguageServer/settings';
import { Commands, ContextKeys } from '../constants';
import { registerCommands, CommandInfo } from '../LanguageServer/ui';
import { logger } from '../logger';

/**
 * SSH 命令 —— 对应 cpptools 的 SSH/commands.ts。
 * 提供 SSH 目标视图与远程构建/运行命令。
 */
export function initializeSsh(context: vscode.ExtensionContext): void {
    const settings = new PlangSettings();
    const provider = new SshTargetsProvider(settings);

    context.subscriptions.push(vscode.window.createTreeView(SshTargetsViewId, { treeDataProvider: provider }));

    const commands: CommandInfo[] = [
        {
            id: Commands.SshAddHost,
            handler: async () => {
                await interactivelyAddHost();
            },
        },
        {
            id: Commands.SshRemoveHost,
            handler: (node?: SshHostNode) => {
                if (node) {
                    removeSshHost(node.name);
                    provider.refresh();
                }
            },
        },
        {
            id: Commands.SshRefresh,
            handler: () => {
                provider.refresh();
            },
        },
        {
            id: Commands.SshRunRemoteBuild,
            handler: (node?: SshHostNode) => {
                if (node) {
                    void remoteBuildActiveFile(node.host, node.compilerPath);
                }
            },
        },
        {
            id: Commands.SshRunRemoteProgram,
            handler: (node?: SshHostNode) => {
                if (node) {
                    void runRemoteCommand(node.host, './a.out', 'pLang 远程运行');
                }
            },
        },
    ];
    registerCommands(context, commands);

    // 视图可见性受设置控制（package.json views.when: plang.enableSshTargetsView）
    void vscode.commands.executeCommand('setContext', ContextKeys.EnableSshTargetsView, settings.enableSshTargetsView);
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('plang.enableSshTargetsView')) {
            void vscode.commands.executeCommand('setContext', ContextKeys.EnableSshTargetsView, new PlangSettings().enableSshTargetsView);
        }
    }));

    logger.debug('ssh targets initialized');
}
