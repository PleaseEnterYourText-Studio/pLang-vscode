'use strict';

import * as vscode from 'vscode';
import { resolveToolchainPath } from '../LanguageServer/configurations';
import { logger } from '../logger';

/**
 * pLang 调试适配器描述工厂 —— 对应 cpptools 的 Debugger/debugAdapterDescriptorFactory.ts。
 * 以 DAP 模式启动 pdb（pdb --dap）。
 */
export class PlangDebugAdapterDescriptorFactory implements vscode.DebugAdapterDescriptorFactory {
    createDebugAdapterDescriptor(
        _session: vscode.DebugSession,
        _executable: vscode.DebugAdapterExecutable | undefined,
    ): vscode.ProviderResult<vscode.DebugAdapterDescriptor> {
        const pdb = resolveToolchainPath('pdb');
        if (!pdb) {
            void vscode.window.showErrorMessage('未找到 pLang 调试器 (pdb)。请在设置中配置 plang.debuggerPath。');
            return undefined;
        }
        logger.info(`starting debug adapter: ${pdb} --dap`);
        return new vscode.DebugAdapterExecutable(pdb, ['--dap'], { cwd: vscode.workspace.workspaceFolders?.[0]?.uri.fsPath });
    }
}
