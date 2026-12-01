// Compare publication cohorts using the latest metrics recorded for each post.
export function performanceReport(content,{days=7,channel='',end}={},now=new Date()){
  const day=86400000;
  const today=new Date(+now+7*3600000).toISOString().slice(0,10);
  end=end||today;
  if(!Number.isInteger(days)||days<1||days>366||typeof channel!=='string'||typeof end!=='string'||!/^\d{4}-\d\d-\d\d$/.test(end)||new Date(end).toJSON()?.slice(0,10)!==end||end>today)
    throw Object.assign(new Error('Pilih periode 1–366 hari dengan tanggal akhir paling lambat hari ini.'),{status:400});
  const dateBack=n=>new Date(Date.parse(end)-n*day).toISOString().slice(0,10);
  const eligible=content.filter(c=>c.status==='Tayang'&&(!channel||c.channel.toLowerCase()===channel.toLowerCase()));
  const number=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2});
  const format=n=>n==null?'belum tercatat':number.format(n);
  function period(from,to){return eligible.filter(c=>c.date>=from&&c.date<=to);}
  function summary(rows){
    const reports=rows.filter(c=>c.metrics);
    function sum(key){
      const values=reports.map(c=>c.metrics[key]).filter(Number.isFinite);
      return values.length?values.reduce((a,b)=>a+b,0):null;
    }
    const paid=reports.filter(c=>c.metrics.spend>0 && Number.isFinite(c.metrics.revenue));
    const spend=paid.reduce((n,c)=>n+c.metrics.spend,0);
    return {views:sum('views'),orders:sum('orders'),roas:spend?paid.reduce((n,c)=>n+c.metrics.revenue,0)/spend:null,paid:paid.length,
      counted:reports.filter(c=>Number.isFinite(c.metrics.orders)).length};
  }
  const current=period(dateBack(days-1),end),prior=period(dateBack(days*2-1),dateBack(days));
  const a=summary(current),b=summary(prior);
  const lines=[`**Performa ${channel||'semua kanal'}** · ${dateBack(days-1)} – ${end} (WIB)`,
    `Pembanding: ${dateBack(days*2-1)} – ${dateBack(days)}. Periode mengikuti tanggal tayang. Angka berasal dari laporan terakhir tiap konten.`];
  if(!current.length)return [...lines,'Belum ada konten tayang pada periode ini. Coba periode yang lebih panjang atau periksa tanggal tayang di tracker.'].join('\n\n');
  const delta=a.orders!=null&&b.orders!=null&&b.orders>0?' ('+number.format((a.orders-b.orders)*100/b.orders)+'% dibanding periode sebelumnya)':'';
  lines.push(`**Pesanan tercatat:** ${format(a.orders)}${delta}. Periode sebelumnya: ${format(b.orders)}. Cakupan laporan pesanan: ${a.counted}/${current.length} konten, sebelumnya ${b.counted}/${prior.length}.`);
  lines.push(`**Tayangan:** ${format(a.views)}; sebelumnya ${format(b.views)}. **ROAS:** ${a.roas==null?'belum bisa dihitung':format(a.roas)+'×'} dari ${a.paid} laporan dengan biaya iklan positif dan omzet tercatat.`);
  const channels=[...new Set(current.map(c=>c.channel))].sort();
  lines.push('**Menurut kanal**\n'+channels.map(ch=>{const s=summary(current.filter(c=>c.channel===ch));return `- ${ch}: ${format(s.orders)} pesanan · tayangan ${format(s.views)}`;}).join('\n'));
  const top=current.filter(c=>Number.isFinite(c.metrics?.orders)).sort((x,y)=>y.metrics.orders-x.metrics.orders).slice(0,3);
  if(top.length)lines.push('**Pesanan terbanyak**\n'+top.map((c,i)=>`${i+1}. ${c.title} (${c.channel}) · ${format(c.metrics.orders)} pesanan`).join('\n'));
  lines.push(a.counted<current.length?`Langkah berikutnya: lengkapi angka pesanan pada ${current.length-a.counted} konten sebelum menilai perubahan penjualan.`:
    top[0]?.metrics.orders>0?`Untuk pengujian berikutnya, ambil satu unsur dari “${top[0].title}”, misalnya pembuka videonya. Uji pada kanal yang sama dan bandingkan pesanan dengan anggaran setara.`:'Periksa tautan produk dan pencatatan pesanan sebelum mengganti materi kampanye.');
  return lines.join('\n\n');
}
