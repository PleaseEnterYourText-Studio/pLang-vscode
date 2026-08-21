'use strict';

import { logger } from './logger';

/**
 * 遥测 —— 对应 cpptools 的 telemetry.ts。
 * pLang 扩展默认不收集任何遥测数据，全部为 no-op，
 * 仅保留结构以便与 cpptools 的调用点对应。
 */

export enum TelemetryEvent {
    Activation = 'activation',
    BuildStarted = 'buildStarted',
    BuildFinished = 'buildFinished',
    DebugSessionStarted = 'debugSessionStarted',
    LanguageServerStarted = 'languageServerStarted',
    CommandExecuted = 'commandExecuted',
}

export interface TelemetryProperties {
    [key: string]: string | number | boolean | undefined;
}

export function sendTelemetryEvent(eventName: string, properties?: TelemetryProperties): void {
    // no-op：不收集遥测
    logger.trace(`[telemetry] ${eventName} ${properties ? JSON.stringify(properties) : ''}`);
}

export function sendTelemetryError(eventName: string, message: string, properties?: TelemetryProperties): void {
    // no-op：不收集遥测
    logger.debug(`[telemetry-error] ${eventName}: ${message} ${properties ? JSON.stringify(properties) : ''}`);
}

export function getTelemetryReporter(): { sendTelemetryEvent: typeof sendTelemetryEvent; sendTelemetryError: typeof sendTelemetryError } {
    return { sendTelemetryEvent, sendTelemetryError };
}
