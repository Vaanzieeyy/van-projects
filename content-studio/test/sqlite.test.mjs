import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes,randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sqliteStore } from '../sqlite-store.mjs';
import { seed } from '../seed.mjs';
import { accountAuth } from '../auth.mjs';

test('impor akun dan tugas lama hanya sekali, lalu baca hasil transaksi setelah restart', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'marketingku-test-'));
  t.after(() => rmSync(directory, {recursive:true, force:true}));
  const legacy = structuredClone(seed);
  const passwords = {vanza:randomBytes(24).toString('hex'), reva:randomBytes(24).toString('hex')};
  const oldStore = {get:() => legacy, change:fn => fn(legacy)};
  await accountAuth({store:() => oldStore, passwords}).provision();
  const legacyFile = join(directory, 'studio.json');
  writeFileSync(legacyFile, JSON.stringify(legacy));
  const first = sqliteStore(directory);
  try {
    assert.deepEqual(first.get(), legacy);
    first.change(state => { state.tasks[0].title = 'Tugas revisi'; });
    assert.throws(() => first.change(state => {
      state.tasks = [];
      throw new Error('Batalkan transaksi');
    }));
  } finally {
    first.close();
  }
  writeFileSync(legacyFile, '{}');
  const reopened = sqliteStore(directory);
  try {
    assert.equal(reopened.get().tasks[0].title, 'Tugas revisi');
    const auth = accountAuth({store:() => reopened});
    for (const [username,password] of Object.entries(passwords)) {
      const result = await auth.login({headers:{'x-marketing-tab':randomUUID()}}, {username,password});
      assert.equal(result.profile.id, username);
    }
  } finally {
    reopened.close();
  }
});
