import {prepare} from './platform.js'
try{await prepare();await import('./app.js')}catch(e){document.querySelector('#app').textContent='系统初始化失败，请检查网络连接后重试。'+e.message}