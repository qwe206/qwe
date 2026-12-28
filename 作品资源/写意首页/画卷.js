(() => {
  const find = selector => document.querySelector(selector)
  const header = find('header'), rail = find('.material-rail'), desk = find('.canvas-desk')
  const panel = find('.inspector'), home = $('more')
  const icons = {
    more:'M19 12H4m7-7-7 7 7 7',
    undo:'M9 5 3 10l6 5M4 10h10a6 6 0 0 1 6 6v3',
    redo:'M15 5l6 5-6 5m5-5H10a6 6 0 0 0-6 6v3',
    clearScroll:'m4 14 10-11 7 6-10 11H8l-4-4ZM9 9l7 6m-6 5h11',
    save:'M5 4h14v16H5zM3 2v20M21 2v20M9 9h6m-6 4h4',
    observe:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    revealGlyphs:'M3 3h18v18H3zM3 12h18M12 3v18'
  }
  function label(id,text) {
    $(id).innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>'+text
  }
  label('more','首页')
  label('observe','观画')
  label('save','落款成卷')
  label('revealGlyphs','显字')
  for (const id of ['undo','redo','clearScroll']) label(id,$(id).textContent)
  home.onclick = $('back').onclick = () => parent.postMessage('studio-home','*')
  $('info').querySelector('p').textContent = '点字添景，拖字定位。选中景物后，可调节墨色和远近，拖动四角缩放。点击「落款成卷」题诗落印，预览后可保存高清画卷。'
  $('paletteSwitch').remove()
  header.prepend(home)
  header.append($('observe'),$('save'))
  find('header strong').insertAdjacentHTML('beforeend','<small>入画</small>')
  rail.querySelector('h2').textContent = '取字'
  rail.querySelector('p').textContent = '点字添景，拖字入画'
  const keys = [...$('keyboard').children]
  const crops = [39,59,47,57,72,63,43,59,63]
  Array.from('山川木林舟人月雨文').forEach((ch,i)=>{
    const key = keys.find(k=>k.textContent===ch)
    key.setAttribute('aria-label',ch)
    key.style.setProperty('--scene','url("../写意首页/'+ch+'.png")')
    key.style.setProperty('--crop',crops[i]+'%')
    key.innerHTML='<img alt="" draggable="false" src="../写意首页/'+ch+'朱.png">'
    $('keyboard').append(key)
  })
  const examples = find('.theme-presets')
  examples.querySelector('span').textContent = '范画'
  rail.append(examples)
  find('.canvas-footer').append($('poemPreview'))
  find('.canvas-caption').replaceChildren($('undo'),$('redo'),$('clearScroll'),$('revealGlyphs'))
  const paper = document.createElement('div')
  paper.className='paper'
  painting.before(paper)
  paper.append(painting)
  paper.insertAdjacentHTML('beforeend','<div class="invitation"><span>拖一字入画</span><small>从左侧选字，落笔成景</small></div>')
  desk.append(panel)
  panel.setAttribute('aria-label','调墨与布景')
  const layers=find('.layer-controls')
  layers.append($('remove'))
  $('remove').lastChild.textContent='删除'
  const footer = find('.canvas-footer')
  footer.prepend($('selectionTitle'))
  footer.append(layers)
  $('revealGlyphs').before($('count'))
  for (const [id,caption] of [['layerBack','后移'],['layerFront','前移']]) {
    $(id).title = $(id).textContent
    $(id).lastChild.textContent = caption
  }
  const sliders = document.createElement('div')
  sliders.className = 'brush-controls'
  sliders.append(...panel.querySelectorAll('label'))
  panel.append(sliders)
  Array.from($('inkTones').children).forEach(button=>{
    button.style.setProperty('--tone',button.dataset.ink/100)
  })
  const observe = $('observe').onclick
  function preview(on) {
    if (on) observe()
    document.body.classList.toggle('preview',on)
    label('observe',on?'继续作画':'观画')
  }

  $('observe').onclick = () => preview(!document.body.classList.contains('preview'))
  window.addEventListener('keydown',e=>{
    if (e.key !== 'Escape' || $('info').open || $('mounting')?.open) return
    if (document.body.classList.contains('preview')) preview(false)
    else home.click()
  })
  window.addEventListener('message',e=>{
    if(e.source!==parent || e.data?.type!=='paint')return
    preview(false)
    if(e.data.point) $('scrollPage').scrollTop = 0
    const {ch,point:drop}=e.data
    if(!letters.includes(ch))return
    let pos
    if(drop){
      const p=point({clientX:drop[0]*innerWidth,clientY:drop[1]*innerHeight})
      if(p.x>=0 && p.x<=W && p.y>=0 && p.y<=H)pos=p
      else return
    }
    append(ch,pos)
  })
  show('scrollPage')
  requestAnimationFrame(tick)
  parent.postMessage('studio-ready','*')
})()





