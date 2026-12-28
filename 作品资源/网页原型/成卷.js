;(()=>{
if(readingMode)return
const style=document.createElement('link')
style.rel='stylesheet';style.href='成卷.css';document.head.append(style)
const width=2304,height=800,scale=2
const D=document.createElement('dialog')
D.id='mounting'
D.setAttribute('aria-label','落款成卷')
D.innerHTML='<div class="folio"><div id="chapter" aria-live="polite">研墨</div><canvas id="film" aria-label="手卷预览"></canvas><button id="fast">跳过动画 ›</button><div id="finish" hidden><button id="revise">继续润色</button><button id="keep">保存高清画卷</button><button id="goHome">返回首页</button></div></div>'
document.body.append(D)
const film=$('film'), g=film.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')

function ease(x){x=clamp(x,0,1);return x*x*(3-2*x)}
function surface(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')
}
// 经纬线交织，织物与纸面分别着色。纹理按最终导出像素生成。
function weave(silk){
 const n=512,c=surface(n,n),data=c.createImageData(n,n),r=random(silk?3721:903)
 const base=silk?[210,191,165]:[247,239,226]
 const thread=Array.from({length:n},()=>r()-.5)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=(y*n+x)*4
   let d=(r()+r()-1)*(silk?32:13)
   if(silk){
     const u=x+.55*Math.sin(y*.098)+thread[y]*.3,v=y+.36*Math.sin(x*.147)+thread[x]*.28
     const across=Math.cos(v*Math.PI*.5),along=Math.sin(u*Math.PI*.5)
     const over=Math.sin((u+v)*Math.PI*.25)>0
     d+=(over?across*21+along*5:along*15+across*9)+thread[y]*19+thread[x]*7
   }else d+=2*Math.sin(x*.043)*Math.cos(y*.031)
   for(let k=0;k<3;k++)data.data[i+k]=base[k]+d
   data.data[i+3]=255
 }
 c.putImageData(data,0,0)
 if(silk){
   // 同色暗花，曲线只在斜光下露出。
   for(let y=-64;y<576;y+=64)for(let x=(y/64%2)*32-64;x<576;x+=64){
     for(const side of [-1,1]){
       c.save();c.translate(x,y);c.scale(side,1)
       c.beginPath();c.moveTo(0,0);c.bezierCurveTo(7,-18,32,-16,26,-32)
       c.bezierCurveTo(21,-44,5,-36,13,-28);c.quadraticCurveTo(17,-25,19,-31)
       c.lineWidth=2.6;c.strokeStyle='#fff9e956';c.stroke()
       c.translate(0,3);c.lineWidth=1.2;c.strokeStyle='#8c6d432c';c.stroke();c.restore()
     }
   }
 }else for(let i=0;i<3800;i++){
   c.strokeStyle=r()>.52?'#996b3c29':'#fffdf392';c.lineWidth=.25+r()*1.2
   const x=n*r(),y=n*r(),dx=r()*16-8
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.6,y-2,x+dx,y+r()*9-5);c.stroke()
 }
 return c.canvas
}
function mount(c){
 const silk=c.createPattern(weave(true),'repeat'),paperGrain=c.createPattern(weave(false),'repeat')
 for(const pat of [silk,paperGrain])pat.setTransform(new DOMMatrix().scale(.5))
 const gradient=(x,w,stops)=>{
   const g=c.createLinearGradient(x,0,x+w,0)
   stops.forEach(([pos,color])=>g.addColorStop(pos,color));return g
 }
 c.fillStyle=silk;c.fillRect(20,28,width-40,height-56)
 c.fillStyle=paperGrain;c.fillRect(70,58,width-140,height-116)
 if(paper.naturalWidth){
   c.globalAlpha=.13;c.fillStyle=c.createPattern(paper,'repeat')
   c.fillRect(70,58,width-140,height-116);c.globalAlpha=1
 }
 for(const [x,y,color,line] of [[24,28,'#9d805f',1.5],[25,30,'#fff1d7',1],[67,55,'#fff6df',1.8],[69,57,'#97714dcc',1.6],[74,62,'#af8454d4',2.3],[76,64,'#fffaf0',1]]){
   c.strokeStyle=color;c.lineWidth=line;c.strokeRect(x,y,width-2*x,height-2*y)
 }
 for(const x of [3,width-45]){
   const wood=gradient(x+4,34,[[0,'#48220f'],[.14,'#87532a'],[.32,'#c99960'],[.49,'#945e30'],[.85,'#562c13'],[1,'#321b0e']])
   for(const sign of [1,-1]){
     c.save();c.translate(x+21,sign===1?0:height);c.scale(1,sign)
     c.translate(-x-21,0);c.fillStyle=wood
     c.beginPath();c.roundRect(x+7,8,28,24,5);c.fill()
     c.beginPath();c.roundRect(x+4,2,34,13,6);c.fill()
     c.fillStyle='#ffe3ac80';c.beginPath();c.ellipse(x+21,5,14,2,0,0,7);c.fill()
     c.fillStyle='#361a0cb3';c.fillRect(x+7,13,28,2)
     c.fillStyle=wood;c.beginPath();c.roundRect(x+2,22,38,7,3);c.fill()
     c.fillStyle='#ffe6b792';c.fillRect(x+4,23,31,1);c.restore()
   }
   c.save();c.shadowColor='#47240785';c.shadowOffsetX=x<100?9:-9;c.shadowBlur=18
   c.beginPath();c.roundRect(x,27,42,height-54,4);c.fillStyle=silk;c.fill();c.shadowColor='transparent'
   c.clip()
   c.fillStyle=gradient(x,42,[[0,'#603719a8'],[.11,'#6d401834'],[.29,'#fff7df60'],[.43,'#fff9e779'],[.64,'#fff9ed21'],[.88,'#4d230d39'],[1,'#35170699']])
   c.fillRect(x,27,42,height-54)
   c.fillStyle='#7545228a';c.fillRect(x,27,42,2);c.fillRect(x,height-29,42,2)
   c.restore()
 }
}
// 按编辑器中的坐标、笔触和墨浓度重新绘制，超出画心的粒子仍然裁切。
function landscape(c){
 c.save()
 c.beginPath();c.rect(0,0,W,H);c.clip()
 c.fillStyle=PALETTES.ink.ink
 for(const e of entries){
   const b=bounds(e),layer=particleLayer(e,shape(e.ch),b)
   c.save();c.translate(e.x*W,e.y*H);c.rotate(e.angle*Math.PI/180)
   c.translate(-b.w/2,-b.h/2);c.scale(b.w/layer.width,b.h/layer.height)
   const ink=Array.from({length:12},()=>new Path2D())
   for(const d of layer.dots){
     const path=ink[d.level];path.moveTo(d.x+d.radius,d.y);path.arc(d.x,d.y,d.radius,0,Math.PI*2)
   }
   ink.forEach((path,i)=>{c.globalAlpha=e.ink/100*(i+.5)/12;c.fill(path)})
   c.restore()
 }
 c.restore()
}
function carving(images){
 const c=surface(320,320),r=random(263)
 c.fillStyle='#ac3826';c.beginPath();c.roundRect(0,0,320,320,26);c.fill()
 c.globalCompositeOperation='destination-out'
 const n=images.length
 let layout=sealLayout(n,282)
 if(n>4){
   const rows=n<=6?2:3
   layout=images.map((_,i)=>{
     const col=Math.floor(i/rows),num=Math.min(rows,n-col*rows)
     return {x:(2-col)*94,y:(i%rows)*282/num,w:94,h:282/num}
   })
 }
 layout.forEach(({x,y,w,h},i)=>c.drawImage(images[i],x+23,y+23,w-8,h-8))
 for(let i=0;i<4800;i++){
   c.globalAlpha=.15+.85*r()
   const x=r()*320,y=r()*320
   const radius=Math.min(x,y,320-x,320-y)<5?r()*6:r()*1.9
   c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()
 }
 return c.canvas
}
function compose(images){
 const art=surface(width*scale,height*scale)
 art.scale(scale,scale);mount(art)
 const left=colophonSide()<W/2
 const poem=matchPoem(entries).split(/[，。]/).filter(Boolean)
 const pitch=poem.length>2?58:65
 const x=left?205+pitch*poem.length:width-198
 const side=x-poem.length*pitch
 // 留出侧边题跋，画作等比缩放，不拉伸山形和月轮。
 const factor=(height-132)/H
 const offset=left?width-78-W*factor:78
 art.save();art.translate(offset,66);art.scale(factor,factor);landscape(art);art.restore()
 const text=[]
 const date=new Date(),credit=ganzhi(date.getFullYear())+'年'+'冬冬春春春夏夏夏秋秋秋冬'[date.getMonth()]+'　一笔之间'
 function column(str,x,y,size){
   for(const ch of str){
     if(ch!=='　')text.push({ch,x,y,size})
     y+=size*1.19
   }
   return y
 }
 const top=183
 poem.forEach((s,i)=>column(s,x-i*pitch,top,pitch*.74))
 const lines=text.length
 const y=column(credit,side,top+54,25)+23
 return {art,text,lines,seal:carving(images),x:side,y}
}
function inscription(c,roll,progress,pressure){
 c.save()
 c.fillStyle='#332e28';c.textAlign='center';c.textBaseline='middle'
 const n=roll.text.length
 roll.text.forEach(({x,y,ch,size},i)=>{
   const lines=roll.lines
   const a=clamp(i<lines?progress/.74*(lines+.25)-i:(progress-.74)/.26*(n-lines+.25)-(i-lines),0,1)
   if(!a)return
   c.font=size+'px zhi, KaiTi, '+FONT
   c.save()
   if(a<1){
     // 沿斜向湿墨边缘显字，让相邻字的收笔与起笔略微交叠。
     const edge=y+size*(a*1.5-.75)
     c.beginPath();c.moveTo(x-size,y-size);c.lineTo(x+size,y-size)
     for(let j=16;j>=-16;j--){
       c.lineTo(x+size*j/16,edge+size*(.024*Math.sin(j*3+i)-.22*j/16))
     }
     c.clip()
   }
   c.fillText(ch,x,y);c.restore()
 })
 if(pressure>0){
   c.translate(roll.x,roll.y+34);c.rotate(-.026)
   const size=68
   // 印泥接触纸面后从一侧逐渐压实，边缘留下断续的朱砂。
   c.globalAlpha=Math.sqrt(pressure)
   if(pressure<1){
     c.beginPath()
     for(let i=0;i<=48;i++){
       const x=(i/48-.5)*size
       c.lineTo(x,(pressure-.5)*96+x*.18+Math.sin(i*13)*2)
     }
     c.lineTo(40,-40);c.lineTo(-40,-40);c.clip()
   }
   c.drawImage(roll.seal,-size/2,-size/2,size,size)
 }
 c.restore()
}
let roll,raf,token=0,done=false,skip=false
// 正交渲染资产的印底中心在 (192,398)，半宽 144 像素。
const jade=new Image()
jade.src=jadeSource
function shadow(c,lift){
 const spread=1+lift*.45
 c.save()
 c.translate(4+lift*15,3+lift*9)
 c.scale(spread,spread*.84)
 const shade=c.createRadialGradient(0,0,0,0,0,58)
 shade.addColorStop(0,'rgba(59,37,20,'+(.38-.26*lift)+')')
 shade.addColorStop(.52,'rgba(69,44,24,'+(.26-.21*lift)+')')
 shade.addColorStop(1,'rgba(80,51,28,0)')
 c.fillStyle=shade;c.fillRect(-58,-58,116,116)
 c.restore()
}
function strike(c,roll,t){
 const age=t-4.55
 if(age<-.6||age>1.32)return
 const fall=clamp((age+.6)/.6,0,1)
 const lift=1-fall**2.35+ease((age-.18)/.65)
 const opacity=ease((age+.6)/.20)*(1-ease((age-.42)/.4))
 c.save();c.translate(roll.x,roll.y+34);c.rotate(-.026)
 c.save();c.globalAlpha=opacity
 shadow(c,lift)
 // 同一缩放量作用于两个轴，落印时只改变高度，不挤压印身。
 c.translate(6*lift,-117*lift)
 const unit=36/144*(1+.12*lift)
 c.scale(unit,unit)
 c.imageSmoothingQuality='high'
 c.drawImage(jade,-192,-398)
 c.restore()
 if(age>=0){
   const r=random(381)
   for(let i=0;i<265;i++){
     const angle=r()*2*Math.PI,dx=Math.cos(angle),dy=Math.sin(angle)
     const distance=34/Math.max(Math.abs(dx),Math.abs(dy))
     const speed=19+124*r()**2,peak=9+74*r()**2
     const u=(age-r()*.057)/(.41+r()*.65),size=.55+r()**2*2.55
     if(u<0||u>1.18)continue
     const v=Math.min(1,u),radius=distance+speed*(1-Math.exp(-2.8*u))
     const bounce=u<1?4*v*(1-v):.13*Math.sin((u-1)*17)
     const x=dx*radius,y=dy*radius*.76-peak*bounce
     // 背面的朱砂受印身遮挡，前沿保留少量飞沫。
     if(Math.abs(x-6*lift)<36 && y>-90-117*lift && y<26-117*lift && opacity>.65)continue
     c.globalAlpha=(1-ease((u-.61)/.57))*.88
     c.fillStyle=['#962c18','#b43921','#d3562d','#822311'][i%4]
     c.beginPath();c.ellipse(x,y,size,size*.68,angle,0,Math.PI*2);c.fill()
   }
 }
 c.restore()
}
function frame(t){
 const fit=film.width/width
 g.clearRect(0,0,film.width,film.height)
 g.save();g.scale(fit,film.height/height)
 g.drawImage(roll.art.canvas,0,0,width,height)
 const writing=clamp((t-.25)/3.7,0,1)
 inscription(g,roll,writing,ease((t-4.70)/.18))
 strike(g,roll,t)
 g.restore()
 const title=t<.25?'收笔':t<3?'题诗':t<4?'落款':t<5.64?'钤印':'成卷'
 if($('chapter').textContent!==title)$('chapter').textContent=title
}
function finish(){
 if(!roll||!D.open)return
 cancelAnimationFrame(raf);done=true
 frame(6.1);$('fast').hidden=true;$('finish').hidden=false
 $('chapter').textContent='一画既成，万象留于纸上'
 $('keep').focus({preventScroll:true})
}
function resize(){
 film.width=Math.min(3600,Math.round(innerWidth*1.9))
 film.height=Math.round(film.width*height/width)
 if(done&&roll)finish()
}
window.addEventListener('resize',()=>{if(D.open)resize()})
window.addEventListener('message',e=>{
 if(e.source===parent&&e.data==='leave-studio'&&D.open)stop()
})
function stop(){
 token++;cancelAnimationFrame(raf)
 roll=null;done=false
 if(D.open)D.close()
 dirty=true;refreshRoll()
}
D.addEventListener('cancel',e=>{e.preventDefault();stop()})
D.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();stop()}})
$('fast').onclick=()=>{skip=true;finish()}
$('revise').onclick=stop
$('goHome').onclick=()=>{stop();if(studioMode)$('more').click();else show('home')}
$('save').onclick=async()=>{
 if(D.open||!entries.length)return
 const id=++token
 skip=reduced.matches;done=false
 $('finish').hidden=true;$('fast').hidden=false;$('chapter').textContent='收笔'
 $('keep').disabled=false;$('keep').textContent='保存高清画卷'
 resize()
 try{
   const chars=[...new Set(entries.map(e=>e.ch))]
   const [images]=await Promise.all([Promise.all(chars.map(sealImage)),jade.decode(),fontsReady,document.fonts.load('40px zhi',matchPoem(entries))])
   if(id!==token)return
   roll=compose(images)
   frame(0)
   D.showModal()
   if(skip){finish();return}
   let begin
   function play(now){
     if(id!==token||!D.open)return
     begin??=now
     const t=(now-begin)/1000
     if(t>=6.1){finish();return}
     frame(t);raf=requestAnimationFrame(play)
   }
   raf=requestAnimationFrame(play)
 }catch(error){console.error(error);stop();showToast('成卷失败，请稍后再试')}
 finally{dirty=true}
}
$('keep').onclick=()=>{
 if(!done||!roll)return
 const id=token,btn=$('keep')
 btn.disabled=true;btn.textContent='正在保存…'
 const result=surface(width*scale,height*scale)
 result.drawImage(roll.art.canvas,0,0);result.scale(scale,scale);inscription(result,roll,1,1)
 result.canvas.toBlob(blob=>{
   if(id!==token)return
   btn.disabled=false
   if(!blob){btn.textContent='重新保存';return}
   const link=document.createElement('a')
   link.download='一笔之间·'+[...new Set(entries.map(e=>e.ch))].join('')+'·素绢手卷.png'
   link.href=URL.createObjectURL(blob);link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   btn.textContent='再次保存'
 },'image/png')
}
})()

