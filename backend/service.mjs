import {aiRecords} from './ai-records.mjs';
import {studentAccess} from './student-access.mjs';
import {persistSnapshot,restoreSnapshot} from './snapshots.mjs';
import {experimentFor} from './course-model.mjs';
import { randomId, digest, passwordHash, passwordMatches, tokenVault } from './security.mjs';
import { ApiError, identifier, text, STEP_TITLES, validateSnapshot, validateGrade, toIlabPayload, reportText } from './model.mjs';
const stable = value => JSON.stringify(value, function (_key, item) { return item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(k => [k, item[k]])) : item; });
export function createService({ db, config, adapter, now = Date.now, verifyTeacher = passwordMatches, hashTeacher = passwordHash, verifySetup }) {
  const access = studentAccess(db,now);
  const ai=aiRecords(db,now,access);
  const vault = tokenVault(config.key);
  const busyUsers = new Set(); // One Node process per database; serializes each student's platform token.
  const audit = (user, action, subject) => db.run('INSERT INTO audit(actor_id,action,subject_id,at) VALUES(?,?,?,?)', user.id, action, subject, now());
  const storeToken = (id, value) => db.run('INSERT INTO platform_tokens(user_id,sealed) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET sealed=excluded.sealed', id, vault.seal(value));
  function loadSubmission(id) {
    const row = db.get('SELECT * FROM submissions WHERE id=?', id);
    if (!row) throw new ApiError(404, '未找到提交记录。');
    return { ...row, snapshot: restoreSnapshot(db,row) };
  }
  function publicSubmission(row) {
    const info = row.student_json ? {student:JSON.parse(row.student_json),title:row.title,experimentId:row.experiment_id}
      : typeof row.snapshot==='string' ? JSON.parse(row.snapshot) : row.snapshot;
    const grade = db.get('SELECT data,graded_at FROM grades WHERE submission_id=?', row.id);
    const sync = db.get('SELECT state,result_receipt,report_receipt,last_error,updated_at FROM outbox WHERE submission_id=?', row.id);
    return { id: row.id, attemptId: row.attempt_id, submittedAt: row.submitted_at, student: info.student, title:info.title, experimentId:info.experimentId, status: grade ? 'graded' : 'awaiting-review', grade: grade ? { ...JSON.parse(grade.data), gradedAt: grade.graded_at } : null, sync: sync ? { state: sync.state, resultReceipt: sync.result_receipt, reportReceipt: sync.report_receipt, message: sync.last_error } : { state: 'awaiting-review' } };
  }
  function issueSession(user, method) {
    const token = randomId(), expiresAt = now() + config.sessionMs;
    db.run('DELETE FROM sessions WHERE expires_at < ?', now());
    db.run('INSERT INTO sessions(hash,user_id,expires_at) VALUES(?,?,?)', digest(token), user.id, expiresAt);
    db.run('INSERT INTO logins(user_id,at,method) VALUES(?,?,?)', user.id, now(), method);
    return { ok: true, sessionToken: token, expiresAt, student: user.role === 'student' ? { id: user.id, displayName: user.display_name, username: user.username } : undefined, teacher: user.role === 'teacher' ? { id: user.id, displayName: user.display_name } : undefined, environment: config.mode };
  }
  function tick(user, attemptId, updateClock=true) {
    const attempt = db.get('SELECT * FROM attempts WHERE id=? AND user_id=?', attemptId, user.id);
    if (attempt?.active_step) {
      const delta = Math.max(0, Math.min(120000, now() - attempt.last_tick));
      db.run('UPDATE learning_steps SET ended_at=?,elapsed_ms=elapsed_ms+? WHERE attempt_id=? AND user_id=? AND step_id=?', now(), delta, attemptId, user.id, attempt.active_step);
      if (updateClock) db.run('UPDATE attempts SET last_tick=? WHERE id=? AND user_id=?', now(), attemptId, user.id);
    }
    return attempt;
  }
  async function replacePassword(user, current, next) {
    text(next,'新密码',128);
    if (next.trim().length < 12 || next === current || /^(.)\1+$/.test(next)) throw new ApiError(400,'请使用至少 12 位的新密码，避免重复字符。');
    const encoded = await hashTeacher(next);
    return db.transaction(() => {
      const result = db.run('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?',encoded,user.id,user.password_hash);
      if (!result.changes) throw new ApiError(409,'密码已更新，请重新登录。');
      db.run('DELETE FROM sessions WHERE user_id=?',user.id);
      audit(user,'password-changed',user.id);
      return {ok:true};
    });
  }
  return {
    async setupTeacher({username,password,code,newPassword}) {
      const user = db.get("SELECT * FROM users WHERE username=? AND role='teacher'",text(username,'教师账号',80));
      if (!verifySetup?.(user,password,code,now())) throw new ApiError(403,'首次设置链接已失效或账号、初始密码有误。已设置密码请直接登录。');
      return replacePassword(user,password,newPassword);
    },
    async changePassword(user,{password,newPassword}) {
      if (user.role !== 'teacher') throw new ApiError(403,'需要教师身份。');
      if (!await verifyTeacher(text(password,'当前密码',512),user.password_hash)) throw new ApiError(403,'当前密码不正确。');
      return replacePassword(user,password,newPassword);
    },
    async bootstrapTeacher(username, password) {
      if (!username && !password) return;
      text(username, '教师账号', 80); text(password, '教师密码', 512);
      if (password.length < 16) throw new Error('教师初始密码至少需要 16 个字符。');
      const id = `teacher:${username}`;
      if (!db.get('SELECT id FROM users WHERE id=?', id)) db.run('INSERT INTO users VALUES(?,?,?,?,?,?)', id, username, username, 'teacher', await passwordHash(password), now());
    },
    authenticateSession(token, role) {
      if (typeof token !== 'string' || token.length > 200) throw new ApiError(401, '请重新登录。');
      const user = db.get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires_at>?', digest(token), now());
      if (!user) throw new ApiError(401, '登录已失效，请重新进入。');
      if (role && user.role !== role) throw new ApiError(403, '当前身份没有此操作权限。');
      return user;
    },
    aiRecord:ai.record, aiTotals:ai.totals, aiRecent:ai.recent,
    studentAccess: access.request,
    seatCounts: access.counts,
    logout(token) {
      const user=this.authenticateSession(token);
      db.run('DELETE FROM sessions WHERE hash=?',digest(token));
      if(user.role==='student' && !db.get('SELECT 1 FROM sessions WHERE user_id=? AND expires_at>? LIMIT 1',user.id,now()))access.release(user.id);
    },
    async loginTicket(ticket) {
      text(ticket, '平台票据', 16000);
      const result = await adapter.authenticate(ticket);
      const id = `ilab:${config.mode}:${text(result.username, '平台用户名', 200)}`;
      if (busyUsers.has(id)) throw new ApiError(409, '该账号的成绩正在回传，请稍后重新进入。');
      text(result.displayName, '平台姓名', 200);
      if (!result.current || !Number.isFinite(result.expiresAt) || result.expiresAt <= now()) throw new ApiError(502, '平台返回的登录凭据无效或已过期。');
      db.transaction(() => {
        db.run('INSERT INTO users VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET display_name=excluded.display_name', id, result.username, result.displayName, 'student', null, now());
        storeToken(id, { original: result.current, current: result.current, expiresAt: result.expiresAt, refreshes: 0, calls: 0 });
        db.run("UPDATE outbox SET state='queued',last_error=NULL,updated_at=? WHERE state='needs-login' AND submission_id IN (SELECT id FROM submissions WHERE user_id=?)", now(), id);
      });
      const student=db.get('SELECT * FROM users WHERE id=?', id);
      return {...issueSession(student,'ilab-ticket'), access:access.request(student)};
    },
    async loginTeacher(username, password) {
      text(username, '教师账号', 80); text(password, '教师密码', 512);
      const user = db.get("SELECT * FROM users WHERE username=? AND role='teacher'", username);
      if (!await verifyTeacher(password, user?.password_hash) || !user) throw new ApiError(401, '账号或密码不正确。');
      if (db.get('SELECT password_hash FROM users WHERE id=?',user.id)?.password_hash !== user.password_hash) throw new ApiError(401,'密码已更改，请重新登录。');
      return issueSession(user, 'teacher-password');
    },
    activity(user, attemptId, kind, stepId, actions=[]) {
      if (!Array.isArray(actions) || actions.length>8 || actions.some(a=>!['hint','save'].includes(a?.kind)||!Object.hasOwn(STEP_TITLES,a.stepId))) throw new ApiError(400,'操作摘要无效。');
      identifier(attemptId);
      if (!['start', 'heartbeat', 'stop', 'save', 'hint','batch'].includes(kind) || (kind === 'start' && !Object.hasOwn(STEP_TITLES,stepId))) throw new ApiError(400, '学习事件无效。');
      if (db.get('SELECT id FROM submissions WHERE user_id=? AND attempt_id=?', user.id, attemptId)) return;
      if(kind!=='stop')access.requireActive(user,kind);
      db.transaction(() => {
        if(kind==='start'){
          const first=db.get('SELECT step_id FROM learning_steps WHERE attempt_id=? AND user_id=? LIMIT 1',attemptId,user.id);
          if(first && experimentFor(first.step_id)!==experimentFor(stepId))throw new ApiError(409,'请为本实验新建独立记录。');
        }
        if (kind==='start' || kind==='stop' || kind==='heartbeat') tick(user,attemptId,kind==='heartbeat');
        if (kind === 'start') {
          db.run('INSERT INTO attempts(id,user_id,started_at,last_tick,active_step) VALUES(?,?,?,?,?) ON CONFLICT(id,user_id) DO UPDATE SET active_step=excluded.active_step,last_tick=excluded.last_tick',attemptId,user.id,now(),now(),stepId);
          db.run('INSERT INTO learning_steps(attempt_id,user_id,step_id,started_at,ended_at) VALUES(?,?,?,?,?) ON CONFLICT(attempt_id,user_id,step_id) DO UPDATE SET visits=visits+1', attemptId, user.id, stepId, now(), now());
        } else if (kind === 'stop') db.run('UPDATE attempts SET active_step=NULL WHERE id=? AND user_id=? AND active_step IS NOT NULL', attemptId, user.id);
        for (const a of actions) db.run('INSERT INTO activity(user_id,attempt_id,kind,step_id,at) VALUES(?,?,?,?,?)',user.id,attemptId,a.kind,a.stepId,now());
        if (kind !== 'heartbeat' && kind !== 'batch') db.run('INSERT INTO activity(user_id,attempt_id,kind,step_id,at) VALUES(?,?,?,?,?)', user.id, attemptId, kind, STEP_TITLES[stepId] ? stepId : null, now());
      });
    },
    progress(user, attemptId) { return db.get('SELECT COUNT(*) AS count FROM learning_steps WHERE user_id=? AND attempt_id=? AND elapsed_ms>0', user.id, attemptId).count; },
    submit(user, input) {
      identifier(input?.attemptId);
      const existing = db.get('SELECT * FROM submissions WHERE user_id=? AND attempt_id=?', user.id, input.attemptId);
      if (existing) {
        const stored = JSON.parse(existing.snapshot);
        if (stored.experimentId !== input.experimentId || stored.snapshotId !== input.snapshotId) throw new ApiError(409, '本次实验已有最终提交，请返回对应实验页面新建记录后再提交。');
        return { ...publicSubmission(existing), receiptId: existing.id, receivedAt: existing.submitted_at };
      }
      access.requireActive(user);
      const row = db.transaction(() => {
        tick(user, input.attemptId);
        const attempt = db.get('SELECT * FROM attempts WHERE user_id=? AND id=?', user.id, input.attemptId);
        const steps = db.all('SELECT * FROM learning_steps WHERE user_id=? AND attempt_id=? ORDER BY started_at,step_id', user.id, input.attemptId);
        const snapshot = validateSnapshot(input, user, attempt, steps, now());
        const id = `ML_${randomId()}`.replaceAll('-', '_');
        ai.freeze(user,snapshot);
        persistSnapshot(db,id,user.id,snapshot,now());
        access.release(user.id);
        audit(user, 'submission-received', id);
        return db.get('SELECT * FROM submissions WHERE id=?', id);
      });
      return { ...publicSubmission(row), receiptId: row.id, receivedAt: row.submitted_at };
    },
    list(user, options = {}) { return this.listPage(user, options).submissions; },
    listPage(user, { page = 1, limit = 25, search = '', status = '' } = {}) {
      if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || typeof search !== 'string' || search.length > 100 || !['','awaiting-review','graded','needs-sync'].includes(status)) throw new ApiError(400, '查询条件无效。');
      const where = [], args = [];
      if (user.role !== 'teacher') { where.push('s.user_id=?'); args.push(user.id); }
      if (search) { where.push("(u.username LIKE ? ESCAPE '\\' OR u.display_name LIKE ? ESCAPE '\\')"); const query = '%' + search.replace(/[\\%_]/g, '\\$&') + '%'; args.push(query, query); }
      if (status === 'awaiting-review') where.push('NOT EXISTS(SELECT 1 FROM grades g WHERE g.submission_id=s.id)');
      if (status === 'graded') where.push('EXISTS(SELECT 1 FROM grades g WHERE g.submission_id=s.id)');
      if (status === 'needs-sync') where.push("EXISTS(SELECT 1 FROM outbox o WHERE o.submission_id=s.id AND o.state!='synced')");
      const from = ' FROM submissions s JOIN users u ON u.id=s.user_id' + (where.length ? ' WHERE ' + where.join(' AND ') : '');
      const count = db.get('SELECT COUNT(*) AS count' + from, ...args).count;
      const rows = db.all("SELECT s.id,s.user_id,s.attempt_id,s.submitted_at,json_extract(s.snapshot,'$.student') AS student_json,json_extract(s.snapshot,'$.title') AS title,json_extract(s.snapshot,'$.experimentId') AS experiment_id" + from + ' ORDER BY s.submitted_at DESC,s.id DESC LIMIT ? OFFSET ?', ...args, limit, (page - 1) * limit);
      return { submissions: rows.map(publicSubmission), pagination: { page, limit, total: count } };
    },
    detail(user, id) {
      const row = loadSubmission(id);
      if (user.role !== 'teacher' && row.user_id !== user.id) throw new ApiError(404, '未找到提交记录。');
      return { ...publicSubmission(row), snapshot: row.snapshot };
    },
    grade(user, id, input) {
      if (user.role !== 'teacher') throw new ApiError(403, '需要教师身份。');
      return db.transaction(() => {
        const submission = loadSubmission(id);
        if (db.get('SELECT id FROM grades WHERE submission_id=?', id)) throw new ApiError(409, '最终评阅已发布并锁定；如需更正请联系项目管理员，不得覆盖已回传的完成记录。');
        const grade = validateGrade(input, submission.snapshot), payload = toIlabPayload(config, submission, grade);
        if (Buffer.byteLength(reportText(submission, grade)) > 4_500_000) throw new ApiError(400, '报告超过允许大小。');
        if(submission.snapshot.aiReview?.flags.length){
          if(input.reviewAI!==true)throw new ApiError(400,'请核对 AI 操作与声明的差异。');
          grade.reviewAI=true;
        }
        db.run('INSERT INTO grades(submission_id,teacher_id,data,graded_at) VALUES(?,?,?,?)', id, user.id, JSON.stringify(grade), now());
        db.run('INSERT INTO outbox(submission_id,state,payload,updated_at) VALUES(?,?,?,?)', id, 'queued', JSON.stringify(payload), now());
        audit(user, 'grade-finalized', id);
        return publicSubmission(submission);
      });
    },
    report(user, id) { const detail = this.detail(user, id); if (!detail.grade) throw new ApiError(409, '教师尚未完成评阅。'); return reportText({ id, snapshot: detail.snapshot }, detail.grade); },
    auditLog(user, { page = 1, limit = 100 } = {}) {
      if (user.role !== 'teacher') throw new ApiError(403, '需要教师身份。');
      if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, '记录分页参数无效。');
      const counts = Object.fromEntries(['logins','activity','audit'].map(table => [table, db.get(`SELECT COUNT(*) AS count FROM ${table}`).count]));
      const offset = (page - 1) * limit;
      return { logins: db.all('SELECT l.at,l.method,u.username,u.display_name FROM logins l JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT ? OFFSET ?',limit,offset), activity: db.all('SELECT a.kind,a.step_id,a.at,a.attempt_id,u.username FROM activity a JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT ? OFFSET ?',limit,offset), changes: db.all('SELECT a.action,a.subject_id,a.at,u.username FROM audit a JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT ? OFFSET ?',limit,offset), pagination:{page,limit,total:Math.max(...Object.values(counts)),counts} };
    },
    async processPending() {
      const rows = db.all("SELECT o.submission_id,g.teacher_id FROM outbox o JOIN grades g ON g.submission_id=o.submission_id WHERE o.state='queued' AND o.lease_until<=? ORDER BY o.updated_at LIMIT 10", now());
      for (const row of rows) { const actor = db.get('SELECT * FROM users WHERE id=?', row.teacher_id); if (actor) try { await this.sync(actor, row.submission_id); } catch { /* A concurrent manual sync holds the lease. */ } }
    },
    async sync(user, id) {
      const submission = loadSubmission(id);
      if (user.role !== 'teacher' && submission.user_id !== user.id) throw new ApiError(403, '没有此操作权限。');
      const job = db.get('SELECT * FROM outbox WHERE submission_id=?', id);
      if (!job) throw new ApiError(409, '请先由教师发布最终成绩。');
      if (job.state === 'synced') return this.detail(user, id);
      if (job.state === 'conflict') throw new ApiError(409, '平台已有不同的完成记录，请联系项目管理员核对。');
      if (job.lease_until > now()) throw new ApiError(409, '该记录正在同步，请稍后刷新。');
      if (busyUsers.has(submission.user_id)) throw new ApiError(409, '该学生的另一份记录正在回传，请稍后刷新。');
      const changed = db.run('UPDATE outbox SET lease_until=? WHERE submission_id=? AND lease_until<=?', now() + 120000, id, now());
      if (!changed.changes) throw new ApiError(409, '该记录正在同步。');
      busyUsers.add(submission.user_id);
      const payload = JSON.parse(job.payload);
      const update = (state, error = null) => db.run('UPDATE outbox SET state=?,last_error=?,updated_at=? WHERE submission_id=?', state, error, now(), id);
      try {
        const tokenRow = db.get('SELECT sealed FROM platform_tokens WHERE user_id=?', submission.user_id);
        if (!tokenRow) { update('needs-login', '请学生从 iLAB 重新进入后同步成绩。'); return this.detail(user, id); }
        let token = vault.open(tokenRow.sealed);
        if (token.expiresAt <= now() + 30000 || token.calls >= 8) {
          if (token.refreshes >= 2) { update('needs-login', '原始令牌刷新次数已用尽，请学生从 iLAB 重新进入。'); return this.detail(user, id); }
          token.refreshes++; storeToken(submission.user_id, token);
          const fresh = await adapter.refresh(token.original);
          token = { ...token, ...fresh, calls: 0 }; storeToken(submission.user_id, token);
        }
        const call = async (method, ...args) => { token.calls++; storeToken(submission.user_id, token); return adapter[method](token.current, ...args); };
        const found = await call('find', id);
        if (found) {
          const keys = ['originId', 'username', 'title', 'score', 'status', 'startTime', 'endTime', 'timeUsed'];
          const sameSteps = Array.isArray(found.steps) && found.steps.length === payload.steps.length && payload.steps.every((step, i) => Object.keys(step).every(key => stable(found.steps[i]?.[key]) === stable(step[key])));
          if (keys.some(key => stable(found[key]) !== stable(payload[key])) || String(found.appid) !== payload.appid || !sameSteps || (found.ai_data && stable(found.ai_data) !== stable(payload.ai_data))) { update('conflict', 'iLAB 已有同编号但内容不同的记录，已停止自动回传。'); return this.detail(user, id); }
          if (!job.result_receipt) db.run('UPDATE outbox SET result_receipt=? WHERE submission_id=?', String(found.id || found.originId), id);
          const attachment = found.attachmentId || found.attachment;
          if (attachment && ['string','number'].includes(typeof attachment)) db.run('UPDATE outbox SET report_receipt=? WHERE submission_id=?', String(attachment), id);
        } else if (job.result_receipt) {
          update('unknown', '曾收到结果回执，但平台查询尚未找到该记录，请稍后核对。'); return this.detail(user, id);
        } else {
          update('sending-result');
          const receipt = await call('upload', payload);
          db.run('UPDATE outbox SET result_receipt=? WHERE submission_id=?', receipt, id);
        }
        const current = db.get('SELECT * FROM outbox WHERE submission_id=?', id);
        if (!current.report_receipt) {
          update('sending-report');
          const grade = JSON.parse(db.get('SELECT data FROM grades WHERE submission_id=?', id).data);
          const receipt = await call('attach', id, reportText(submission, grade), submission.snapshot.title);
          db.run('UPDATE outbox SET report_receipt=? WHERE submission_id=?', receipt, id);
        }
        update('synced'); audit(user, 'ilab-synced', id);
      } catch (error) {
        update(error.kind === 'reauth' ? 'needs-login' : error.kind === 'unknown' ? 'unknown' : 'failed', error.kind ? error.message : '同步未完成，请检查服务配置后重试。');
      } finally { busyUsers.delete(submission.user_id); db.run('UPDATE outbox SET lease_until=0 WHERE submission_id=?', id); }
      return this.detail(user, id);
    }
  };
}
