'use strict'
// Map the viewing ray to longitude and latitude in an equirectangular frame.
const playback={rotate:true,muted:false}
function panorama(box, video, failed){
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-label','全景视频，拖动或按方向键转动视角')
  canvas.tabIndex=0
  const bar=document.createElement('div')
  bar.className='pano-bar'
  bar.innerHTML='<button type="button">暂停</button><button type="button">静音</button><button type="button">停止旋转</button><input type="range" min="0" step="0.05" value="0" aria-label="视频进度"><button type="button">重置视角</button>'
  const [play,sound,rotate,reset]=bar.querySelectorAll('button')
  const seek=bar.querySelector('input')
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false})
  if(!gl)return
  const program=gl.createProgram()
  function shader(type,source){
    const s=gl.createShader(type)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    gl.attachShader(program,s)
    gl.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 ray;void main(){ray=p;gl_Position=vec4(p,0.,1.);}')
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec2 ray;
    uniform vec3 view;
    uniform sampler2D frame;
    void main(){
      vec3 r=normalize(vec3(ray.x*view.z,ray.y,1.25));
      float c=cos(view.y), s=sin(view.y);
      vec2 yz=vec2(c*r.y+s*r.z,c*r.z-s*r.y);
      float u=fract(0.5+(atan(r.x,yz.y)+view.x)/6.2831853);
      float v=0.5-asin(clamp(yz.x,-1.,1.))/3.14159265;
      gl_FragColor=texture2D(frame,vec2(u,v));
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return
  gl.useProgram(program)
  const view=gl.getUniformLocation(program,'view')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const pos=gl.getAttribLocation(program,'p')
  gl.enableVertexAttribArray(pos)
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  let yaw=0,pitch=0,drag=null,active=true,raf=0,last=-1
  box.append(canvas,bar)
  function updateSound(){
    sound.textContent=video.muted||!video.volume?'开启声音':'静音'
  }
  video.addEventListener('volumechange',updateSound)
  updateSound()
  sound.onclick=()=>{
    if(!video.volume){video.volume=1;video.muted=false}
    else video.muted=!video.muted
    playback.muted=video.muted
    updateSound()
    if(!video.muted&&video.paused)video.play().catch(()=>{play.textContent='播放'})
  }
  let tick=0
  function setRotation(on){
    playback.rotate=on
    rotate.textContent=on?'停止旋转':'开启旋转'
    rotate.setAttribute('aria-pressed',String(on))
    tick=0
  }
  setRotation(playback.rotate)
  rotate.onclick=()=>setRotation(!playback.rotate)
  let dirty=true,frameId
  function frame(){
    dirty=true
    if(active)frameId=video.requestVideoFrameCallback(frame)
  }
  if(video.requestVideoFrameCallback)frame()
  function fail(){
    if(!active)return
    active=false
    cancelAnimationFrame(raf)
    failed()
  }
  function draw(){
    if(!active||!canvas.isConnected||video.error)return
    if(video.readyState<2)return
    const scale=Math.min(window.devicePixelRatio||1,2)
    const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale)
    if(!w||!h)return
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w
      canvas.height=h
      gl.viewport(0,0,w,h)
    }
    try{
      if(dirty||(!video.requestVideoFrameCallback&&last!==video.currentTime)){
        dirty=false
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video)
        last=video.currentTime
      }
      gl.uniform3f(view,yaw,pitch,w/h)
      gl.drawArrays(gl.TRIANGLES,0,3)
      seek.value=video.currentTime
    }catch{fail()}
  }
  function loop(now=performance.now()){
    if(playback.rotate&&tick&&!drag&&!video.paused&&video.readyState>=2){
      yaw+=Math.max(0,Math.min(50,now-tick))*Math.PI/22500
    }
    tick=now
    draw()
    if(active&&!video.paused&&canvas.isConnected)raf=requestAnimationFrame(loop)
  }
  function start(){
    tick=0
    cancelAnimationFrame(raf)
    loop()
  }
  box.classList.add('panoramic')
  reset.onclick=()=>{yaw=pitch=0;draw()}
  play.onclick=()=>video.paused?video.play().catch(()=>{play.textContent='播放'}):video.pause()
  seek.oninput=()=>{video.currentTime=Number(seek.value)}
  video.onloadedmetadata=()=>{seek.max=video.duration}
  video.onloadeddata=()=>{play.textContent=video.paused?'播放':'暂停';start()}
  video.onplaying=()=>{play.textContent='暂停';start()}
  video.onpause=()=>{play.textContent='播放';draw()}
  video.onseeked=()=>{dirty=true;draw()}
  video.ontimeupdate=()=>{seek.value=video.currentTime}
  function move(x,y){
    yaw+=x
    pitch=Math.max(-1.52,Math.min(1.52,pitch+y))
    draw()
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e}
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.pointerId)return
    const k=1.6/canvas.clientHeight
    move((drag.clientX-e.clientX)*k,(e.clientY-drag.clientY)*k)
    drag=e
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key]
    if(d){e.preventDefault();move(...d)}
  }
  canvas.onwebglcontextlost=fail
  const observer=new ResizeObserver(draw)
  observer.observe(canvas)
  video.dispose=()=>{
    active=false
    if(frameId!=null)video.cancelVideoFrameCallback(frameId)
    observer.disconnect()
    cancelAnimationFrame(raf)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return true
}
