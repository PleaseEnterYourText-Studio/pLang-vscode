// 对应 cpptools 的 src/LanguageServer/cppBuildTaskProvider.ts：plang-build 任务提供者
'use strict';

const vscode = require('vscode');
const util = require('../common');
const { PlangSettings } = require('./settings');

// 构建任务定义（对应 CppBuildTaskDefinition）
class PlangBuildTask extends vscode.Task {
    constructor(definition, scope, name, source, execution, problemMatchers) {
        super(definition, scope, name, source, execution, problemMatchers);
        this.isDefault = false;
    }
}

class PlangBuildTaskProvider {
    static PlangBuildScriptType = 'plang-build';

    async provideTasks() {
        return this.getTasks(false);
    }

    resolveTask(task) {
        if (!task.execution) {
            task = this.getTask(task.definition, task.detail);
            return task;
        }
        return undefined;
    }

    // 生成任务：编译当前 .plang 文件（对应 cpptools 的 getTasks）
    async getTasks(appendSourceToName) {
        const editor = vscode.window.activeTextEditor;
        const emptyTasks = [];
        if (!editor) {
            return emptyTasks;
        }
        const document = editor.document;
        const filePath = document.fileName;
        if (!util.isPlangFile(filePath)) {
            return emptyTasks;
        }
        const settings = new PlangSettings(document.uri);
        const compilerPath = settings.compilerPath;
        if (!compilerPath) {
            return emptyTasks;
        }

        const definition = {
            type: PlangBuildTaskProvider.PlangBuildScriptType,
            label: 'plang: build',
            command: compilerPath,
            args: settings.compilerArgs.concat([filePath])
        };
        const task = this.getTask(definition, `$(compile) pLang: build ${path.basename(filePath)}`);
        task.isDefault = true;
        return [task];
    }

    getTask(definition, detail) {
        const args = definition.args || [];
        const execution = new vscode.ProcessExecution(definition.command, args, { cwd: vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0] ? vscode.workspace.workspaceFolders[0].uri.fsPath : undefined });
        const task = new PlangBuildTask(definition, vscode.TaskScope.Workspace, definition.label, 'plang', execution, ['$plangc']);
        task.group = vscode.TaskGroup.Build;
        if (detail) {
            task.detail = detail;
        }
        return task;
    }
}

const path = require('path');

module.exports = { PlangBuildTaskProvider };
