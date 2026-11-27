import { DatabaseSync } from 'node:sqlite';
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { seed } from './seed.mjs';
import { upgradeState } from './state.mjs';

export function sqliteStore(directory) {
  mkdirSync(directory, {recursive:true, mode:0o700});
  const filename = join(directory, 'marketingku.sqlite');
  closeSync(openSync(filename, 'a', 0o600));
  const db = new DatabaseSync(filename);
  function transaction(mode, work) {
    db.exec('BEGIN ' + mode);
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS workspace (
        id INTEGER PRIMARY KEY CHECK(id = 1), document TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS accounts (
        username TEXT PRIMARY KEY, role TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL
      );
    `);
    const readWorkspace = db.prepare('SELECT document FROM workspace WHERE id = 1');
    const readAccounts = db.prepare('SELECT username, role, salt, password_hash AS passwordHash FROM accounts');
    const saveWorkspace = db.prepare('INSERT INTO workspace VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET document = excluded.document');
    const saveAccount = db.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?)');
    function save({accounts, ...workspace}) {
      saveWorkspace.run(JSON.stringify(workspace));
      db.exec('DELETE FROM accounts');
      for (const [user, {role, salt, passwordHash}] of Object.entries(accounts ?? {})) {
        saveAccount.run(user, role, salt, passwordHash);
      }
    }
    function read() {
      const workspace = upgradeState(JSON.parse(readWorkspace.get().document), seed);
      workspace.accounts = Object.fromEntries(readAccounts.all().map(({username, ...account}) => [username, account]));
      return workspace;
    }
    transaction('IMMEDIATE', () => {
      if (readWorkspace.get()) return;
      let initial = structuredClone(seed);
      try {
        initial = upgradeState(JSON.parse(readFileSync(join(directory, 'studio.json'), 'utf8')), seed);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      save(initial);
    });
    return {
      get: () => transaction('DEFERRED', read),
      change: action => transaction('IMMEDIATE', () => {
        const state = read();
        const result = action(state);
        save(state);
        return result;
      }),
      close: () => db.close()
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
