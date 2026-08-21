'use strict';

import { spawn, ChildProcess } from 'child_process';
import { logger } from '../logger';

type NotificationHandler = (params: any) => void;

interface PendingRequest {
    resolve: (value: any) => void;
    reject: (reason: Error) => void;
}

/**
 * pLang 语言服务器客户端 —— 对应 cpptools 的 LanguageServer/client。
 * 通过 stdio 上的 Content-Length 帧与 lsp-server 通信（原生 LSP）。
 */
export class PlangLanguageClient {
    private process: ChildProcess | undefined;
    private nextId: number = 1;
    private pending: Map<number, PendingRequest> = new Map();
    private buffer: Buffer = Buffer.alloc(0);
    private notificationHandlers: Map<string, NotificationHandler[]> = new Map();
    private exitHandlers: Array<(code: number | null) => void> = [];
    private initialized: boolean = false;
    private rootUri: string | undefined;
    private stopping: boolean = false;

    constructor(private readonly serverPath: string) {}

    get isRunning(): boolean {
        return !!this.process && !this.process.killed && this.initialized;
    }

    /** 启动服务器并完成 initialize 握手 */
    async start(rootUri?: string): Promise<void> {
        if (this.process) {
            this.stop();
        }
        this.stopping = false;
        this.rootUri = rootUri;
        this.pending.clear();
        this.buffer = Buffer.alloc(0);

        logger.info(`starting language server: ${this.serverPath}`);
        const proc = spawn(this.serverPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
        this.process = proc;

        proc.stdout.on('data', (d: Buffer) => this.onData(d));
        proc.stderr.on('data', (d: Buffer) => {
            const text = d.toString().trim();
            if (text) logger.trace(`[lsp stderr] ${text}`);
        });
        proc.on('error', (err) => {
            logger.error(`language server error: ${err.message}`);
            this.rejectAllPending(new Error(`language server error: ${err.message}`));
        });
        proc.on('exit', (code) => {
            logger.info(`language server exited with code ${code}`);
            if (!this.stopping) {
                this.rejectAllPending(new Error(`language server exited with code ${code}`));
            }
            this.process = undefined;
            this.initialized = false;
            this.exitHandlers.forEach(h => h(code));
        });

        await this.request('initialize', {
            processId: process.pid,
            rootUri: this.rootUri ?? null,
            capabilities: {
                textDocument: {
                    publishDiagnostics: { relatedInformation: false, codeDescriptionSupport: false },
                    semanticTokens: {
                        full: { delta: false },
                        formats: ['relative'],
                        requests: { full: { delta: false } },
                    },
                },
                workspace: { configuration: false },
            },
            clientInfo: { name: 'plang-vscode', version: '1.0.0' },
        });
        this.initialized = true;
        this.notify('initialized', {});
        logger.info('language server initialized');
    }

    stop(): void {
        this.stopping = true;
        try {
            if (this.process && !this.process.killed) {
                this.process.kill();
            }
        } catch (e) {
            logger.warning(`error stopping language server: ${e}`);
        }
        this.process = undefined;
        this.initialized = false;
    }

    onExit(handler: (code: number | null) => void): void {
        this.exitHandlers.push(handler);
    }

    onNotification(method: string, handler: NotificationHandler): void {
        let list = this.notificationHandlers.get(method);
        if (!list) {
            list = [];
            this.notificationHandlers.set(method, list);
        }
        list.push(handler);
    }

    request<T>(method: string, params: any): Promise<T> {
        if (!this.process) {
            return Promise.reject(new Error('language server is not running'));
        }
        const id = this.nextId++;
        const msg = { jsonrpc: '2.0', id, method, params };
        return new Promise<T>((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.write(msg);
        });
    }

    notify(method: string, params: any): void {
        if (!this.process) return;
        this.write({ jsonrpc: '2.0', method, params });
    }

    // ---- 文档同步（全量同步，textDocumentSync=1） ----

    sendDidOpen(uri: string, text: string, version: number = 1): void {
        this.notify('textDocument/didOpen', {
            textDocument: { uri, languageId: 'plang', version, text },
        });
    }

    sendDidChange(uri: string, text: string, version: number = 1): void {
        this.notify('textDocument/didChange', {
            textDocument: { uri, version },
            contentChanges: [{ text }],
        });
    }

    sendDidClose(uri: string): void {
        this.notify('textDocument/didClose', { textDocument: { uri } });
    }

    // ---- 内部 ----

    private write(msg: any): void {
        const body = JSON.stringify(msg);
        const header = `Content-Length: ${Buffer.byteLength(body, 'utf8')}\r\n\r\n`;
        const proc = this.process;
        if (proc && proc.stdin) {
            proc.stdin.write(header + body);
        }
    }

    private onData(chunk: Buffer): void {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        for (;;) {
            const headerEnd = this.buffer.indexOf('\r\n\r\n');
            if (headerEnd === -1) return;
            const header = this.buffer.slice(0, headerEnd).toString('utf8');
            const match = /Content-Length:\s*(\d+)/i.exec(header);
            if (!match) {
                // 无法解析的帧：丢弃头部，继续找下一帧
                this.buffer = this.buffer.slice(headerEnd + 4);
                continue;
            }
            const length = parseInt(match[1], 10);
            const bodyStart = headerEnd + 4;
            if (this.buffer.length < bodyStart + length) return;
            const body = this.buffer.slice(bodyStart, bodyStart + length).toString('utf8');
            this.buffer = this.buffer.slice(bodyStart + length);
            try {
                this.handleMessage(JSON.parse(body));
            } catch (e) {
                logger.warning(`failed to parse LSP message: ${e}`);
            }
        }
    }

    private handleMessage(msg: any): void {
        if (msg && msg.id !== undefined && this.pending.has(msg.id)) {
            const p = this.pending.get(msg.id)!;
            this.pending.delete(msg.id);
            if (msg.error) {
                p.reject(new Error(msg.error.message ?? JSON.stringify(msg.error)));
            } else {
                p.resolve(msg.result);
            }
            return;
        }
        if (msg && msg.method) {
            const handlers = this.notificationHandlers.get(msg.method);
            if (handlers) {
                handlers.forEach(h => {
                    try { h(msg.params); } catch (e) { logger.error(`notification handler error: ${e}`); }
                });
            }
        }
    }

    private rejectAllPending(err: Error): void {
        for (const [, p] of this.pending) {
            p.reject(err);
        }
        this.pending.clear();
    }
}
