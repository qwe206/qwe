// 站姿和飞姿使用独立的羽毛纹理。坐标原点落在两爪之间。
const swallowArt = ['停燕','飞羽'].map(name=>{
  const img=new Image()
  img.src='写意首页/'+name+'.png'
  return img
})

const feet=[
  {x:954,y:519,mask:new Path2D('M934 528L967 511L1046 550V629H933Z')},
  {x:1060,y:503,mask:new Path2D('M1045 508L1073 493L1184 525V604H1045Z')}
]
function restBird(c,t,look,lift=0,blink=false) {
  c.save()
  c.scale(.098,.098)
  // 抬脚时绕另一只爪转动重心，支撑点始终贴住卷轴。
  const pivot=lift>0?66:-55
  c.translate(pivot,0)
  c.rotate(.006*Math.sin(t*3.4+.6*Math.sin(t*1.3))-.052*lift)
  c.translate(-pivot,0)
  c.translate(-1050,-570)
  const body=swallowArt[0]
  // 以颈背为轴点头，颈部保留重叠的羽毛。
  const neck=new Path2D('M1020 0 L1095 130 Q1230 142 1280 303 L1490 330 L1490 0Z')
  c.save()
  const torso=new Path2D()
  torso.rect(0,0,1536,1024)
  torso.addPath(neck)
  const foot=feet[lift>0?0:1]
  if(lift){
    torso.addPath(foot.mask)
    c.save()
    c.translate(foot.x,foot.y)
    c.rotate(-.78*Math.abs(lift))
    c.translate(-foot.x,-foot.y)
    c.clip(foot.mask)
    c.drawImage(body,0,0)
    c.restore()
  }
  c.clip(torso,'evenodd')
  c.drawImage(body,0,0)
  c.restore()
  c.save()
  c.translate(1198,174)
  c.rotate(Math.max(-.28,Math.min(.27,look*.34)))
  c.translate(-1198,-174)
  c.clip(new Path2D('M978 0 L1040 138 Q1220 163 1264 337 L1520 360 L1520 0Z'))
  c.drawImage(body,0,0)
  if(blink){
    c.fillStyle='#302823'
    c.beginPath()
    c.ellipse(1304,128,21,20,0,0,Math.PI*2)
    c.fill()
    c.strokeStyle='#a4907a'
    c.lineWidth=3
    c.beginPath()
    c.moveTo(1285,128)
    c.quadraticCurveTo(1303,139,1323,128)
    c.stroke()
  }
  c.restore()
  c.restore()
}

// 每段按肩、腕、翼尖的拍击相位积分位置，再沿相机视线投影。
// 羽片根部紧贴肩胛，腕部在回拍时向尾部折收。
function sweepWing(c,side,beat,bank,spread,pitch){
  const tex=swallowArt[1]
  let x=side*6,y=-3
  const n=24,step=1254/n
  for(let i=0;i<n;i++){
    const f=(i+.5)/n
    const phase=beat-f*.96
    const angle=side*bank+(.68+.28*f)*Math.sin(phase)
    const span=step*.114*(.4+.6*spread)
    const height=span*Math.sin(angle)
    const dx=side*span*Math.cos(angle)
    const sweep=span*(.09+.32*f*Math.max(0,-Math.cos(phase))+.8*(1-spread))
    const dy=sweep*Math.cos(pitch)-height*Math.sin(pitch)
    const chord=.112*(.88+.12*Math.cos(phase)) * Math.cos(pitch)
    c.save()
    c.translate(x,y)
    c.transform(0,-chord,-dx/step,-dy/step,0,0)
    c.drawImage(tex,620,1254-(i+1)*step,634,step,-431,-step,634,step+1.1)
    c.restore()
    x+=dx
    y+=dy
  }
}
function paintSwallow(c,pose,t){
  const {x,y,size,dir,spread=0,beat=0,bank=0,look=0,reach=1}=pose
  const side=dir<0?-1:1
  const blend=spread*spread*(3-2*spread)
  // 站姿的肩点在两爪上方 32，喙至尾尖的轴线与竖直方向夹角约 0.99。
  const axis=side*.99
  const heading=axis+((pose.heading??axis)-axis)*blend
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  c.translate(0,-32)
  if(spread>0){
    c.save()
    c.rotate(heading)
    c.globalAlpha*=Math.min(1,spread*3)
    const pitch=.64+.13*Math.cos(beat-.4)
    sweepWing(c,-1,beat,bank,spread*reach,pitch)
    sweepWing(c,1,beat,bank,spread*reach,pitch)
    c.restore()
  }
  if(blend<1){
    c.save()
    c.rotate(heading-axis)
    c.translate(0,32)
    c.scale(side,1)
    c.globalAlpha*=1-blend*blend
    restBird(c,t,look,pose.lift,pose.blink)
    c.restore()
  }
  if(blend>0){
    c.rotate(heading)
    c.globalAlpha*=blend
    // 飞姿素材的中线在 x=248，按可见轮廓匹配站姿的身长和肩宽。
    c.drawImage(swallowArt[1],0,0,450,1254,-41,-43,74.4,162)
  }
  c.restore()
}

