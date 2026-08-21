'use strict';

import * as vscode from 'vscode';

/** LSP 位置/范围 —— 对应 cpptools 的 LanguageServer/commonTypes.ts */
export interface LspPosition {
    line: number;
    character: number;
}

export interface LspRange {
    start: LspPosition;
    end: LspPosition;
}

export interface LspLocation {
    uri: string;
    range: LspRange;
}

export interface LspSymbol {
    name: string;
    kind: number;
    range: LspRange;
    selectionRange?: LspRange;
    children?: LspSymbol[];
}

export interface LspDiagnostic {
    range: LspRange;
    message: string;
    severity?: number;
    code?: string | number;
}

export interface LspTextEdit {
    range: LspRange;
    newText: string;
}
