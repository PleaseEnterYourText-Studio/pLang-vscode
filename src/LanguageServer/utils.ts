'use strict';

import * as vscode from 'vscode';
import { LspRange, LspSymbol } from './commonTypes';

/** LSP ↔ VS Code 转换工具 —— 对应 cpptools 的 LanguageServer/utils.ts */

export function toVscodeRange(r: LspRange): vscode.Range {
    return new vscode.Range(r.start.line, r.start.character, r.end.line, r.end.character);
}

export function lspSeverityToVscode(severity: number | undefined): vscode.DiagnosticSeverity {
    switch (severity) {
        case 1: return vscode.DiagnosticSeverity.Error;
        case 2: return vscode.DiagnosticSeverity.Warning;
        case 3: return vscode.DiagnosticSeverity.Information;
        case 4: return vscode.DiagnosticSeverity.Hint;
        default: return vscode.DiagnosticSeverity.Error;
    }
}

const lspSymbolKindToVscodeMap: Map<number, vscode.SymbolKind> = new Map([
    [1, vscode.SymbolKind.File],
    [2, vscode.SymbolKind.Module],
    [3, vscode.SymbolKind.Namespace],
    [4, vscode.SymbolKind.Package],
    [5, vscode.SymbolKind.Class],
    [6, vscode.SymbolKind.Method],
    [7, vscode.SymbolKind.Property],
    [8, vscode.SymbolKind.Field],
    [9, vscode.SymbolKind.Constructor],
    [10, vscode.SymbolKind.Enum],
    [11, vscode.SymbolKind.Interface],
    [12, vscode.SymbolKind.Function],
    [13, vscode.SymbolKind.Variable],
    [14, vscode.SymbolKind.Constant],
    [15, vscode.SymbolKind.String],
    [16, vscode.SymbolKind.Number],
    [17, vscode.SymbolKind.Boolean],
    [18, vscode.SymbolKind.Array],
    [19, vscode.SymbolKind.Object],
    [20, vscode.SymbolKind.Key],
    [21, vscode.SymbolKind.Null],
    [22, vscode.SymbolKind.EnumMember],
    [23, vscode.SymbolKind.Struct],
    [24, vscode.SymbolKind.Event],
    [25, vscode.SymbolKind.Operator],
    [26, vscode.SymbolKind.TypeParameter],
]);

export function lspSymbolKindToVscode(kind: number): vscode.SymbolKind {
    return lspSymbolKindToVscodeMap.get(kind) ?? vscode.SymbolKind.Function;
}

/** 按范围包含关系把扁平符号列表组织成树（outline 展示用） */
export function nestSymbols(symbols: LspSymbol[]): LspSymbol[] {
    const sorted = [...symbols].sort((a, b) => {
        const sa = a.range.start.line * 1e6 + a.range.start.character;
        const sb = b.range.start.line * 1e6 + b.range.start.character;
        if (sa !== sb) return sa - sb;
        const ea = a.range.end.line * 1e6 + a.range.end.character;
        const eb = b.range.end.line * 1e6 + b.range.end.character;
        return eb - ea;
    });
    const roots: LspSymbol[] = [];
    const stack: LspSymbol[] = [];
    for (const sym of sorted) {
        while (stack.length > 0 && !contains(stack[stack.length - 1], sym)) {
            stack.pop();
        }
        if (stack.length > 0) {
            const parent = stack[stack.length - 1];
            if (!parent.children) parent.children = [];
            parent.children.push(sym);
        } else {
            roots.push(sym);
        }
        stack.push(sym);
    }
    return roots;

    function contains(outer: LspSymbol, inner: LspSymbol): boolean {
        const os = outer.range.start, oe = outer.range.end;
        const is = inner.range.start, ie = inner.range.end;
        return (os.line < is.line || (os.line === is.line && os.character <= is.character)) &&
            (oe.line > ie.line || (oe.line === ie.line && oe.character >= ie.character));
    }
}

/** 语义 token legend —— 与 lsp-server 及 package.json 保持一致 */
export const semanticTokenTypes = [
    'keyword', 'type', 'namespace', 'function', 'parameter', 'variable',
    'property', 'number', 'string', 'operator', 'comment', 'constant', 'method',
];
export const semanticTokenModifiers = ['declaration', 'readonly', 'static'];

export function buildSemanticTokensLegend(): vscode.SemanticTokensLegend {
    return new vscode.SemanticTokensLegend(semanticTokenTypes, semanticTokenModifiers);
}
