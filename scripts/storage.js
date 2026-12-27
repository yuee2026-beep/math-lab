const DB_NAME = 'mojing-lab-v1';
const STORE = 'workspace';
export async function openDraftStorage() {
  if (!globalThis.indexedDB) throw new Error('当前浏览器不支持本地草稿存储，请及时下载代码备份。');
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('无法打开本地草稿存储，请检查浏览器设置并下载备份。'));
    request.onblocked = () => reject(new Error('另一个标签页正在更新草稿，请关闭旧标签页后刷新。'));
  });
  db.onversionchange = () => db.close();
  return {
    get(key = 'guest:experiment-1') { return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    }); },
    put(value, key = 'guest:experiment-1') { return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(new Error('本地保存失败，请下载草稿备份。')); tx.onabort = () => reject(new Error('本地保存被中断，请下载草稿备份。'));
    }); }
  };
}
