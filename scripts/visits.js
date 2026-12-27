// One compact summary per page load. Never transmit the route, referrer, code or identity here.
export function trackVisits(send, fromPortal) {
  if (navigator.globalPrivacyControl || navigator.doNotTrack==='1') return null;
  const random=()=>crypto.randomUUID().replaceAll('-','');
  const source=fromPortal?'ilab':document.referrer && new URL(document.referrer).origin!==location.origin?'other':'direct';
  let day,visitor,id,events,elapsed,start,stopped=false,previous='';
  function reset() {
    day=new Date().toISOString().slice(0,10);
    visitor=random(); id=random(); events=[]; elapsed=0;
    start=document.hidden?null:performance.now();
    try {
      const key='math-lab.daily-browser';
      const stored=JSON.parse(localStorage.getItem(key));
      if(stored?.day===day && /^[a-f0-9]{32}$/.test(stored.id)) visitor=stored.id;
      else localStorage.setItem(key,JSON.stringify({day,id:visitor}));
    } catch {}
  }
  function mark(name){
    if(stopped)return;
    if(day!==new Date().toISOString().slice(0,10))reset();
    if(events.at(-1)!==name)events.push(name);
    if(events.length>32)events.shift();
  }
  function flush(){
    if(stopped || !events.length || day!==new Date().toISOString().slice(0,10))return;
    const seconds=Math.min(86400,Math.floor((elapsed+(start===null?0:performance.now()-start))/1000));
    const payload={id,visitor,seconds,source,events:[...events]};
    const current=JSON.stringify(payload);
    if(current===previous)return;
    previous=current;
    send(payload).then(r=>{if(!r.accepted)stopped=true;}).catch(()=>{previous='';});
  }
  reset();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(start!==null)elapsed+=performance.now()-start;
      start=null; flush();
    } else start=performance.now();
  });
  window.addEventListener('pagehide',flush);
  setInterval(()=>{
    if(document.hidden || stopped)return;
    if(day!==new Date().toISOString().slice(0,10))mark(events.at(-1)||'home');
    flush();
  },300000);
  return {mark,flush,stop(){flush();stopped=true;}};
}
