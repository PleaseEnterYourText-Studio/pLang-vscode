'use strict';

import { randomBytes } from 'crypto';

/** 生成唯一 ID —— 对应 cpptools 的 id.ts */
export function generateUniqueId(prefix: string = 'id'): string {
    return `${prefix}-${randomBytes(8).toString('hex')}`;
}
