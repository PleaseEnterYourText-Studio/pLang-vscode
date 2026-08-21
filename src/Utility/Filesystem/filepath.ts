'use strict';

import * as fs from 'fs';
import * as path from 'path';

/** 路径工具 —— 对应 cpptools 的 Utility/Filesystem/filepath.ts */

/** 从 startDir 向上查找第一个包含目标文件的目录 */
export function findUp(startDir: string, fileName: string): string | undefined {
    let dir = path.resolve(startDir);
    for (;;) {
        const candidate = path.join(dir, fileName);
        if (fs.existsSync(candidate)) return dir;
        const parent = path.dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}

export function normalizePath(p: string): string {
    return p.replace(/\\/g, '/');
}

export function isPathInside(parent: string, child: string): boolean {
    const rel = path.relative(path.resolve(parent), path.resolve(child));
    return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}
