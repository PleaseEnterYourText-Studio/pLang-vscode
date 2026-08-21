'use strict';

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getWorkspaceFolder, fileExists, isExecutable, getExtensionPath } from '../common';
import { logger } from '../logger';
import { Commands } from '../constants';

// ---- 工具链路径解析 ----

const DefaultToolchainPaths: Record<string, string[]> = {
    plc: [
        '/Users/mac/Documents/pLang/cmake-build-debug/plc',
        '/Users/mac/Documents/pLang-db/cmake-build-debug/plc',
        '/usr/local/bin/plc',
        '/opt/homebrew/bin/plc',
    ],
    lsp: [
        '/Users/mac/Documents/pLang/cmake-build-debug/lsp-server',
        '/Users/mac/Documents/pLang-db/cmake-build-debug/lsp-server',
        '/usr/local/bin/lsp-server',
        '/opt/homebrew/bin/lsp-server',
    ],
    pdb: [
        '/Users/mac/Documents/pLang-db/cmake-build-debug/pdb',
        '/Users/mac/Documents/pLang/cmake-build-debug/pdb',
        '/usr/local/bin/pdb',
        '/opt/homebrew/bin/pdb',
    ],
};

const EnvVarNames: Record<string, string> = {
    plc: 'PLANG_PLC',
    lsp: 'PLANG_LSP_SERVER',
    pdb: 'PLANG_PDB',
};

const SettingKeys: Record<string, string> = {
    plc: 'compilerPath',
    lsp: 'lspServerPath',
    pdb: 'debuggerPath',
};

function findInPath(name: string): string | undefined {
    const pathEnv = process.env.PATH ?? '';
    for (const dir of pathEnv.split(path.delimiter)) {
        if (!dir) continue;
        const candidate = path.join(dir, name);
        if (isExecutable(candidate)) return candidate;
    }
    return undefined;
}

function resolveVariablesPath(p: string): string {
    const folder = getWorkspaceFolder();
    if (!folder) return p;
    return p
        .replace(/\$\{workspaceFolder\}/g, folder.uri.fsPath)
        .replace(/\$\{workspaceRoot\}/g, folder.uri.fsPath);
}

/**
 * 定位工具链二进制。优先级：
 * 1. plang_properties.json 当前配置中的路径
 * 2. 环境变量（PLANG_PLC / PLANG_LSP_SERVER / PLANG_PDB）
 * 3. 设置 plang.*
 * 4. 扩展自带 bin/ 目录
 * 5. 常见安装位置
 * 6. PATH
 */
export function resolveToolchainPath(kind: 'plc' | 'lsp' | 'pdb'): string | undefined {
    // 1. 配置文件
    const configPath = getConfiguredToolPath(kind);
    logger.debug(`resolveToolchainPath(${kind}): configPath=${configPath} (exec=${configPath ? isExecutable(resolveVariablesPath(configPath)) : false})`);
    if (configPath && isExecutable(resolveVariablesPath(configPath))) return resolveVariablesPath(configPath);

    // 2. 环境变量
    const env = process.env[EnvVarNames[kind]];
    if (env && isExecutable(env)) return env;

    // 3. 设置
    const settingValue = vscode.workspace.getConfiguration('plang').get<string>(SettingKeys[kind], '');
    if (settingValue && isExecutable(resolveVariablesPath(settingValue))) return resolveVariablesPath(settingValue);

    // 4. 扩展自带 bin/
    const extPath = getExtensionPath();
    if (extPath) {
        const bundled = path.join(extPath, 'bin', kind === 'plc' ? 'plc' : kind === 'lsp' ? 'lsp-server' : 'pdb');
        if (isExecutable(bundled)) return bundled;
    }

    // 5. 默认候选
    for (const p of DefaultToolchainPaths[kind]) {
        if (isExecutable(p)) return p;
    }

    // 6. PATH
    const names: Record<string, string[]> = { plc: ['plc'], lsp: ['lsp-server', 'plang-lsp-server'], pdb: ['pdb'] };
    for (const n of names[kind]) {
        const found = findInPath(n);
        if (found) return found;
    }
    return undefined;
}

// ---- plang_properties.json ----

export interface PlangConfiguration {
    name: string;
    compilerPath?: string;
    lspServerPath?: string;
    debuggerPath?: string;
    includePath?: string[];
    defines?: string[];
    intelliSenseMode?: string;
    optimizationLevel?: string;
    compileCommands?: string;
    intelliSenseEngine?: string;
    console?: string;   // internalConsole / integratedTerminal / externalTerminal
}

export interface PlangProperties {
    version?: number;
    configurations?: PlangConfiguration[];
    enableConfigurationSquiggles?: boolean;
}

const PropertiesFileName = 'plang_properties.json';

export function getPropertiesUri(folder?: vscode.WorkspaceFolder): vscode.Uri | undefined {
    const ws = folder ?? getWorkspaceFolder();
    if (ws) {
        return vscode.Uri.joinPath(ws.uri, '.vscode', PropertiesFileName);
    }
    // 无工作区文件夹（单文件模式）：从活动 pLang 文件所在目录向上查找 .vscode/
    const doc = vscode.window.activeTextEditor?.document;
    if (doc && doc.languageId === 'plang') {
        return vscode.Uri.joinPath(vscode.Uri.file(path.dirname(doc.fileName)), '.vscode', PropertiesFileName);
    }
    return undefined;
}

export function getPlangProperties(folder?: vscode.WorkspaceFolder): PlangProperties | undefined {
    const uri = getPropertiesUri(folder);
    if (!uri || !fileExists(uri.fsPath)) return undefined;
    try {
        const raw = fs.readFileSync(uri.fsPath, 'utf8');
        return JSON.parse(raw) as PlangProperties;
    } catch (e) {
        logger.warning(`failed to parse ${PropertiesFileName}: ${e}`);
        return undefined;
    }
}

export function getConfiguredToolPath(kind: 'plc' | 'lsp' | 'pdb'): string | undefined {
    const active = getActiveConfiguration();
    if (!active) return undefined;
    if (kind === 'plc') return active.compilerPath;
    if (kind === 'lsp') return active.lspServerPath;
    return active.debuggerPath;
}

export function getActiveConfiguration(props?: PlangProperties): PlangConfiguration | undefined {
    const p = props ?? getPlangProperties();
    if (!p || !p.configurations || p.configurations.length === 0) return undefined;
    const activeName = getActiveConfigurationName();
    const found = p.configurations.find(c => c.name === activeName);
    return found ?? p.configurations[0];
}

export function getActiveConfigurationName(): string | undefined {
    const name = vscode.workspace.getConfiguration('plang').get<string>('activeConfiguration', '');
    return name || undefined;
}

export function setActiveConfigurationName(name: string): void {
    void vscode.workspace.getConfiguration('plang').update('activeConfiguration', name, vscode.ConfigurationTarget.Workspace);
}

export function defaultProperties(): PlangProperties {
    return {
        version: 4,
        configurations: [
            {
                name: 'Mac',
                compilerPath: '',
                lspServerPath: '',
                debuggerPath: '',
                includePath: ['${workspaceFolder}/**'],
                defines: [],
                intelliSenseMode: 'plang',
                optimizationLevel: '-O2',
            },
        ],
    };
}

export function writeProperties(properties: PlangProperties): void {
    const uri = getPropertiesUri();
    if (!uri) return;
    fs.mkdirSync(vscode.Uri.joinPath(uri, '..').fsPath, { recursive: true });
    fs.writeFileSync(uri.fsPath, JSON.stringify(properties, null, 4) + '\n', 'utf8');
}

/** 若不存在则创建 plang_properties.json */
export function ensurePropertiesFile(): vscode.Uri | undefined {
    const uri = getPropertiesUri();
    if (!uri) return undefined;
    if (!fs.existsSync(uri.fsPath)) {
        writeProperties(defaultProperties());
    }
    return uri;
}

// ---- 命令 ----

/** 编辑配置 (JSON)：打开 plang_properties.json */
export async function editConfigurationsJson(): Promise<void> {
    const uri = ensurePropertiesFile();
    if (!uri) return;
    const doc = await vscode.workspace.openTextDocument(uri);
    void vscode.window.showTextDocument(doc, { preview: false });
}

/** 选择当前激活的配置 */
export async function selectConfiguration(): Promise<void> {
    const props = getPlangProperties();
    if (!props || !props.configurations || props.configurations.length === 0) {
        void editConfigurationsJson();
        return;
    }
    const names = props.configurations.map(c => c.name);
    const pick = await vscode.window.showQuickPick(names, { placeHolder: '选择 IntelliSense 配置' });
    if (pick) {
        setActiveConfigurationName(pick);
        logger.info(`active configuration: ${pick}`);
        void vscode.commands.executeCommand(Commands.ResetDatabase);
    }
}

/** 重置 IntelliSense 数据库：重启语言服务并清除诊断 */
export function resetDatabase(): void {
    void vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: '正在重置 pLang IntelliSense 数据库…' }, async () => {
        const { restartLanguageService } = require('./extension') as typeof import('./extension');
        await restartLanguageService();
        void vscode.window.showInformationMessage('pLang IntelliSense 数据库已重置。');
    });
}

/** 输出诊断信息：工具链路径、设置、语言服务器状态 */
export function logDiagnostics(): void {
    const { logger } = require('../logger') as typeof import('../logger');
    logger.show();
    logger.info('---- pLang 诊断信息 ----');
    logger.info(`编译器 (plc): ${resolveToolchainPath('plc') ?? '未找到'}`);
    logger.info(`语言服务器 (lsp-server): ${resolveToolchainPath('lsp') ?? '未找到'}`);
    logger.info(`调试器 (pdb): ${resolveToolchainPath('pdb') ?? '未找到'}`);
    const { languageServiceRunning } = require('./extension') as typeof import('./extension');
    logger.info(`语言服务器运行中: ${languageServiceRunning()}`);
    const props = getPlangProperties();
    logger.info(`plang_properties.json: ${props ? JSON.stringify(props, null, 2) : '不存在'}`);
    logger.info(`设置: ${JSON.stringify(vscode.workspace.getConfiguration('plang'), null, 2)}`);
    logger.info('---- 诊断信息输出完毕 ----');
}
