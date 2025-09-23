export declare const db: {
    run: (sql: string, params?: any, callback?: (err: Error | null) => void) => void;
    get: (sql: string, params?: any, callback?: (err: Error | null, row?: any) => void) => void;
    all: (sql: string, params?: any, callback?: (err: Error | null, rows?: any[]) => void) => void;
};
export default db;
//# sourceMappingURL=database.d.ts.map