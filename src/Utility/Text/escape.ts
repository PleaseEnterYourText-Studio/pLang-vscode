'use strict';

/** 文本工具 —— 对应 cpptools 的 Utility/Text/escape.ts */

/** 单引号转义（POSIX shell） */
export function shellQuote(value: string): string {
    return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** 双引号转义 */
export function escapeDoubleQuoted(value: string): string {
    return value.replace(/"/g, '\\"').replace(/\\/g, '\\\\');
}

export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
