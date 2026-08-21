'use strict';

import * as os from 'os';

/** 平台信息 —— 对应 cpptools 的 platform.ts */

export interface PlatformInformation {
    platform: NodeJS.Platform;
    architecture: string;
    distribution?: string;
}

let cached: PlatformInformation | undefined;

export function getPlatformInformation(): PlatformInformation {
    if (!cached) {
        cached = {
            platform: os.platform(),
            architecture: os.arch(),
        };
    }
    return cached;
}

export function isWindows(): boolean {
    return os.platform() === 'win32';
}

export function isMac(): boolean {
    return os.platform() === 'darwin';
}

export function isLinux(): boolean {
    return os.platform() === 'linux';
}

/** 可执行文件扩展名（Windows 为 .exe） */
export function executableExtension(): string {
    return isWindows() ? '.exe' : '';
}
