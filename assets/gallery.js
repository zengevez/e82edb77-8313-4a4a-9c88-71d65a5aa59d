const clamp = (value,min,max)=>Math.max(min,Math.min(max,value));
export const galleryLayouts=[['grid','Səliqəli foto şəbəkəsi (4:3)'],['square','Kvadrat foto şəbəkəsi'],['natural','Təbii ölçülər / mozaika']];

export function galleryLayout(block) {
  return galleryLayouts.some(([key])=>key===block.galleryLayout)?block.galleryLayout:'grid';
}
export function galleryColumns(block) {
  const columns=Number(block.galleryColumns);
  return [2,3,4].includes(columns)?columns:3;
}
export function createGalleryBlock(id,title='') {
  return {id,type:'gallery',title,text:'',items:[],galleryLayout:'grid',galleryColumns:3,showCaptions:true};
}

export function zoomPosition(current,next,pointX,pointY,panX,panY) {
  const factor=next/current;
  return {x:pointX-(pointX-panX)*factor,y:pointY-(pointY-panY)*factor};
}

export function openGalleryLightbox(root,items,start,origin) {
  if(!items.length)return;
  const dialog=document.createElement('dialog');dialog.className='gallery-lightbox';
  dialog.setAttribute('aria-label','Şəkil görüntüləyicisi');
  dialog.innerHTML=`<header class="lightbox-toolbar">
    <div class="lightbox-info"><strong class="lightbox-title"></strong><span class="lightbox-count" aria-live="polite"></span></div>
    <div class="lightbox-tools">
      <button type="button" class="lightbox-control lightbox-out" aria-label="Şəkli kiçilt" title="Kiçilt">−</button>
      <button type="button" class="lightbox-reset" title="İlkin ölçüyə qayıt" aria-label="İlkin ölçüyə qayıt">100%</button>
      <button type="button" class="lightbox-control lightbox-in" aria-label="Şəkli böyüt" title="Böyüt">+</button>
      <button type="button" class="lightbox-control lightbox-close" aria-label="Bağla" title="Bağla">×</button>
    </div></header>
    <div class="lightbox-viewer" aria-label="Şəkil; böyüdüldükdə sürüşdürmək mümkündür"><img draggable="false" alt=""></div>
    <button type="button" class="lightbox-control lightbox-prev" aria-label="Əvvəlki şəkil" title="Əvvəlki şəkil">‹</button>
    <button type="button" class="lightbox-control lightbox-next" aria-label="Növbəti şəkil" title="Növbəti şəkil">›</button>
    <div class="lightbox-caption"></div>`;
  const $=selector=>dialog.querySelector(selector);
  const viewer=$('.lightbox-viewer');const image=$('img');
  const previous=$('.lightbox-prev'),next=$('.lightbox-next'),zoomIn=$('.lightbox-in'),zoomOut=$('.lightbox-out'),reset=$('.lightbox-reset');
  let index=clamp(start,0,items.length-1),zoom=1,panX=0,panY=0;
  const pointers=new Map();let gesture=null;
  function update() {
    const maxX=Math.max(0,(image.offsetWidth*zoom-viewer.clientWidth)/2);
    const maxY=Math.max(0,(image.offsetHeight*zoom-viewer.clientHeight)/2);
    panX=clamp(panX,-maxX,maxX);panY=clamp(panY,-maxY,maxY);
    image.style.transform=`translate(${panX}px,${panY}px) scale(${zoom})`;
    viewer.classList.toggle('is-zoomed',zoom>1);
    zoomIn.disabled=zoom>=4;zoomOut.disabled=zoom<=1;reset.textContent=`${Math.round(zoom*100)}%`;
  }
  function setZoom(value,clientX,clientY) {
    const nextZoom=clamp(value,1,4);
    const bounds=viewer.getBoundingClientRect();
    const centerX=bounds.left+bounds.width/2,centerY=bounds.top+bounds.height/2;
    const result=zoomPosition(zoom,nextZoom,(clientX??centerX)-centerX,(clientY??centerY)-centerY,panX,panY);
    zoom=nextZoom;panX=result.x;panY=result.y;update();
  }
  function showPhoto(nextIndex) {
    index=clamp(nextIndex,0,items.length-1);
    const item=items[index];zoom=1;panX=panY=0;pointers.clear();gesture=null;
    image.src=item.image;image.alt=item.imageAlt||item.title||'Foto';
    $('.lightbox-title').textContent=item.title||'Fotoqalereya';
    $('.lightbox-count').textContent=`${index+1} / ${items.length}`;
    $('.lightbox-caption').textContent=item.text||'';
    previous.disabled=index===0;next.disabled=index===items.length-1;
    update();
  }
  image.addEventListener('load',update);
  image.addEventListener('error',()=>{$('.lightbox-caption').textContent='Şəkil yüklənmədi.';});
  previous.addEventListener('click',()=>showPhoto(index-1));next.addEventListener('click',()=>showPhoto(index+1));
  zoomIn.addEventListener('click',()=>setZoom(zoom*1.25));zoomOut.addEventListener('click',()=>setZoom(zoom/1.25));reset.addEventListener('click',()=>setZoom(1));
  $('.lightbox-close').addEventListener('click',()=>dialog.close());
  viewer.addEventListener('wheel',event=>{event.preventDefault();setZoom(zoom*Math.exp(-event.deltaY*.002),event.clientX,event.clientY);},{passive:false});
  viewer.addEventListener('dblclick',event=>setZoom(zoom>1?1:2,event.clientX,event.clientY));
  function beginGesture() {
    const points=[...pointers.values()];
    if(points.length===1)gesture={type:'drag',x:points[0].x,y:points[0].y,panX,panY};
    else if(points.length>=2)gesture={type:'pinch',distance:Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y),zoom};
    else gesture=null;
  }
  viewer.addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse'&&event.button!==0)return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});viewer.setPointerCapture(event.pointerId);beginGesture();
  });
  viewer.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId)||!gesture)return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});const points=[...pointers.values()];
    if(gesture.type==='pinch'&&points.length>=2&&gesture.distance>0) {
      const [a,b]=points;setZoom(gesture.zoom*Math.hypot(b.x-a.x,b.y-a.y)/gesture.distance,(a.x+b.x)/2,(a.y+b.y)/2);
    } else if(gesture.type==='drag'&&zoom>1) {panX=gesture.panX+points[0].x-gesture.x;panY=gesture.panY+points[0].y-gesture.y;update();}
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])viewer.addEventListener(name,event=>{pointers.delete(event.pointerId);beginGesture();});
  dialog.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'){event.preventDefault();showPhoto(index-1);}
    else if(event.key==='ArrowRight'){event.preventDefault();showPhoto(index+1);}
    else if(event.key==='+'||event.key==='='){event.preventDefault();setZoom(zoom*1.25);}
    else if(event.key==='-'){event.preventDefault();setZoom(zoom/1.25);}
    else if(event.key==='0'){event.preventDefault();setZoom(1);}
  });
  root.append(dialog);dialog.showModal();
  const observer=new ResizeObserver(update);observer.observe(viewer);
  dialog.addEventListener('close',()=>{observer.disconnect();dialog.remove();if(origin?.isConnected)origin.focus();},{once:true});
  showPhoto(index);$('.lightbox-close').focus();
}
