'use strict';

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { getActivePlangDocument, getWorkspaceFolder, runProcess } from '../common';
import { resolveToolchainPath } from './configurations';
import { PlangSettings } from './settings';
import { logger } from '../logger';
import { Commands, BuildTaskType, DebugType, LanguageId } from '../constants';
import { registerCommands, CommandInfo } from './ui';

const PlangProblemMatcher = '$plang-gcc-multiline';

/**
 * 探测标准库所在的项目根（plc 的 PLANG_STD 语义 = 含 std/ 子目录的项目根，
 * import 解析会拼 `${PLANG_STD}/std/<pkg>/...`）。
 * bin/plc 自动定位到扩展内置 std/ 时无需此变量，这里作为显式兜底。
 */
export function detectStdRoot(plcPath: string): string | undefined {
    const dir = path.resolve(path.dirname(plcPath));
    const candidates = [
        path.join(dir, '..', 'std'),       // pLang/cmake-build-debug/plc → pLang/std
        path.join(dir, '..', '..', 'std'),  // bin/plc → 扩展根/std（已内置）
    ];
    for (const c of candidates) {
        try {
            if (fs.existsSync(c) && fs.statSync(c).isDirectory()) {
                return path.dirname(c); // 项目根（PLANG_STD 语义）
            }
        } catch {
            // 忽略
        }
    }
    return undefined;
}

// 构建诊断集合（模块级缓存，避免同名重复创建）
let buildDiagnostics: vscode.DiagnosticCollection | undefined;
function getBuildDiagnostics(): vscode.DiagnosticCollection {
    if (!buildDiagnostics) {
        buildDiagnostics = vscode.languages.createDiagnosticCollection('plang-build');
    }
    return buildDiagnostics;
}

/**
 * 构建任务提供器 —— 对应 cpptools 的 LanguageServer/cppBuildTaskProvider.ts。
 * 任务类型 plang-build，调用 plc 编译器。
 */
export class PlangBuildTaskProvider implements vscode.TaskProvider {
    static readonly PlangBuildScriptType = BuildTaskType;

    provideTasks(): vscode.Task[] {
        const task = PlangBuildTaskProvider.createDefaultBuildTask();
        return task ? [task] : [];
    }

    resolveTask(task: vscode.Task): vscode.Task | undefined {
        return task;
    }

    static createDefaultBuildTask(): vscode.Task | undefined {
        const folder = getWorkspaceFolder();
        const plc = resolveToolchainPath('plc');
        if (!plc) return undefined;
        const definition = {
            type: BuildTaskType,
            label: 'pLang: 构建活动文件',
            command: plc,
            args: [] as string[],
            problemMatcher: PlangProblemMatcher,
            group: 'build',
        };
        const task = new vscode.Task(
            definition,
            folder ?? vscode.TaskScope.Workspace,
            'pLang: 构建活动文件',
            'pLang',
            new vscode.ShellExecution(plc),
            PlangProblemMatcher,
        );
        task.group = vscode.TaskGroup.Build;
        return task;
    }
}

// ---- 编译执行 ----

/** 构建单个文件：plc [opt] <file> -o <output>，返回退出码 */
export async function buildFile(document: vscode.TextDocument, outputPath: string): Promise<number | undefined> {
    const plc = resolveToolchainPath('plc');
    if (!plc) {
        void vscode.window.showErrorMessage('未找到 pLang 编译器 (plc)。请在设置中配置 plang.compilerPath。');
        return undefined;
    }
    const settings = new PlangSettings();
    const opt = settings.optimizationLevel || '-O2';
    const args = [opt, document.fileName, '-o', outputPath];

    const folder = getWorkspaceFolder(document.uri);
    logger.info(`building: ${plc} ${args.join(' ')}`);
    // PLANG_STD：显式指定标准库根目录（plc 按自身路径定位 std，bin/ 内置 plc 需要此变量）
    const env: NodeJS.ProcessEnv = { ...process.env };
    const stdRoot = detectStdRoot(plc);
    if (stdRoot) {
        env.PLANG_STD = stdRoot;
        logger.debug(`PLANG_STD=${stdRoot}`);
    }
    const result = await runProcess(plc, args, folder ? folder.uri.fsPath : undefined, env);

    // 解析输出，写入诊断
    const problems = parseCompilerOutput(result.stdout + result.stderr, folder?.uri.fsPath);
    const collection = getBuildDiagnostics();
    collection.clear();
    const byUri = new Map<string, vscode.Diagnostic[]>();
    for (const p of problems) {
        const key = p.file;
        if (!byUri.has(key)) byUri.set(key, []);
        byUri.get(key)!.push(new vscode.Diagnostic(
            new vscode.Range(p.line - 1, Math.max(0, p.column - 1), p.line - 1, Math.max(0, p.column - 1)),
            p.message,
            p.severity === 'warning' ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Error,
        ));
    }
    for (const [uri, diags] of byUri) {
        if (path.isAbsolute(uri)) {
            collection.set(vscode.Uri.file(uri), diags);
        }
    }

    if (result.stdout) logger.info(result.stdout.trim());
    if (result.stderr) logger.info(result.stderr.trim());

    return result.code === null ? undefined : result.code;
}

interface CompileProblem {
    file: string;
    line: number;
    column: number;
    severity: 'error' | 'warning';
    message: string;
}

/** 解析 plc 输出：`file:line:col:` + `  error: message` */
export function parseCompilerOutput(output: string, cwd?: string): CompileProblem[] {
    const problems: CompileProblem[] = [];
    const lines = output.split(/\r?\n/);
    const headerRe = /^(.*?):(\d+):(\d+):\s*$/;
    const msgRe = /^\s*(?:(fatal)\s+)?(error|warning):\s+(.*)$/i;
    for (let i = 0; i < lines.length; ++i) {
        const m = headerRe.exec(lines[i]);
        if (!m) continue;
        const file = m[1];
        const line = parseInt(m[2], 10);
        const column = parseInt(m[3], 10);
        const mm = i + 1 < lines.length ? msgRe.exec(lines[i + 1]) : null;
        if (!mm) continue;
        problems.push({
            file: path.isAbsolute(file) ? file : cwd ? path.join(cwd, file) : file,
            line,
            column,
            severity: mm[2].toLowerCase() as 'error' | 'warning',
            message: mm[3],
        });
        i++;
    }
    return problems;
}

// ---- 命令 ----

/** 活动文件的默认输出路径（同目录、去掉扩展名） */
function defaultOutputPath(document: vscode.TextDocument): string {
    const dir = path.dirname(document.fileName);
    const stem = path.basename(document.fileName, '.plang');
    return path.join(dir, stem);
}

async function buildActiveFile(): Promise<string | undefined> {
    const doc = getActivePlangDocument();
    if (!doc) {
        void vscode.window.showInformationMessage('请先打开一个 .plang 文件。');
        return undefined;
    }
    const output = defaultOutputPath(doc);
    const code = await buildFile(doc, output);
    if (code === 0) {
        logger.info(`build succeeded: ${output}`);
    } else {
        logger.warning(`build failed with exit code ${code}`);
    }
    return code === 0 ? output : undefined;
}

async function runActiveFile(): Promise<void> {
    const doc = getActivePlangDocument();
    if (!doc) {
        void vscode.window.showInformationMessage('请先打开一个 .plang 文件。');
        return;
    }
    const output = await buildActiveFile();
    if (!output) return;

    const folder = getWorkspaceFolder(doc.uri);
    const terminal = vscode.window.createTerminal({
        name: 'pLang 运行',
        cwd: folder ? folder.uri.fsPath : path.dirname(output),
    });
    terminal.show(true);
    terminal.sendText(`"${output}"`, true);
}

async function buildAndDebugActiveFile(): Promise<void> {
    const doc = getActivePlangDocument();
    if (!doc) {
        void vscode.window.showInformationMessage('请先打开一个 .plang 文件。');
        return;
    }
    const output = await buildActiveFile();
    if (!output) return;

    const folder = getWorkspaceFolder(doc.uri);
    const launchConfig = {
        type: DebugType,
        name: 'pLang: 生成并调试活动文件',
        request: 'launch',
        program: output,
        args: [] as string[],
        cwd: folder ? folder.uri.fsPath : path.dirname(output),
    };
    void vscode.debug.startDebugging(folder, launchConfig);
}

export async function installCompiler(): Promise<void> {
    const plc = resolveToolchainPath('plc');
    const lsp = resolveToolchainPath('lsp');
    const pdb = resolveToolchainPath('pdb');
    const items: vscode.MessageItem[] = [{ title: '打开设置' }, { title: '打开语言文档' }];
    const msg = [
        `编译器 (plc): ${plc ?? '未找到'}`,
        `语言服务器 (lsp-server): ${lsp ?? '未找到'}`,
        `调试器 (pdb): ${pdb ?? '未找到'}`,
    ].join('\n');
    const choice = await vscode.window.showInformationMessage(msg, ...items);
    if (choice?.title === '打开设置') {
        void vscode.commands.executeCommand('workbench.action.openSettings', 'plang.compilerPath');
    } else if (choice?.title === '打开语言文档') {
        void vscode.commands.executeCommand(Commands.OpenDocumentation);
    }
}

export function createNewFile(): void {
    const folder = getWorkspaceFolder();
    if (!folder) {
        void vscode.window.showInformationMessage('请先打开一个文件夹。');
        return;
    }
    const template = [
        'package main;',
        '',
        'import std.io;',
        '',
        'func main() : int {',
        '\tio.println("Hello, pLang!");',
        '\treturn 0;',
        '}',
        '',
    ].join('\n');
    const uri = vscode.Uri.joinPath(folder.uri, 'main.plang');
    void vscode.workspace.fs.writeFile(uri, Buffer.from(template, 'utf8')).then(() => {
        void vscode.window.showTextDocument(uri);
    });
}

export function openDocumentation(): void {
    void vscode.env.openExternal(vscode.Uri.parse('https://github.com/PleaseEnterYourText-Studio/pLang-db'));
    const folder = getWorkspaceFolder();
    const localDocs = folder ? path.join(folder.uri.fsPath, 'docs.md') : undefined;
    if (localDocs) {
        void vscode.commands.executeCommand('markdown.showPreviewToSide', vscode.Uri.file(localDocs)).then(undefined, () => undefined);
    }
}

/** 初始化任务提供器与构建/运行/调试命令 —— 由 main.ts 调用 */
export function initializeTasks(context: vscode.ExtensionContext): void {
    context.subscriptions.push(vscode.tasks.registerTaskProvider(PlangBuildTaskProvider.PlangBuildScriptType, new PlangBuildTaskProvider()));

    const commands: CommandInfo[] = [
        { id: Commands.BuildActiveFile, handler: () => void buildActiveFile() },
        { id: Commands.RunActiveFile, handler: () => void runActiveFile() },
        { id: Commands.BuildAndDebugActiveFile, handler: () => void buildAndDebugActiveFile() },
        { id: Commands.InstallCompiler, handler: () => void installCompiler() },
        { id: Commands.CreateNewFile, handler: () => createNewFile() },
        { id: Commands.OpenDocumentation, handler: () => openDocumentation() },
    ];
    registerCommands(context, commands);
    logger.debug('build tasks initialized');
}
