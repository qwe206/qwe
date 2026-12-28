const works = [
  ['山','纯粒子',5], ['川','纯粒子',0], ['木','纯粒子',5],
  ['林','鹿踏生林',3], ['舟','纯粒子',2], ['人','雁归粒子',1],
  ['月','纯粒子',-1], ['雨','倒悬一城',0], ['文','方寸山河',5]
]
const wall = document.querySelector('section')
const enter = document.querySelector('#enter')
const last = document.querySelector('#last')
const viewer = document.querySelector('#viewer')
const back = document.querySelector('#back')
const artActions = document.querySelector('#artActions')
let current
function select(index) {
  current = index
  const char = works[index][0]
  Array.from(wall.children).forEach((button,i) => button.setAttribute('aria-pressed', i === index))
  enter.setAttribute('aria-label','入画观'+char)
  last.src = '写意首页/'+char+'字.png'
}
works.forEach(([char,,offset],i) => {
  const button = document.createElement('button')
  button.className = 'scroll'
  button.setAttribute('aria-label',char)
  button.style.setProperty('--x', (55+offset)/174*100+'%')
  button.innerHTML = `<span class="sheet">
    <img src="写意首页/${char}.png" alt="">
    <img class="red" src="写意首页/${char}朱.png" alt="">
  </span><img class="rod" src="写意首页/${char}轴.png" alt="">`
  button.onclick = () => {
    if (viewer.hidden) i === current ? enter.click() : select(i)
  }
  button.onkeydown = e => {
    if(!['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    select((i + (e.key === 'ArrowRight' ? 1 : -1) + works.length) % works.length)
    wall.children[current].focus()
  }
  wall.append(button)
})
select(4)

// 让原作独立运行，退出时移除整个播放页并释放渲染资源。
function showPage() {
  const [hash, section] = location.hash.split('/')
  const index = works.findIndex(([char]) => hash === '#'+encodeURIComponent(char))
  const studio = location.hash === '#studio'
  viewer.querySelector('iframe.art')?.remove()
  viewer.classList.remove('reading')
  viewer.hidden = index < 0 && !studio
  back.hidden = artActions.hidden = studio
  if (desk) {
    if(!studio && !desk.hidden) desk.contentWindow.postMessage('leave-studio','*')
    desk.hidden = !studio
  }
  window.dispatchEvent(new Event('gallerychange'))
  document.querySelector('main').inert = !viewer.hidden && !dragging
  if (studio) {
    document.title = '一笔之间 · 我的画卷'
    if (!desk) {
      desk = document.createElement('iframe')
      desk.title = '我的画卷'
      desk.style.visibility = 'hidden'
      desk.src = '网页原型/index.html?studio'
      viewer.append(desk)
    }
    deliver()
    return
  }
  pending = null
  if(index < 0) {
    document.title = '一笔之间'
    return
  }
  select(index)
  if (section === 'reading') return showReading()
  const [char,version] = works[index]
  const frame = document.createElement('iframe')
  frame.className = 'art'
  frame.title = document.title = '一笔之间 · '+char
  frame.allowFullscreen = true
  frame.src = '一笔之间·'+char+'·'+version+'.html?reading'
  frame.onload = () => {
    frame.focus()
    // 本地文件可能隔离来源，此时仍可点右上角返回或用浏览器后退。
    frame.contentDocument?.addEventListener('keydown',handleEscape)
  }
  viewer.append(frame)
}
function handleEscape(e) {
  if(e.key === 'Escape' && !viewer.hidden && !document.fullscreenElement) back.click()
}
enter.onclick = () => {
  history.pushState({fromWall:true},'', '#'+works[current][0])
  showPage()
}
back.onclick = () => {
  if(history.state?.fromWall) history.back()
  else {
    history.replaceState(null,'',location.pathname+location.search)
    showPage()
  }
}
window.addEventListener('keydown',handleEscape)
window.addEventListener('popstate',showPage)
const collect = document.querySelector('#collect')
let desk, ready = false, pending, dragging
function deliver() {
  if (!ready || desk.hidden || !pending) return
  desk.contentWindow.postMessage(pending, '*')
  pending = null
}
function openStudio(ch, point) {
  pending = {type:'paint', ch, point}
  const method = viewer.hidden ? 'pushState' : 'replaceState'
  history[method]({fromWall:true}, '', '#studio')
  showPage()
}
function showReading() {
  if (viewer.classList.contains('reading')) return
  const char = works[current][0]
  history.replaceState(history.state,'','#'+char+'/reading')
  viewer.classList.add('reading')
  back.hidden = artActions.hidden = true
  const reading = document.createElement('iframe')
  reading.className = 'art'
  reading.title = document.title = '一笔之间 · '+char+' · 字形与释义'
  reading.src = '网页原型/index.html?reading='+char
  reading.onload = () => reading.focus()
  viewer.querySelector('iframe.art')?.remove()
  viewer.append(reading)
}
document.querySelector('#explain').onclick = showReading
window.addEventListener('message', event => {
  const art = viewer.querySelector('iframe.art')
  if (art && event.source===art.contentWindow) {
    const char = works[current][0]
    if (event.data==='art-finished') showReading()
    else if(event.data==='read-home') back.click()
    else if(event.data==='read-paint') openStudio(char)
    else if(event.data==='read-replay') {
      history.replaceState(history.state,'','#'+char)
      showPage()
    }
    return
  }
  if (!desk || event.source !== desk.contentWindow) return
  if (event.data === 'studio-ready') {
    ready = true
    desk.style.visibility = 'visible'
    deliver()
  }
  if (event.data === 'studio-home' && !desk.hidden) back.click()
})
document.querySelector('#compose').onclick = () => openStudio()
collect.onclick = () => openStudio(works[current][0])

// Keep pointer capture on the original scroll until the drop, even across local file origins.
const ghost = document.createElement('img')
ghost.id = 'brush'
ghost.alt = ''
document.body.append(ghost)
wall.addEventListener('pointerdown', e => {
  const button = e.target.closest('.scroll')
  if (!button || !e.isPrimary || e.button !== 0 || dragging) return
  button.setPointerCapture(e.pointerId)
  dragging = {id:e.pointerId, x:e.clientX, y:e.clientY, button}
})
wall.addEventListener('pointermove', e => {
  const d = dragging
  if (!d || d.id !== e.pointerId) return
  if (!d.ch) {
    if (Math.hypot(e.clientX-d.x,e.clientY-d.y) < 10) return
    select([...wall.children].indexOf(d.button))
    d.ch = works[current][0]
    ghost.src = '写意首页/'+d.ch+'朱.png'
    document.body.classList.add('carrying')
    openStudio()
  }
  ghost.style.left = e.clientX+'px'
  ghost.style.top = e.clientY+'px'
})
function finishDrag(e) {
  if (!dragging || e.pointerId !== dragging.id) return
  const {ch} = dragging
  dragging = null
  if (!ch) return
  document.body.classList.remove('carrying')
  document.querySelector('main').inert = !viewer.hidden
  if (e.type === 'pointerup' && location.hash === '#studio') {
    pending = {type:'paint', ch, point:[e.clientX/innerWidth,e.clientY/innerHeight]}
    deliver()
  }
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) wall.addEventListener(type,finishDrag)
showPage()
