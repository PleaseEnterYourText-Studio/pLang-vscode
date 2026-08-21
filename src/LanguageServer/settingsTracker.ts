'use strict';

import * as vscode from 'vscode';
import { logger } from '../logger';

/**
 * 设置跟踪 —— 对应 cpptools 的 LanguageServer/settingsTracker.ts。
 * 监听 plang.* 设置变更并派发回调（语言服务重启、日志级别等）。
 */
export class SettingsTracker {
    private disposables: vscode.Disposable[] = [];
    private listeners: Array<() => void> = [];

    constructor(private readonly context: vscode.ExtensionContext) {}

    /** 订阅设置变更（影响语言服务的设置变化时触发） */
    onDidChange(listener: () => void): void {
        this.listeners.push(listener);
    }

    start(): void {
        const handler = (e: vscode.ConfigurationChangeEvent) => {
            if (e.affectsConfiguration('plang')) {
                // 日志级别实时生效
                const level = vscode.workspace.getConfiguration('plang').get<string>('loggingLevel', 'Information');
                logger.setLevel(level);
                this.listeners.forEach(l => {
                    try { l(); } catch (err) { logger.error(`settings listener error: ${err}`); }
                });
            }
        };
        this.disposables.push(vscode.workspace.onDidChangeConfiguration(handler));
        this.context.subscriptions.push(...this.disposables);
    }
}
