'use strict';

/** 异步工具 —— 对应 cpptools 的 Utility/Async/manualPromise.ts */
export class ManualPromise<T> implements Promise<T> {
    private resolveFn!: (value: T | PromiseLike<T>) => void;
    private rejectFn!: (reason?: unknown) => void;
    private readonly inner: Promise<T>;

    constructor() {
        this.inner = new Promise<T>((resolve, reject) => {
            this.resolveFn = resolve;
            this.rejectFn = reject;
        });
    }

    resolve(value: T | PromiseLike<T>): void {
        this.resolveFn(value);
    }

    reject(reason?: unknown): void {
        this.rejectFn(reason);
    }

    then<TResult1 = T, TResult2 = never>(
        onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2> {
        return this.inner.then(onfulfilled, onrejected);
    }

    catch<TResult = never>(
        onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null,
    ): Promise<T | TResult> {
        return this.inner.catch(onrejected);
    }

    finally(onfinally?: (() => void) | null): Promise<T> {
        return this.inner.finally(onfinally);
    }

    [Symbol.toStringTag]: string = 'ManualPromise';
}
