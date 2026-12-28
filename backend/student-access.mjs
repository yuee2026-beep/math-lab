import {ApiError} from './validation.mjs';

const LIMIT = 50;
const IDLE = 10 * 60_000;
const WAIT = 90_000;

// One durable row per student across all tabs, sessions and experiments.
// Queue order is assigned by SQLite, never by a browser clock.
export function studentAccess(db, now) {
  const lookup = id => db.get('SELECT * FROM student_access WHERE user_id=?', id);
  const release = id => db.run('DELETE FROM student_access WHERE user_id=?', id);
  function request(user, action='join', age=0) {
    if (user.role !== 'student') throw new ApiError(403,'需要学生身份。');
    if (!['join','touch','cancel'].includes(action) || !Number.isSafeInteger(age) || age<0 || age>=IDLE)
      throw new ApiError(400,'实验访问参数无效。');
    const at=now();
    return db.transaction(()=>{
      if (action==='cancel') {
        db.run('DELETE FROM student_access WHERE user_id=? AND active=0',user.id);
        return {state:'cancelled'};
      }
      const row=lookup(user.id);
      if (row?.active && row.expires_at>at) {
        const until=Math.max(row.expires_at,at+IDLE-age);
        if(until>row.expires_at) db.run('UPDATE student_access SET expires_at=? WHERE user_id=?',until,user.id);
        return {state:'active',idleMs:IDLE};
      }
      // A stale tab cannot renew a place released on submission or expiry.
      if(action==='touch')return {state:'inactive'};
      db.run('DELETE FROM student_access WHERE expires_at<=?',at);
      // Never charge a prior attempt for time spent waiting after disconnection.
      if(!row || row.expires_at<=at)
        db.run('UPDATE attempts SET active_step=NULL WHERE user_id=? AND active_step IS NOT NULL',user.id);
      const ticket=row && row.expires_at>at ? row.ticket : null;
      const used=db.get('SELECT COUNT(*) n FROM student_access WHERE active=1').n;
      const ahead=ticket===null
        ? db.get('SELECT COUNT(*) n FROM student_access WHERE active=0').n
        : db.get('SELECT COUNT(*) n FROM student_access WHERE active=0 AND ticket<?',ticket).n;
      // Reserve available places for the earliest waiters, even if polled out of order.
      const active=used+ahead<LIMIT;
      const until=at+(active?IDLE:WAIT);
      if(ticket===null)db.run('INSERT INTO student_access(user_id,active,expires_at) VALUES(?,?,?)',user.id,Number(active),until);
      else if(active || row.expires_at-at<60_000)
        db.run('UPDATE student_access SET active=?,expires_at=? WHERE ticket=?',Number(active),until,ticket);
      return active ? {state:'active',idleMs:IDLE} :
        {state:'waiting',limit:LIMIT,position:ahead+1,retryMs:ahead<5?15000:30000};
    });
  }
  function requireActive(user, kind) {
    const row=lookup(user.id);
    const at=now();
    if(row?.active && row.expires_at>at){
      if(['start','save','hint','batch'].includes(kind) && row.expires_at<at+IDLE-60_000)
        db.run('UPDATE student_access SET expires_at=? WHERE user_id=?',at+IDLE,user.id);
      return;
    }
    // Compatibility with clients that start an experiment without a preflight.
    if(kind==='start' && request(user).state==='active')return;
    throw new ApiError(429,'当前没有可用的实验席位，请返回实验页面排队或恢复操作。');
  }
  function counts(){
    const measuredAt=now();
    const {total,active}=db.get('SELECT COUNT(*) AS total, COALESCE(SUM(active),0) AS active FROM student_access WHERE expires_at>?',measuredAt);
    return {active,waiting:total-active,limit:LIMIT,measuredAt};
  }
  return {request,requireActive,release,counts};
}
