'use strict';

import * as vscode from 'vscode';
import { PlangSettings, SshHost } from '../LanguageServer/settings';
import { logger } from '../logger';

/**
 * SSH 主机存储 —— 对应 cpptools 的 SSH/sshHosts.ts。
 * 主机列表保存在设置 plang.sshHosts 中。
 */
export function getSshHosts(): SshHost[] {
    return new PlangSettings().sshHosts ?? [];
}

export function addSshHost(host: SshHost): void {
    const hosts = getSshHosts();
    hosts.push(host);
    saveSshHosts(hosts);
}

export function removeSshHost(name: string): void {
    const hosts = getSshHosts().filter(h => h.name !== name);
    saveSshHosts(hosts);
}

export function saveSshHosts(hosts: SshHost[]): void {
    void vscode.workspace.getConfiguration('plang').update('sshHosts', hosts, vscode.ConfigurationTarget.Workspace);
    logger.info(`ssh hosts saved: ${hosts.map(h => h.name).join(', ')}`);
}

/** 交互式添加主机 —— 对应 cpptools 的 SSH/commandInteractors.ts */
export async function interactivelyAddHost(): Promise<void> {
    const name = await vscode.window.showInputBox({ prompt: '主机显示名', placeHolder: '例如: 树莓派' });
    if (!name) return;
    const host = await vscode.window.showInputBox({ prompt: 'SSH 地址 (user@host)', placeHolder: '例如: pi@192.168.1.10' });
    if (!host) return;
    const platform = await vscode.window.showQuickPick(['Linux', 'macOS', 'Windows'], { placeHolder: '远程平台' });
    addSshHost({ name, host, platform: platform ?? 'Linux' });
    void vscode.commands.executeCommand('plang.ssh.refresh');
}
