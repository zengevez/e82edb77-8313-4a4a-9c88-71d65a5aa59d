const cropFormats = {
  portrait: {aspect:'square', circular:true, label:'Ana səhifədə dairəvi şəkil'},
  hero: {aspect:'square', label:'Səhifənin əsas şəkli'},
  card: {aspect:'wide', label:'Kartın şəkli'},
  contact: {aspect:'wide', label:'Əlaqə səhifəsinin şəkli'},
  gallery: {aspect:'original', flexible:true, label:'Fotoqalereya şəkli'},
  logo: {aspect:'original', flexible:true, label:'Navbar loqosu'},
  section: {aspect:'original', flexible:true, label:'Məzmun şəkli'}
};
const ratios = {square:1, wide:16/9, standard:4/3, portrait:4/5};
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const finite = (value,fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function cropRectangle(width,height,aspect,zoom=1,x=.5,y=.5) {
  const ratio = Object.hasOwn(ratios,aspect) ? ratios[aspect] : width/height;
  const baseWidth = Math.min(width,height*ratio);
  const baseHeight = baseWidth/ratio;
  const factor = clamp(finite(zoom,1),1,4);
  const cropWidth = baseWidth/factor;
  const cropHeight = baseHeight/factor;
  return {
    x:(width-cropWidth)*clamp(finite(x,.5),0,1),
    y:(height-cropHeight)*clamp(finite(y,.5),0,1),
    width:cropWidth,height:cropHeight
  };
}

function draw(canvas,bitmap,rect,maxSize) {
  const scale = Math.min(1,maxSize/Math.max(rect.width,rect.height));
  canvas.width = Math.max(1,Math.round(rect.width*scale));
  canvas.height = Math.max(1,Math.round(rect.height*scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Şəkil işlənmədi.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap,rect.x,rect.y,rect.width,rect.height,0,0,canvas.width,canvas.height);
}

export async function prepareImage(file) {
  if (file.type && !file.type.startsWith('image/')) throw new Error('Şəkil faylı seçin.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    draw(canvas,bitmap,{x:0,y:0,width:bitmap.width,height:bitmap.height},2000);
    return canvas.toDataURL('image/webp',.88);
  } finally {bitmap.close();}
}

export async function prepareGalleryImage(file) {
  if(file.type&&!file.type.startsWith('image/'))throw new Error('Şəkil faylı seçin.');
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=document.createElement('canvas');
    const rect={x:0,y:0,width:bitmap.width,height:bitmap.height};
    draw(canvas,bitmap,rect,2000);
    const image=canvas.toDataURL('image/webp',.85);
    const imageWidth=canvas.width,imageHeight=canvas.height;
    draw(canvas,bitmap,rect,560);
    return {image,thumbnail:canvas.toDataURL('image/webp',.76),imageWidth,imageHeight};
  } finally {bitmap.close();}
}

export async function galleryThumbnail(source) {
  const response=await fetch(source);if(!response.ok)throw new Error('Şəkil açılmadı.');
  const bitmap=await createImageBitmap(await response.blob());
  try {
    const canvas=document.createElement('canvas');
    draw(canvas,bitmap,{x:0,y:0,width:bitmap.width,height:bitmap.height},560);
    return canvas.toDataURL('image/webp',.76);
  } finally {bitmap.close();}
}

export async function openImageCrop(source,kind='section',previous) {
  const format = cropFormats[kind] || cropFormats.section;
  const response = await fetch(source);
  if (!response.ok) throw new Error('Şəkil açılmadı.');
  const bitmap = await createImageBitmap(await response.blob());
  const allowedAspects = format.flexible ? ['original',...Object.keys(ratios)] : [format.aspect];
  const initialY = format.circular ? .32 : .5;
  const settings = {
    aspect:allowedAspects.includes(previous?.aspect) ? previous.aspect : format.aspect,
    zoom:clamp(finite(previous?.zoom,1),1,4),
    x:clamp(finite(previous?.x,.5),0,1),y:clamp(finite(previous?.y,initialY),0,1)
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'crop-dialog';
  dialog.innerHTML = `<div class="dialog-title"><h2>Şəkli kəs və yerləşdir</h2><button type="button" class="small-button crop-close" aria-label="Bağla">✕</button></div>
    <p class="crop-context"></p>
    <div class="crop-stage"><canvas aria-label="Şəklin kəsilmiş önizləməsi"></canvas></div>
    <p class="crop-note">Şəkli önizləmə üzərində sürüşdürün və ya aşağıdakı tənzimləyicilərdən istifadə edin.</p>
    <div class="crop-settings">
      <label class="crop-aspect">Şəklin nisbəti<select><option value="original">Orijinal</option><option value="square">1:1 — Kvadrat</option><option value="wide">16:9 — Geniş</option><option value="standard">4:3 — Standart</option><option value="portrait">4:5 — Şaquli</option></select></label>
      <label>Böyütmə <output class="crop-zoom-value"></output><input class="crop-zoom" type="range" min="100" max="400" value="100" step="1"></label>
      <label>Üfüqi yerləşdirmə<input class="crop-x" type="range" min="0" max="100" value="50" step="1"></label>
      <label>Şaquli yerləşdirmə<input class="crop-y" type="range" min="0" max="100" value="50" step="1"></label>
    </div>
    <p class="crop-error" role="status"></p>
    <div class="crop-actions"><button type="button" class="small-button crop-reset">Sıfırla</button><button type="button" class="button secondary crop-cancel">Ləğv et</button><button type="button" class="button primary crop-save">Şəkli tətbiq et</button></div>`;
  const $ = selector => dialog.querySelector(selector);
  const canvas = $('canvas');
  $('.crop-context').textContent = format.label;
  if(format.circular) $('.crop-stage').classList.add('crop-circle');
  $('.crop-aspect').hidden = !format.flexible;
  const aspect = $('.crop-aspect select');
  const zoom = $('.crop-zoom');
  const horizontal = $('.crop-x');
  const vertical = $('.crop-y');
  let result = null;
  let drag = null;
  const rect = () => cropRectangle(bitmap.width,bitmap.height,settings.aspect,settings.zoom,settings.x,settings.y);
  function update() {
    const crop = rect();
    draw(canvas,bitmap,crop,600);
    aspect.value=settings.aspect;
    zoom.value=String(Math.round(settings.zoom*100));
    $('.crop-zoom-value').textContent=`${zoom.value}%`;
    horizontal.value=String(Math.round(settings.x*100));
    vertical.value=String(Math.round(settings.y*100));
    horizontal.disabled=bitmap.width-crop.width<.01;
    vertical.disabled=bitmap.height-crop.height<.01;
  }
  aspect.addEventListener('change',()=>{settings.aspect=aspect.value;settings.x=settings.y=.5;update();});
  zoom.addEventListener('input',()=>{settings.zoom=Number(zoom.value)/100;update();});
  horizontal.addEventListener('input',()=>{settings.x=Number(horizontal.value)/100;update();});
  vertical.addEventListener('input',()=>{settings.y=Number(vertical.value)/100;update();});
  canvas.addEventListener('pointerdown',event=>{
    const crop=rect();
    drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:settings.x,y:settings.y,crop};
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const bounds=canvas.getBoundingClientRect();
    const availableX=bitmap.width-drag.crop.width;
    const availableY=bitmap.height-drag.crop.height;
    if(availableX>.01)settings.x=clamp(drag.x-(event.clientX-drag.startX)*drag.crop.width/bounds.width/availableX,0,1);
    if(availableY>.01)settings.y=clamp(drag.y-(event.clientY-drag.startY)*drag.crop.height/bounds.height/availableY,0,1);
    update();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,()=>{drag=null;canvas.classList.remove('dragging');});
  $('.crop-reset').addEventListener('click',()=>{settings.aspect=format.aspect;settings.zoom=1;settings.x=.5;settings.y=initialY;update();});
  for(const selector of ['.crop-close','.crop-cancel']) $(selector).addEventListener('click',()=>dialog.close());
  $('.crop-save').addEventListener('click',()=>{
    try {
      const output=document.createElement('canvas');
      draw(output,bitmap,rect(),kind==='gallery'?2000:1400);
      result={image:output.toDataURL('image/webp',.86),imageSource:source,imageCrop:{...settings},imageWidth:output.width,imageHeight:output.height};
      dialog.close();
    } catch {$('.crop-error').textContent='Şəkli saxlamaq mümkün olmadı.';}
  });
  document.body.append(dialog);
  return new Promise((resolve,reject)=>{
    dialog.addEventListener('close',()=>{bitmap.close();dialog.remove();resolve(result);},{once:true});
    try {update();dialog.showModal();} catch(error){bitmap.close();dialog.remove();reject(error);}
  });
}
