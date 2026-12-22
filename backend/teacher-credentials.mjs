import { createHmac, randomBytes, timingSafeEqual, webcrypto } from 'node:crypto';
import { digest } from './security.mjs';

const equal = (a,b) => a.length === b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const mac = (secret,value) => createHmac('sha256',secret).update(value).digest('hex');

export function workerCredentials(db, secret) {
  const version = digest(secret);
  const id = 'teacher:teacher'; // Keep existing grade and audit foreign keys intact.
  const pending = 'setup:' + version;
  db.transaction(() => {
    const row = db.get('SELECT username,password_hash FROM users WHERE id=?',id);
    if (row?.username === 'yuee' && (row.password_hash === pending || row.password_hash?.startsWith('v1:'+version+':'))) return;
    db.run('DELETE FROM sessions WHERE user_id=?',id);
    db.run("INSERT INTO users VALUES(?,'yuee','yuee','teacher',?,?) ON CONFLICT(id) DO UPDATE SET username=excluded.username,display_name=excluded.display_name,password_hash=excluded.password_hash", id,pending,Date.now());
  });
  async function hashTeacher(password, salt=randomBytes(16).toString('hex')) {
    const material = await webcrypto.subtle.importKey('raw',Buffer.from(mac(secret,'password:'+password),'hex'),'PBKDF2',false,['deriveBits']);
    const bits = await webcrypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Buffer.from(salt,'hex'),iterations:100000},material,256);
    return ['v1',version,salt,Buffer.from(bits).toString('hex')].join(':');
  }
  return {
    hashTeacher,
    async verifyTeacher(password, encoded) {
      if (!encoded?.startsWith('v1:'+version+':')) return false;
      return equal(await hashTeacher(password,encoded.split(':')[2]),encoded);
    },
    verifySetup(user, pin, code, now) {
      if (user?.id !== id || user.password_hash !== pending || typeof pin !== 'string' || !/^\d{6}$/.test(pin) || typeof code !== 'string') return false;
      const match = /^(\d{13})\.([a-f0-9]{64})$/.exec(code);
      return !!match && Number(match[1]) >= now && Number(match[1]) <= now+660000 &&
        equal(mac(secret,'setup:yuee:'+pin+':'+match[1]),match[2]);
    }
  };
}
