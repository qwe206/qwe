// 采样坐标为 543 × 181。两侧各留 200 单位供墨点飘入。
function gatherInk(samples) {
  const title = document.querySelector('h1')
  const image = title.querySelector('img')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!samples || motion.matches || location.hash) {
    title.classList.add('ready')
    return
  }
  const layer = document.createElement('canvas')
  layer.width = 1886
  layer.height = 362
  const ctx = layer.getContext('2d')
  if (!ctx) return
  ctx.scale(2,2)
  ctx.fillStyle = '#39342f'
  layer.setAttribute('aria-hidden','true')
  title.append(layer)
  const particles = []
  for (let i=0; i<samples.length; i+=3) {
    const x = samples[i]+.5, y = samples[i+1]+.5
    const phase = x/543
    const dx = (Math.random()-.5)*240 + (phase-.5)*124
    const sy = 90 + 34*Math.sin((x+dx)*.018) + (Math.random()-.5)*80
    particles.push({
      x:x+200, y, dx, dy:sy-y, phase,
      arc:Math.sin(x*.031+y*.042)*24 + Math.random()*14-7,
      delay:phase*.64 + Math.random()*.46,
      size:.85+Math.random()*.68,
      alpha:Math.min(1,samples[i+2]/162)
    })
  }
  const smooth = v => {
    const t = Math.max(0,Math.min(1,v))
    return t*t*(3-2*t)
  }
  let start,settled=false
  window.addEventListener("inksettle",()=>{settled=true},{once:true})
  function draw(now) {
    start ??= now
    const t = (now-start)/1000
    if (settled || t>=2.65 || motion.matches || !document.querySelector('#viewer').hidden) {
      image.style.maskImage = ''
      title.classList.add('ready')
      layer.remove()
      return
    }
    ctx.clearRect(0,0,943,181)
    // 从左向右，等墨点到位后才显出原画的飞白和淡金水光。
    const edge = (t-1.48)/.78
    image.style.maskImage = 'linear-gradient(to right, black '+((edge-.49)*100)+'%, transparent '+(edge*100)+'%)'
    for (const p of particles) {
      const u = (t-p.delay)/1.16
      if (u<=0) continue
      const drift = 1-smooth(u)
      const fade = 1-smooth((edge-p.phase)/.49)
      if (!fade) continue
      const bend = 4*drift*(1-drift)*p.arc
      const size = p.size*(1+.19*drift)
      ctx.globalAlpha = p.alpha*smooth(u*3.5)*(.39+.51*(1-drift))*fade
      ctx.fillRect(p.x+p.dx*drift+bend-size/2, p.y+p.dy*drift+bend*.68-size/2, size,size)
    }
    requestAnimationFrame(draw)
  }
  draw(performance.now())
  title.classList.add('ready')
}
function revealTitle() {
  gatherInk(window.titleInk)
  delete window.titleInk
}
