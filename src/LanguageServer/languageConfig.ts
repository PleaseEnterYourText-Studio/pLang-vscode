'use strict';

import * as vscode from 'vscode';
import { LanguageId } from '../constants';

/** 语言配置常量 —— 对应 cpptools 的 LanguageServer/languageConfig.ts */
export const plangLanguageId: string = LanguageId;
export const plangDocumentSelector: vscode.DocumentSelector = { language: LanguageId };
export const plangExtension = '.plang';

export function isPlangLanguageId(languageId: string): boolean {
    return languageId === LanguageId;
}

export function isPlangDocument(document: vscode.TextDocument): boolean {
    return document.languageId === LanguageId;
}
