import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { D1DatabaseLike, D1PreparedStatementLike } from '../index';

/**
 * Test-only D1-compatible adapter backed by a real in-memory SQLite database (node:sqlite).
 * Runs the same SQL the Worker sends to D1, so boundary tests exercise real queries.
 */
export function createSqliteD1(db: DatabaseSync): D1DatabaseLike {
  const makeStatement = (query: string, params: SQLInputValue[]): D1PreparedStatementLike => ({
    bind(...values: unknown[]) {
      return makeStatement(query, values as SQLInputValue[]);
    },
    async run() {
      return db.prepare(query).run(...params);
    },
    async first<T = Record<string, unknown>>() {
      return (db.prepare(query).get(...params) as T | undefined) ?? null;
    },
    async all<T = Record<string, unknown>>() {
      return { results: db.prepare(query).all(...params) as T[] };
    },
  });
  return {
    prepare(query: string) {
      return makeStatement(query, []);
    },
  };
}

export function openTestDatabase(schemaSql: string): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec(schemaSql);
  return db;
}
