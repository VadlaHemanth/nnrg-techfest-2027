import { chromium, devices } from 'playwright'
const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu-compositing','--disable-gpu-rasterization','--use-gl=angle','--use-angle=gl','--enable-webgl','--ignore-gpu-blocklist']})
for(let k=0;k<2;k++){const c=await b.newContext({...devices['iPhone 13']});const p=await c.newPage()
await p.addInitScript(()=>{Object.defineProperty(navigator,'hardwareConcurrency',{value:8});Object.defineProperty(navigator,'deviceMemory',{value:8});class W{constructor(){this.t=setTimeout(()=>this.onmessage?.({data:true}),0)}terminate(){clearTimeout(this.t)}};Object.defineProperty(window,'Worker',{value:W})
 window.addEventListener('campus:timeout',()=>{const h=[...document.querySelectorAll('[data-glass-host]')].filter(h=>!h.hasAttribute('data-glass-ready')).map(h=>h.className.toString().slice(0,30));console.log('TIMEOUT missing',JSON.stringify(h))})})
p.on('console',m=>m.text().startsWith('TIMEOUT')&&console.log(m.text()))
const t=Date.now();await p.goto('http://127.0.0.1:4617/events?theme=light');await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-campus-loading'),null,{timeout:40000})
console.log(process.argv[2],Date.now()-t,await p.evaluate(()=>document.documentElement.dataset.glassMode));await c.close()}
await b.close()
