'use strict';

/**
 * 会话状态 —— 对应 cpptools 的 sessionState.ts。
 * 记录扩展本次会话的激活时间与事件计数（供诊断输出使用）。
 */

let activationTime: number = Date.now();
let sessionEventCount: number = 0;

export function recordSessionStart(): void {
    activationTime = Date.now();
    sessionEventCount = 0;
}

export function recordSessionEvent(): void {
    sessionEventCount++;
}

export function getSessionDurationMs(): number {
    return Date.now() - activationTime;
}

export function getSessionEventCount(): number {
    return sessionEventCount;
}
