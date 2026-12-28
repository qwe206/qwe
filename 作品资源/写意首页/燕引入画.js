(() => {
  const front = document.querySelector('#swallow')
  const viewer = document.querySelector('#viewer')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const W=1672,H=941
  function surface(canvas,ratio){
    canvas.width=W*ratio
    canvas.height=H*ratio
    const c=canvas.getContext('2d')
    c.scale(ratio,ratio)
    return c
  }
  const fg=surface(front,1.5)
  const [rock,plum]=['湖石','梅枝'].map(name=>{
    const img=new Image()
    img.src='写意首页/'+name+'.png'
    return img
  })
  const {sin,cos,PI}=Math
  const clamp=v=>Math.min(1,Math.max(0,v))
  const ease=v=>clamp(v)**2*(3-2*clamp(v))
  const mix=(a,b,f)=>a+(b-a)*f
  const rand=(a,b)=>mix(a,b,Math.random())
  const scrolls=[...document.querySelectorAll('.scroll')]
  const birdSize=.94
  let t=0, lastTime=0, loaded=false
  let next=1.15, perch=9, flight=null, gaze=0, landing=0, previous=9
  let raf=0, petals=[], lastPetal=0
  function petal(c,x,y,size,rotation){
    c.save()
    c.translate(x,y)
    c.rotate(rotation)
    c.scale(size,size)
    c.beginPath()
    c.moveTo(-10,0)
    c.bezierCurveTo(-1,-8,4,0,10,-4)
    c.bezierCurveTo(9,5,0,8,-10,0)
    c.fillStyle='#e9977fd9'
    c.fill()
    c.strokeStyle='#bc655963'
    c.stroke()
    c.restore()
  }
  function scenery(r,offset,angle){
    fg.drawImage(rock,-offset,H-r*887,1774*r,887*r)
    fg.save()
    fg.translate(W,0)
    fg.rotate(angle)
    fg.drawImage(plum,-467,0,467,156)
    fg.restore()
  }
  function point(i){
    if(i===9)return {x:183,y:802,dir:1}
    if(i===10)return {x:1464,y:94,dir:-1}
    const box=scrolls[i].getBoundingClientRect(), view=front.getBoundingClientRect()
    const dir=i<4?1:-1
    return {x:(box.left+box.width*(dir===1?.66:.34)-view.left)*W/view.width,
      y:(box.top-view.top)*H/view.height+56,dir}
  }
  let opening=document.documentElement.classList.contains('unrolling') && !motion.matches && !location.hash
  let startAt, titled=false
  if(!opening){perch=3;next=6}
  let idle=planRest(next)
  function launch(target,loop=false,alarm=false){
    if(flight||motion.matches)return
    const a=point(perch),b=point(target)
    const d=Math.hypot(b.x-a.x,b.y-a.y)
    flight={a,target,loop,alarm,departure:idlePose(t-landing),time:t,duration:loop?4.2:alarm?.74+d/940:1.05+d/660}
    previous=perch
  }
  function startled(){
    if(flight||perch>8||!viewer.hidden||motion.matches)return
    const destinations=scrolls.map((_,i)=>i).filter(i=>
      Math.abs(i-perch)>=2 && i!==previous && !scrolls[i].matches(':hover'))
    launch(destinations[Math.floor(Math.random()*destinations.length)],false,true)
  }
  scrolls.forEach((button,i)=>button.addEventListener('pointerenter',event=>{
    if(i===perch && event.pointerType!=='touch')startled()
  }))
  // 每次落定只抽一次动作和间隔，绘制时按时间插值，避免逐帧随机造成抖动。
  function planRest(stay){
    const turns=[], steps=[], blinks=[]
    let at=rand(.16,1.95),from=0
    while(at<stay-.25){
      const to=rand(.25,.75)*(Math.random()<.5?-1:1)
      const duration=rand(.11,.29)
      turns.push({at,from,to,duration})
      from=to
      at+=duration+(Math.random()<.32?rand(.1,.35):rand(.65,2.7))
      if(at<stay-.35&&Math.random()<.62){
        const duration=rand(.17,.46)
        turns.push({at,from,to:0,duration})
        from=0
        at+=duration+rand(.35,2.6)
      }
    }
    // 换脚和跳跃共用一条时间线，独立于视线和眨眼。
    for(let at=rand(.55,7.8);at<stay-.95;at+=rand(2.5,7)){
      const hop=Math.random()<.23
      steps.push({at,hop,duration:hop?rand(.28,.43):rand(.42,.84),
        amount:hop?rand(7,15):rand(.55,1)*(Math.random()<.5?-1:1)})
    }
    for(let at=rand(.55,4.4);at<stay;at+=rand(1.7,5.5))
      blinks.push({at,duration:rand(.07,.13)})
    return {turns,steps,blinks}
  }
  function idlePose(age){
    let look=0,lift=0,hop=0
    for(const turn of idle.turns){
      if(age<turn.at)break
      look=mix(turn.from,turn.to,ease((age-turn.at)/turn.duration))
    }
    for(const step of idle.steps){
      const u=(age-step.at)/step.duration
      if(u<=0||u>=1)continue
      if(step.hop)hop=4*u*(1-u)*step.amount
      else lift=step.amount*ease(u/.32)*ease((1-u)/.46)
    }
    const blink=idle.blinks.some(b=>age>=b.at&&age<b.at+b.duration)
    return {look:gaze+look,lift,hop,blink}
  }
  function home(now){
    const age=t-landing
    const sway=motion.matches?0:.002*sin(2*t)+(perch===10&&age>0?.025*sin(13*age)*Math.exp(-age*2):0)
    scenery(.205,0,sway)
    if(opening){unfold(now,sway);return}
    if(!motion.matches && t-lastPetal>(perch===10?2.6:6.8)){
      lastPetal=t
      petals.push({born:t,x:rand(1260,1560)})
    }
    petals=petals.filter(p=>t-p.born<5)
    for(const p of petals){
      const dt=t-p.born
      fg.globalAlpha=1-ease((dt-2)/3)
      petal(fg,p.x+38*sin(dt*2)-23*dt,100+dt*55+dt*dt*12,.62,dt*3)
    }
    fg.globalAlpha=1
    if(!flight && scrolls[perch]?.matches(':hover'))startled()
    if(t>next&&!flight&&!motion.matches){
      const options=[9,10,0,1,2,3,4,5,6,7,8].filter(i=>i!==perch&&i!==previous&&!scrolls[i]?.matches(':hover'))
      launch(options[Math.floor(Math.random()*options.length)],Math.random()<.35)
    }
    let pose={...point(perch),size:birdSize,look:gaze}
    if(perch===10)pose.y-=225*sway
    if(flight){
      const {a,target,time,duration,loop,alarm}=flight
      const b=point(target),q=clamp((t-time)/duration)
      const path=f=>{
        const arc=sin(PI*f)
        const h=Math.max(0,Math.min(102,Math.min(a.y,b.y)-158))
        if(alarm)return {x:mix(a.x,b.x,ease(f)),y:mix(a.y,b.y,ease(f))-h*.82*Math.sin(PI*(1-(1-f)**2))}
        if(!loop)return {x:mix(a.x,b.x,ease(f)),y:mix(a.y,b.y,ease(f))-arc*h}
        // 中段绕椭圆盘旋一周，起落两端沿同一条切线进出。
        const sign=a.x<b.x?1:-1
        const cx=clamp((a.x+b.x)/2/W)*740+466
        const spin=2*PI*(f-.26)/.48
        if(f>=.26 && f<=.74)return {
          x:cx+sign*252*sin(spin),y:354-126*cos(spin)
        }
        const from=f<.26
        const end=from?a:b
        const v=clamp((from?f:1-f)/.26)
        return {x:mix(end.x,cx,ease(v))+(from?-1:1)*sign*858*v*v*(1-v),
          y:mix(end.y,228,ease(v))-sin(PI*v)*(1-v)*Math.min(83,Math.max(0,end.y-158))}
      }
      const pos=path(q)
      const vx=path(q+.005).x-path(q-.005).x
      const direction=Math.tanh(vx*1.4)
      const heading=mix(mix(a.dir,direction,ease(q*9)),b.dir,ease((q-.88)/.12))
      const spread=ease(q*9)*ease((1-q)*8)
      // 栖点靠边时先收腕再落爪，避免展开的主飞羽伸出画框。
      const clearance=Math.min(pos.y-25,H-pos.y+25,pos.x,W-pos.x)
      const reach=Math.max(.25,Math.min(1,clearance/(birdSize*173)))
      pose={...pos,dir:q<.5?a.dir:b.dir,spread,reach,heading:heading*1.21,beat:(alarm?26:21)*(t-time)+sin(13*q),bank:sin(PI*4*q)*.43,
        size:birdSize}
      if(q<1/9){
        const {look,lift,hop}=flight.departure
        pose.look=look*(1-spread)
        pose.lift=lift*(1-spread)
        pose.y-=hop*(1-spread)
        pose.x+=hop*.5*a.dir*(1-spread)
      }
      if(q===1){
        perch=target
        landing=t
        next=t+rand(4.6,9)
        idle=planRest(next-t)
        if(target===10)lastPetal=t-3
        flight=null
      }
    }else if(!motion.matches){
      Object.assign(pose,idlePose(age))
      pose.y-=pose.hop
      pose.x+=pose.hop*.5*pose.dir
    }
    paintSwallow(fg,pose,t)
  }
  function locationInView(e){
    const box=front.getBoundingClientRect()
    return {x:(e.clientX-box.left)*W/box.width,y:(e.clientY-box.top)*H/box.height}
  }
  window.addEventListener('pointermove',e=>{
    if(opening||!viewer.hidden||motion.matches)return
    const mouse=locationInView(e),p=point(perch)
    const distance=Math.hypot(p.x-mouse.x,p.y-mouse.y)
    gaze=distance<260?Math.max(-.28,Math.min(.36,(mouse.y-p.y+30)*.005)):0
  })
  window.addEventListener('click',e=>{
    if(opening||!viewer.hidden||motion.matches)return
    const m=locationInView(e)
    const p=point(perch)
    if(!flight&&Math.hypot(m.x-p.x,m.y-p.y+33)<34){
      e.stopPropagation()
      launch(perch,true)
      return
    }
    if((m.x>122 && m.x<233 && m.y>792) || (m.x<340 && m.y>860)) {
      e.stopPropagation()
      launch(9,perch===9)
    } else if(m.x>1210&&m.y<175) {
      e.stopPropagation()
      launch(10,perch===10)
    }
  },true)
  function tick(now){
    raf=0
    if(!viewer.hidden||document.hidden||!loaded)return
    if(lastTime && now-lastTime< (flight||opening?14:32)){
      raf=requestAnimationFrame(tick)
      return
    }
    t+=Math.min(.075,(now-lastTime)/1000)
    lastTime=now
    fg.clearRect(0,0,W,H)
    home(now)
    root.classList.remove("first-scene")
    if(!motion.matches)raf=requestAnimationFrame(tick)
  }
  function resume(){
    if(raf)cancelAnimationFrame(raf)
    lastTime=0
    raf=requestAnimationFrame(tick)
  }
  window.addEventListener('gallerychange',resume)
  document.addEventListener('visibilitychange',resume)
  motion.addEventListener('change',()=>{
    if(motion.matches){finishOpening();flight=null;perch=3;next=t+6}
    resume()
  })
  // 同一时间轴控制飞行、纸幅、木轴和题字。
  const root=document.documentElement
  const skip=document.createElement('button')
  skip.id='skipOpening'
  skip.textContent='跳过开场 ›'
  function finishOpening(event){
    if(event?.type==="pointerdown"&&event.target===skip)return
    if(!opening)return
    opening=false
    root.classList.remove('unrolling','first-scene')
    skip.remove()
    root.style.removeProperty('--book-fade');root.style.removeProperty('--actions')
    for(const s of scrolls)s.removeAttribute('data-rolling')
    perch=10;landing=t;next=t+6;idle=planRest(6);lastPetal=t-2.3
    document.querySelector('h1').classList.add('ready')
    window.dispatchEvent(new Event('inksettle'))
    delete window.titleInk
    window.removeEventListener('pointerdown',finishOpening,true)
    window.removeEventListener('keydown',skipKey,true)
  }
  function skipKey(e){
    if(e.key==='Escape'||e.key===' '||e.key==='Enter'){
      e.preventDefault();e.stopImmediatePropagation();finishOpening()
    }else if(e.key==='Tab')finishOpening()
  }
  if(opening){
    clearTimeout(window.openingGuard)
    document.body.append(skip)
    skip.onclick=finishOpening
    window.addEventListener('pointerdown',finishOpening,true)
    window.addEventListener('keydown',skipKey,true)
    window.addEventListener('gallerychange',finishOpening,{once:true})
    setTimeout(finishOpening,9000)
  }else {
    clearTimeout(window.openingGuard)
    root.classList.remove('unrolling','first-scene')
    document.querySelector('h1').classList.add('ready')
  }
  // Position, scale and velocity at the turns of the swallow's flight.
  const route=[
    [.45,1960,730,2.5,-970,-310],[1.18,1440,513,2,-515,-340],
    [1.94,1150,277,1.08,-466,-118],[3.62,166,220,.73,-386,-45],
    [4.04,92,149,.66,125,-188],[4.64,427,100,.74,710,46],
    [5.64,1190,157,.9,605,-8],[6.21,1498,129,.92,128,-148],
    [6.43,1490,91,.93,-130,-40],[6.78,1464,94,birdSize,0,0]
  ]
  function passage(s){
    if(s<route[0][0])return
    const i=route.findIndex(p=>p[0]>s),a=route[i-1],b=route[i]
    const dt=b[0]-a[0],u=(s-a[0])/dt
    const at=(k,v)=>mix(a[k],b[k],ease(v))+dt*v*(1-v)*(a[k+3]*(1-v)-b[k+3]*v)
    const x=at(1,u),y=at(2,u)
    const heading=Math.atan2(at(1,u+.001)-at(1,u-.001),at(2,u-.001)-at(2,u+.001))
    const size=mix(a[3],b[3],ease(u)),land=ease((s-6.35)/.43)
    paintSwallow(fg,{x,y,size,dir:s<4||s>6.31?-1:1,heading,
      spread:1-land,reach:Math.min(1,(y-21)/(size*160)),bank:.53*sin(s*4),
      beat:s*18+1.7*sin(s*5.4)},s)
  }
  function unfold(now,sway){
    startAt??=now
    const s=(now-startAt)/1000
    const settled=s>=route[route.length-1][0]
    if(settled){
      const branch=point(10)
      paintSwallow(fg,{...branch,y:branch.y-225*sway,size:birdSize},t)
    }
    if(s>=7||motion.matches){finishOpening();return}
    root.style.setProperty('--book-fade',ease(s/2.8))
    root.style.setProperty('--actions',ease((s-6.25)/.7))
    scrolls.forEach((el,i)=>{
      const u=(s-1.54-(8-i)*.237)/1.72
      const f=ease(u/.78)-.021*sin(PI*clamp((u-.78)/.22))
      const angle=sin(clamp(u)*PI*3.3)*1.15*(1-clamp(u))
      el.dataset.rolling=''
      el.style.setProperty('--cut',89.68*(1-f)+'%')
      el.style.setProperty('--edge',(9.88+85.8427*f)+'%')
      el.style.setProperty('--swing',angle+'deg')
      el.style.setProperty('--show',ease((s-.65-(8-i)*.055)/.7))
      el.style.setProperty('--curl',Math.min(1,5*f)*(1-ease((u-.72)/.28)))
      el.style.setProperty('--shine',.88+.15*cos(f*PI*21))
    })
    if(!titled&&s>=4.25){titled=true;revealTitle()}
    if(!settled)passage(s)
  }
  Promise.all([rock,plum,...swallowArt].map(img=>img.decode()))
    .then(()=>{loaded=true;resume()})
    .catch(error=>{finishOpening();console.warn(error)})
})()


