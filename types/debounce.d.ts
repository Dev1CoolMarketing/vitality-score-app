declare module 'debounce' {
  type AnyFn = (...args: any[]) => any;

  export interface DebouncedFunction<T extends AnyFn> {
    (...args: Parameters<T>): ReturnType<T>;
    clear(): void;
    flush(): void;
  }

  export function debounce<T extends AnyFn>(
    fn: T,
    wait?: number,
    immediate?: boolean,
  ): DebouncedFunction<T>;

  export default debounce;
}
