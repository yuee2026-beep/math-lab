import {callBackend} from './integration.js';

// Admission is scoped to the signed-in student. The server owns the queue.
export function studentAccess(config) {
  const post=(action,age=0)=>callBackend(config,'/api/student/access',{action,age},AbortSignal.timeout(12000));
  const dialog=document.createElement('dialog');
  dialog.className='student-access';
  dialog.setAttribute('aria-labelledby','access-title');
  dialog.innerHTML='<h2 id="access-title"></h2><p role="status" aria-live="polite"></p><button type="button">继续实验</button> <button type="button">查看学习记录</button>';
  const [resume,leave]=dialog.querySelectorAll('button');
  dialog.oncancel=e=>e.preventDefault();
  document.body.append(dialog);
  let state='initial',idleMs,lastInput=0,lastSent=0,timer,poll,generation=0,joining;
  function show(title,info,waiting=false){
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=info;
    resume.hidden=waiting;
    leave.textContent=state==='waiting'?'退出排队并查看学习记录':'查看学习记录';
    if(!dialog.open)dialog.showModal();
  }
  function stop(){
    generation++;
    clearTimeout(timer);
    clearTimeout(poll);
    state='released';
    dialog.close();
  }
  function pause(message='请点击“继续实验”重新申请席位。本机草稿将保留。'){
    stop();
    state='paused';
    show('实验已暂停',message);
  }
  leave.onclick=async()=>{
    const queued=state==='waiting';
    stop();
    if(queued)await post('cancel').catch(()=>{});
    location.replace('./index.html?view=records#/records');
  };
  function schedule(){
    clearTimeout(timer);
    timer=setTimeout(check,Math.max(1,Math.min(120000,lastInput+idleMs-Date.now())));
  }
  async function check(){
    if(state!=='active')return;
    const age=Math.max(0,Date.now()-lastInput);
    if(age>=idleMs)return pause('连续 10 分钟未操作，实验席位已释放。草稿保留在本机，继续时将重新申请席位。');
    if(lastInput>lastSent){
      const sent=lastInput,version=generation;
      try{
        const result=await post('touch',age);
        if(version!==generation)return;
        if(result.state!=='active')return pause();
        lastSent=sent;
      }catch(e){if(version===generation)pause(e.message);return}
    }
    if(state==='active')schedule();
  }
  for(const type of ['pointerdown','keydown','input','wheel','touchmove']){
    document.addEventListener(type,e=>{
      if(state!=='active'||document.hidden||!e.isTrusted)return;
      if(Date.now()-lastInput>=idleMs)return pause();
      lastInput=Date.now();
    },{capture:true,passive:true});
  }
  document.addEventListener('visibilitychange',()=>{
    if(state==='active' && !document.hidden && Date.now()-lastInput>=idleMs)pause();
  });
  function enter(){
    if(state==='active')return Promise.resolve();
    if(state==='waiting')return joining;
    state='waiting';
    const version=++generation;
    joining=new Promise(resolve=>{
      async function request(){
        if(version!==generation)return;
        if(document.hidden && dialog.open){poll=setTimeout(request,15000);return}
        try{
          const result=await post('join');
          if(version!==generation)return;
          if(result.state==='active'){
            state='active';
            idleMs=result.idleMs;
            lastSent=lastInput=Date.now();
            schedule();
            dialog.close();
            resolve();
          }else if(result.state==='waiting'){
            show('实验席位已满', '当前最多允许 '+result.limit+' 名学生同时实验。您在等候队列中排第 '+result.position+' 位。请保持此页在前台，空位释放后将自动进入。排队期间不计入实验用时。',true);
            poll=setTimeout(request,result.retryMs);
          }else throw Error('未能确认实验席位，请重试。');
        }catch(e){
          if(e.status===401||globalThis.courseAPI?.expired){stop();resolve();return}
          if(version!==generation)return;
          show('暂时无法确认实验席位',e.message);
          resume.onclick=()=>{resume.hidden=true;request()};
        }
      }
      request();
    });
    return joining;
  }
  function continueLab(){
    resume.hidden=true;
    enter().then(()=>window.dispatchEvent(new Event('lab-resume')));
  }
  resume.onclick=continueLab;
  dialog.addEventListener('close',()=>{if(state==='active')resume.onclick=continueLab});
  return {enter,stop,pause,get state(){return state}};
}
