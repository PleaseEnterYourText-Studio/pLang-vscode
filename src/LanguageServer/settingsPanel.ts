'use strict';

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getPlangProperties, PlangConfiguration, PlangProperties, setActiveConfigurationName, writeProperties, defaultProperties, resolveToolchainPath } from './configurations';
import { logger } from '../logger';
import { getExtensionPath } from '../common';

/**
 * 配置编辑面板 —— 对应 cpptools 的 ui/settingsPanel（Edit Configurations (UI)）。
 * 页面结构 1:1 对照 cpptools 的 ui/settings.html + ui/settings.ts。
 * 通过 webview 编辑 plang_properties.json 中的配置。
 */
export class SettingsPanel {
    private static current: SettingsPanel | undefined;
    private readonly panel: vscode.WebviewPanel;
    private disposables: vscode.Disposable[] = [];
    private selectedIndex: number = 0;

    static show(): void {
        if (SettingsPanel.current) {
            SettingsPanel.current.panel.reveal(vscode.ViewColumn.One);
            return;
        }
        const panel = vscode.window.createWebviewPanel(
            'plangSettings',
            'pLang 配置 (UI)',
            vscode.ViewColumn.One,
            { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.file(path.join(getExtensionPath() ?? '', 'ui'))] },
        );
        SettingsPanel.current = new SettingsPanel(panel);
        panel.onDidDispose(() => {
            SettingsPanel.current = undefined;
        });
    }

    private constructor(panel: vscode.WebviewPanel) {
        this.panel = panel;
        this.panel.webview.html = this.getHtml();
        this.panel.webview.onDidReceiveMessage(
            (msg: any) => this.onMessage(msg),
            undefined,
            this.disposables,
        );
        this.panel.onDidDispose(() => {
            for (const d of this.disposables) d.dispose();
        });
    }

    private onMessage(msg: any): void {
        switch (msg?.command) {
            case 'initialized': {
                const props = this.getOrCreateProperties();
                this.sendConfigSelection(props);
                this.sendConfig(props);
                this.sendKnownCompilers();
                this.sendErrors({});
                break;
            }
            case 'change': {
                this.onChange(msg.key, msg.value);
                break;
            }
            case 'addConfig': {
                this.onAddConfig(msg.name);
                break;
            }
            case 'configSelect': {
                const props = getPlangProperties();
                if (props && props.configurations && props.configurations.length > 0) {
                    const index = Math.max(0, Math.min(msg.index ?? 0, props.configurations.length - 1));
                    this.selectedIndex = index;
                    setActiveConfigurationName(props.configurations[index].name);
                    this.sendConfig(props);
                    this.sendErrors({});
                }
                break;
            }
            case 'knownCompilerSelect':
                // 仅遥测用途，no-op
                break;
        }
    }

    private getOrCreateProperties(): PlangProperties {
        return getPlangProperties() ?? defaultProperties();
    }

    private currentConfig(props: PlangProperties): PlangConfiguration {
        const configs = props.configurations ?? [];
        if (configs.length === 0) {
            const cfg: PlangConfiguration = { name: 'Mac', includePath: ['${workspaceFolder}/**'], defines: [], intelliSenseMode: 'plang', optimizationLevel: '-O2', intelliSenseEngine: 'default', console: 'internalConsole' };
            props.configurations = [cfg];
            return cfg;
        }
        const index = Math.max(0, Math.min(this.selectedIndex, configs.length - 1));
        return configs[index];
    }

    private onChange(key: string, value: any): void {
        const props = this.getOrCreateProperties();
        const config = this.currentConfig(props);
        switch (key) {
            case 'configName':
                config.name = String(value ?? '');
                setActiveConfigurationName(config.name);
                break;
            case 'compilerPath':
                config.compilerPath = String(value ?? '');
                break;
            case 'intelliSenseMode':
                config.intelliSenseMode = String(value ?? 'plang');
                break;
            case 'optimizationLevel':
                config.optimizationLevel = String(value ?? '-O2');
                break;
            case 'includePath':
                config.includePath = this.splitLines(value);
                break;
            case 'defines':
                config.defines = this.splitLines(value);
                break;
            case 'lspServerPath':
                config.lspServerPath = String(value ?? '');
                break;
            case 'debuggerPath':
                config.debuggerPath = String(value ?? '');
                break;
            case 'intelliSenseEngine':
                config.intelliSenseEngine = String(value ?? 'default');
                break;
            case 'console':
                config.console = String(value ?? 'internalConsole');
                break;
            case 'compileCommands':
                config.compileCommands = this.splitLines(value).join(';') || undefined;
                break;
        }
        writeProperties(props);
        logger.info(`plang_properties.json updated (${key})`);
    }

    private onAddConfig(name: string): void {
        const props = this.getOrCreateProperties();
        if (!props.configurations) props.configurations = [];
        const cfg: PlangConfiguration = {
            name,
            includePath: ['${workspaceFolder}/**'],
            defines: [],
            intelliSenseMode: 'plang',
            optimizationLevel: '-O2',
            intelliSenseEngine: 'default',
            console: 'internalConsole',
        };
        props.configurations.push(cfg);
        writeProperties(props);
        this.selectedIndex = props.configurations.length - 1;
        setActiveConfigurationName(name);
        this.sendConfigSelection(props);
        this.sendConfig(props);
        this.sendErrors({});
    }

    private splitLines(value: any): string[] {
        if (value === undefined || value === null) return [];
        return String(value).split('\n').map(s => s.trim()).filter(s => s.length > 0);
    }

    // ---- 发送 ----

    private sendConfigSelection(props: PlangProperties): void {
        const names = (props.configurations ?? []).map(c => c.name);
        const active = vscode.workspace.getConfiguration('plang').get<string>('activeConfiguration', '');
        let index = names.indexOf(active);
        if (index < 0) index = 0;
        this.selectedIndex = index;
        void this.panel.webview.postMessage({ command: 'updateConfigSelection', selections: names, selectedIndex: index });
    }

    private sendConfig(props: PlangProperties): void {
        const config = this.currentConfig(props);
        void this.panel.webview.postMessage({ command: 'updateConfig', config });
    }

    private sendErrors(errors: Record<string, string | undefined>): void {
        void this.panel.webview.postMessage({ command: 'updateErrors', errors });
    }

    private sendKnownCompilers(): void {
        // 探测已知编译器：配置中的路径 + 探测结果 + 常见位置
        const compilers: string[] = [];
        const configured = getPlangProperties()?.configurations;
        if (configured) {
            for (const c of configured) {
                if (c.compilerPath && !compilers.includes(c.compilerPath)) compilers.push(c.compilerPath);
            }
        }
        const resolved = resolveToolchainPath('plc');
        if (resolved && !compilers.includes(resolved)) compilers.push(resolved);
        for (const p of ['/Users/mac/Documents/pLang/cmake-build-debug/plc', '/usr/local/bin/plc', '/opt/homebrew/bin/plc']) {
            if (fs.existsSync(p) && !compilers.includes(p)) compilers.push(p);
        }
        void this.panel.webview.postMessage({ command: 'setKnownCompilers', compilers });
    }

    private getHtml(): string {
        const extPath = getExtensionPath() ?? '';
        const htmlPath = path.join(extPath, 'ui', 'settings.html');
        let html = '';
        try {
            html = fs.readFileSync(htmlPath, 'utf8');
        } catch (e) {
            logger.error(`failed to read settings.html: ${e}`);
            return '<html><body>settings.html not found</body></html>';
        }
        const nonce = this.getNonce();
        const settingsJsUri = this.panel.webview.asWebviewUri(vscode.Uri.joinPath(vscode.Uri.file(extPath), 'ui', 'settings.js'));
        const plangImageUri = this.panel.webview.asWebviewUri(vscode.Uri.joinPath(vscode.Uri.file(extPath), 'assets', 'plang.png'));
        html = html
            .replace(/\{\{nonce\}\}/g, nonce)
            .replace(/\{\{settings_js_uri\}\}/g, settingsJsUri.toString())
            .replace(/\{\{plang_image_uri\}\}/g, plangImageUri.toString());
        return html;
    }

    private getNonce(): string {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let text = '';
        for (let i = 0; i < 32; i++) {
            text += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return text;
    }
}

export function editConfigurationsUI(): void {
    SettingsPanel.show();
}
