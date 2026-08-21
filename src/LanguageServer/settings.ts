'use strict';

import * as vscode from 'vscode';
import { Settings } from '../constants';
import { getActiveConfiguration } from './configurations';

export interface SshHost {
    name: string;
    host: string;
    platform?: string;
    compilerPath?: string;
}

/**
 * pLang 设置访问器 —— 对应 cpptools 的 LanguageServer/settings.ts。
 * 合并 plang.* 设置与 plang_properties.json 当前配置。
 */
export class PlangSettings {
    constructor(public readonly resource?: vscode.Uri) {}

    private get<T>(key: string, defaultValue: T): T {
        return vscode.workspace.getConfiguration('plang', this.resource).get<T>(key, defaultValue);
    }

    get compilerPath(): string {
        return this.get<string>(Settings.CompilerPath, '');
    }

    get debuggerPath(): string {
        return this.get<string>(Settings.DebuggerPath, '');
    }

    get lspServerPath(): string {
        return this.get<string>(Settings.LspServerPath, '');
    }

    get intelliSenseEngine(): string {
        return this.get<string>(Settings.IntelliSenseEngine, 'default');
    }

    get includePath(): string[] {
        const configured = getActiveConfiguration()?.includePath;
        if (configured && configured.length > 0) return configured;
        return this.get<string[]>(Settings.IncludePath, ['${workspaceFolder}/**']);
    }

    get defines(): string[] {
        const configured = getActiveConfiguration()?.defines;
        if (configured) return configured;
        return this.get<string[]>(Settings.Defines, []);
    }

    get optimizationLevel(): string {
        return getActiveConfiguration()?.optimizationLevel ?? this.get<string>(Settings.OptimizationLevel, '-O2');
    }

    get loggingLevel(): string {
        return this.get<string>(Settings.LoggingLevel, 'Information');
    }

    get formattingEnabled(): boolean {
        return this.get<boolean>(Settings.FormattingEnabled, true);
    }

    get suggestSnippets(): boolean {
        return this.get<boolean>(Settings.SuggestSnippets, true);
    }

    get enableSshTargetsView(): boolean {
        return this.get<boolean>(Settings.EnableSshTargetsView, false);
    }

    get sshHosts(): SshHost[] {
        return this.get<SshHost[]>(Settings.SshHosts, []);
    }
}
