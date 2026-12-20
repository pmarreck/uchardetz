import {spawn} from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import os from 'node:os'
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'uchardetz-'))
const p=spawn('chromium',['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,buf=''
const callbacks=new Map()
p.stdio[4].setEncoding('utf8').on('data',data=>{
 buf+=data
 while(buf.includes('\0')){
 const j=buf.indexOf('\0'),msg=JSON.parse(buf.slice(0,j))
 buf=buf.slice(j+1)
 if(callbacks.has(msg.id)){callbacks.get(msg.id)(msg);callbacks.delete(msg.id)}
 }
})
const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
 const current=++id
 callbacks.set(current,m=>m.error?reject(Error(m.error.message)):resolve(m.result))
 p.stdio[3].write(JSON.stringify({id:current,method,params,sessionId})+'\0')
})
try{
 const {targetId}=await send('Target.createTarget',{url:'about:blank'})
 const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true})
 const dom=(m,a)=>send(m,a,sessionId)
 const js=async expression=>{
 const r=await dom('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
 return r.result.value
 }
 await dom('Page.enable')
 const source = process.argv[2] ?? 'result/README.html'
 const url = source.startsWith('https://') ? source : pathToFileURL(path.resolve(source)).href
 const wait = async expression => {
   for (let tries = 0; tries < 160; ++tries) {
     if (await js(expression)) return
     await new Promise(resolve => setTimeout(resolve, 100))
   }
   throw Error('Timed out waiting for ' + expression)
 }
 const click = selector => js("document.querySelector(" + JSON.stringify(selector) + ").click()")
 const guess = () => js("document.querySelector('output').textContent")
 // The green result shares the cursor color. Inspect only the prompt row
 // (third of five) over a full on/off cycle of Ghostty's 530 ms timer.
 const cursorFrames = () => js(`(async () => {
   const canvas = document.querySelector('#tty canvas')
   const ctx = canvas.getContext('2d')
   const h = canvas.height / 5
   const frames = []
   const start = performance.now()
   do {
     await new Promise(requestAnimationFrame)
     const data = ctx.getImageData(0, 2 * h, canvas.width, h).data
     let pixels = 0
     for (let i = 0; i < data.length; i += 4) {
       if (data[i] === 165 && data[i+1] === 255 && data[i+2] === 222) ++pixels
     }
     const visible = pixels > 48
     if (visible !== frames.at(-1)) frames.push(visible)
   } while (frames.length < 3 && performance.now() - start < 1600)
   return frames
 })()`)
 async function checkCursor() {
   const transparent = 'rgba(0, 0, 0, 0)'
   const carets = await js(`[...document.querySelectorAll('#tty, #tty [contenteditable], #tty textarea')]
     .map(el => getComputedStyle(el).caretColor)`)
   assert.ok(carets.length >= 2)
   assert.notEqual(await js('getComputedStyle(document.querySelector("#count")).caretColor'), transparent)
   const initial = await cursorFrames()
   await js('document.querySelector("#count").focus()')
   const blurred = await cursorFrames()
   await js('document.querySelector("#tty").focus()')
   const host = await cursorFrames()
   await js('document.querySelector("#tty textarea").focus()')
   const keyboard = await cursorFrames()
   // Simulate the window losing focus while the textarea stays active.
   // A real background tab may suspend the frames we need to observe.
   await js(`Object.defineProperty(document, 'hasFocus', {configurable:true, value:()=>false})
     window.dispatchEvent(new Event('blur'))`)
   const inactive = await cursorFrames()
   await js("delete document.hasFocus; window.dispatchEvent(new Event('focus'))")
   const resumed = await cursorFrames()
   console.log('Cursor visibility changes', {carets, initial, blurred, host, keyboard, inactive, resumed})
   assert.deepEqual(carets, carets.map(() => transparent))
   assert.deepEqual(blurred, [true])
   assert.deepEqual(inactive, [true])
   for (const frames of [initial, host, keyboard, resumed]) assert.equal(frames.length, 3)
 }
 for (const width of [1360,390,320]) {
   await dom('Emulation.setTouchEmulationEnabled',{enabled:width<600})
   await dom('Emulation.setDeviceMetricsOverride',{width,height:940,deviceScaleFactor:1,mobile:width<600})
   await dom('Page.navigate',{url:url+'?width='+width})
   await wait('location.search === "?width='+width+'" && document.readyState === "complete"')
   await wait('document.querySelector("#state")?.textContent === "Local WASM"')
   assert.equal(await js('document.body.scrollWidth<=innerWidth && document.documentElement.scrollWidth<=innerWidth'),true)
   assert.equal(await js('!!document.querySelector("#tty canvas")'),true)
   assert.equal(await js('document.querySelector("#tty").contains(document.activeElement)'),width>900)
   assert.equal(await js('document.querySelectorAll("#frontmatter").length'),1)
   assert.equal(await js('JSON.parse(document.querySelector("#frontmatter").textContent).schema'),1)
   assert.equal(await guess(),'UTF-8')
   if (width > 900) await checkCursor()
   await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
   if (process.env.PREVIEW) fs.writeFileSync(path.join(process.env.PREVIEW,width+'.png'),Buffer.from((await dom('Page.captureScreenshot')).data,'base64'))
   const rows=await js('[...document.querySelectorAll("tbody tr")].map(r=>[r.cells[0].textContent,r.cells[3].textContent])')
   assert.equal(rows.length,6)
   for(const [name,expected] of rows){
     await click('[data-name="'+name+'"]')
     assert.equal(await guess(),expected)
     assert.equal(await js('document.querySelector("#glyphs").scrollWidth<=document.querySelector("#glyphs").clientWidth'),true,name)
   }
   await click('#reset')
   await js('const slider=document.querySelector("#count");slider.value=3;slider.dispatchEvent(new Event("input"))')
   assert.equal(await guess(),'ASCII')
   assert.equal(await js('document.querySelectorAll(".cut").length'),2)
   await js('document.querySelector("#tty textarea").focus()')
   for(const key of [...'latin','Enter']){
     await dom('Input.dispatchKeyEvent',{type:'keyDown',key,text:key==='Enter'?'\r':key,code:key==='Enter'?'Enter':'Key'+key.toUpperCase()})
     await dom('Input.dispatchKeyEvent',{type:'keyUp',key})
   }
   assert.equal(await guess(),rows[1][1])
   await click('#reset')
   assert.equal(await guess(),'UTF-8')
   assert.equal(await js('slider.value'), '5')
   assert.equal(await js('getComputedStyle(document.querySelector("summary")).cursor'),'pointer')
   console.log('Passed at',width)
 }
 await dom('Emulation.setTouchEmulationEnabled',{enabled:false})
 await dom('Emulation.setDeviceMetricsOverride',{width:1360,height:940,deviceScaleFactor:1,mobile:false})
 await dom('Page.navigate',{url:url+'#samples'})
 await wait('location.hash === "#samples" && document.querySelector("#state")?.textContent === "Local WASM"')
 assert.equal(await js('document.querySelector("#tty").contains(document.activeElement)'),false)
 assert.deepEqual(await cursorFrames(),[true])
 await dom('Emulation.setTouchEmulationEnabled',{enabled:true})
 await dom('Emulation.setDeviceMetricsOverride',{width:320,height:940,deviceScaleFactor:1,mobile:true})
 await dom('Page.addScriptToEvaluateOnNewDocument',{source:'window.WebAssembly=undefined'})
 await dom('Page.navigate',{url:url+'?fallback'})
 await wait('location.search === "?fallback" && document.readyState==="complete"')
 assert.equal(await js('document.querySelector("#state").textContent'),'Static example')
 assert.equal(await js('document.querySelectorAll("tbody tr").length'),6)
 assert.equal(await js('document.querySelector("#reset").disabled'),true)
 assert.equal(await guess(),'UTF-8')
 console.log('Static fallback passed')
}finally{
 await send('Browser.close')
 await new Promise(resolve=>p.exitCode===null && p.signalCode===null?p.once('exit',resolve):resolve())
 fs.rmSync(profile,{recursive:true,force:true})
}
