'use strict';

/** 事件发射器 —— 对应 cpptools 的 Utility/Eventing/emitter.ts */
export type EventHandler<T> = (payload: T) => void;

export class Emitter<T> {
    private handlers: EventHandler<T>[] = [];

    get event(): EventHandler<T>[] {
        return this.handlers;
    }

    fire(payload: T): void {
        for (const h of [...this.handlers]) {
            try {
                h(payload);
            } catch (e) {
                // 单个处理器异常不影响其余
            }
        }
    }

    subscribe(handler: EventHandler<T>): () => void {
        this.handlers.push(handler);
        return () => {
            this.handlers = this.handlers.filter(h => h !== handler);
        };
    }

    dispose(): void {
        this.handlers = [];
    }
}
