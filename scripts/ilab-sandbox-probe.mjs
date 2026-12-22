import { mkdir, writeFile } from 'node:fs/promises';
import { readConfig } from '../backend/config.mjs';
import { createIlabClient } from '../backend/ilab.mjs';
const config=readConfig();
if(config.mode!=='sandbox') throw new Error('此探针只能用于官方公共沙箱。');
const report={checkedAt:new Date().toISOString(),environment:'official-public-sandbox',upstream:config.upstream,checks:[],fullAcceptance:'PENDING: normal portal ticket, valid login, result upload and attachment confirmation are not yet tested.'};
try {
  const response=await fetch(config.upstream+'/open/api/v2/token?appid=10000',{signal:AbortSignal.timeout(15000),redirect:'error'});
  const data=await response.json();
  report.checks.push({name:'missing-ticket-rejected',httpStatus:response.status,businessCode:data.code,passed:response.ok&&data.code===1});
  try { await createIlabClient(config).authenticate('synthetic_invalid_ticket_for_rejection_test'); report.checks.push({name:'invalid-ticket-rejected',passed:false}); }
  catch(error) { report.checks.push({name:'invalid-ticket-rejected',businessCode:error.code,passed:[3,4].includes(error.code)}); }
} catch { report.checks.push({name:'network-connectivity',passed:false,message:'Sandbox request could not be completed.'}); }
await mkdir(new URL('../output/',import.meta.url),{recursive:true});
await writeFile(new URL('../output/official-sandbox-probe.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
if(report.checks.some(check=>!check.passed)) process.exitCode=1;
