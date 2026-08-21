'use strict';

import * as vscode from 'vscode';
import { LocalMachineNode, SshHostNode, SshTargetNode } from './targetNodes';
import { PlangSettings, SshHost } from '../../LanguageServer/settings';

/** SSH 目标树数据源 —— 对应 cpptools 的 SSH/TargetsView/sshTargetsProvider.ts */
export class SshTargetsProvider implements vscode.TreeDataProvider<SshTargetNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<SshTargetNode | undefined | null | void> = new vscode.EventEmitter();
    readonly onDidChangeTreeData: vscode.Event<SshTargetNode | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private readonly settings: PlangSettings) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: SshTargetNode): vscode.TreeItem {
        return element;
    }

    getChildren(element?: SshTargetNode): SshTargetNode[] {
        if (element) return [];
        const nodes: SshTargetNode[] = [new LocalMachineNode()];
        const hosts: SshHost[] = this.settings.sshHosts ?? [];
        for (const h of hosts) {
            nodes.push(new SshHostNode(h.name, h.host, h.platform, h.compilerPath));
        }
        return nodes;
    }
}
