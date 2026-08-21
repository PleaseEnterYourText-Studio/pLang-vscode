'use strict';

import * as vscode from 'vscode';
import { DebugType } from '../constants';
import { expandVariablesInObject } from '../expand';

/**
 * 调试配置提供器 —— 对应 cpptools 的 Debugger/configurationProvider.ts。
 * 填充 launch/attach 配置的默认值，并显式展开 ${workspaceFolder} 等变量
 * （否则变量会原样传给 pdb，导致 CreateTarget 失败）。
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
        // 显式展开 ${workspaceFolder} / ${env:...} 等变量
        return expandVariablesInObject(config, folder);
    }
}
