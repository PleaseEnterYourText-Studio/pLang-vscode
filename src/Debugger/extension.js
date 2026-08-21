// 对应 cpptools 的 src/Debugger/extension.ts：调试器初始化
'use strict';

const vscode = require('vscode');
const { PlangDebugAdapterDescriptorFactory } = require('./debugAdapterDescriptorFactory');
const util = require('../common');
const { PlangSettings } = require('../LanguageServer/settings');

const disposables = [];

// 调试配置提供者：buildAndRun / buildAndDebug / addDebugConfiguration
// 对应 cpptools 的 DebugConfigurationProvider（精简版）
class PlangDebugConfigurationProvider {
    // 构建并运行（对应 buildAndRun：debugMode=false）
    async buildAndRun(textEditor) {
        return this.buildAndDebug(textEditor, false);
    }

    // 构建并调试（对应 buildAndDebug：编译当前文件后 startDebugging）
    async buildAndDebug(textEditor, debugModeOn = true) {
        if (!util.isPlangFile(textEditor.document.fileName)) {
            vscode.window.showErrorMessage('Cannot build and debug because the active file is not a PLang source file.');
            return;
        }
        const settings = new PlangSettings(textEditor.document.uri);
        const compilerPath = settings.compilerPath;
        const filePath = textEditor.document.fileName;
        const outName = filePath.replace(/\.plang$/, '');

        // 编译：plc <args> <file>
        const { execFile } = require('child_process');
        const fileDir = require('path').dirname(filePath);
        execFile(compilerPath, settings.compilerArgs.concat([filePath]), { cwd: fileDir }, (err, stdout, stderr) => {
            if (err) {
                const detail = (stderr || err.message || '').split('\n').filter(l => l.includes('error') || l.includes('warning')).join('\n');
                vscode.window.showErrorMessage('编译失败: ' + (detail || err.message));
                return;
            }
            const folder = vscode.workspace.getWorkspaceFolder(textEditor.document.uri);
            // 对应 cpptools 的 startDebugging(selectedConfig, { noDebug: !debugModeOn })
            vscode.debug.startDebugging(folder, {
                name: 'pLang: Launch',
                type: 'plang',
                request: 'launch',
                program: outName,
                args: []
            }, { noDebug: !debugModeOn });
        });
    }

    // 添加调试配置（对应 addDebugConfiguration）
    async addDebugConfiguration(textEditor) {
        const folder = vscode.workspace.getWorkspaceFolder(textEditor.document.uri);
        if (!folder) {
            vscode.window.showWarningMessage('Add debug configuration is not available for single file.');
            return;
        }
        const fs = require('fs');
        const path = require('path');
        const vsDir = path.join(folder.uri.fsPath, '.vscode');
        fs.mkdirSync(vsDir, { recursive: true });
        const lf = path.join(vsDir, 'launch.json');
        let launch = { version: '0.2.0', configurations: [] };
        if (fs.existsSync(lf)) {
            try { launch = JSON.parse(fs.readFileSync(lf, 'utf8')); } catch (e) {}
        }
        if (!launch.configurations) launch.configurations = [];
        launch.configurations.push({
            name: 'pLang: Launch', type: 'plang', request: 'launch',
            program: '${workspaceFolder}/main', args: []
        });
        fs.writeFileSync(lf, JSON.stringify(launch, null, 2) + '\n');
        vscode.window.showInformationMessage('已添加 pLang 调试配置到 .vscode/launch.json');
    }
}

// 对应 cpptools 的 isSourceFile context：右上角运行按钮显示条件
function updateBuildAndDebugContext() {
    const editor = vscode.window.activeTextEditor;
    const isPlang = !!(editor && editor.document.languageId === 'plang');
    vscode.commands.executeCommand('setContext', 'plang.buildAndDebug.isSourceFile', isPlang);
}

// 对应 cpptools 的 initialize：注册 factory 与调试相关命令
async function initialize(context) {
    // 注册 context 更新（活动编辑器变化时）
    context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(() => updateBuildAndDebugContext()));
    updateBuildAndDebugContext();

    const debugProvider = new PlangDebugConfigurationProvider();

    disposables.push(vscode.commands.registerTextEditorCommand('plang.BuildAndDebugFile', async (textEditor) => {
        await debugProvider.buildAndDebug(textEditor);
    }));
    disposables.push(vscode.commands.registerTextEditorCommand('plang.BuildAndRunFile', async (textEditor) => {
        await debugProvider.buildAndRun(textEditor);
    }));
    disposables.push(vscode.commands.registerTextEditorCommand('plang.AddDebugConfiguration', async (textEditor) => {
        await debugProvider.addDebugConfiguration(textEditor);
    }));

    // 注册调试适配器
    disposables.push(vscode.debug.registerDebugAdapterDescriptorFactory('plang', new PlangDebugAdapterDescriptorFactory()));
}

function dispose() {
    disposables.forEach(d => d.dispose());
    disposables.length = 0;
}

module.exports = { initialize, dispose };
