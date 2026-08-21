// 对应 cpptools 的 src/LanguageServer/settings.ts：设置管理
'use strict';

const vscode = require('vscode');

// 设置基类（对应 cpptools 的 Settings 类：按 workspaceFolder/workspace/global 层级取配置）
class Settings {
    constructor(section, resource) {
        this.settings = vscode.workspace.getConfiguration(section, resource);
    }

    get(section, defaultValue) {
        return this.settings.get(section, defaultValue);
    }

    getAsString(section, defaultValue) {
        const value = this.settings.get(section, defaultValue);
        return (value === undefined || value === null || String(value).trim() === '') ? defaultValue : String(value);
    }

    getAsBoolean(section, defaultValue) {
        const value = this.settings.get(section, defaultValue);
        return (value === undefined || value === null) ? defaultValue : Boolean(value);
    }

    getAsArray(section, defaultValue) {
        const value = this.settings.get(section, defaultValue);
        return Array.isArray(value) ? value : defaultValue;
    }
}

// 默认值常量（对应 cpptools 的编译器/引擎默认）
const defaultCompilerPath = '/Users/mac/Documents/pLang/cmake-build-debug/plc';
const defaultDebuggerPath = '/Users/mac/Documents/pLang-db/cmake-build-debug/pdb';
const defaultLspServerPath = '/Users/mac/Documents/pLang/cmake-build-debug/lsp-server';

// PLang 设置类（对应 CppSettings）
class PlangSettings extends Settings {
    constructor(resource) {
        super('plang', resource);
    }

    get compilerPath() { return this.getAsString('compilerPath', defaultCompilerPath); }
    get debuggerPath() { return this.getAsString('debuggerPath', defaultDebuggerPath); }
    get lspServerPath() { return this.getAsString('lspServerPath', defaultLspServerPath); }
    get compilerArgs() { return this.getAsArray('default.compilerArgs', ['-O0']); }
    get debugShortcut() { return this.getAsBoolean('debugShortcut', true); }
    // 对应 intelliSenseEngine：'default' 启用 LSP / 'disabled' 禁用
    get intelliSenseEngine() { return this.getAsString('intelliSenseEngine', 'default'); }
    get lspEnabled() { return this.getAsBoolean('lspEnabled', true); }
    get autocomplete() { return this.getAsBoolean('autocomplete', true); }
    get errorSquiggles() { return this.getAsString('errorSquiggles', 'enabled'); }
}

module.exports = { Settings, PlangSettings, defaultCompilerPath, defaultDebuggerPath, defaultLspServerPath };
