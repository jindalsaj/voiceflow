"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
const mockDb = {
    users: new Map(),
    audio_cache: new Map(),
    reading_history: new Map()
};
exports.db = {
    run: (sql, params, callback) => {
        if (callback) {
            setTimeout(() => callback(null), 0);
        }
    },
    get: (sql, params, callback) => {
        if (callback) {
            setTimeout(() => callback(null, undefined), 0);
        }
    },
    all: (sql, params, callback) => {
        if (callback) {
            setTimeout(() => callback(null, []), 0);
        }
    }
};
function initializeDatabase() {
    console.log('Database tables initialized (mock - SQLite3 disabled for ARM64 compatibility)');
}
console.log('Connected to SQLite database (mock)');
initializeDatabase();
exports.default = exports.db;
//# sourceMappingURL=database.js.map