'use strict';
;(function(){
const app = document.querySelector('#app')
const recovering=Boolean(uploadPath&&location.hash==='#recover')
const key = recovering?surveyVersion+'-recovery':liveMode && uploadPath ? surveyVersion+'-live' : surveyVersion
const blank = () => ({code:'', page:0, info:{q7:[]}, answers:[]})
let data = blank()
const warn = () => document.querySelector('#status').textContent='保存失败，请勿关闭'
try { data = JSON.parse(localStorage.getItem(key)) || blank() } catch { warn() }
function save(){
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { warn() }
}
const valid = code => typeof code==='string' && /^[A-L]$/.test(code)
const service = () => services[data.code[0]]
const plan = () => plans[scenes()[data.page-1].id]
const scenes = () => scenesFor(data.code)
function go(page){
  const old=data.page
  data.page=page
  try{render()}catch(error){
    data.page=old
    throw error
  }
  save()
  window.scrollTo(0,0)
}
document.querySelector('#reset').onclick=()=>{
  if(confirm('清除本机当前验证问卷的草稿并重新填写？请先下载需要保留的答卷。')){
    data=blank()
    go(0)
  }
}
function group(num,name,title,labels,record,values=labels.map((_,i)=>i+1)){
  const multi=name==='q7', score=name==='match'
  return `<fieldset id="field-${name}"><legend><i>${num}</i>${title}${multi?'（可多选）':''}</legend>
  <div class="choices ${multi?'many':score?'scale':''}">
  ${labels.map((label,i)=>{
    const value=values[i]
    const checked=multi?record[name].includes(value):record[name]===value
    return `<label><input type="${multi?'checkbox':'radio'}" name="${name}" value="${value}" ${checked?'checked':''}>
    ${score?`<b>${value>0?'+':''}${value} 分</b>`:''}${label}</label>`
  }).join('')}</div></fieldset>`
}
function actions(next){
  return `<p id="error" role="alert"></p><div class="actions">
  ${data.page?'<button id="back">← 上一步</button>':'<small>完成后请点击提交问卷</small>'}
  <button type="button" class="primary" id="next">${next}　→</button></div>`
}
function intro(){
  return `<section class="hero"><p>您好！感谢您参与本次问卷调查。我是风景园林专业的研究生。<br>本问卷旨在了解公众对不同公园场景的休闲消费意愿，为公园休闲服务配置与运营优化提供参考。本问卷采用匿名方式，所有数据仅用于学术研究。您宝贵的意见将为本研究提供重要支撑，感谢您的支持与配合！</p></section>
  <section class="card"><h2><span>第一部分</span>基础信息</h2>
  <fieldset><legend><i>1</i>受试者编号</legend>
  <div class="row"><input id="code" aria-label="受试者编号" maxlength="8" autocomplete="off" value="${valid(data.code)?data.code:''}"></div></fieldset>
  ${basic.map(([title,labels],i)=>group(i+2,'q'+(i+2),title,labels,data.info)).join('')}
  ${actions('进入场景评价')}</section>`
}
function scene(){
  const p=plan(), n=data.page, total=scenes().length, a=data.answers[n-1] ||= {}
  const nextLabel=n===total?(uploadPath?'提交问卷':'完成问卷'):'下一场景'
  const frequencyQuestion=group(3,'freq','如果您愿意选择该消费方案，您预估的消费频次是？',frequency,a,[4,3,2,1])
  return `<section class="split"><aside><div class="row"><strong>场景 ${n} / ${total}</strong><span class="odor"></span><small>编号 ${data.code}</small></div>
  <progress max="${total}" value="${n}"></progress>
  <div class="placeholder">场景 ${n} · 正在加载视频</div></aside>
  <div class="questions"><h2><span>第二部分</span>公园场景消费意愿评价</h2>
  <p class="guide">请结合视频中的绿化程度、空间开敞度、路面占比等<mark>景观特征</mark>和您的实际感受，评价当前公园场景与所示消费方案的匹配程度和您的消费意愿。</p>
  <div class="offer">假设该场景提供以下消费方案${p.example?'（示例）':''}
  <strong><span>${service()}</span><span>${p.price==null?'价格待配置':p.price+'元/次'}</span><span>${p.style?p.style+'装饰风格':'风格待配置'}</span></strong>
  ${p.description?`${p.style}装饰风格：${p.description}`:''}</div>
  ${group(1,'match','您认为当前公园场景的景观环境与上述消费方案的匹配程度如何？',matchLabels,a,[-2,-1,0,1,2])}
  ${group(2,'willing','假设您在当前公园场景中活动，您是否愿意选择上述消费方案？',['愿意消费','不愿意消费'],a,[1,0])}
  ${frequencyQuestion}
  ${actions(nextLabel)}</div></section>`
}
function releaseVideo(video){
  if(!video)return
  video.onerror=null
  for(const release of [()=>video.dispose?.(),()=>video.pause(),()=>video.removeAttribute('src'),()=>video.load()]){
    try{release()}catch(error){console.warn('Video cleanup',error.name)}
  }
}
function mountVideo(scene,backup=false,position=0){
  try{startVideo(scene,backup,position)}
  catch(error){
    console.warn('Video startup',error.name)
    const box=app.querySelector('.placeholder')
    if(!box)return
    releaseVideo(box.querySelector('video'))
    box.textContent='播放器未能启动。'
    const retry=document.createElement('button')
    retry.textContent='重新加载视频'
    retry.onclick=()=>mountVideo(scene)
    box.append(retry)
  }
}
function startVideo({url},backup,position){
  const source=new URL(url)
  if(backup)source.hostname='video-1343626054.cos.ap-guangzhou.myqcloud.com'

  const box=app.querySelector('.placeholder')
  const video=document.createElement('video')
  const fallback=document.createElement('div')
  const retry=document.createElement('button')
  retry.textContent='重新加载'
  fallback.textContent='视频暂时无法播放，请检查网络或联系研究人员。'
  fallback.append(retry)
  fallback.setAttribute('role','alert')
  video.controls=false
  video.playsInline=true
  video.preload='auto'
  video.setAttribute('webkit-playsinline','')
  video.setAttribute('playsinline','')
  video.setAttribute('x5-playsinline','true')
  video.setAttribute('x5-video-player-type','h5-page')
  video.muted=playback.muted
  video.autoplay=false
  video.loop=true
  video.setAttribute('aria-label','场景 '+data.page+' 视频')
  releaseVideo(box.querySelector('video'))
  video.crossOrigin='anonymous'
  fallback.hidden=true
  box.replaceChildren(video,fallback)
  let active=true,timer,blobURL,loader
  function stopTimer(){clearTimeout(timer)}
  function failed(reason){
    if(!active||!video.isConnected)return
    active=false
    stopTimer()
    box.querySelector('.video-start')?.remove()
    video.pause()
    video.hidden=true
    fallback.firstChild.textContent=reason
    fallback.hidden=false
  }
  function switchSource(){
    if(!active||!video.isConnected)return
    if(!backup&&source.hostname==='xiaoxai.top'){
      mountVideo({url},true,video.currentTime||position)
      return
    }
    if(backup===true){
      mountVideo({url},'buffer',video.currentTime||position)
      return
    }
    failed(video.error?.code===3?'视频解码失败，请尝试更新浏览器。':'视频加载失败，请重新加载或切换网络。')
  }
  retry.onclick=()=>mountVideo({url})
  if(!panorama(box,video,()=>failed('全景渲染中断，请重新加载或开启硬件加速。'))){
    failed('全景播放需要 WebGL，请更换浏览器或开启硬件加速。')
    return
  }
  const dispose=video.dispose
  video.dispose=()=>{
    active=false;stopTimer();video.onerror=null
    if(loader)loader.abort()
    if(blobURL)URL.revokeObjectURL(blobURL)
    dispose()
  }
  function watch(){
    stopTimer()
    if(active)timer=setTimeout(switchSource,backup?25000:10000)
  }
  video.onerror=switchSource
  video.addEventListener('waiting',watch)
  for(const event of ['playing','canplay','pause'])video.addEventListener(event,stopTimer)
  if(position)video.addEventListener('loadedmetadata',()=>{video.currentTime=position},{once:true})
  if(backup==='buffer'){
    loader=new XMLHttpRequest()
    loader.open('GET',source.href)
    loader.responseType='blob'
    loader.timeout=45000
    loader.onerror=loader.ontimeout=switchSource
    loader.onload=()=>{
      if(!active)return
      if(loader.status!==200||!loader.response.size){switchSource();return}
      blobURL=URL.createObjectURL(loader.response)
      playSource(blobURL)
    }
    loader.send()
  }else playSource(source.href)
  function playSource(src){
  video.src=src
  watch()
  Promise.resolve(video.play()).catch(async err=>{
    if(!active||!video.isConnected)return
    if(err.name==='NotAllowedError'){
      video.muted=true
      try{await video.play();return}catch{}
    }
    if(active&&!video.error){
      stopTimer()
      const start=document.createElement('button')
      start.className='video-start'
      start.textContent='点击播放'
      start.onclick=()=>{video.muted=playback.muted;Promise.resolve(video.play()).catch(switchSource)}
      video.addEventListener('playing',()=>start.remove(),{once:true})
      box.append(start)
    }
  })
  }
}
function render(){
  const previous=app.querySelector('video')
  let current
  if(uploadPath && document.querySelector('#status').textContent!=='保存失败，请勿关闭'){
    document.querySelector('#status').textContent=data.received?'答卷已上传':liveMode?'':'测试问卷'
  }
  document.body.classList.toggle("evaluating",data.page>0 && data.page<=scenes().length)
  if(data.page>12&&uploadPath&&!data.received)data.page=12
  if(!data.page){
    if(!data.startedAt)Object.assign(playback,{rotate:true,muted:false})
    app.innerHTML=intro()
    const input=document.querySelector('#code')
    input.oninput=()=>{
      const code=input.value.trim().toUpperCase()
      if(data.answers.length && code!==data.code){
        if(!confirm('变更受试者编号会清空所有场景答案，基础信息将保留。确定继续吗？')){
          input.value=data.code
          return
        }
        data.answers=[]
      }
      if(code)data.startedAt ||= Date.now()
      input.value=code
      input.setCustomValidity('')
      data.code=/^[A-Z0-9]*$/.test(code)?code:''
      save()
    }
    if(/^[A-Z0-9]*$/.test(data.code))input.value=data.code
  } else if(data.page<=scenes().length){
    app.innerHTML=scene()
    current=scenes()[data.page-1]
    app.querySelector('.odor').textContent='气味：'+plans[current.id].odor

  }
  else app.innerHTML=`<section class="card done"><h1>感谢您的参与！</h1><p>${data.code} · ${service()} · 已完成全部场景评价</p>
    <p>${uploadPath && data.received?'云端已确认收到答卷，您可以下载 Excel 备份。':'此设备未连接提交服务。请下载 JSON 供研究者汇总，或下载 Excel 查看。'}</p>${actions('下载 Excel')}</section>`
  sync()
  const back=document.querySelector('#back')
  if(back)back.onclick=()=>go(data.page-1)
  if(app.querySelector('.done')){
    back.textContent='下一位受试者填写'
    back.onclick=()=>{
      if(!data.received&&!confirm('请先下载 JSON 备份。继续后将清空本机答卷，开始下一份问卷。'))return
      if(recovering){localStorage.removeItem(key);location.replace(surveyHome);location.reload();return}
      data=blank()
      go(0)
    }
  }
  if(app.querySelector('.done')){
    const json=document.createElement('button')
    json.textContent='下载 JSON 备份'
    json.onclick=backupJSON
    app.querySelector('.actions').insertBefore(json,app.querySelector('#next'))
  }
  bindNavigation(app.querySelector('#next'))
  releaseVideo(previous)
  if(current?.url)mountVideo(current)
}
function sync(){
  const q7=document.querySelector('#field-q7')
  if(q7)q7.hidden=data.info.q6===1
  const freq=app.querySelector('#field-freq')
  if(!freq)return
  const skip=data.answers[data.page-1].willing===0
  freq.hidden=skip
  freq.disabled=skip
  if(skip)freq.querySelectorAll('input').forEach(input=>input.checked=false)
}
// The three questions are always part of the page. Read native radio values
// together, including at navigation time, independent of touch event order.
function readScene(){
  const answer={}
  const inputs=app.getElementsByTagName('input')
  for(let i=0;i<inputs.length;i++){
    const input=inputs[i]
    if(input.checked&&['match','willing','freq'].includes(input.name))answer[input.name]=Number(input.value)
  }
  data.answers[data.page-1]=answer
  if(answer.willing===0)delete answer.freq
  sync()
}
function changeScene(input){
  delete data.endedAt
  readScene()
  document.querySelector('#error').textContent=''
  save()
  if(input.name==='willing'&&input.checked&&input.value==='1'){
    const panel=app.querySelector('.questions')
    const willing=app.querySelector('#field-willing')
    requestAnimationFrame(()=>{
      if(!panel.isConnected)return
      const next=panel.querySelector('#next')
      const bottom=Math.min(window.innerHeight,panel.getBoundingClientRect().bottom)
      if(next.getBoundingClientRect().bottom<=bottom-6)return
      const pinned=app.querySelector('aside')
      if(getComputedStyle(pinned).position==='sticky'){
        const top=pinned.getBoundingClientRect().height+8
        window.scrollBy(0,Math.max(0,Math.min(willing.getBoundingClientRect().top-top,
          next.getBoundingClientRect().bottom-window.innerHeight+20)))
      }else panel.scrollTop=panel.scrollHeight
    })
  }
}
app.oninput=e=>{
  if(data.page&&e.target.type==='radio')changeScene(e.target)
}
app.onchange=e=>{
  const {name,value,checked}=e.target
  if(!name)return
  if(data.page){
    if(e.target.type==='radio'&&data.answers[data.page-1]?.[name]!==Number(value))changeScene(e.target)
    return
  }
  delete data.endedAt
  const record=data.info
  if(name==='q7')record.q7=checked?[...record.q7,+value]:record.q7.filter(i=>i!==+value)
  else record[name]=+value
  if(name==='q6'&&+value===1){
    record.q7=[]
    app.querySelectorAll('#field-q7 input').forEach(el=>el.checked=false)
  }
  sync()
  document.querySelector('#error').textContent=''
  save()
}
function bindNavigation(button){
  let touch=null
  function activate(){
    if(!button.isConnected||button.disabled)return
    try{advanceSurvey()}
    catch(error){
      console.warn('Survey navigation',error.name)
      const status=app.querySelector('#error')
      if(status){
        const line=String(error.stack||'').match(/app[.]js[^\s]*?:(\d+):\d+/)
        status.textContent='场景 '+data.page+' 切换失败（'+error.name+' · '+(line?line[1]:'17')+'）。请点此重载当前进度。'
        status.onclick=()=>location.reload()
      }
    }
  }
  button.addEventListener('click',activate)
  // Some embedded browsers suppress the synthetic click after a tap.
  button.addEventListener('touchstart',event=>{
    touch=event.touches.length===1?event.touches[0]:null
  },{passive:true})
  button.addEventListener('touchcancel',()=>{touch=null})
  button.addEventListener('touchmove',event=>{
    const point=event.touches[0]
    if(!point||event.touches.length!==1||touch&&Math.hypot(point.clientX-touch.clientX,point.clientY-touch.clientY)>12)touch=null
  },{passive:true})
  button.addEventListener('touchend',event=>{
    const start=touch, end=event.changedTouches[0]
    touch=null
    if(!start||!end||start.identifier!==end.identifier||event.touches.length||!event.cancelable)return
    if(Math.hypot(start.clientX-end.clientX,start.clientY-end.clientY)>12)return
    const rect=button.getBoundingClientRect()
    if(end.clientX<rect.left||end.clientX>rect.right||end.clientY<rect.top||end.clientY>rect.bottom)return
    event.preventDefault()
    activate()
  },{passive:false})
}
function advanceSurvey(){
  if(data.page>scenes().length)return download()
  const code=data.page===0?app.querySelector('#code'):null
  if(code && !valid(data.code)){
    code.setCustomValidity('请输入一个字母 A 至 L，例如 A。')
    code.reportValidity()
    code.focus()
    document.querySelector('#error').textContent='请输入一个字母 A 至 L，例如 A。'
    return
  }
  let missing
  if(data.page){
    readScene()
    const answer=data.answers[data.page-1]
    const required=answer.willing===1?['match','willing','freq']:['match','willing']
    const name=required.find(key=>!Number.isInteger(answer[key]))
    if(name)missing=app.querySelector('#field-'+name+' .choices')
  }else{
    missing=[...app.querySelectorAll('fieldset:not([hidden]) .choices')].find(el=>!el.querySelector(':checked'))
  }
  if(missing){
    document.querySelector('#error').textContent='请完成第 '+missing.closest('fieldset').querySelector('i').textContent+' 题'
    missing.querySelector('input').focus({preventScroll:true})
    const panel=missing.closest('.questions')
    if(panel&&getComputedStyle(panel).overflowY!=='visible')panel.scrollTop+=missing.closest('fieldset').getBoundingClientRect().top-panel.getBoundingClientRect().top-8
    else missing.scrollIntoView({block:'center'})
    return
  }
  if(data.page===scenes().length){
    data.endedAt ||= Math.max(Date.now(),data.startedAt)
    save()
    if(uploadPath)return submitResponse()
    if(!localPreview){location.replace(surveyHome);return}
  }
  go(data.page+1)
}
async function submitResponse(){
  const button=document.querySelector('#next')
  const reset=document.querySelector('#reset')
  const error=document.querySelector('#error')
  const controls=app.querySelectorAll('input,button')
  controls.forEach(el=>el.disabled=true)
  reset.disabled=true
  button.textContent='正在提交…'
  error.textContent=''
  try{
    const payload=responseData()
    const receipt=await postSurvey(payload)
    if(receipt.saved!==true||receipt.id!==payload.id)throw Error('Invalid receipt')
    data.received=true
    data.page=13
    save()
    render()
    window.scrollTo(0,0)
  }catch(reason){
    if(data.received){location.reload();return}
    controls.forEach(el=>el.disabled=false)
    button.textContent='重新提交'
    error.textContent=({
      'HTTP 409':'网站和云函数的收集模式不同，请下载 JSON 备份并联系研究人员。',
      'HTTP 503':'云端暂未开放提交，请先下载备份。',
      'HTTP 403':'当前网站未获提交权限，请核对问卷网址。',
      'HTTP 400':'答卷未通过校验，请检查问卷版本和答案。'
    })[reason.message] || '未收到云端确认（'+reason.message+'）。请保留本页，检查网络后重新提交或下载备份。'
    const backup=document.createElement('button')
    backup.textContent='下载 Excel 备份'
    backup.onclick=download
    const json=document.createElement('button')
    json.textContent='下载 JSON 备份'
    json.onclick=backupJSON
    error.append(backup,json)
  }finally{reset.disabled=false}
}
function newAnswerID(){
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=(bytes[6]&15)|64
  bytes[8]=(bytes[8]&63)|128
  return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}
function postSurvey(payload){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest()
    xhr.open('POST',uploadPath,true)
    xhr.timeout=30000
    xhr.setRequestHeader('Content-Type','application/json')
    xhr.onload=()=>{
      if(xhr.status!==200)return reject(Error('HTTP '+xhr.status))
      try{resolve(JSON.parse(xhr.responseText))}catch{reject(Error('回执格式异常'))}
    }
    xhr.onerror=()=>reject(Error('网络请求失败'))
    xhr.ontimeout=()=>reject(Error('等待回执超时'))
    xhr.send(JSON.stringify(payload))
  })
}
function responseData(){
  data.submissionId ||= newAnswerID()
  save()
  const {startedAt,endedAt}=data
  const durationSeconds=Math.floor(endedAt/1000)-Math.floor(startedAt/1000)
  return {startedAt,endedAt,durationSeconds,version:surveyVersion,mode:uploadPath&&liveMode?'live':'preview',id:data.submissionId,code:data.code,info:data.info,service:service(),
    scenes:scenes().map(({id},i)=>({id,plan:plans[id],...data.answers[i]}))}
}
function backupJSON(){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(responseData())],{type:'application/json'}))
  link.download='验证问卷_'+data.code+'_'+data.submissionId+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function download(){
  const sheets=surveySheets([responseData()])
  const link=document.createElement('a')
  link.href=URL.createObjectURL(SurveyExcel.workbook(sheets))
  link.download='验证问卷_'+data.code+'.xlsx'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
const localPreview=['localhost','127.0.0.1','[::1]'].includes(location.hostname)||location.protocol==='file:'
if(!uploadPath&&!localPreview){
  showUpgrade(app,data,surveyHome,surveyVersion)
}else if(recovering&&!data.code){
  showImport(app,surveyVersion,draft=>{
    data=draft
    save()
    render()
  })
}else render()

})()