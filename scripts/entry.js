import {prepare} from './platform.js'
try{await prepare();await import('./app.js')}catch(e){document.querySelector('#app').textContent='平台初始化失败，请检查服务或使用独立版。'+e.message}