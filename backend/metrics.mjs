import { ApiError } from './model.mjs';

const DAY=86400000, iso=t=>new Date(t).toISOString().slice(0,10);
export const limits={requests:100000,reads:5000000,writes:100000,bytes:1000000000};
const allowed=new Set('home records intro data a b c d summary extension theory code hint save submit'.split(' '));
const aggregate=`SELECT day,count(*) visits,count(DISTINCT visitor) visitors,
  sum(seconds) seconds,sum(source='ilab') ilab,sum(source='direct') direct,
  sum(entered) entered,sum(completed) completed,sum(auth) authenticated FROM visitor_log`;
const empty=day=>({day,visits:0,visitors:0,seconds:0,ilab:0,direct:0,entered:0,completed:0,authenticated:0});

export function createMetrics(db, now=Date.now) {
  db.run('CREATE TABLE IF NOT EXISTS visitor_log(id TEXT PRIMARY KEY,day TEXT,visitor TEXT,source TEXT,auth INTEGER,at INTEGER,seconds INTEGER,entered INTEGER,completed INTEGER,events TEXT)');
  db.run('CREATE INDEX IF NOT EXISTS visitor_day ON visitor_log(day,at)');
  db.run('CREATE TABLE IF NOT EXISTS visitor_daily(day TEXT PRIMARY KEY,visits INTEGER,visitors INTEGER,seconds INTEGER,ilab INTEGER,direct INTEGER,entered INTEGER,completed INTEGER,authenticated INTEGER)');
  db.run('CREATE TABLE IF NOT EXISTS resource_daily(day TEXT PRIMARY KEY,requests INTEGER,reads INTEGER,writes INTEGER,analytics INTEGER,skipped INTEGER)');
  let usage,dirty=0,lastFlush=0,lastCleanup='',lastSummary=0,summary;
  function clock() {
    const day=iso(now());
    if(usage?.day!==day){
      if(usage) flush();
      usage=db.get('SELECT * FROM resource_daily WHERE day=?',day) || {day,requests:0,reads:0,writes:0,analytics:0,skipped:0};
    }
    return usage;
  }
  function flush(){
    const u=usage;
    db.run('INSERT OR REPLACE INTO resource_daily VALUES(?,?,?,?,?,?)',u.day,u.requests,u.reads,u.writes,u.analytics,u.skipped);
    dirty=0;lastFlush=now();
  }
  function cleanup(){
    const today=iso(now());
    if(lastCleanup===today)return;
    db.transaction(()=>{
      db.run('INSERT OR IGNORE INTO visitor_daily '+aggregate+' WHERE day<? AND day>coalesce((SELECT max(day) FROM visitor_daily),?) GROUP BY day',today,'');
      db.run('DELETE FROM visitor_log WHERE day<?',iso(now()-29*DAY));
      db.run('DELETE FROM resource_daily WHERE day<?',iso(now()-30*DAY));
    });
    lastCleanup=today;
  }
  function paused(u){
    return u.analytics>=5000 || u.writes>=70000 || u.requests>=70000 || u.reads>=3500000 || db.bytes()>=800000000;
  }
  return {
    cleanup,
    record(){
      const u=clock(); u.requests++;
      const counts=db.takeCounts();
      u.reads+=counts.reads; u.writes+=counts.writes;
      if(++dirty>=16 || now()-lastFlush>=60000)flush();
    },
    visit(data,auth) {
      const u=clock();
      if(paused(u)){u.skipped++;return false;}
      const {id,visitor,source,seconds,events}=data;
      if(![id,visitor].every(x=>typeof x==='string' && /^[a-f0-9]{32}$/.test(x)) ||
        !['ilab','direct','other'].includes(source) || !Number.isInteger(seconds) || seconds<0 || seconds>86400 ||
        !Array.isArray(events) || events.length>32 || !events.every(x=>allowed.has(x)))
        throw new ApiError(400,'访问摘要格式错误。');
      const key=u.day+':'+id;
      const prev=db.get('SELECT visitor,at,seconds,events,completed,auth FROM visitor_log WHERE id=?',key);
      if(prev && (prev.visitor!==visitor || seconds<prev.seconds || (seconds===prev.seconds && events.join(',')===prev.events && (!auth || prev.auth))))return true;
      const elapsed=prev?Math.min(seconds,Math.max(0,Math.round((now()-prev.at)/1000))):0;
      const entered=events.some(x=>!['home','records'].includes(x))?1:0;
      const completed=auth && events.includes('submit')?1:0;
      db.run(`INSERT INTO visitor_log VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
        seconds=excluded.seconds,events=excluded.events,auth=max(auth,excluded.auth),
        entered=max(entered,excluded.entered),completed=max(completed,excluded.completed)`,
        key,u.day,visitor,source,auth?1:0,now(),elapsed,entered,completed,events.join(','));
      u.analytics++;
      return true;
    },
    report(){
      cleanup();
      const u=clock();
      if(!summary || now()-lastSummary>=30000 || summary.day!==u.day){
        const rows=db.all('SELECT * FROM visitor_daily WHERE day>=? ORDER BY day',iso(now()-29*DAY));
        const today=db.get(aggregate+' WHERE day=? GROUP BY day',u.day);
        if(today) rows.push(today);
        const series=Array.from({length:30},(_,i)=>{const d=iso(now()-(29-i)*DAY);return rows.find(r=>r.day===d)||empty(d);});
        const all=db.get('SELECT coalesce(sum(visits),0) n FROM visitor_daily').n+(today?.visits||0);
        const recent=db.all('SELECT at,source,seconds,events FROM visitor_log WHERE auth=0 ORDER BY day DESC,at DESC LIMIT 30');
        summary={day:u.day,series,all,recent}; lastSummary=now();
      }
      return {...summary,usage:{...u,bytes:db.bytes()},limits,paused:paused(u),measuredAt:lastSummary};
    }
  };
}

// Count rows exposed by SQLite cursors, including queries made by the grading service.
export function meteredDatabase(base,exec,bytes) {
  let reads=0,writes=0;
  function query(sql,args,rows){
    const cursor=exec(sql,...args);
    const result=rows?cursor.toArray():null;
    reads+=cursor.rowsRead; writes+=cursor.rowsWritten;
    return rows?result:{changes:cursor.rowsWritten};
  }
  return {...base,bytes,get:(q,...a)=>query(q,a,true)[0],all:(q,...a)=>query(q,a,true),run:(q,...a)=>query(q,a,false),
    takeCounts(){const counts={reads,writes};reads=writes=0;return counts;}};
}
