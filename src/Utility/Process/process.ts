'use strict';

/** 进程工具 —— 对应 cpptools 的 Utility/Process/process.ts */
import { execFile } from 'child_process';

export interface ProcessResult {
    code: number | null;
    stdout: string;
    stderr: string;
}

/** 运行外部程序并收集输出 */
export function runProcess(
    executable: string,
    args: string[],
    cwd?: string,
    env?: NodeJS.ProcessEnv,
): Promise<ProcessResult> {
    return new Promise((resolve) => {
        execFile(executable, args, { cwd, env, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
            const code = error ? ((error as any).code ?? 1) : 0;
            resolve({ code, stdout: stdout.toString(), stderr: stderr.toString() });
        });
    });
}
