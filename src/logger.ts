'use strict';

import * as vscode from 'vscode';

export enum LogLevel {
    Error = 0,
    Warning = 1,
    Information = 2,
    Debug = 3,
    Trace = 4,
}

function parseLogLevel(s: string | undefined): LogLevel {
    switch (s) {
        case 'Error': return LogLevel.Error;
        case 'Warning': return LogLevel.Warning;
        case 'Information': return LogLevel.Information;
        case 'Debug': return LogLevel.Debug;
        case 'Trace': return LogLevel.Trace;
        default: return LogLevel.Information;
    }
}

class Logger {
    private channel: vscode.OutputChannel | undefined;
    private level: LogLevel = LogLevel.Information;

    init(level?: string): void {
        if (!this.channel) {
            this.channel = vscode.window.createOutputChannel('pLang');
        }
        this.level = parseLogLevel(level);
    }

    setLevel(level: string): void {
        this.level = parseLogLevel(level);
    }

    show(): void {
        this.channel?.show(true);
    }

    private log(level: LogLevel, msg: string): void {
        if (level > this.level) return;
        const prefix = ['[error]', '[warn]', '[info]', '[debug]', '[trace]'][level];
        this.channel?.appendLine(`${prefix} ${msg}`);
    }

    error(msg: string): void { this.log(LogLevel.Error, msg); }
    warning(msg: string): void { this.log(LogLevel.Warning, msg); }
    info(msg: string): void { this.log(LogLevel.Information, msg); }
    debug(msg: string): void { this.log(LogLevel.Debug, msg); }
    trace(msg: string): void { this.log(LogLevel.Trace, msg); }
}

export const logger = new Logger();
