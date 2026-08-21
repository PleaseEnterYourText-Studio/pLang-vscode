'use strict';

import * as vscode from 'vscode';

/**
 * 引用数据模型 —— 对应 cpptools 的 LanguageServer/referencesModel.ts。
 * 保存最近一次“查找所有引用”的结果，供引用视图展示。
 */
export class ReferencesModel {
    private locations: vscode.Location[] = [];
    private symbolName: string = '';

    setReferences(symbolName: string, locations: vscode.Location[]): void {
        this.symbolName = symbolName;
        this.locations = locations;
    }

    clear(): void {
        this.locations = [];
        this.symbolName = '';
    }

    get isEmpty(): boolean {
        return this.locations.length === 0;
    }

    get count(): number {
        return this.locations.length;
    }

    get name(): string {
        return this.symbolName;
    }

    get all(): vscode.Location[] {
        return this.locations;
    }

    /** 按文件分组：uri → locations[] */
    groupByFile(): Map<string, vscode.Location[]> {
        const map = new Map<string, vscode.Location[]>();
        for (const loc of this.locations) {
            const key = loc.uri.toString();
            let list = map.get(key);
            if (!list) {
                list = [];
                map.set(key, list);
            }
            list.push(loc);
        }
        return map;
    }
}
