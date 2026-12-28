import {gzipSync,gunzipSync} from 'node:zlib';
import {ApiError} from './validation.mjs';

// Keep the queue query small. Large payloads are compressed and split well below
// SQLite's per-row limit. Caller stores everything inside one transaction.
export function persistSnapshot(db,id,userId,snapshot,at){
  const json=JSON.stringify(snapshot);
  const {student,experimentId,title,attemptId,snapshotId}=snapshot;
  const compressed=Buffer.byteLength(json)>32768;
  const parts=compressed ? gzipSync(json,{level:3}).toString('base64').match(/.{1,262144}/g) : [];
  const head=compressed?JSON.stringify({student,experimentId,title,attemptId,snapshotId,parts:parts.length}):json;
  if(db.bytes && db.bytes()+Buffer.byteLength(head)+parts.reduce((total,x)=>total+x.length,0)>950000000)
    throw new ApiError(507,'实验数据库接近容量上限，请备份报告并联系教师。');
  db.run('INSERT INTO submissions VALUES(?,?,?,?,?)',id,userId,attemptId,head,at);
  parts.forEach((data,i)=>db.run('INSERT INTO submission_parts VALUES(?,?,?)',id,i,data));
}
export function restoreSnapshot(db,row){
  const head=JSON.parse(row.snapshot);
  if(!head.parts)return head;
  const chunks=db.all('SELECT data FROM submission_parts WHERE submission_id=? ORDER BY part',row.id);
  if(chunks.length!==head.parts)throw new ApiError(500,'报告分片不完整，请联系管理员。');
  return JSON.parse(gunzipSync(Buffer.from(chunks.map(x=>x.data).join(''),'base64')).toString('utf8'));
}
