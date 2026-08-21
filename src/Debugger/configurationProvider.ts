'use strict';

import * as vscode from 'vscode';
import * as path from 'path';
import { DebugType } from '../constants';
import { expandVariablesInObject } from '../expand';
import { getWorkspaceFolder } from '../common';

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
                config.program = defaultProgramPath(folder);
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

/** 无工作区（单文件模式）时，从活动 pLang 文件目录推断默认程序路径 */
function defaultProgramPath(folder: vscode.WorkspaceFolder | undefined): string {
    if (folder) {
        return '${workspaceFolder}/a.out';
    }
    const doc = vscode.window.activeTextEditor?.document;
    if (doc && doc.languageId === 'plang') {
        return path.join(path.dirname(doc.fileName), 'a.out');
    }
    return 'a.out';
}
