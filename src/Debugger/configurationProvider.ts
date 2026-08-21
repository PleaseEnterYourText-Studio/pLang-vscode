'use strict';

import * as vscode from 'vscode';
import { DebugType } from '../constants';

/**
 * 调试配置提供器 —— 对应 cpptools 的 Debugger/configurationProvider.ts。
 * 填充 launch/attach 配置的默认值。
 */
export class PlangDebugConfigurationProvider implements vscode.DebugConfigurationProvider {
    resolveDebugConfiguration(
        folder: vscode.WorkspaceFolder | undefined,
        config: vscode.DebugConfiguration,
    ): vscode.ProviderResult<vscode.DebugConfiguration> {
        if (!config.type) {
            config.type = DebugType;
        }
        if (!config.name) {
            config.name = 'pLang 启动';
        }
        if (!config.request) {
            config.request = 'launch';
        }
        if (config.request === 'launch') {
            if (!config.program) {
                config.program = folder ? '${workspaceFolder}/a.out' : 'a.out';
            }
            if (!config.cwd) {
                config.cwd = folder ? '${workspaceFolder}' : undefined;
            }
            if (!config.args) {
                config.args = [];
            }
        }
        return config;
    }
}
