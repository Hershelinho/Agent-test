import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { openDB, type IDBPDatabase } from 'idb'

/**
 * Local persistence layer.
 *
 * The spec asks for "SQLite für lokale Daten" with an architecture that can
 * later support PostgreSQL. Since this is a browser-first app (no forced
 * Node/Electron runtime), we run real SQLite in-process via sql.js (WASM)
 * and persist the raw database file bytes in IndexedDB (durable, survives
 * reloads). All access goes through the `LocalDb` class below, which is the
 * single seam an Electron/Node build or a remote Postgres-backed API server
 * would replace -- the rest of the app only depends on the methods this
 * class exposes, never on SQL directly.
 */

const IDB_NAME = 'pdf-studio-db'
const IDB_STORE = 'sqlite-file'
const IDB_KEY = 'main.sqlite'

let sqlJsPromise: Promise<SqlJsStatic> | null = null

function loadSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({ locateFile: (file) => `/${file}` })
  }
  return sqlJsPromise
}

async function openBlobStore(): Promise<IDBPDatabase> {
  return openDB(IDB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE)
      }
    },
  })
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS recent_files (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  last_opened_at INTEGER NOT NULL,
  had_file_handle INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS autosave_snapshots (
  document_id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  bytes BLOB NOT NULL,
  saved_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`

class LocalDb {
  private db: Database | null = null
  private dirty = false
  private flushTimer: ReturnType<typeof setTimeout> | null = null

  async init() {
    if (this.db) return
    const SQL = await loadSqlJs()
    const blobStore = await openBlobStore()
    const existing = await blobStore.get(IDB_STORE, IDB_KEY)
    this.db = existing ? new SQL.Database(new Uint8Array(existing)) : new SQL.Database()
    this.db.run(SCHEMA)
    this.persist()
  }

  private scheduleFlush() {
    this.dirty = true
    if (this.flushTimer) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      this.flush()
    }, 500)
  }

  private async flush() {
    if (!this.db || !this.dirty) return
    this.dirty = false
    const bytes = this.db.export()
    const blobStore = await openBlobStore()
    await blobStore.put(IDB_STORE, bytes, IDB_KEY)
  }

  private persist() {
    this.scheduleFlush()
  }

  async flushNow() {
    await this.flush()
  }

  // -- recent files --------------------------------------------------
  addRecentFile(entry: { id: string; fileName: string; sizeBytes: number; hadFileHandle: boolean }) {
    if (!this.db) return
    this.db.run(
      `INSERT INTO recent_files (id, file_name, size_bytes, last_opened_at, had_file_handle)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET last_opened_at=excluded.last_opened_at, size_bytes=excluded.size_bytes`,
      [entry.id, entry.fileName, entry.sizeBytes, Date.now(), entry.hadFileHandle ? 1 : 0],
    )
    this.persist()
  }

  getRecentFiles(limit = 20): Array<{ id: string; fileName: string; sizeBytes: number; lastOpenedAt: number }> {
    if (!this.db) return []
    const res = this.db.exec(
      `SELECT id, file_name, size_bytes, last_opened_at FROM recent_files ORDER BY last_opened_at DESC LIMIT ${limit}`,
    )
    if (res.length === 0) return []
    return res[0].values.map((row) => ({
      id: String(row[0]),
      fileName: String(row[1]),
      sizeBytes: Number(row[2]),
      lastOpenedAt: Number(row[3]),
    }))
  }

  // -- autosave --------------------------------------------------------
  saveAutosaveSnapshot(documentId: string, fileName: string, bytes: Uint8Array) {
    if (!this.db) return
    this.db.run(
      `INSERT INTO autosave_snapshots (document_id, file_name, bytes, saved_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(document_id) DO UPDATE SET bytes=excluded.bytes, saved_at=excluded.saved_at, file_name=excluded.file_name`,
      [documentId, fileName, bytes, Date.now()],
    )
    this.persist()
  }

  getAutosaveSnapshots(): Array<{ documentId: string; fileName: string; bytes: Uint8Array; savedAt: number }> {
    if (!this.db) return []
    const res = this.db.exec(`SELECT document_id, file_name, bytes, saved_at FROM autosave_snapshots`)
    if (res.length === 0) return []
    return res[0].values.map((row) => ({
      documentId: String(row[0]),
      fileName: String(row[1]),
      bytes: row[2] as Uint8Array,
      savedAt: Number(row[3]),
    }))
  }

  clearAutosaveSnapshot(documentId: string) {
    if (!this.db) return
    this.db.run(`DELETE FROM autosave_snapshots WHERE document_id = ?`, [documentId])
    this.persist()
  }

  // -- settings ----------------------------------------------------------
  setSetting(key: string, value: string) {
    if (!this.db) return
    this.db.run(
      `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      [key, value],
    )
    this.persist()
  }

  getSetting(key: string): string | undefined {
    if (!this.db) return undefined
    const res = this.db.exec(`SELECT value FROM settings WHERE key = ?`, [key])
    if (res.length === 0 || res[0].values.length === 0) return undefined
    return String(res[0].values[0][0])
  }
}

export const localDb = new LocalDb()
