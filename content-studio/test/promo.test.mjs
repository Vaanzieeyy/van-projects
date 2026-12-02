import test from 'node:test';
import assert from 'node:assert/strict';
import {promoPeriod} from '../promo.mjs';
import {calculatePromo} from '../public/promo.js';
test('diskon mendahului biaya, nol berbeda dari modal kosong',()=>{
  const row={price:200000,discount:50000,cost:100000};
  assert.deepEqual(calculatePromo(row,16,10),{final:150000,fee:24000,operating:15000,profit:11000,margin:100*11000/150000});
  assert.equal(calculatePromo({...row,cost:null},16,10).profit,null);
  assert.equal(calculatePromo({...row,discount:200000},16,10).margin,null);
});
test('periode independen dan perubahan bersamaan ditolak',()=>{
  const db={},input={month:'2026-11',revision:0,admin:16,ops:10,rows:[{model:'Contoh',variant:'S',price:200,discount:5,cost:150}]};
  promoPeriod(db,input);
  assert.throws(()=>promoPeriod(db,input),{status:409});
  input.rows[0].cost=120;
  promoPeriod(db,{...input,month:'2026-12'});
  assert.equal(db.promoPeriods['2026-11'].rows[0].cost,150);
  assert.throws(()=>promoPeriod(db,{...input,revision:1,rows:[{...input.rows[0],discount:201}]}));
});
import {parseCsv} from '../public/promo-files.js';
test('impor harga mengenali urutan kolom, memisahkan ukuran dan menyisakan harga kosong',()=>{
  const prefs={admin:16,ops:10,rows:[{model:'A006',variant:'20 Cup Holder',cost:120000,discount:3000}]};
  const data=parseCsv('Ukuran;Rounded Harga Jual;Nama Koper\n20 Cup Holder;Rp 809,000;a006\n20;-;A006',prefs);
  assert.deepEqual(data.rows[0],{model:'a006',variant:'20 Cup Holder',price:809000,cost:120000,discount:3000});
  assert.equal(data.rows[1].price,null);
  assert.equal(data.rows[1].cost,null);
  assert.equal(calculatePromo(data.rows[1],16,10).profit,null);
});
