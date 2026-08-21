'use strict';

import * as vscode from 'vscode';

/** SSH 目标视图节点 —— 对应 cpptools 的 SSH/TargetsView/targetNodes.ts */

export type SshTargetNode = LocalMachineNode | SshHostNode;

export class LocalMachineNode extends vscode.TreeItem {
    constructor() {
        super('本机 (Local)');
        this.description = '当前设备';
        this.collapsibleState = vscode.TreeItemCollapsibleState.None;
        this.iconPath = new vscode.ThemeIcon('vm');
        this.contextValue = 'sshLocal';
    }
}

export class SshHostNode extends vscode.TreeItem {
    constructor(
        public readonly name: string,
        public readonly host: string,
        public readonly platform?: string,
        public readonly compilerPath?: string,
    ) {
        super(name);
        this.description = host;
        this.collapsibleState = vscode.TreeItemCollapsibleState.None;
        this.iconPath = new vscode.ThemeIcon('remote');
        this.contextValue = 'sshHost';
    }
}
