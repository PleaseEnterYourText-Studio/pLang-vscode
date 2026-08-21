'use strict';

import * as vscode from 'vscode';
import { PlangLanguageClient } from './client';
import { LanguageId } from '../constants';
import { logger } from '../logger';

/**
 * 语言客户端集合 —— 对应 cpptools 的 LanguageServer/clientCollection.ts。
 * pLang 语言服务器为单实例（按工作区根目录启动），
 * 集合负责统一管理文档打开/关闭与客户端生命周期。
 */
export class ClientCollection {
    private client: PlangLanguageClient | undefined;
    private openDocuments: Set<string> = new Set();

    constructor(private readonly serverPath: string) {}

    get current(): PlangLanguageClient | undefined {
        return this.client;
    }

    async start(rootUri?: string): Promise<void> {
        this.stop();
        this.client = new PlangLanguageClient(this.serverPath);
        await this.client.start(rootUri);
        // 补发已打开文档
        for (const doc of vscode.workspace.textDocuments) {
            if (doc.languageId === LanguageId) {
                this.openDocuments.add(doc.uri.toString());
                this.client.sendDidOpen(doc.uri.toString(), doc.getText(), doc.version);
            }
        }
    }

    stop(): void {
        if (this.client) {
            this.client.stop();
            this.client = undefined;
        }
        this.openDocuments.clear();
    }

    get isRunning(): boolean {
        return !!this.client?.isRunning;
    }

    getClient(): PlangLanguageClient | undefined {
        return this.client;
    }
}
