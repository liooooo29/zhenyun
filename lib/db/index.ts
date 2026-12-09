// lib/db/index.ts
// 存储层：node:sqlite（Node ≥22.5 内建，零原生编译）→ ~/.zhenyun/zhenyun.db
// 表：poems（作品）、settings（偏好）、poem_versions（句级历史）
// 说明见 docs/M1-NOTES.md（PRD 偏差 #1：better-sqlite3 → node:sqlite）
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(homedir(), '.zhenyun');
const FILE = join(DIR, 'zhenyun.db');

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  mkdirSync(DIR, { recursive: true });
  db = new DatabaseSync(FILE);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS poems (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      form TEXT NOT NULL DEFAULT 'jueju',
      style TEXT NOT NULL DEFAULT '[]',
      refs TEXT NOT NULL DEFAULT '[]',
      book TEXT NOT NULL DEFAULT 'pingshui',
      lonel TEXT NOT NULL DEFAULT 'off',
      cipai_id TEXT,
      lines TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS poem_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poem_id TEXT NOT NULL,
      n INTEGER NOT NULL,
      lines TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(poem_id, n)
    );
  `);
  return db;
}

export function closeDb() {
  if (db) { db.close(); db = null; }
}

// ── poems ──
export interface PoemRow {
  id: string;
  title: string;
  form: string;
  style: string;
  refs: string;
  book: string;
  lonel: string;
  cipaiId: string | null;
  lines: string;
  createdAt: string;
  updatedAt: string;
}

const NOW = () => new Date().toISOString();

export function savePoem(p: {
  id: string; title: string; form: string; style: string[]; refs: string[];
  book: string; lonel: string; cipaiId: string | null; lines: string[];
}): void {
  const d = getDb();
  d.prepare(`
    INSERT INTO poems (id, title, form, style, refs, book, lonel, cipai_id, lines, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title=excluded.title, form=excluded.form, style=excluded.style, refs=excluded.refs,
      book=excluded.book, lonel=excluded.lonel, cipai_id=excluded.cipai_id,
      lines=excluded.lines, updated_at=excluded.updated_at
  `).run(
    p.id, p.title, p.form, JSON.stringify(p.style), JSON.stringify(p.refs),
    p.book, p.lonel, p.cipaiId ?? null, JSON.stringify(p.lines),
    NOW(), NOW(),
  );
}

export function getPoem(id: string): PoemRow | null {
  const row = getDb().prepare('SELECT * FROM poems WHERE id = ?').get(id) as
    Record<string, unknown> | undefined;
  if (!row) return null;
  return mapRow(row);
}

export function listPoems(): PoemRow[] {
  const rows = getDb().prepare(
    'SELECT * FROM poems ORDER BY updated_at DESC',
  ).all() as Record<string, unknown>[];
  return rows.map(mapRow);
}

export function deletePoem(id: string): void {
  const d = getDb();
  d.prepare('DELETE FROM poem_versions WHERE poem_id = ?').run(id);
  d.prepare('DELETE FROM poems WHERE id = ?').run(id);
}

function mapRow(r: Record<string, unknown>): PoemRow {
  return {
    id: String(r.id), title: String(r.title ?? ''), form: String(r.form),
    style: String(r.style), refs: String(r.refs), book: String(r.book),
    lonel: String(r.lonel), cipaiId: r.cipai_id ? String(r.cipai_id) : null,
    lines: String(r.lines), createdAt: String(r.created_at), updatedAt: String(r.updated_at),
  };
}

// ── settings ──
export function getSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb().prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
  ).run(key, value);
}

// ── poem_versions（句级历史） ──
export function pushVersion(poemId: string, lines: string[]): number {
  const d = getDb();
  const row = d.prepare('SELECT COALESCE(MAX(n), 0) AS n FROM poem_versions WHERE poem_id = ?').get(poemId) as
    { n: number };
  const n = row.n + 1;
  d.prepare('INSERT INTO poem_versions (poem_id, n, lines, created_at) VALUES (?, ?, ?, ?)')
    .run(poemId, n, JSON.stringify(lines), NOW());
  return n;
}

export function getVersions(poemId: string): { n: number; lines: string[]; createdAt: string }[] {
  const rows = getDb().prepare(
    'SELECT n, lines, created_at FROM poem_versions WHERE poem_id = ? ORDER BY n ASC',
  ).all(poemId) as { n: number; lines: string; created_at: string }[];
  return rows.map((r) => ({ n: r.n, lines: JSON.parse(r.lines), createdAt: r.created_at }));
}