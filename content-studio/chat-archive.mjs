export function archiveMessage(db,user,id,content){
  const archives=db.chatArchives??={};
  const rows=archives[user]??[];
  if(rows.some(row=>row.id===id))return;
  archives[user]=[{id,content,at:new Date().toISOString()},...rows].slice(0,200);
}
