'use strict';

import * as vscode from 'vscode';
import { Memento } from 'vscode';

/** 持久化状态 —— 对应 cpptools 的 LanguageServer/persistentState.ts */
export class PersistentState {
    private static globalState: Memento | undefined;
    private static workspaceState: Memento | undefined;

    static init(context: vscode.ExtensionContext): void {
        PersistentState.globalState = context.globalState;
        PersistentState.workspaceState = context.workspaceState;
    }

    static get<T>(key: string, defaultValue: T): T {
        return PersistentState.workspaceState?.get<T>(key, defaultValue) ?? defaultValue;
    }

    static set<T>(key: string, value: T): void {
        void PersistentState.workspaceState?.update(key, value);
    }

    static getGlobal<T>(key: string, defaultValue: T): T {
        return PersistentState.globalState?.get<T>(key, defaultValue) ?? defaultValue;
    }

    static setGlobal<T>(key: string, value: T): void {
        void PersistentState.globalState?.update(key, value);
    }
}
