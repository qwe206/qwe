// 通栏排印，前景只遮挡纸面，不参与文字排版。
(() => {
  const poems = [
    '春江潮水連海平海上明月共潮生灩灩隨波千萬里何處春江無月明江流宛轉繞芳甸月照花林皆似霰空裏流霜不覺飛汀上白沙看不見江天一色無纖塵皎皎空中孤月輪江畔何人初見月江月何年初照人人生代代無窮已江月年年望相似不知江月待何人但見長江送流水白雲一片去悠悠青楓浦上不勝愁誰家今夜扁舟子何處相思明月樓可憐樓上月徘徊應照離人妝鏡臺玉戶簾中卷不去搗衣砧上拂還來此時相望不相聞願逐月華流照君鴻雁長飛光不度魚龍潛躍水成文昨夜閒潭夢落花可憐春半不還家江水流春去欲盡江潭落月復西斜斜月沉沉藏海霧碣石瀟湘無限路不知乘月幾人歸落月搖情滿江樹',
    '空山新雨後天氣晚來秋明月松間照清泉石上流竹喧歸浣女蓮動下漁舟隨意春芳歇王孫自可留',
    '楚塞三湘接荊門九派通江流天地外山色有無中郡邑浮前浦波瀾動遠空襄陽好風日留醉與山翁',
    '中歲頗好道晚家南山陲興來每獨往勝事空自知行到水窮處坐看雲起時偶然值林叟談笑無還期',
    '空山不見人但聞人語響返景入深林復照青苔上人閒桂花落夜靜春山空月出驚山鳥時鳴春澗中',
    '獨坐幽篁裏彈琴復長嘯深林人不知明月來相照木末芙蓉花山中發紅萼澗戶寂無人紛紛開且落',
    '移舟泊煙渚日暮客愁新野曠天低樹江清月近人千山鳥飛絕萬徑人蹤滅孤舟蓑笠翁獨釣寒江雪',
    '好雨知時節當春乃發生隨風潛入夜潤物細無聲野徑雲俱黑江船火獨明曉看紅濕處花重錦官城',
    '細草微風岸危檣獨夜舟星垂平野闊月湧大江流名豈文章著官應老病休飄飄何所似天地一沙鷗',
    '渡遠荊門外來從楚國遊山隨平野盡江入大荒流月下飛天鏡雲生結海樓仍憐故鄉水萬里送行舟'
  ].join('　')
  const paper = document.querySelector('#book')
  const stage = document.querySelector('main')
  function printPage() {
    const scale = Math.min(innerWidth/1672,innerHeight/941)
    const w = innerWidth/scale, h = innerHeight/scale
    const resolution = Math.min(2,4096/w,3000/h)
    paper.width = Math.round(w*resolution)
    paper.height = Math.round(h*resolution)
    const ctx = paper.getContext('2d')
    ctx.scale(resolution,resolution)
    // 固定每个字的笔势，窗口缩放时不重新随机排字。
    let seed = 2026
    function vary() {
      seed = (1664525*seed+1013904223) >>> 0
      return seed/4294967296-.5
    }
    const pitch = 175.625/4
    const center = w/2+1.5
    const top = (h-941)/2 + 116
    const count = Math.floor((w/2-15)/pitch)
    ctx.font = '23px song, "Songti SC", SimSun, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#41352b'
    ctx.strokeStyle = '#6c5843'
    let cursor = 0
    for(let col=count;col>=-count;col--){
      const x = center+pitch*col
      seed = (col+500)*15731
      ctx.beginPath()
      ctx.lineWidth = 1+vary()*.28
      ctx.globalAlpha = .46
      for(const edge of col===-count ? [1,-1] : [1]){
        ctx.moveTo(x+edge*pitch/2,top)
        for(let y=top+7;y<h+10;y+=7) ctx.lineTo(x+edge*pitch/2+vary()*.5,y)
      }
      ctx.stroke()
      for(let y=top+12+vary()*12;y<h+15;y+=24+vary()*3){
        const char = poems[cursor++ % poems.length]
        ctx.save()
        ctx.translate(x+vary()*2.5,y)
        ctx.rotate(vary()*.1)
        ctx.scale(.91+vary()*.14,1.04+vary()*.14)
        ctx.globalAlpha = .88+vary()*.22
        ctx.fillText(char,0,0)
        ctx.restore()
      }
    }
    // 同一张纸从上至下逐渐显墨，题字区域保留纸纹。
    const fade = ctx.createLinearGradient(0,top,0,h)
    for(const [pos,a] of [[0,0],[.08,.11],[.32,.24],[.75,.54],[1,.87]])
      fade.addColorStop(pos,'rgba(0,0,0,'+a+')')
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(0,0,w,h)
  }
  let next
  window.addEventListener('resize',()=>{
    cancelAnimationFrame(next)
    next = requestAnimationFrame(printPage)
  })
  printPage()
  document.fonts?.load('23px song',poems).then(printPage).catch(()=>{})
})()
