import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

// Initialize on the operator's terminal before opening the HTTP listener.
export async function localPasswords(state, revision) {
  const passwords = {vanza:process.env.STUDIO_VANZA_PASSWORD, reva:process.env.STUDIO_REVA_PASSWORD};
  if (state.accountRevision === revision && ['vanza','reva'].every(id => state.accounts?.[id]?.passwordHash)) return passwords;
  const valid = value => typeof value === 'string' && value.length >= 16 && value.length <= 512;
  if (Object.values(passwords).every(valid)) return passwords;
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Tetapkan STUDIO_VANZA_PASSWORD dan STUDIO_REVA_PASSWORD (16–512 karakter) atau jalankan npm start di terminal interaktif.');
  }
  const silent = new Writable({write(_chunk, _encoding, done) { done(); }});
  const terminal = createInterface({input:process.stdin, output:silent, terminal:true});
  try {
    for (const id of Object.keys(passwords)) {
      if (valid(passwords[id])) continue;
      const name = id === 'vanza' ? 'Vanza' : 'Reva';
      while (true) {
        process.stdout.write('Masukkan password untuk ' + name + ' (16–512 karakter, tersembunyi): ');
        const password = await terminal.question('');
        process.stdout.write('\n');
        if (!valid(password)) continue;
        process.stdout.write('Ulangi password ' + name + ': ');
        const confirmation = await terminal.question('');
        process.stdout.write('\n');
        if (password === confirmation) {
          passwords[id] = password;
          break;
        }
        console.log('Kedua isian berbeda. Coba lagi.');
      }
    }
  } finally {
    terminal.close();
  }
  return passwords;
}
