'use strict';

import * as vscode from 'vscode';
import { ReferencesModel } from './referencesModel';

/**
 * 引用树数据源 —— 对应 cpptools 的 LanguageServer/referencesTreeDataProvider.ts。
 * 树结构：文件节点 → 引用位置节点。
 */
export class ReferencesTreeDataProvider implements vscode.TreeDataProvider<ReferenceNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<ReferenceNode | undefined | null | void> = new vscode.EventEmitter();
    readonly onDidChangeTreeData: vscode.Event<ReferenceNode | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private readonly model: ReferencesModel) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: ReferenceNode): vscode.TreeItem {
        return element;
    }

    getChildren(element?: ReferenceNode): ReferenceNode[] {
        if (!element) {
            // 根：文件节点
            const nodes: ReferenceNode[] = [];
            for (const [uri, locations] of this.model.groupByFile()) {
                nodes.push(new FileNode(vscode.Uri.parse(uri), locations));
            }
            return nodes.sort((a, b) => String(a.label).localeCompare(String(b.label)));
        }
        if (element instanceof FileNode) {
            return element.locations.map(loc => new LocationNode(loc));
        }
        return [];
    }
}

export abstract class ReferenceNode extends vscode.TreeItem {
    abstract get location(): vscode.Location | undefined;
}

export class FileNode extends ReferenceNode {
    constructor(public readonly uri: vscode.Uri, public readonly locations: vscode.Location[]) {
        super(uri.fsPath);
        this.label = vscode.workspace.asRelativePath(uri);
        this.description = `${locations.length} 处引用`;
        this.collapsibleState = vscode.TreeItemCollapsibleState.Collapsed;
        this.iconPath = vscode.ThemeIcon.File;
        this.contextValue = 'referenceFile';
    }

    get location(): vscode.Location | undefined {
        return undefined;
    }
}

export class LocationNode extends ReferenceNode {
    constructor(public readonly loc: vscode.Location) {
        super('');
        const line = loc.range.start.line;
        this.label = `第 ${line + 1} 行`;
        this.description = lineText(loc);
        this.collapsibleState = vscode.TreeItemCollapsibleState.None;
        this.iconPath = new vscode.ThemeIcon('references');
        this.command = {
            command: 'vscode.open',
            title: '打开',
            arguments: [loc.uri, { selection: loc.range }],
        };
        this.contextValue = 'referenceLocation';
    }

    get location(): vscode.Location | undefined {
        return this.loc;
    }
}

function lineText(loc: vscode.Location): string {
    const doc = vscode.workspace.textDocuments.find(d => d.uri.toString() === loc.uri.toString());
    if (doc) {
        const line = doc.lineAt(loc.range.start.line);
        return line.text.trim().slice(0, 80);
    }
    return '';
}
