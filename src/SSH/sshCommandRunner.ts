'use strict';

import * as vscode from 'vscode';
import { spawn } from 'child_process';
import { getActivePlangDocument, getWorkspaceFolder } from '../common';
import { logger } from '../logger';

/**
 * SSH 命令执行 —— 对应 cpptools 的 SSH/sshCommandRunner.ts。
 * 通过系统 ssh 在远程主机上执行命令，输出到集成终端。
 */
export async function runRemoteCommand(host: string, command: string, title: string): Promise<void> {
    const terminal = vscode.window.createTerminal({ name: title });
    terminal.show(true);
    // 转义命令中的引号，安全地通过 ssh 传递
    const escaped = command.replace(/"/g, '\\"').replace(/'/g, "'\\''");
    terminal.sendText(`ssh "${host}" "${escaped}"`, true);
    logger.info(`ssh ${host}: ${command}`);
}

/** 在远程主机上构建活动文件 */
export async function remoteBuildActiveFile(host: string, compilerPath?: string): Promise<void> {
    const doc = getActivePlangDocument();
    if (!doc) {
        void vscode.window.showInformationMessage('请先打开一个 .plang 文件。');
        return;
    }
    const folder = getWorkspaceFolder(doc.uri);
    const remoteFile = folder ? `~/${folder.name}/${doc.fileName.split('/').pop()}` : `~/${doc.fileName.split('/').pop()}`;
    const plc = compilerPath || 'plc';
    // 先把本地文件推到远程，再编译（需要 scp）
    const scpTerminal = vscode.window.createTerminal({ name: 'pLang 远程构建' });
    scpTerminal.show(true);
    scpTerminal.sendText(`scp "${doc.fileName}" "${host}:${remoteFile}"`, true);
    scpTerminal.sendText(`ssh "${host}" "cd ~/${folder ? folder.name : ''} && ${plc} -O2 ${remoteFile} && echo BUILD_OK"`, true);
    logger.info(`remote build on ${host}: ${remoteFile}`);
}
