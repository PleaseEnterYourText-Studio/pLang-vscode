// 对应 cpptools 的 src/Debugger/debugAdapterDescriptorFactory.ts：调试适配器工厂
'use strict';

const vscode = require('vscode');
const { PlangSettings } = require('../LanguageServer/settings');

// 对应 CppdbgDebugAdapterDescriptorFactory：返回 DebugAdapterExecutable
class PlangDebugAdapterDescriptorFactory {
    constructor() {}

    // 对应 createDebugAdapterDescriptor：启动 pdb --dap
    createDebugAdapterDescriptor(_session, _executable) {
        const settings = new PlangSettings();
        const debuggerPath = settings.debuggerPath;
        return new vscode.DebugAdapterExecutable(debuggerPath, ['--dap']);
    }
}

module.exports = { PlangDebugAdapterDescriptorFactory };
