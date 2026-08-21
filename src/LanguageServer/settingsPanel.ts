'use strict';

import * as vscode from 'vscode';
import { getPlangProperties, PlangConfiguration, PlangProperties, setActiveConfigurationName } from './configurations';
import { writeProperties, defaultProperties } from './configurations';
import { logger } from '../logger';

/**
 * 配置编辑面板 —— 对应 cpptools 的 settingsPanel（Edit Configurations (UI)）。
 * 通过 webview 编辑 plang_properties.json 中的配置。
 */
export class SettingsPanel {
    private static current: SettingsPanel | undefined;
    private readonly panel: vscode.WebviewPanel;
    private disposables: vscode.Disposable[] = [];

    static show(): void {
        if (SettingsPanel.current) {
            SettingsPanel.current.panel.reveal(vscode.ViewColumn.One);
            return;
        }
        const panel = vscode.window.createWebviewPanel(
            'plangSettings',
            'pLang 配置 (UI)',
            vscode.ViewColumn.One,
            { enableScripts: true, retainContextWhenHidden: true },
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
        this.sendConfig();
    }

    private onMessage(msg: any): void {
        switch (msg?.type) {
            case 'save': {
                const props = msg.properties as PlangProperties;
                writeProperties(props);
                logger.info('plang_properties.json saved from UI');
                void vscode.window.showInformationMessage('pLang 配置已保存。');
                // 保存后重启语言服务使新配置生效
                void vscode.commands.executeCommand('plang.resetDatabase');
                break;
            }
            case 'select': {
                if (msg.name) {
                    setActiveConfigurationName(msg.name);
                    void vscode.commands.executeCommand('plang.resetDatabase');
                }
                break;
            }
            case 'reload':
                this.sendConfig();
                break;
        }
    }

    private sendConfig(): void {
        const props = getPlangProperties() ?? defaultProperties();
        void this.panel.webview.postMessage({ type: 'config', properties: props });
    }

    private getHtml(): string {
        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<style>
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 16px; }
    h1 { font-size: 18px; }
    h2 { font-size: 14px; margin-top: 24px; border-bottom: 1px solid var(--vscode-panel-border); padding-bottom: 4px; }
    .config { border: 1px solid var(--vscode-panel-border); border-radius: 4px; padding: 12px; margin-bottom: 16px; }
    .config.active { border-color: var(--vscode-focusBorder); }
    label { display: block; margin: 8px 0 4px; font-weight: 600; }
    input, select, textarea {
        width: 100%; box-sizing: border-box; padding: 4px 6px;
        background: var(--vscode-input-background); color: var(--vscode-input-foreground);
        border: 1px solid var(--vscode-input-border, transparent);
    }
    textarea { min-height: 60px; font-family: monospace; }
    button {
        margin: 8px 8px 0 0; padding: 6px 14px; cursor: pointer;
        background: var(--vscode-button-background); color: var(--vscode-button-foreground);
        border: none; border-radius: 2px;
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
    .row { display: flex; gap: 8px; align-items: center; }
    .hint { color: var(--vscode-descriptionForeground); font-size: 12px; }
</style>
</head>
<body>
<h1>pLang 配置 (UI)</h1>
<p class="hint">编辑 <code>.vscode/plang_properties.json</code> 中的工具链与 IntelliSense 配置。</p>
<div id="configs"></div>
<div class="row">
    <button onclick="addConfig()">添加配置</button>
    <button class="secondary" onclick="save()">保存</button>
    <button class="secondary" onclick="reload()">重新加载</button>
</div>
<script>
    const vscode = acquireVsCodeApi();
    let state = { properties: { version: 4, configurations: [] }, active: '' };

    function render() {
        const container = document.getElementById('configs');
        container.innerHTML = '';
        const configs = state.properties.configurations || [];
        configs.forEach((c, idx) => {
            const div = document.createElement('div');
            div.className = 'config' + (c.name === state.active ? ' active' : '');
            div.innerHTML = \`
                <h2>\${escapeHtml(c.name || '(未命名)')}
                    <button class="secondary" style="float:right" onclick="selectConfig(\${idx})">设为当前</button>
                    <button class="secondary" style="float:right" onclick="removeConfig(\${idx})">删除</button>
                </h2>
                <label>名称</label><input data-idx="\${idx}" data-field="name" value="\${escapeAttr(c.name || '')}">
                <label>编译器路径 (plc)</label><input data-idx="\${idx}" data-field="compilerPath" value="\${escapeAttr(c.compilerPath || '')}" placeholder="/path/to/plc">
                <label>语言服务器路径 (lsp-server)</label><input data-idx="\${idx}" data-field="lspServerPath" value="\${escapeAttr(c.lspServerPath || '')}" placeholder="/path/to/lsp-server">
                <label>调试器路径 (pdb)</label><input data-idx="\${idx}" data-field="debuggerPath" value="\${escapeAttr(c.debuggerPath || '')}" placeholder="/path/to/pdb">
                <label>包含路径 (每行一个)</label><textarea data-idx="\${idx}" data-field="includePath">\${(c.includePath || []).join('\\n')}</textarea>
                <label>预定义 (每行一个)</label><textarea data-idx="\${idx}" data-field="defines">\${(c.defines || []).join('\\n')}</textarea>
                <label>优化级别</label>
                <select data-idx="\${idx}" data-field="optimizationLevel">
                    \${['-O0','-O1','-O2','-O3'].map(o => '<option' + (c.optimizationLevel === o ? ' selected' : '') + '>' + o + '</option>').join('')}
                </select>
                <label>IntelliSense 引擎</label>
                <select data-idx="\${idx}" data-field="intelliSenseEngine">
                    \${['default','disabled'].map(o => '<option' + (c.intelliSenseEngine === o ? ' selected' : '') + '>' + o + '</option>').join('')}
                </select>
            \`;
            container.appendChild(div);
        });
        // 绑定输入变化
        document.querySelectorAll('input[data-idx], textarea[data-idx], select[data-idx]').forEach(el => {
            el.addEventListener('input', () => {
                const idx = parseInt(el.dataset.idx);
                const field = el.dataset.field;
                const c = state.properties.configurations[idx];
                if (!c) return;
                if (field === 'includePath' || field === 'defines') {
                    c[field] = el.value.split('\\n').map(s => s.trim()).filter(Boolean);
                } else {
                    c[field] = el.value;
                }
            });
        });
    }

    function addConfig() {
        state.properties.configurations.push({ name: '新配置', compilerPath: '', lspServerPath: '', debuggerPath: '', includePath: ['\${workspaceFolder}/**'], defines: [], optimizationLevel: '-O2', intelliSenseEngine: 'default' });
        render();
    }
    function removeConfig(idx) {
        state.properties.configurations.splice(idx, 1);
        render();
    }
    function selectConfig(idx) {
        const c = state.properties.configurations[idx];
        if (c) { state.active = c.name; vscode.postMessage({ type: 'select', name: c.name }); render(); }
    }
    function save() {
        vscode.postMessage({ type: 'save', properties: state.properties });
    }
    function reload() {
        vscode.postMessage({ type: 'reload' });
    }
    function escapeHtml(s) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    function escapeAttr(s) { return escapeHtml(s).replace(/"/g,'&quot;'); }

    window.addEventListener('message', event => {
        const msg = event.data;
        if (msg.type === 'config') {
            state.properties = msg.properties;
            state.active = '';
            render();
        }
    });
</script>
</body>
</html>`;
    }
}

export function editConfigurationsUI(): void {
    SettingsPanel.show();
}
