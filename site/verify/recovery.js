'use strict'
// Do not put answers in any URL, analytics, or automatic submission.
function showUpgrade(app,draft,home,version){
  if(!draft.startedAt||draft.received||!draft.code){
    location.replace(home)
    return
  }
  document.querySelector('#reset').hidden=true
  app.innerHTML=`<section class="card"><h2>发现尚未上传的答卷</h2>
  <p>请先复制下方答卷，再进入安全页面粘贴并确认。请勿将内容发给他人。</p>
  <textarea readonly aria-label="待恢复的答卷" rows="5"></textarea>
  <button type="button">复制答卷</button><p role="status"></p>
  <a href="${home}#recover">继续恢复答卷</a>　<a href="${home}">开始新问卷</a></section>`
  const field=app.querySelector('textarea')
  field.value=JSON.stringify({version,draft})
  app.querySelector('button').onclick=()=>{
    field.focus()
    field.select()
    let ok=false
    try{ok=document.execCommand('copy')}catch{}
    app.querySelector('[role=status]').textContent=ok?'已复制，请继续恢复。':'请长按文本框，全选并复制。'
  }
}
function decodeDraft(input,version){
  const source=JSON.parse(input)
  if(source.version!==version)throw Error()
  const d=source.draft||source
  if(d.received||typeof d.code!=='string'||!/^[A-L]$/.test(d.code)||!Number.isSafeInteger(d.startedAt)||d.startedAt<=0)throw Error()
  const info={}
  for(const k of ['q2','q3','q4','q5','q6']){
    const v=d.info[k]
    if(v!=null){
      if(!Number.isInteger(v)||v<1||v>(k==='q3'?2:5))throw Error()
      info[k]=v
    }
  }
  if(!Array.isArray(d.info.q7)||!d.info.q7.every(v=>Number.isInteger(v)&&v>=1&&v<=12))throw Error()
  info.q7=d.info.q7
  const answers=(d.answers||d.scenes).map((a,i)=>{
    if(a.id&&a.id!==d.code+(i+1))throw Error()
    const row={}
    if([-2,-1,0,1,2].includes(a.match))row.match=a.match
    if([0,1].includes(a.willing))row.willing=a.willing
    if(a.willing===1&&[1,2,3,4].includes(a.freq))row.freq=a.freq
    return row
  })
  if(answers.length>12)throw Error()
  let page=0
  if(Object.keys(info).length===6&&((info.q6===1)===(info.q7.length===0))){
    const gap=answers.findIndex(a=>a.match==null||a.willing==null||a.willing===1&&!a.freq)
    page=Math.min(12,(gap<0?answers.length:gap)+1)
  }
  const result={code:d.code,startedAt:d.startedAt,info,answers,page}
  if(page===12&&Number.isSafeInteger(d.endedAt)&&d.endedAt>=d.startedAt)result.endedAt=d.endedAt
  return result
}
function showImport(app,version,accept){
  app.innerHTML=`<section class="card"><h2>恢复未上传答卷</h2>
    <p>仅用于尚未提交的真实答卷。请勿导入模拟数据或已上传的答卷。恢复后请核对，再手动提交。</p>
    <textarea aria-label="粘贴答卷" rows="5" placeholder="粘贴复制的答卷或 JSON 备份"></textarea>
    <input type="file" accept=".json,application/json" aria-label="选择 JSON 备份">
    <p role="alert"></p><button class="primary">恢复并核对</button></section>`
  const field=app.querySelector('textarea')
  app.querySelector('input').onchange=e=>{
    const file=e.target.files[0]
    if(!file||file.size>65536)return
    const reader=new FileReader()
    reader.onload=()=>{field.value=reader.result}
    reader.readAsText(file)
  }
  app.querySelector('button').onclick=()=>{
    let draft
    try{draft=decodeDraft(field.value,version)}
    catch{app.querySelector('[role=alert]').textContent='未识别到本版本的未提交答卷，请检查内容。';return}
    accept(draft)
  }
}