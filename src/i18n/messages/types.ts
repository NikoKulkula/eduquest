/** The Finnish texts must have exactly the same keys as the English ones. */
export type Messages<T> = { [K in keyof T]: string };
