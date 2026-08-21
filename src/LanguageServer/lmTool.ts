'use strict';

import * as vscode from 'vscode';
import { logger } from '../logger';
import { LanguageId } from '../constants';

/**
 * 语言模型工具 —— 对应 cpptools 的 LanguageServer/lmTool.ts。
 * 向 Copilot Chat 提供 plang_diagnostics 工具：返回当前 pLang 文件的诊断与符号摘要。
 * 需要 VS Code 的 chat API（提案）。API 不可用时静默跳过，不影响其他功能。
 */
export function registerLanguageModelTools(context: vscode.ExtensionContext): void {
    const lm = (vscode as any).lm as { registerTool?: (...args: any[]) => vscode.Disposable } | undefined;
    if (!lm || typeof lm.registerTool !== 'function') {
        logger.debug('vscode.lm.registerTool unavailable; language model tool skipped');
        return;
    }
    try {
        const disposable = lm.registerTool('plang_diagnostics', {
            displayName: 'pLang 诊断',
            modelDescription: '获取当前 pLang 文件的编译器诊断（错误/警告）与符号摘要，供 Copilot Chat 分析代码时使用。',
            parameters: {
                type: 'object',
                properties: {
                    includeSymbols: {
                        type: 'boolean',
                        description: '是否同时返回文档符号摘要',
                    },
                },
                required: [],
            },
            userDescription: '获取当前 pLang 文件的诊断信息',
            tags: ['plang'],
            icon: '$(beaker)',
            canBeReferencedInPrompt: true,
            async invoke(options: any, _token: any): Promise<{ plang_diagnostics: { success: boolean; output: string } }> {
                const includeSymbols = options?.input?.includeSymbols === true;
                const editor = vscode.window.activeTextEditor;
                if (!editor || editor.document.languageId !== LanguageId) {
                    return {
                        plang_diagnostics: {
                            success: false,
                            output: '当前没有活动的 pLang 文件。',
                        },
                    };
                }
                const uri = editor.document.uri;
                const diags = vscode.languages.getDiagnostics(uri);
                const lines: string[] = [];
                if (diags.length === 0) {
                    lines.push('没有诊断错误。');
                } else {
                    for (const d of diags) {
                        const sev = d.severity === vscode.DiagnosticSeverity.Error ? 'error' : d.severity === vscode.DiagnosticSeverity.Warning ? 'warning' : 'info';
                        const line = d.range.start.line + 1;
                        lines.push(`[${sev}] 第 ${line} 行: ${d.message}`);
                    }
                }
                if (includeSymbols) {
                    try {
                        const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
                            'vscode.executeDocumentSymbolProvider', uri);
                        if (symbols && symbols.length > 0) {
                            lines.push('');
                            lines.push('符号: ' + symbols.map(s => s.name).join(', '));
                        }
                    } catch {
                        // 忽略符号获取失败
                    }
                }
                return {
                    plang_diagnostics: {
                        success: true,
                        output: lines.join('\n'),
                    },
                };
            },
        });
        context.subscriptions.push(disposable);
        logger.debug('language model tool registered: plang_diagnostics');
    } catch (e) {
        logger.debug(`failed to register language model tool: ${e}`);
    }
}
