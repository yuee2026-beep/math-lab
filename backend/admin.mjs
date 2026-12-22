import { DatabaseSync } from 'node:sqlite';
import { resolve, dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { readConfig } from './config.mjs';
import { openDatabase } from './db.mjs';
import { passwordHash } from './security.mjs';
const [command, argument] = process.argv.slice(2);
const config = readConfig();
if (command === 'backup') {
  const target = resolve(argument || `backend/data/backups/${config.mode}-${new Date().toISOString().replaceAll(':','_')}.sqlite`);
  if (target === config.database) throw new Error('备份文件不能覆盖正在使用的数据库。');
  mkdirSync(dirname(target), { recursive:true, mode:0o700 });
  const database = new DatabaseSync(config.database);
  try { database.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`); }
  finally { database.close(); }
  console.log(`一致性备份已写入：${target}`);
} else if (command === 'set-teacher') {
  const username = process.env.TEACHER_BOOTSTRAP_USERNAME, password = process.env.TEACHER_BOOTSTRAP_PASSWORD;
  if (!username || username.length > 80 || !password || password.length < 16 || password.length > 512) throw new Error('请私密设置教师账号与至少16字符的密码。');
  const db = openDatabase(config.database), id = `teacher:${username}`, encoded = await passwordHash(password);
  try {
    db.transaction(()=>{
      db.run('INSERT INTO users VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash',id,username,username,'teacher',encoded,Date.now());
      db.run('DELETE FROM sessions WHERE user_id=?',id);
      db.run('INSERT INTO audit(actor_id,action,subject_id,at) VALUES(?,?,?,?)',id,'teacher-password-set',id,Date.now());
    });
    console.log('教师账号已设置，原有登录会话已失效。');
  } finally { db.close(); }
} else throw new Error('用法：node backend/admin.mjs backup [备份路径] | set-teacher');
