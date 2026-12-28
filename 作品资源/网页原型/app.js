const $=id=>document.getElementById(id);
const studioMode=new URLSearchParams(location.search).has('studio');
const readingChar=new URLSearchParams(location.search).get('reading');
const names={山:'山峦',川:'河岸',木:'古树',林:'疏林',人:'行旅',舟:'轻舟',月:'明月',雨:'烟雨',文:'书卷'};
const letters=Object.keys(names), lengthOf=ch=>({山:8,人:6,川:6,文:6}[ch]||5);
const readingMode=letters.includes(readingChar);
// Canvas 文字与页面共用字体，字形采样保留原稿。
const FONT=getComputedStyle(document.documentElement).getPropertyValue('--body').trim() || 'song,serif';
const fontsReady=document.fonts?document.fonts.load('40px '+FONT,'山川木林人舟月雨文研墨中').catch(()=>{}):Promise.resolve();
let entries=[];
const storeKey='yibizhijian.scroll.v2';
const defaults={山:[.64,.42,.72],川:[.53,.68,.67],木:[.26,.58,.48],林:[.36,.56,.54],人:[.39,.72,.23],舟:[.7,.76,.23],月:[.78,.24,.26],雨:[.44,.30,.45],文:[.22,.78,.28]};
function item(ch){const [x,y,size]=defaults[ch];return {ch,x,y,size,angle:0,wide:100,tall:100,grain:100,ink:100}}
try{
 const saved=JSON.parse(localStorage.getItem(storeKey));
 if(Array.isArray(saved))entries=saved.filter(e=>e&&letters.includes(e.ch)&&[e.x,e.y,e.size].every(Number.isFinite)).map(e=>({...item(e.ch),...e}));
 else entries=(JSON.parse(localStorage.getItem('yibizhijian.scroll.v1'))||[]).filter(ch=>letters.includes(ch)).map(item);
}catch{}
const undoStack=[],redoStack=[];
let savedState=JSON.stringify(entries),lastGroup='',lastEdit=0;
function historyButtons(){
 $('undo').disabled=!undoStack.length;$('redo').disabled=!redoStack.length
}
function persist(group=''){
 const next=JSON.stringify(entries);
 if(next!==savedState){
   const now=performance.now();
   if(!group||group!==lastGroup||now-lastEdit>500){
     undoStack.push(savedState);if(undoStack.length>60)undoStack.shift()
   }
   redoStack.length=0;lastGroup=group;lastEdit=now;savedState=next;
   try{localStorage.setItem(storeKey,next)}catch{}
 }
 historyButtons()
}
function restoreHistory(from,to){
 if(drag||!from.length)return;
 to.push(savedState);savedState=from.pop();entries=JSON.parse(savedState);
 active=entries.length-1;animation=null;lastGroup='';
 try{localStorage.setItem(storeKey,savedState)}catch{}
 refreshRoll();historyButtons()
}
$('undo').onclick=()=>restoreHistory(undoStack,redoStack);
$('redo').onclick=()=>restoreHistory(redoStack,undoStack);
document.addEventListener('keydown',event=>{
 if(document.querySelector("#mounting[open]")||page!=='scrollPage'||!(event.ctrlKey||event.metaKey))return;
 if(/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
 if(event.key.toLowerCase()==='z'){event.preventDefault();event.shiftKey?$('redo').click():$('undo').click()}
 if(event.key.toLowerCase()==='y'){event.preventDefault();$('redo').click()}
});

let page='home',selected='山',elapsed=0,playing=false;
function updateViewButton(bump=false){
 const count=$('viewCount');
 count.textContent=entries.length||'';
 const scrollLabel=entries.length?'查看画卷（'+entries.length+' 件景物）':'查看画卷';
 $('view').setAttribute('aria-label',scrollLabel);$('view').title=scrollLabel;
 if(bump){count.classList.remove('bump');void count.offsetWidth;count.classList.add('bump')}
}
function show(next){
 page=next;
 for(const id of ['home','detail','scrollPage']) $(id).hidden=id!==next;
 $('back').hidden=next==='home';$('view').hidden=next==='scrollPage';$('replayPrologue').hidden=next!=='home';
 updateViewButton();hideToast();
 const backLabel=next==='scrollPage'&&!studioMode?'返回字书':'返回首页';
 $('back').setAttribute('aria-label',backLabel);$('back').title=backLabel;
 if(next==='scrollPage') refreshRoll();
}

// Each character's ink frames live in ink/<codepoint>.js and are loaded only when needed.
const inkLoads=new Map();
function loadInk(ch){
 if(!inkLoads.has(ch))inkLoads.set(ch,new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src='ink/'+ch.codePointAt(0).toString(16)+'.js';
   script.onload=resolve;
   script.onerror=()=>{inkLoads.delete(ch);script.remove();reject(new Error('无法加载字形：'+ch))};
   document.head.append(script)
 }));
 return inkLoads.get(ch)
}
const assets=new Map();
function frame(ch,n){
 const key=ch+n;
 if(!assets.has(key)){const im=new Image();im.src=inkSource[key+'.png'];assets.set(key,im)}
 return assets.get(key);
}
const book={
 山:['shān','09','地面高起而多石的部分。','峰峦高低相接，字形取群峰并立的轮廓。','沿着中间的高笔和两侧的短笔，看出三峰。','竖笔渐斜，笔端连出起伏的山脊。','墨粒沿山坡分出浓淡，远峰隐入纸色。'],
 川:['chuān','11','河流，流动的水道。','《说文》从水流贯通来解释川。几道纵线顺着同一方向延伸。','顺着三道纵笔，从上向下读。','直线舒展开来，勾出河道的转折。','两岸有了浓淡，中间的留白成了水面。'],
 木:['mù','06','树木。','《说文》写树木破土而生，并指出下部像树根。','从中间的树干往下，看分岔的根。','横笔舒展成枝，树干向一侧倾斜。','枝头聚起细墨，一株古树立在纸上。'],
 林:['lín','06','平地上聚生的树木。','两个木并列，以树木相聚表示树林。','分别看左右两个木，各有一条主干。','两株树拉开距离，枝干各自展开。','前树墨重，后树墨淡，树林有了纵深。'],
 人:['rén','08','人。','《说文》从人的手臂与小腿来解释字形。','先看两笔相接处，再沿笔势向下看。','两笔的斜势化作人物的衣袖和衣摆。','墨粒收住轮廓，纸上出现一位行旅之人。'],
 舟:['zhōu','08','船。','《说文》以船释舟，并将舟归为象形。','留意围合的字身，想象一只狭长的船。','字身转向横卧，外缘舒展成船舷。','舱篷和船身聚拢，一叶轻舟浮在纸上。'],
 月:['yuè','07','月亮。','《说文》将月归为象形，弯曲的外缘使人联想到月轮。','沿字身外侧的弧线，看月轮的轮廓。','弧线向两侧推开，围出一轮圆月。','淡墨落在月轮之外，纸上的留白成了月光。'],
 雨:['yǔ','11','从云中落下的水。','《说文》把字中的点看作水滴，写水从云下落。','先看上部的覆盖，再看下面的几点。','横笔散作云团，点画垂落成雨丝。','云脚渐淡，细雨落进一片烟色里。'],
 文:['wén','09','交错的纹理、花纹。','《说文》从线条交错成纹来解释文。','沿两道斜笔，找到线条交错的位置。','画中借书写之意，把笔画向两侧展开。','卷轴铺平，墨迹落在纸心，成为一幅书卷。']
};
const deconstruct={
 山:[
  {label:'中峰',test:(x,y)=>x>=335&&x<=465&&y<=470,note:'中峰 · 中竖耸峙为脊，化作主峰拔地而起。'},
  {label:'左峦',test:(x)=>x<335,note:'左峦 · 左侧短竖折落，转成近坡与山麓。'},
  {label:'右岫',test:(x)=>x>465,note:'右岫 · 右侧连笔呼应，隐入远峰山霭。'}
 ],
 川:[
  {label:'左流',test:(x)=>x<334,note:'左流 · 首道纵笔曲折而下，成西岸水势。'},
  {label:'中流',test:(x)=>x>=334&&x<=466,note:'中流 · 中道穿行留白，化作主河道。'},
  {label:'右流',test:(x)=>x>466,note:'右流 · 末笔收束东岸，与远水相接。'}
 ],
 木:[
  {label:'枝叶',test:(x,y)=>y<280,note:'枝叶 · 上部横曲舒展，散作苍枝繁叶。'},
  {label:'主干',test:(x,y)=>y>=280&&y<=410,note:'主干 · 中央直笔挺立，撑起古树骨力。'},
  {label:'盘根',test:(x,y)=>y>410,note:'盘根 · 下部两笔分岔，扎入坡石土脉。'}
 ],
 林:[
  {label:'前木',test:(x)=>x<390,note:'前木 · 左「木」取浓墨实写，立于近处。'},
  {label:'后木',test:(x)=>x>=390,note:'后木 · 右「木」退为淡墨虚写，拉开纵深。'}
 ],
 人:[
  {label:'俯首',test:(x,y)=>y<295,note:'俯首 · 顶笔微倾，定出行旅之人神态。'},
  {label:'衣袂',test:(x,y)=>y>=295,note:'衣袂 · 两笔斜势垂落，化作行囊与衣摆。'}
 ],
 舟:[
  {label:'船舷',test:(x,y)=>Math.abs(x-400)>78||y<200||y>470,note:'船舷 · 围合外框横卧水面，勾出轻舟首尾。'},
  {label:'篷舱',test:(x,y)=>Math.abs(x-400)<=78&&y>=200&&y<=470,note:'篷舱 · 字心横笔聚拢，化作船篷与舱身。'}
 ],
 月:[
  {label:'月弦',test:(x,y)=>x<355||y<200||y>460,note:'月弦 · 弯曲外廓推开，圈出一轮明月轮廓。'},
  {label:'月魄',test:(x,y)=>x>=355&&y>=200&&y<=460,note:'月魄 · 内里短画化作淡墨云气，衬出月光。'}
 ],
 雨:[
  {label:'覆云',test:(x,y)=>y<290||Math.abs(x-400)>105,note:'覆云 · 上横与曲垂化作低垂云幕，笼住天际。'},
  {label:'垂雨',test:(x,y)=>y>=290&&Math.abs(x-400)<=105,note:'垂雨 · 字中四点散落，化作斜飞烟雨。'}
 ],
 文:[
  {label:'交错',test:(x,y)=>Math.hypot(x-400,y-300)<125,note:'交错 · 中心线条相交之处，凝为书卷墨迹。'},
  {label:'展卷',test:(x,y)=>Math.hypot(x-400,y-300)>=125,note:'展卷 · 两侧斜势铺展，化作平铺的画轴卷首。'}
 ]
};
const duration=8000,openingHold=850,finalHold=900;
const stops=[0,2800,5200,duration-finalHold],passages=[...document.querySelectorAll('.passages button')];
let displayedPassage='',activePart=-1,showBone=true;
const lineageSpans=[...document.querySelectorAll('#lineage span')];
passages.forEach((button,i)=>button.onclick=()=>{elapsed=stops[i];playing=false;update()});
function renderParts(){
 const box=$('parts');box.innerHTML='';
 const all=document.createElement('button');
 all.textContent='全字';all.setAttribute('aria-pressed',activePart<0);
 all.onclick=()=>{activePart=-1;renderParts();readPassage(true);drawDetail()};
 box.append(all);
 (deconstruct[selected]||[]).forEach((part,i)=>{
  const btn=document.createElement('button');
  btn.textContent=part.label;btn.setAttribute('aria-pressed',activePart===i);
  btn.onclick=()=>{activePart=activePart===i?-1:i;renderParts();readPassage(true);drawDetail()};
  box.append(btn)
 })
}
$('boneToggle').onclick=()=>{
 showBone=!showBone;$('boneToggle').setAttribute('aria-pressed',showBone);drawDetail()
};
function readPassage(force=false){
 const i=elapsed<850?0:elapsed<3100?1:elapsed<duration-finalHold?2:3,key=selected+i+':'+activePart;
 if(!force&&displayedPassage===key)return;
 displayedPassage=key;
 if(activePart>=0&&deconstruct[selected]?.[activePart]){
  $('gloss').textContent=deconstruct[selected][activePart].note
 }else{
  const notes=selected==='山'?['识字 · 先看完整篆形，留意中部与两侧的高低。','析形 · 笔画逐步舒展，保留高低相接的结构。','取象 · 笔势转为山势，连出起伏的山峰与山脊。','成景 · 皴理渐生，墨粒浓淡汇成一幅山景。']:['识字 · '+book[selected][4],'析形 · 笔画舒展，逐步显出景物的主要结构。','取象 · '+book[selected][5],'成景 · '+book[selected][6]];
  $('gloss').textContent=notes[i];
 }
 $('interpretation').textContent='由字形展开为景物，为本作品的艺术转译，不代表历史字形演变。';
 passages.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 lineageSpans.forEach((s,j)=>s.classList.toggle('active',i===j))
}
function select(ch){
 selected=ch;elapsed=0;playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;displayedPassage='';activePart=-1;
 const [reading,volume,meaning,structure]=book[ch];
 $('letter').textContent=ch;$('reading').textContent=reading;$('meaning').textContent=meaning;$('structure').textContent=structure;
 $('citation').textContent='《说文解字》· '+ch+'部 ↗';$('citation').href='https://zh.wikisource.org/wiki/說文解字/'+volume+'#'+ch+'部';
 renderParts();
 prepareSequence(ch).catch(()=>{});
 for(const b of $('choices').children)b.setAttribute('aria-pressed',b.textContent===ch);
 show('detail');update();
}
function update(){
 readPassage();drawDetail();
 $('seek').value=elapsed;$('time').textContent=(elapsed/1000).toFixed(1)+' / '+duration/1000+' s';
 const playLabel=playing?'暂停':'播放';
 const playButton=$('play');
 playButton.dataset.playing=playing;
 playButton.setAttribute('aria-label',playLabel);playButton.title=playLabel;
}
$('seek').oninput=e=>{elapsed=Number(e.target.value);playing=false;update()};
$('play').onclick=()=>{if(elapsed>=duration)elapsed=0;playing=!playing;update()};
$('replay').onclick=()=>{elapsed=0;playing=true;update()};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
$('look').onclick=()=>select(selected);
$('back').onclick=()=>page==='detail'?show('home'):select(selected);
$('more').onclick=()=>select(selected);
$('view').onclick=()=>show('scrollPage');
$('about').onclick=()=>$('info').showModal();
$('toastGo').onclick=()=>show('scrollPage');

const painting=$('painting'),ctx=painting.getContext('2d'),W=painting.width,H=painting.height;
let active=entries.length-1,animation=null,drag=null,dirty=true;
const shapes=new Map(),paper=new Image();paper.src=inkSource['paper.jpg'];
paper.onload=()=>dirty=true;
function random(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
function shape(ch){
 if(shapes.has(ch))return shapes.get(ch);
 const data={ready:false};shapes.set(ch,data);
 Promise.all([loadInk(ch),fontsReady]).then(()=>{const im=frame(ch,lengthOf(ch)-1);return im.decode().then(()=>im)}).then(im=>{
 const tile=document.createElement('canvas');tile.width=480;tile.height=Math.round(tile.width*im.height/im.width);
 const g=tile.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,tile.width,tile.height);
 const mask=g.getImageData(0,0,tile.width,tile.height).data;
 const glyph=document.createElement('canvas');glyph.width=glyph.height=160;
 const pen=glyph.getContext('2d');pen.font='bold 134px YibiKai,KaiTi,STKaiti,FangSong,serif';pen.textAlign='center';pen.textBaseline='middle';pen.fillText(ch,80,85);
 const src=pen.getImageData(0,0,160,160).data,rawStarts=[];
 for(let i=0;i<160*160;i+=2)if(src[i*4+3]>100)rawStarts.push({x:(i%160/160-.5)*320+tile.width/2,y:(Math.floor(i/160)/160-.5)*320+tile.height/2});
 const starts=orderInk(rawStarts);
 const rng=random(ch.charCodeAt(0)),dots=[];
 g.clearRect(0,0,tile.width,tile.height);
 for(let y=0;y<tile.height;y+=2)for(let x=0;x<tile.width;x+=2){
 const a=mask[(y*tile.width+x)*4+3]/255;if(a<.025||rng()>.18+.82*Math.sqrt(a))continue;
 const xx=x+rng()*1.5,yy=y+rng()*1.5,r=.68+rng()*.63,opacity=Math.min(.96,a*1.6+.10);
 dots.push({x:xx,y:yy,r,opacity});
 g.fillStyle='rgba(43,49,43,'+opacity+')';g.beginPath();g.arc(xx,yy,r,0,Math.PI*2);g.fill()}
 Object.assign(data,{tile,dots,starts,mask,ready:true});dirty=true;
 if(page==='scrollPage')refreshRoll();
 }).catch(error=>{shapes.delete(ch);console.error(error)});
 return data
}
// Sample each authored stage once. Between stages the same ink motes travel to new positions.
const sequences=new Map(),pendingSequences=new Map(),sequenceProgress=new Map();
const detailCanvas=$('frames'),detailPen=detailCanvas.getContext('2d');
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const MOTES=22000;

// Match nearby ink regions while softly interleaving their boundaries.
function orderInk(points,depth=0){
 if(points.length<48)return points;
 const angle=depth%2?1.77:.20;
 const cx=Math.cos(angle),cy=Math.sin(angle);
 const width=18/Math.sqrt(depth+1);
 const projection=p=>p.x*cx+p.y*cy+width*Math.sin(p.x*.047+p.y*.031);
 points.sort((a,b)=>projection(a)-projection(b));
 const middle=points.length>>1;
 return orderInk(points.slice(0,middle),depth+1).concat(orderInk(points.slice(middle),depth+1))
}
// Returns a packed Float32Array [x,y,alpha, x,y,alpha, ...] to keep memory small.
function sampleStage(im,stageSeed=0){
 const sample=document.createElement('canvas');sample.width=800;sample.height=640;
 const g=sample.getContext('2d',{willReadFrequently:true});
 const fit=Math.min(760/im.width,600/im.height),iw=im.width*fit,ih=im.height*fit;
 g.drawImage(im,(800-iw)/2,(640-ih)/2,iw,ih);
 const pixels=g.getImageData(0,0,800,640).data,candidates=[];
 let weight=0;
 for(let y=0;y<640;y+=2)for(let x=0;x<800;x+=2){
   const offset=(y*800+x)*4;
   const luminance=(pixels[offset]*.2126+pixels[offset+1]*.7152+pixels[offset+2]*.0722)/255;
   const alpha=pixels[offset+3]/255*(1-luminance);
   if(alpha<.015)continue;
   weight+=Math.pow(alpha,.8);candidates.push({x,y,a:alpha,end:weight})
 }
 const points=[],rng=random(129+stageSeed*7919),stride=weight/MOTES;
 let cursor=0;
 for(let j=0;j<MOTES;j++){
   const target=(j+.5)*stride;
   while(cursor<candidates.length-1&&candidates[cursor].end<target)cursor++;
   const source=candidates[cursor];
   points.push({x:source.x+rng()*2,y:source.y+rng()*2,a:Math.min(.96,.025+Math.pow(source.a,.85)*.94)})
 }
 const ordered=orderInk(points);
 // Exchange neighbors across recursive boundaries so they cannot move as solid tiles.
 for(let j=0;j<ordered.length;j++){
   const k=Math.min(ordered.length-1,Math.max(0,j+Math.floor((rng()-.5)*2200)));
   if(Math.hypot(ordered[j].x-ordered[k].x,ordered[j].y-ordered[k].y)<36)
     [ordered[j],ordered[k]]=[ordered[k],ordered[j]]
 }
 const packed=new Float32Array(MOTES*3);
 ordered.forEach((p,j)=>{packed[j*3]=p.x;packed[j*3+1]=p.y;packed[j*3+2]=p.a});
 return packed
}
const boneOverlays=new Map(),sceneCanvases=new Map(),glyphInScenes=new Map();
function buildBoneOverlay(im){
 const c=document.createElement('canvas');c.width=800;c.height=640;
 const g=c.getContext('2d');
 const fit=Math.min(760/im.width,600/im.height),iw=im.width*fit,ih=im.height*fit;
 g.drawImage(im,(800-iw)/2,(640-ih)/2,iw,ih);
 g.globalCompositeOperation='source-in';g.fillStyle='#9e3b2b';g.fillRect(0,0,800,640);
 return c;
}
function buildSceneCanvas(im){
 const c=document.createElement('canvas');c.width=800;c.height=640;
 const g=c.getContext('2d');
 const fit=Math.min(760/im.width,600/im.height),iw=im.width*fit,ih=im.height*fit;
 g.drawImage(im,(800-iw)/2,(640-ih)/2,iw,ih);
 return c;
}
function buildGlyphInScene(sealIm,sceneIm){
 const c=document.createElement('canvas');c.width=800;c.height=640;
 const g=c.getContext('2d');
 const fit=Math.min(760/sealIm.width,600/sealIm.height),iw=sealIm.width*fit,ih=sealIm.height*fit;
 g.drawImage(sealIm,(800-iw)/2,(640-ih)/2,iw,ih);
 g.globalCompositeOperation='source-in';
 g.fillStyle='#efe6d6';g.fillRect(0,0,800,640);
 const sfit=Math.max(460/sceneIm.width,460/sceneIm.height),sw=sceneIm.width*sfit,sh=sceneIm.height*sfit;
 g.globalAlpha=.92;
 g.drawImage(sceneIm,(800-sw)/2,(640-sh)/2,sw,sh);
 return c;
}
// Stages are sampled one by one, yielding between them so the page never freezes.
function prepareSequence(ch){
 if(sequences.has(ch))return Promise.resolve(sequences.get(ch));
 if(pendingSequences.has(ch))return pendingSequences.get(ch);
 const job=(async()=>{
   try{
     await loadInk(ch);
     const total=4,stages=[],frameIndices=[lengthOf(ch)-1,Math.max(2,Math.floor(lengthOf(ch)*.45)),1];
     let sceneIm=null;
     sequenceProgress.set(ch,[0,total]);
     for(let i=0;i<total;i++){
       const im=i<3?frame(ch,frameIndices[i]):new Image();
       if(i===3)im.src=sealGlyphs[ch];
       await im.decode();
       if(i===0){sceneIm=im;if(!sceneCanvases.has(ch))sceneCanvases.set(ch,buildSceneCanvas(im))}
       if(i===3){
         if(!boneOverlays.has(ch))boneOverlays.set(ch,buildBoneOverlay(im));
         if(sceneIm&&!glyphInScenes.has(ch))glyphInScenes.set(ch,buildGlyphInScene(im,sceneIm))
       }
       stages.push(sampleStage(im,i));
       sequenceProgress.set(ch,[i+1,total]);
       await pause()
     }
     stages.reverse();
     sequences.set(ch,stages);
     if(selected===ch&&page==='detail')update();
     return stages
   }catch(error){
     if(selected===ch){playing=false;$('gloss').textContent='字形加载失败，请重新选择这个字。'}
     console.error(error);throw error
   }finally{pendingSequences.delete(ch);sequenceProgress.delete(ch)}
 })();
 pendingSequences.set(ch,job);return job
}
// Quietly prepare the remaining characters while the visitor is idle.
function warmUp(){
 const idle=window.requestIdleCallback||(fn=>setTimeout(fn,300));
 const next=()=>{
   const ch=[selected,...letters].find(c=>!sequences.has(c)&&!pendingSequences.has(c));
   if(ch)idle(()=>prepareSequence(ch).catch(()=>{}).finally(next),{timeout:3000})
 };
 next()
}
function drawLoading(w,h){
 const [done,total]=sequenceProgress.get(selected)||[0,1],now=performance.now();
 detailPen.fillStyle='#30382e';detailPen.textAlign='center';detailPen.textBaseline='middle';
 detailPen.font='19px '+FONT;
 detailPen.globalAlpha=.45+.25*Math.sin(now/420);
 detailPen.fillText('研墨中',w/2,h/2-10);
 detailPen.globalAlpha=.18;detailPen.fillRect(w/2-56,h/2+18,112,1);
 detailPen.globalAlpha=.65;detailPen.fillRect(w/2-56,h/2+18,112*done/total,1);
 detailPen.globalAlpha=1
}
const PALETTES={
 gold:{ink:'#ead6a8',hi:'#e05a42',spark:'#ffd98a',scrollBg:'#131615',scrollBg2:'#1c201d',colophon:'#e6d5af',frame:'#d8b979',mist:'rgba(226,196,130,.055)',ribbon:'rgba(234,198,122,'},
 jade:{ink:'#1b524d',hi:'#b8422d',spark:'#cfa246',scrollBg:'#ede8da',scrollBg2:'#dfe4da',colophon:'#1e3d3a',frame:'#2a625c',mist:'rgba(45,105,96,.05)',ribbon:'rgba(31,88,83,'},
 ink:{ink:'#19221e',hi:'#8e3626',spark:'#b5523b',scrollBg:'#f6eee4',scrollBg2:'#f9f6ed',colophon:'#34362e',frame:'#636d5d',mist:'rgba(60,72,64,.045)',ribbon:'rgba(48,56,48,'}
};
let palette=studioMode||readingMode?'ink':'gold';

if(!studioMode&&!readingMode)try{const sp=localStorage.getItem('yibizhijian.palette');if(PALETTES[sp])palette=sp}catch{}
function applyPalette(next){
 if(!PALETTES[next] || (studioMode && next!=='ink'))return;
 palette=next;document.body.dataset.palette=next;
 if(!studioMode&&!readingMode)try{localStorage.setItem('yibizhijian.palette',next)}catch{}
 document.querySelectorAll('#paletteSwitch button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.palette===next));
 dirty=true;if(page==='detail')drawDetail();
}
document.querySelectorAll('#paletteSwitch button').forEach(b=>b.onclick=()=>applyPalette(b.dataset.palette));
applyPalette(palette);
function drawDetail(){
 const stages=sequences.get(selected),w=detailCanvas.clientWidth,h=detailCanvas.clientHeight;
 if(!w||!h)return;
 const dpr=Math.min(devicePixelRatio,2);
 if(detailCanvas.width!==Math.round(w*dpr)||detailCanvas.height!==Math.round(h*dpr)){
   detailCanvas.width=Math.round(w*dpr);detailCanvas.height=Math.round(h*dpr)
 }
 detailPen.setTransform(dpr,0,0,dpr,0,0);detailPen.clearRect(0,0,w,h);
 if(!stages){drawLoading(w,h);return}
 const pal=PALETTES[palette],now=performance.now()*.001;
 // Hold each authored silhouette exactly, then ease into the next one.
 const windows=[[850,2500],[3100,4900],[5500,7100]];
 let index=0,u=0;
 for(let k=0;k<windows.length;k++){
   if(elapsed>=windows[k][0]){index=k;u=clamp((elapsed-windows[k][0])/(windows[k][1]-windows[k][0]),0,1)}
 }
 const A=stages[index],B=stages[index+1],S0=stages[0];
 const smooth=v=>v*v*v*(v*(v*6-15)+10);
 const scale=Math.min(w/800,h/640)*.97;
 detailPen.translate((w-800*scale)/2,(h-640*scale)/2);detailPen.scale(scale,scale);
 const bone=boneOverlays.get(selected);
 if(showBone&&bone){
   detailPen.globalAlpha=index===0&&u===0?.04:(palette==='gold'?.16:.10);
   detailPen.drawImage(bone,0,0);
   detailPen.globalAlpha=1
 }
 const partTest=activePart>=0?deconstruct[selected]?.[activePart]?.test:null;
 const buckets=Array.from({length:16},()=>new Path2D());
 const hiBuckets=partTest?Array.from({length:16},()=>new Path2D()):null;
 const sparkPath=new Path2D();
 for(let j=0;j<MOTES;j++){
   const offset=j*3,phase=(j*.61803398875)%1;
   const aa=A[offset+2],ba=B[offset+2];
   const edge=1-Math.max(aa,ba);
   // Wave sweep across the character + vortex swirl during transition
   const wave=clamp((A[offset]-120)/560,0,1)*.18;
   const delay=wave+.045*phase+.05*edge;
   const t=smooth(clamp((u-delay)/(1-delay),0,1));
   const swirl=Math.sin(Math.PI*t);
   const dx0=B[offset]-A[offset],dy0=B[offset+1]-A[offset+1];
   const bend=(phase-.5)*22*swirl;
   let x=A[offset]+dx0*t-dy0*.12*swirl+bend*Math.sin(phase*6.283);
   let y=A[offset+1]+dy0*t+dx0*.12*swirl+bend*Math.cos(phase*6.283);
   // Subtle living ink breath on lighter edge motes
   if(edge>.35){
     x+=Math.sin(now*1.3+phase*18)*edge*1.8;
     y+=Math.cos(now*1.1+phase*15)*edge*1.8;
   }
   const tone=clamp(aa+(ba-aa)*t,.01,.98);
   const bucketIndex=Math.min(15,Math.floor(tone*16));
   const path=(hiBuckets&&partTest(S0[offset],S0[offset+1]))?hiBuckets[bucketIndex]:buckets[bucketIndex];
   const radius=(.34+1.16*Math.pow(tone,1.08))*(.75+(j%7)*.07);
   path.moveTo(x+radius,y);path.arc(x,y,radius,0,Math.PI*2);
   if(swirl>.35&&j%19===0){sparkPath.moveTo(x+1.3,y);sparkPath.arc(x,y,1.3,0,Math.PI*2)}
 }
 detailPen.fillStyle=pal.ink;
 const dimScale=hiBuckets?.14:1;
 buckets.forEach((path,i)=>{detailPen.globalAlpha=(i+.5)/16*dimScale;detailPen.fill(path)});
 if(hiBuckets){
   detailPen.fillStyle=pal.hi;
   hiBuckets.forEach((path,i)=>{detailPen.globalAlpha=Math.min(1,(i+.5)/16*1.15);detailPen.fill(path)});
 }
 if(u>0&&u<1){
   detailPen.fillStyle=pal.spark;detailPen.globalAlpha=.68*Math.sin(Math.PI*u);detailPen.fill(sparkPath);
 }
 // 字中有画: at 识字 stage, subtly reveal landscape texture inside the seal-script strokes.
 const gis=glyphInScenes.get(selected);
 if(gis&&!hiBuckets&&index===0&&u<.45&&palette!=='gold'){
   detailPen.globalAlpha=(1-u/.45)*.62;
   detailPen.drawImage(gis,0,0);
 }
 detailPen.globalAlpha=1;

}
new ResizeObserver(()=>{if(page==='detail')drawDetail()}).observe(detailCanvas);
function bounds(e){
 const s=shape(e.ch),ratio=s.ready?s.tile.width/s.tile.height:1;
 return {w:e.size*H*ratio*e.wide/100,h:e.size*H*e.tall/100}
}
function localPoint(e,p){
 const a=e.angle*Math.PI/180,dx=p.x-e.x*W,dy=p.y-e.y*H;
 return {x:dx*Math.cos(a)+dy*Math.sin(a),y:dy*Math.cos(a)-dx*Math.sin(a)}
}
function transformContext(e){ctx.translate(e.x*W,e.y*H);ctx.rotate(e.angle*Math.PI/180)}
const inkButtons=[...document.querySelectorAll('#inkTones button')];
const depthButtons=[...document.querySelectorAll('#depthModes button')];
function refreshRoll(){
 if(studioMode){
   const selection=active<0?(entries.length?'idle':'empty'):entries[active].ch;
   document.body.dataset.selection=selection;
   for(const key of $('keyboard').children)key.setAttribute('aria-pressed',key.getAttribute('aria-label')===selection);
 }
 historyButtons();
 $('clearScroll').disabled=entries.length===0;
 $('layerBack').disabled=active<=0;
 $('layerFront').disabled=active<0||active>=entries.length-1;
 document.querySelectorAll('[data-reset]').forEach(button=>button.disabled=active<0);
 $('selectionTitle').textContent=active<0?'调墨与布景':entries[active].ch+' · '+names[entries[active].ch];
 $('selectionHint').textContent=active<0?'选择画中景物，或从字材中添入一景。':'调整作用于当前景物；拖动画中角标可缩放。';
 for(const id of ['angle','grain','remove'])$(id).disabled=active<0;
 if(active>=0)for(const id of ['angle','grain']){const value=entries[active][id];$(id).value=value;$(id).nextElementSibling.value=value+(id==='angle'?'°':'%')}
 const curInk=active>=0?entries[active].ink:100;
 const nearestInk=inkButtons.reduce((best,b)=>Math.abs(Number(b.dataset.ink)-curInk)<Math.abs(Number(best.dataset.ink)-curInk)?b:best,inkButtons[0]);
 inkButtons.forEach(b=>{b.disabled=active<0;b.setAttribute('aria-pressed',active>=0&&b===nearestInk)});
 const curDepth=curInk<=48?'far':curInk>=80?'near':'mid';
 depthButtons.forEach(b=>{b.disabled=active<0;b.setAttribute('aria-pressed',active>=0&&b.dataset.depth===curDepth)});
 $('count').textContent='画中景物 · '+entries.length+' 件';
 $('poemPreview').textContent=entries.length?'题诗 · '+matchPoem(entries):'';
 $('size').disabled=active<0;$('save').disabled=!entries.length||entries.some(e=>!shape(e.ch).ready);
 if(active>=0)$('size').value=Math.round(entries[active].size*100);
 $('sizeValue').value=active>=0?$('size').value+'%':'—';
 dirty=true
}
// Toast feedback lets the visitor keep browsing characters after adding one.
let toastTimer=0;
function showToast(text){
 const box=$('toast');
 box.querySelector('span').textContent=text;
 box.classList.add('show');
 clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,3600)
}
function hideToast(){clearTimeout(toastTimer);$('toast').classList.remove('show')}
function append(ch,pos,stay=false){
 const e=item(ch);
 if(pos){e.x=pos.x/W;e.y=pos.y/H}
 else{
   // Offset repeated characters so they do not land exactly on top of each other.
   const n=entries.filter(v=>v.ch===ch).length;
   if(n){e.x=clamp(e.x+(n%2?1:-1)*Math.ceil(n/2)*.07,.06,.94);e.y=clamp(e.y+(n%3-1)*.035,.08,.92)}
 }
 entries.push(e);active=entries.length-1;animation={e,start:null};persist();
 if(stay){updateViewButton(true);showToast('「'+names[ch]+'」已入画卷 · 共 '+entries.length+' 件')}
 else show('scrollPage')
}
$('add').onclick=()=>append(selected,null,true);
const rollParticles=new WeakMap();
// While a size slider or handle is moving, stretch the cached layer and rebuild it once things settle.
let lastTransform=-1e9,settleTimer=0;
function transforming(){
 lastTransform=performance.now();
 clearTimeout(settleTimer);settleTimer=setTimeout(()=>dirty=true,200)
}
function particleLayer(e,s,b){
 const width=Math.max(1,Math.round(b.w)),height=Math.max(1,Math.round(b.h));
 const key=width+','+height+','+e.grain+','+palette;
 const old=rollParticles.get(e);
 if(old&&(old.key===key||performance.now()-lastTransform<180))return old;
 const tile=document.createElement('canvas');tile.width=width;tile.height=height;
 const pen=tile.getContext('2d'),rng=random(e.ch.charCodeAt(0)),dots=[];
 const spacing=1.65*e.grain/100;
 const buckets=Array.from({length:12},()=>new Path2D());
 for(let y=spacing/2;y<height;y+=spacing)for(let x=spacing/2;x<width;x+=spacing){
   const px=Math.min(width-.01,x+(rng()-.5)*spacing*.8);
   const py=Math.min(height-.01,y+(rng()-.5)*spacing*.8);
   const sx=Math.min(s.tile.width-1,Math.floor((e.flip?1-px/width:px/width)*s.tile.width));
   const sy=Math.min(s.tile.height-1,Math.floor(py/height*s.tile.height));
   const offset=(sy*s.tile.width+sx)*4;
   const alpha=s.mask[offset+3]/255;
   // Optical ink density, including the source's tonal information, drives every mote.
   const luminance=(s.mask[offset]*.2126+s.mask[offset+1]*.7152+s.mask[offset+2]*.0722)/255;
   let density=clamp(alpha*(1-luminance),0,1);
   if(e.illustrated){
     const u=px/width,v=py/height;
     // Leave the moon as bare paper within a broken wash of ink.
     if(e.ch==='月'){
       const d=Math.hypot((u-.5)*width/height,v-.46)-.265;
       const edge=Math.max(0,1-d/.19);
       if(d>=0) density=Math.max(density,edge*edge*(.42+.18*Math.sin(u*12+v*7)));
     }else if(e.ch==='舟' && v>.72){
       const row=Math.floor(v*54);
       const ripple=Math.sin(row*37)*.12+.5;
       const fade=1-(v-.72)/.28;
       if(Math.abs(u-ripple)<.38*fade && v*54-row<.34) density=Math.max(density,.52*fade);
     }else if(e.ch==='雨' && v>.30){
       const line=(u+v*.17)*97;
       const start=.31+.13*Math.sin(Math.floor(line)*83);
       if(line%1<.19 && v>start && v<start+.42)
         density=Math.max(density,.45*Math.sin(u*Math.PI)*Math.sin((v-start)*Math.PI/.42));
     }
   }
   if(density<.018)continue;
   // Low-frequency variation binds particles into irregular ink deposits, not uniform sand.
   const deposit=.5+.25*Math.sin(sx*.097+Math.sin(sy*.043)*2.3)+.25*Math.sin(sy*.129+sx*.037);
   const tone=clamp(Math.pow(density,.78)*(.78+.38*deposit),0,1);
   if(rng()>.12+.88*Math.pow(tone,.62))continue;
   const radius=(.32+1.38*Math.pow(tone,1.15))*(.65+rng()*.65)*e.grain/100;
   const level=Math.min(11,Math.floor(clamp(.025+.96*Math.pow(tone,1.18),0,.99)*12));
   dots.push({x:px,y:py,radius,level,bend:(rng()-.5)*16});
   buckets[level].moveTo(px+radius,py);buckets[level].arc(px,py,radius,0,Math.PI*2)
 }
 const ordered=orderInk(dots);
 const starts=s.starts||[];
 for(let i=0;i<ordered.length;i++){
   const src=starts.length?starts[Math.min(starts.length-1,Math.floor(i/ordered.length*starts.length))]:{x:s.tile.width/2,y:s.tile.height/2};
   ordered[i].sx=src.x/s.tile.width*width;
   ordered[i].sy=src.y/s.tile.height*height;
   ordered[i].phase=(i*.61803398875)%1
 }
 // Only generated particle paths are painted here; source images are used for sampling only.
 pen.fillStyle=PALETTES[palette].ink;
 buckets.forEach((path,i)=>{pen.globalAlpha=(i+.5)/12;pen.fill(path)});
 pen.globalAlpha=1;
 const layer={key,tile,dots:ordered,width,height};rollParticles.set(e,layer);return layer
}
let revealScrollGlyphs=false;
const scrollBones=new Map();
function scrollBone(ch){
 if(!scrollBones.has(ch)){
   const rec={ready:false,canvas:null};scrollBones.set(ch,rec);
   sealImage(ch).then(im=>{
     const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
     const g=c.getContext('2d');g.drawImage(im,0,0);
     g.globalCompositeOperation='source-in';g.fillStyle='#96392a';g.fillRect(0,0,c.width,c.height);
     rec.canvas=c;rec.ready=true;dirty=true
   }).catch(()=>{})
 }
 return scrollBones.get(ch)
}
$('revealGlyphs').onclick=()=>{
 revealScrollGlyphs=!revealScrollGlyphs;
 $('revealGlyphs').setAttribute('aria-pressed',revealScrollGlyphs);
 dirty=true
};
function drawLivingAtmosphere(now){
 const pal=PALETTES[palette],sec=now*.001;
 // 1. Drifting horizontal mist bands across the landscape
 ctx.save();
 for(let m=0;m<3;m++){
   const mx=((sec*(22+m*9)+m*680)%(W+700))-350,my=H*(.26+m*.24)+Math.sin(sec*.4+m)*18;
   const grad=ctx.createRadialGradient(mx,my,20,mx,my,360);
   grad.addColorStop(0,pal.mist);grad.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=grad;ctx.fillRect(mx-360,my-180,720,360);
 }
 // 2. Elemental life per character present in scroll
 for(const e of entries){
   const b=bounds(e),cx=e.x*W,cy=e.y*H,ink=e.ink/100;
   if(e.ch==='月'){
     const pulse=1+.08*Math.sin(sec*1.4),r=Math.max(b.w,b.h)*.62*pulse;
     const g=ctx.createRadialGradient(cx,cy,r*.12,cx,cy,r);
     g.addColorStop(0,palette==='gold'?'rgba(255,232,174,.20)':'rgba(255,248,225,.28)');
     g.addColorStop(1,'rgba(0,0,0,0)');
     ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
   }else if(e.ch==='雨'){
     ctx.strokeStyle=pal.ink;ctx.lineWidth=1.2;
     for(let r=0;r<18;r++){
       const p=(sec*.55+r*.19)%1;
       const rx=cx+(r/17-.5)*b.w*.86-p*26,ry=cy-b.h*.25+p*b.h*.95;
       ctx.globalAlpha=Math.sin(p*Math.PI)*.28*ink;
       ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx-9,ry+24);ctx.stroke();
     }
   }else if(e.ch==='舟'||e.ch==='川'){
     ctx.strokeStyle=pal.ink;ctx.lineWidth=1.1;
     for(let k=0;k<4;k++){
       const p=(sec*.32+k*.25)%1,rw=b.w*(.22+p*.42),ry=cy+b.h*.26+k*12;
       ctx.globalAlpha=(1-p)*.18*ink;
       ctx.beginPath();ctx.ellipse(cx,ry,rw,4+p*6,0,0,Math.PI*2);ctx.stroke();
     }
   }
 }
 ctx.restore()
}
function paint(now,exporting=false){
 const pal=PALETTES[palette];
 if(palette==='ink'){
   ctx.fillStyle=paper.complete&&paper.naturalWidth?ctx.createPattern(paper,'repeat'):'#f6eee4';ctx.fillRect(0,0,W,H);
   ctx.fillStyle='rgba(249,246,237,.65)';ctx.fillRect(0,0,W,H);
 }else{
   const bg=ctx.createRadialGradient(W*.5,H*.36,80,W*.5,H*.5,W*.68);
   bg.addColorStop(0,pal.scrollBg2);bg.addColorStop(1,pal.scrollBg);
   ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 }
 entries.forEach((e,i)=>{
 const s=shape(e.ch);if(!s.ready)return;
 const b=bounds(e);
 let t=1;if(!exporting&&animation?.e===e){animation.start??=now;t=clamp((now-animation.start)/1550,0,1);if(t===1)animation=null}
 const layer=particleLayer(e,s,b);
 ctx.save();transformContext(e);ctx.translate(-b.w/2,-b.h/2);
 const ink=e.ink/100;
 if(t===1){
   ctx.globalAlpha=ink;ctx.drawImage(layer.tile,0,0,b.w,b.h);
   if(revealScrollGlyphs){
     const sb=scrollBone(e.ch);
     if(sb.ready){
       const sfit=Math.min(b.w*.68/sb.canvas.width,b.h*.68/sb.canvas.height);
       const sw=sb.canvas.width*sfit,sh=sb.canvas.height*sfit;
       ctx.globalAlpha=clamp(ink*(palette==='gold'?.46:.36),.18,.48);
       ctx.drawImage(sb.canvas,(b.w-sw)/2,(b.h-sh)/2,sw,sh);
       ctx.fillStyle=pal.hi;ctx.globalAlpha=clamp(ink*.72,.35,.78);
       ctx.font=Math.max(18,Math.round(Math.min(b.w,b.h)*.09))+'px '+FONT;
       ctx.textAlign='center';ctx.textBaseline='middle';
       ctx.fillText(e.ch,b.w*.82,b.h*.22)
     }
   }
 }
 else{
   const u=clamp((t-.14)/.86,0,1);
   const paths=Array.from({length:12},()=>new Path2D());
   ctx.scale(b.w/layer.width,b.h/layer.height);
   for(const dot of layer.dots){
     const delay=.09*dot.phase;
     const v=clamp((u-delay)/(1-delay),0,1);
     const ease=v*v*v*(v*(v*6-15)+10);
     const arc=Math.sin(v*Math.PI);
     const x=dot.sx+(dot.x-dot.sx)*ease+dot.bend*arc;
     const y=dot.sy+(dot.y-dot.sy)*ease-8*arc;
     paths[dot.level].moveTo(x+dot.radius,y);paths[dot.level].arc(x,y,dot.radius,0,Math.PI*2)
   }
   const settle=clamp((t-.88)/.12,0,1);
   ctx.fillStyle=pal.ink;
   paths.forEach((path,i)=>{ctx.globalAlpha=ink*(i+.5)/12*(1-settle);ctx.fill(path)});
   if(settle>0){ctx.globalAlpha=ink*settle;ctx.drawImage(layer.tile,0,0,layer.width,layer.height)}
 }
 ctx.restore()
 });
 if(!exporting&&entries.length)drawLivingAtmosphere(now);
 if(!exporting&&active>=0){
   const e=entries[active],{w,h}=bounds(e),unit=handleUnit(),len=Math.min(18*unit,w*.24,h*.24);
   ctx.save();transformContext(e);ctx.strokeStyle=pal.frame;ctx.lineWidth=1.4*unit;
   for(const sx of [-1,1])for(const sy of [-1,1]){
     ctx.beginPath();
     ctx.moveTo(sx*(w/2-len),sy*h/2);ctx.lineTo(sx*w/2,sy*h/2);ctx.lineTo(sx*w/2,sy*(h/2-len));
     ctx.stroke()
   }
   ctx.beginPath();ctx.moveTo(0,-h/2);ctx.lineTo(0,-h/2-24*unit);ctx.stroke();
   ctx.fillStyle=pal.scrollBg;ctx.beginPath();ctx.arc(0,-h/2-28*unit,3.5*unit,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.restore()
 }
 $('save').disabled=!entries.length||entries.some(e=>!shape(e.ch).ready)
}
for(const id of ['angle','grain']){
 $(id).oninput=()=>{if(active<0)return;if(id!=='angle')transforming();entries[active][id]=Number($(id).value);persist(id+active);refreshRoll()}
}
inkButtons.forEach(btn=>{
 btn.onclick=()=>{if(active<0)return;entries[active].ink=Number(btn.dataset.ink);persist('ink'+active);refreshRoll()}
});
depthButtons.forEach(btn=>{
 btn.onclick=()=>{
   if(active<0)return;
   const mode=btn.dataset.depth,e=entries[active];
   if(mode==='far'){e.ink=42;e.grain=125;e.size=Math.min(e.size,.48);entries.splice(active,1);entries.unshift(e);active=0}
   else if(mode==='mid'){e.ink=64;e.grain=100;const mid=Math.floor(entries.length/2);entries.splice(active,1);entries.splice(mid,0,e);active=mid}
   else{e.ink=100;e.grain=88;entries.splice(active,1);entries.push(e);active=entries.length-1}
   transforming();persist();refreshRoll()
 }
});
document.querySelectorAll('[data-reset]').forEach(button=>{
 button.onclick=()=>{
   if(active<0)return;
   const entry=entries[active],property=button.dataset.reset;
   entry[property]=item(entry.ch)[property];
   persist();refreshRoll()
 }
});
function moveLayer(direction){
 const next=active+direction;
 if(active<0||next<0||next>=entries.length)return;
 [entries[active],entries[next]]=[entries[next],entries[active]];
 active=next;
 persist();refreshRoll()
}
$('layerBack').onclick=()=>moveLayer(-1);
$('layerFront').onclick=()=>moveLayer(1);
$('clearScroll').onclick=()=>{
 entries=[];
 active=-1;
 animation=null;
 drag=null;
 
 persist();
 refreshRoll();
};
$('remove').onclick=()=>{
 if(active<0)return;
 if(animation?.e===entries[active])animation=null;
 entries.splice(active,1);active=Math.min(active,entries.length-1);drag=null;
 persist();refreshRoll()
};
function resize(value){if(active<0)return;transforming();entries[active].size=clamp(value,.08,.95);persist("size"+active);refreshRoll()}
$('size').oninput=e=>resize(+e.target.value/100);
const poemRules=[
 ['林人月','深林人不知，明月来相照'],
 ['山川舟','两岸青山相对出，孤帆一片日边来'],
 ['山雨','空山新雨后，天气晚来秋'],
 ['山月','明月出天山，苍茫云海间'],
 ['木月','明月松间照，清泉石上流'],
 ['林月','明月松间照，清泉石上流'],
 ['雨舟','春潮带雨晚来急，野渡无人舟自横'],
 ['川舟','野渡无人舟自横'],
 ['舟月','一叶扁舟载月归'],
 ['舟人','孤舟蓑笠翁，独钓寒江雪'],
 ['山林','空山不见人，但闻人语响'],
 ['山木','青山横北郭，古木倚寒烟'],
 ['文雨','半卷闲书听夜雨'],
 ['文山','开卷见青山'],
 ['山','横看成岭侧成峰'],
 ['川','逝者如斯，川流不息'],
 ['木','古木无人径，深山何处钟'],
 ['林','返景入深林，复照青苔上'],
 ['人','独行潭底影，数息树边身'],
 ['舟','一叶轻舟，自在随流'],
 ['月','今人不见古时月'],
 ['雨','山色空蒙雨亦奇'],
 ['文','以文会友，以墨写心']
];
function matchPoem(list){
 const set=new Set(list.map(e=>e.ch));
 if(set.has('月')&&set.has('山')&&set.has('舟')&&set.has('川'))return '远山含暮色，孤棹入江天，一月随波静，清风满画船'
 if(set.has('月') && list.some(e=>e.ch==='舟' && e.illustrated))return '一叶扁舟载月归'
 const found=poemRules.find(([keys])=>[...keys].every(k=>set.has(k)));
 return found?found[1]:'一笔之间，墨写万象'
}
function scene(ch,x,y,size,ink,wide=100,flip=false,grain=85){
 return {...item(ch),x,y,size,ink,wide,flip,grain,illustrated:'月雨舟'.includes(ch)}
}
const themes={
 rain:[
   scene('山',.38,.43,.53,22,128,true),
   scene('山',.73,.39,.78,82,102),
   scene('雨',.44,.43,.65,64,144),
   scene('川',.54,.78,.54,64,200,true),
   scene('林',.755,.68,.36,64,120,true),
   scene('木',.866,.608,.675,100,95),
 ],
 boat:[
   scene('山',.36,.49,.35,22,215,true),
   scene('山',.11,.42,.58,64,105),
   scene('月',.665,.286,.46,100),
   scene('川',.21,.81,.46,82,290),
   scene('舟',.615,.705,.27,100),
 ],
 forest:[
   scene('月',.56,.205,.36,100),
   scene('林',.50,.49,.41,22,130,true),
   scene('林',.72,.49,.56,42,115),
   scene('林',.34,.46,.76,64,102),
   scene('川',.39,.88,.42,64,330),
   scene('木',.15,.42,.95,100,110,true),
   scene('林',.784,.57,.73,100,105,true),
   scene('人',.56,.72,.17,100)
 ]
};
document.querySelectorAll('[data-theme]').forEach(btn=>{
 btn.onclick=()=>{
   entries=themes[btn.dataset.theme].map(e=>({...e}));
   active=-1;animation=null;persist();refreshRoll()
 }
});
 $('observe').onclick=()=>{active=-1;refreshRoll()};
function point(e){const r=painting.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
function handleUnit(){return W/Math.max(1,painting.getBoundingClientRect().width)}
function handles(e){
 const {w,h}=bounds(e);
 return [
   ...[-1,1].flatMap(x=>[-1,1].map(y=>({x:x*w/2,y:y*h/2,kind:'scale'}))),
   {x:0,y:-h/2-28*handleUnit(),kind:'rotate'}
 ]
}
function hitHandle(p){
 if(active<0)return null;
 const e=entries[active],q=localPoint(e,p),radius=11*handleUnit();
 return handles(e).find(h=>Math.hypot(q.x-h.x,q.y-h.y)<radius)
}
function inside(e,p){const b=bounds(e),q=localPoint(e,p);return Math.abs(q.x)<=b.w/2&&Math.abs(q.y)<=b.h/2}
painting.onpointerdown=e=>{
 if(e.button!==0)return;
 const p=point(e),handle=hitHandle(p);
 if(!handle)active=entries.findLastIndex(v=>inside(v,p));
 if(active>=0){
   const v=entries[active];
   drag={kind:handle?.kind||'move',original:{...v},start:p,local:localPoint(v,p),snapshot:JSON.stringify(entries)};
   painting.setPointerCapture(e.pointerId);lastGroup=''
 }
 refreshRoll()
};
painting.onpointermove=e=>{
 const p=point(e);
 if(!drag){painting.style.cursor=hitHandle(p)?'crosshair':'grab';return}
 const v=entries[active],o=drag.original,q=localPoint(o,p);
 if(drag.kind==='move'){
   v.x=clamp(o.x+(p.x-drag.start.x)/W,0,1);v.y=clamp(o.y+(p.y-drag.start.y)/H,0,1)
 }else if(drag.kind==='rotate'){
   const start=Math.atan2(drag.start.y-o.y*H,drag.start.x-o.x*W);
   const now=Math.atan2(p.y-o.y*H,p.x-o.x*W);
   v.angle=((o.angle+(now-start)*180/Math.PI+540)%360)-180
 }else if(drag.kind==='scale'){
   transforming();
   const ratio=Math.hypot(q.x,q.y)/Math.max(1,Math.hypot(drag.local.x,drag.local.y));
   v.size=clamp(o.size*ratio,.08,.95)
 }else{
   transforming();
   const axis=drag.kind==='wide'?'x':'y';
   v[drag.kind]=clamp(o[drag.kind]*Math.abs(q[axis])/Math.max(1,Math.abs(drag.local[axis])),25,250)
 }
 refreshRoll()
};
function endDrag(){if(drag){drag=null;persist();refreshRoll()}}
painting.onpointerup=endDrag;
painting.onpointercancel=()=>{
 if(!drag)return;entries=JSON.parse(drag.snapshot);drag=null;refreshRoll()
};
painting.onlostpointercapture=endDrag;
// Wheel resizes only when the pointer is over the selected item; otherwise the page scrolls normally.
painting.onwheel=e=>{if(active>=0&&inside(entries[active],point(e))){e.preventDefault();resize(entries[active].size-Math.sign(e.deltaY)*.025)}};

// Colophon for exported scrolls: a short vertical inscription and a white-relief seal cut from the characters used.
const sealImages=new Map();
function sealImage(ch){
 if(!sealImages.has(ch)){const im=new Image();im.src=sealGlyphs[ch];sealImages.set(ch,im.decode().then(()=>im))}
 return sealImages.get(ch)
}
function ganzhi(year){return '甲乙丙丁戊己庚辛壬癸'[(year-4)%10]+'子丑寅卯辰巳午未申酉戌亥'[(year-4)%12]}
function colophonSide(){
 // Pick the upper corner with less ink so the inscription sits in empty paper.
 const band=(x0,x1)=>entries.reduce((sum,e)=>{
   const b=bounds(e),r=Math.max(b.w,b.h)/2,cx=e.x*W,cy=e.y*H;
   const ox=Math.max(0,Math.min(cx+r,x1)-Math.max(cx-r,x0)),oy=Math.max(0,Math.min(cy+r,H*.7)-Math.max(cy-r,0));
   return sum+ox*oy*e.ink/100
 },0);
 return band(0,220)<=band(W-220,W)?90:W-90
}
function sealLayout(count,size){
 const half=size/2;
 if(count===1)return [{x:0,y:0,w:size,h:size}];
 if(count===2)return [{x:half,y:0,w:half,h:size},{x:0,y:0,w:half,h:size}];
 if(count===3)return [{x:half,y:0,w:half,h:half},{x:half,y:half,w:half,h:half},{x:0,y:0,w:half,h:size}];
 return [{x:half,y:0,w:half,h:half},{x:half,y:half,w:half,h:half},{x:0,y:0,w:half,h:half},{x:0,y:half,w:half,h:half}]
}
for(const ch of letters){
 const choice=document.createElement('button');choice.textContent=ch;choice.onclick=()=>select(ch);$('choices').append(choice);
 const key=document.createElement('button');key.textContent=ch;key.title=ch+' · '+names[ch];$('keyboard').append(key);
 key.onclick=e=>{if(e.detail===0)append(ch)};
 let ghost=null,start;
 key.onpointerdown=e=>{if(!e.isPrimary)return;e.preventDefault();key.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY];ghost=document.createElement('span');ghost.textContent=ch;ghost.className='ghost';document.body.append(ghost);move(e)};
 function move(e){if(ghost){ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'}}
 key.onpointermove=move;
 key.onpointerup=e=>{if(!ghost)return;const p=point(e);if(p.x>=0&&p.y>=0&&p.x<=W&&p.y<=H)append(ch,p);else if(Math.hypot(e.clientX-start[0],e.clientY-start[1])<5)append(ch);ghost.remove();ghost=null};
 key.onlostpointercapture=()=>{ghost?.remove();ghost=null}
}

const matrix=$('matrix'),homeHint=$('homeHint'),defaultHint='悬停字目窥篆骨，点字拆解入画境';
letters.forEach((ch,idx)=>{
 const cellBtn=document.createElement('button');
 cellBtn.style.setProperty('--stagger',(120+Math.abs(idx-4)*55)+'ms');
 const sealImg=document.createElement('img');sealImg.src=sealGlyphs[ch];sealImg.alt='';sealImg.setAttribute('aria-hidden','true');
 const glyph=document.createElement('b');glyph.textContent=ch;
 const label=document.createElement('span');label.textContent=names[ch];
 cellBtn.append(sealImg,glyph,label);
 cellBtn.onclick=()=>select(ch);
 const heroSeal=$('heroSeal');
 const showHint=()=>{
   homeHint.textContent='「'+ch+'」'+book[ch][0]+' · '+book[ch][3];
   if(heroSeal){heroSeal.src=sealGlyphs[ch];heroSeal.classList.add('show')}
 };
 const resetHint=()=>{
   homeHint.textContent=defaultHint;
   heroSeal?.classList.remove('show')
 };
 cellBtn.onpointerenter=showHint;cellBtn.onfocus=showHint;
 cellBtn.onpointerleave=resetHint;cellBtn.onblur=resetHint;
 matrix.append(cellBtn)
});
// Ambient full-screen ink/gold calligraphic ribbon & drifting motes
const ambCanvas=$('ambientInk'),ambCtx=ambCanvas.getContext('2d');
const ribbon=[],ambMotes=[];
let ambW=0,ambH=0;
function resizeAmb(){
 const dpr=Math.min(2,devicePixelRatio);
 ambW=innerWidth;ambH=innerHeight;
 ambCanvas.width=Math.round(ambW*dpr);ambCanvas.height=Math.round(ambH*dpr);
 ambCtx.setTransform(dpr,0,0,dpr,0,0);
 if(!ambMotes.length){
   const r=random(909);
   for(let i=0;i<54;i++)ambMotes.push({x:r()*ambW,y:r()*ambH,vx:(r()-.5)*10,vy:-4-r()*12,r:.7+r()*1.8,a:.08+r()*.26});
 }
}
resizeAmb();addEventListener('resize',resizeAmb);
addEventListener('pointermove',e=>{
 if(page!=='home')return;
 const prev=ribbon[ribbon.length-1];
 const dist=prev?Math.hypot(e.clientX-prev.x,e.clientY-prev.y):10;
 const w=clamp(12-dist*.14,2.2,11);
 ribbon.push({x:e.clientX,y:e.clientY,w,life:1});
 if(ribbon.length>36)ribbon.shift();
});
function drawAmbient(dt){
 ambCtx.clearRect(0,0,ambW,ambH);
 const pal=PALETTES[palette];
 // Floating luminous/ink motes across all pages (strongest on home)
 const moteBoost=page==='home'?1:.45;
 for(const m of ambMotes){
   m.x=(m.x+m.vx*dt*.001+ambW)%ambW;
   m.y=(m.y+m.vy*dt*.001+ambH)%ambH;
   ambCtx.fillStyle=pal.ribbon+(m.a*moteBoost).toFixed(3)+')';
   ambCtx.beginPath();ambCtx.arc(m.x,m.y,m.r,0,Math.PI*2);ambCtx.fill();
 }
 // Calligraphic silk brush ribbon on homepage
 for(let i=ribbon.length-1;i>=0;i--){
   ribbon[i].life-=dt*.0016;
   if(ribbon[i].life<=0)ribbon.splice(i,1);
 }
 if(ribbon.length>1){
   ambCtx.lineCap='round';
   for(let i=1;i<ribbon.length;i++){
     const a=ribbon[i-1],b=ribbon[i];
     ambCtx.strokeStyle=pal.ribbon+(b.life*.34).toFixed(3)+')';
     ambCtx.lineWidth=b.w*b.life;
     ambCtx.beginPath();ambCtx.moveTo(a.x,a.y);ambCtx.lineTo(b.x,b.y);ambCtx.stroke();
   }
 }
}
// Homepage civilization prologue & live ink field (delegated to prologue.js)
const endPrologue=()=>window.YibiPrologue?.end();
const runPrologue=(force=false)=>window.YibiPrologue?.run(force);
$('skipPrologue').onclick=endPrologue;
$('replayPrologue').onclick=()=>{show('home');runPrologue(true)};
let last=0;
function tick(now){const dt=Math.min(50,now-last);last=now;
 if(!studioMode&&!readingMode)drawAmbient(dt);
 if(page==='detail'){
   if(!sequences.get(selected))drawDetail();
   else if(playing){elapsed=Math.min(duration,elapsed+dt);if(elapsed===duration)playing=false;update()}
   else drawDetail();
 }
 if(page==='scrollPage' && (!studioMode || innerWidth>0) && !$('mounting')?.open)paint(now);
 requestAnimationFrame(tick)}
fontsReady.then(()=>{dirty=true});
if(readingMode){
 document.body.classList.add('reading');
 const style=document.createElement('link');
 style.rel='stylesheet';style.href='../写意首页/字解.css';
 document.head.append(style);
 const home=$('back'),again=$('replayPrologue');
 select(readingChar);
 const title=document.querySelector('header strong');
 const homeIcon=home.querySelector('svg');
 document.querySelector('header').replaceChildren(home,title,again,$('add'));
 home.replaceChildren(homeIcon,'首页');
 title.insertAdjacentHTML('beforeend','<small>字解</small>');
 again.hidden=false;again.textContent='重看动画';
 again.setAttribute('aria-label','重看动画');again.title='重看动画';
 $('add').textContent='以此入画';
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const leaf=document.querySelector('.entry-leaf');
 const inscription=document.createElement('div');
 inscription.className='inscription';
 inscription.append(leaf.querySelector('.headword'),...leaf.querySelectorAll('h3,#meaning,#structure'));
 leaf.prepend(inscription);
 const compare=document.createElement('button');
 compare.textContent='篆楷对照';compare.className='compare';
 compare.setAttribute('aria-haspopup','dialog');
 $('citation').before(compare);
 const proof=document.createElement('dialog');
 proof.className='proof';proof.setAttribute('aria-label','篆楷对照');
 proof.innerHTML='<form method="dialog"><button aria-label="关闭对照">×</button></form><figure><img alt=""><figcaption>小篆</figcaption></figure><figure><b></b><figcaption>楷书</figcaption></figure>';
 proof.querySelector('img').src=sealGlyphs[selected];
 proof.querySelector('b').textContent=selected;
 proof.append($('lineage'));
 document.body.append(proof);
 let resume=false;
 compare.onclick=()=>{resume=playing;playing=false;update();proof.showModal()};
 proof.onclick=e=>{if(e.target===proof)proof.close()};
 proof.onclose=()=>{playing=resume;update()};
 const rail=document.querySelector('.passages');
 document.querySelector('.folio').append(rail);
 const controls=document.querySelector('.deconstruct-bar');
 document.querySelector('.bar').append(controls);
 $('gloss').setAttribute('aria-live','polite');
 new MutationObserver(()=>{
   if(!motion.matches)$('gloss').animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:500,easing:'ease-out'})
 }).observe($('gloss'),{childList:true});
 // Use the same source images as the particle sequence. Scrub through
 // its existing coordinates, even when reversing a transition midway.
 let travel=0;
 function cancelTravel(){cancelAnimationFrame(travel);travel=0}
 for(const node of [$('seek'),$('play'),$('replay'),compare]){
   node.addEventListener(node===$('seek')?'input':'click',cancelTravel,true)
 }
 passages.forEach((btn,i)=>{
   const sample=new Image();
   sample.alt='';
   const indices=[0,1,Math.max(2,Math.floor(lengthOf(selected)*.45)),lengthOf(selected)-1];
   if(!i)sample.src=sealGlyphs[selected];
   else loadInk(selected).then(()=>sample.src=frame(selected,indices[i]).src).catch(()=>{});
   btn.prepend(sample);
   btn.onclick=()=>{
     cancelTravel();playing=false;
     const start=performance.now(),from=elapsed,to=stops[i];
     const span=motion.matches?0:Math.min(1550,460+Math.abs(to-from)*.16);
     function step(now){
       const t=span?Math.min(1,(now-start)/span):1;
       elapsed=from+(to-from)*t*t*(3-2*t);update();
       travel=t<1?requestAnimationFrame(step):0
     }
     step(start)
   };
   btn.onkeydown=e=>{
     const dir={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key];
     if(!dir)return;
     e.preventDefault();
     const next=passages[(i+dir+4)%4];next.focus();next.click()
   }
 });
 // Keep the selected hanging scroll in view as the visitor studies its strokes.
 const hanging=document.createElement('figure');
 hanging.className='hanging';
 hanging.innerHTML='<img alt=""><img alt="">';
 hanging.firstChild.src='../写意首页/'+selected+'.png';
 hanging.lastChild.src='../写意首页/'+selected+'轴.png';
 document.querySelector('.folio').prepend(hanging);
 // 独立画层沿用首页家燕的相对素材路径，不改变字解和画卷的资源基址。
 const breeze=document.createElement('iframe');
 breeze.className='breeze';breeze.tabIndex=-1;
 breeze.setAttribute('aria-hidden','true');
 breeze.src='../写意首页/字解风物.html';
 document.body.append(breeze);
 const bookPaper=document.createElement('canvas');
 bookPaper.id='book';bookPaper.setAttribute('aria-hidden','true');
 document.body.prepend(bookPaper);
 const print=document.createElement('script');
 print.src='../写意首页/古籍.js';document.head.append(print);
 const stage=document.querySelector('.moving-leaf');
 const strip=document.createElement('div');
 strip.className='strip';
 strip.append(rail);
 stage.append(strip);
 const tools=document.createElement('button');
 tools.type='button';tools.textContent='析笔';tools.className='inspect';
 controls.id='brushTools';controls.setAttribute('popover','auto');
 tools.setAttribute('popovertarget',controls.id);
 document.querySelector('.bar').append(tools);
 proof.append($('interpretation'),$('citation'));
 compare.textContent='篆楷对照';
 const caption=document.createElement('div');
 caption.className='caption';
 caption.append(compare);
 leaf.append(caption);
 title.hidden=true;
 again.removeAttribute('style');
 home.replaceChildren(homeIcon,'首页');
 const brush=document.createElement('img');
 brush.src='../写意首页/'+selected+'朱.png';brush.alt=selected;
 $('letter').replaceChildren(brush);
 $('letter').setAttribute('aria-label',selected);
 $('add').textContent='以此入画';

 function leave(message){
   if(motion.matches)return parent.postMessage(message,'*');
   document.body.inert=true;
   $('detail').animate([{opacity:1},{opacity:0}],{duration:280,fill:'forwards'}).finished.then(()=>parent.postMessage(message,'*'))
 }
 home.onclick=()=>leave('read-home');
 again.onclick=()=>leave('read-replay');
 $('add').onclick=()=>leave('read-paint');
 window.addEventListener('keydown',e=>{
   if(proof.open||controls.matches(':popover-open')||document.body.inert)return;
   if(e.key==='Escape')home.click();
   if(e.code==='Space'&&e.target===document.body){e.preventDefault();$('play').click()}
 });
 requestAnimationFrame(tick)
}else if(studioMode){
 document.body.classList.add('atelier');
 const css=document.createElement('link');
 css.rel='stylesheet';css.href='../写意首页/画卷.css';
 css.onload=()=>{
   const bridge=document.createElement('script');
   bridge.src='../写意首页/画卷.js';
   document.head.append(bridge);
 };
 document.head.append(css);
}else{
 show('home');requestAnimationFrame(tick);
 runPrologue(false);
 setTimeout(warmUp,1500);
}




