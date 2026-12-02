const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export function promoPeriod(db,input){
  const {month,revision,admin,ops,rows}=input??{};
  if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw fail('Pilih bulan yang valid.');
  const periods=db.promoPeriods??={};
  if(revision!==(periods[month]?.revision??0))throw fail('Harga bulan ini sudah berubah. Buka kembali sebelum menyimpan.',409);
  const percent=n=>Number.isFinite(n)&&n>=0&&n<=100;
  const rupiah=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
  if(!percent(admin)||!percent(ops)||!Array.isArray(rows)||!rows.length||rows.length>1000)throw fail('Periksa tarif dan daftar varian.');
  const keys=new Set();
  const clean=rows.map(({model,variant,price,discount,cost})=>{
    if(![model,variant].every(s=>typeof s==='string'&&s.trim()&&s.length<=80)||(price!==null&&!rupiah(price))||!rupiah(discount)||(price!==null&&discount>price)||(cost!==null&&!rupiah(cost)))throw fail('Periksa harga, modal, dan diskon tiap varian.');
    model=model.trim();variant=variant.trim();
    const key=JSON.stringify([model.toLowerCase(),variant.toLowerCase()]);
    if(keys.has(key))throw fail('Varian ganda: '+model+' '+variant);
    keys.add(key);return {model,variant,price,discount,cost};
  });
  periods[month]={revision:revision+1,admin,ops,rows:clean};
  return periods[month];
}
