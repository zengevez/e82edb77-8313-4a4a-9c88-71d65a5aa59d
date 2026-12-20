import {escape, imageUrl, pages, loadSite, brandMark, applyBrandFavicon, cardMarkup, cardIconOptions, writingPage, articleUrl, writingCardMarkup, resolveEditorSelection} from './site.js';
import {fontOptions, richContent, sanitizeRich, typographyCss} from './text-format.js';
import {contactFieldTypes, contactFormFor, defaultContactForm, validRecipient} from './contact.js';
import {prepareImage, openImageCrop, prepareGalleryImage, galleryThumbnail} from './image-crop.js';
import {createGalleryBlock, galleryLayouts, galleryLayout, galleryColumns} from './gallery.js';
import {upgradePortfolio, defaultFooter, defaultResume, emptyExperience, emptyArticle, createExperienceBlock, createWritingBlock} from './portfolio-content.js';

const $ = selector => document.querySelector(selector);
const id = () => crypto.randomUUID();
const clone = value => structuredClone(value);
const labels = {text:'Mətn',image:'Şəkil',cards:'Kartlar',gallery:'Fotoqalereya',experience:'Təcrübə',writing:'Yazılar'};
const emptyPage = () => ({id:id(),type:'page',title:'Yeni səhifə',heading:'Yeni səhifə',intro:'',image:'',imageAlt:'',blocks:[]});
let data, published, selected = 'home', selectedArticle=null, base, draftDb;
let saveTimer;
let pendingSave = Promise.resolve();
let cardPreviews=[];
let articleCardPreview=null;
const expandedCards=new WeakSet();
const gallerySelections=new WeakMap();
const galleryUploads=new WeakMap();
let previewKey='';
let previewFragment='';
const status = message => { $('#status').textContent = message; };
const serial = value => JSON.stringify(value);
function resizePreview() {
  const frame = $('.preview-frame');
  const iframe = $('#preview');
  const mobile = frame.classList.contains('mobile');
  const width = mobile ? 390 : 1200;
  const scale = Math.min(1, frame.clientWidth / width);
  if (!scale) return;
  iframe.style.width = `${width}px`;
  iframe.style.height = `${frame.clientHeight / scale}px`;
  iframe.style.transform = `scale(${scale})`;
  iframe.style.left = `${(frame.clientWidth - width * scale) / 2}px`;
}

function validate(value) {
  if (![1,2].includes(value?.version) || !value.profile || typeof value.profile.name !== 'string' || !Array.isArray(value.navigation) || value.home?.id !== 'home') throw new Error('Saytın məlumat formatı uyğun deyil.');
  const ids = new Set();
  for (const page of pages(value)) {
    if (typeof page.id !== 'string' || ids.has(page.id) || typeof page.title !== 'string' || !Array.isArray(page.blocks)) throw new Error('Səhifə məlumatları düzgün deyil.');
    ids.add(page.id);
    if (page.contactForm != null && (!Array.isArray(page.contactForm.fields) || page.contactForm.fields.some(field=>typeof field?.label!=='string'))) throw new Error('Əlaqə formasının məlumatları düzgün deyil.');
    for (const block of page.blocks) if (!labels[block.type] || typeof block.title !== 'string' || (['cards','gallery','experience'].includes(block.type) && !Array.isArray(block.items))) throw new Error('Məzmun bloku düzgün deyil.');
  }
  if(value.version===2&&(!Array.isArray(value.writing?.items)||!Array.isArray(value.footer?.navigationLinks)||!Array.isArray(value.footer?.contactLinks)))throw new Error('Footer və yazı məlumatları düzgün deyil.');
  for (const entry of value.navigation) if (entry.type === 'group') {
    if (ids.has(entry.id) || typeof entry.id !== 'string' || typeof entry.title !== 'string' || !Array.isArray(entry.children)) throw new Error('Menyu məlumatları düzgün deyil.');
    ids.add(entry.id);
  }
  return value;
}
function openDb() {
  return new Promise((resolve,reject) => {const request = indexedDB.open('teacher-portfolio',1); request.onupgradeneeded = () => request.result.createObjectStore('draft'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);});
}
function storage(mode, action) {
  return new Promise((resolve,reject) => {const tx = draftDb.transaction('draft',mode); const request = action(tx.objectStore('draft')); tx.oncomplete = () => resolve(request.result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);});
}
function save() {
  clearTimeout(saveTimer);
  status('Saxlanılır…');
  saveTimer = setTimeout(saveDraft,200);
}
function saveDraft() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  pendingSave = storage('readwrite',store => store.put({data,base},'current'))
    .then(()=>status('Qaralama saxlanıldı'))
    .catch(()=>status('Qaralama saxlanmadı. Dəyişiklikləri yayımlayın.'));
  return pendingSave;
}
function preview() {
  $('#admin-brand-mark').innerHTML=brandMark(data.profile);
  applyBrandFavicon(data.profile);
  const validIds=new Set(pages(data).map(page=>page.id));
  for(const card of cardPreviews)card.node.innerHTML=cardMarkup(card.item,card.index,validIds,{preview:true});
  if(articleCardPreview)articleCardPreview.node.innerHTML=writingCardMarkup(articleCardPreview.article,data.writing.items.indexOf(articleCardPreview.article),data);
  const currentKey=`${selected}:${selectedArticle||''}`;
  $('#preview').contentWindow.postMessage({type:'portfolio-preview',data,id:validIds.has(selected)?selected:'home',articleId:validIds.has(selected)?selectedArticle:null,fragment:previewFragment,scrollToFooter:selected==='footer',scrollToTop:previewKey!==currentKey},location.origin);
  previewFragment='';
  previewKey=currentKey;
}
function changed(rebuild = false) { save(); if(rebuild) render(); else preview(); }
function select(key,articleId=null,fragment='') {
  const route=resolveEditorSelection(data,key,articleId);
  const routeChanged=selected!==route.pageId||selectedArticle!==route.articleId;
  selected=route.pageId;selectedArticle=route.articleId;previewFragment=fragment||'';previewKey='';
  render();
  if(routeChanged)window.scrollTo(0,0);
  $('#page-list .page-row.active')?.scrollIntoView({block:'nearest'});
}
function locate(key) {
  if (key==='home') return {item:data.home};
  for (const entry of data.navigation) {
    if(entry.id===key) return {item:entry,list:data.navigation};
    if(entry.type==='group') {const child=entry.children.find(item=>item.id===key); if(child) return {item:child,list:entry.children,parent:entry};}
  }
  return {};
}
function move(list,index,direction) {const target=index+direction;if(target<0||target>=list.length)return;[list[index],list[target]]=[list[target],list[index]];changed(true);}
function button(title, callback, cls='small-button') {const element=document.createElement('button');element.type='button';element.className=cls;element.textContent=title;element.addEventListener('click',callback);return element;}
const sidebarIcons = {
  home:'<path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/>',
  about:'<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2z"/>',
  group:'<path d="M3 7V5a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="m9 13 3 3 3-3"/>',
  lessons:'<path d="M12 6C9.4 4 6.2 3.8 3 5v14c3.2-1.2 6.4-1 9 1 2.6-2 5.8-2.2 9-1V5c-3.2-1.2-6.4-1-9 1zm0 0v14"/>',
  methods:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8M7 12l3-3 3 3 4-4"/>',
  development:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7"/><path d="m10 9 1.25 1.25L14 7.5"/>',
  gallery:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 3-4 6 6"/>',
  writing:'<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6"/><path d="m3 19 2-2"/>',
  footer:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18m-12 0v5m6-5v5"/>',
  contact:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  page:'<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6"/>',
  profile:'<circle cx="12" cy="8" r="3"/><path d="M4 20v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2z"/><path d="m18 6 2 2m-2 0 2-2"/>'
};
function sidebarIcon(name) {
  const icon=document.createElement('span');icon.className='page-icon';icon.setAttribute('aria-hidden','true');
  const path=sidebarIcons[name] || sidebarIcons.page;
  icon.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  return icon;
}
function pageButton(item, callback, cls='page-name') {
  const control=button('',callback,cls);
  control.append(sidebarIcon(item.type==='group'?'group':item.id),element('span','page-label',item.title));
  return control;
}
function sideRow(item,list,child=false) {
  const row=document.createElement('div');row.className=`page-row ${child?'child-row':''} ${selected===item.id&&!selectedArticle?'active':''}`;
  row.classList.toggle('article-parent',selected===item.id&&Boolean(selectedArticle));
  const control=pageButton(item,()=>select(item.id));
  control.setAttribute('aria-current',selected===item.id&&!selectedArticle?'page':'false');row.append(control);
  if(list) {const index=list.indexOf(item);for(const [direction,sign] of [[-1,'↑'],[1,'↓']]) {const control=button(sign,()=>move(list,index,direction),'move');control.disabled=index+direction<0||index+direction>=list.length;control.setAttribute('aria-label',direction===-1?'Yuxarı köçür':'Aşağı köçür');row.append(control);}}
  $('#page-list').append(row);
}
function articleRows(pageId,nested=false) {
  if(pageId!==writingPage(data).id)return;
  for(const article of data.writing.items) {
    const row=element('div',`page-row child-row article-row ${nested?'article-nested':''} ${selectedArticle===article.id?'active':''}`);
    const control=button('',()=>select(pageId,article.id),'page-name');
    control.append(sidebarIcon('writing'),element('span','page-label',article.title||'Yeni yazı'));
    control.setAttribute('aria-current',selectedArticle===article.id?'page':'false');
    row.append(control);$('#page-list').append(row);
  }
}
function renderList() {
  $('#page-list').replaceChildren();
  const profileButton=$('#profile-button');
  profileButton.replaceChildren(sidebarIcon('profile'),element('span','page-label','Ümumi məlumat'));
  profileButton.classList.toggle('active',selected==='profile');
  const footerButton=$('#footer-button');footerButton.replaceChildren(sidebarIcon('footer'),element('span','page-label','Alt hissə (footer)'));footerButton.classList.toggle('active',selected==='footer');sideRow(data.home);articleRows('home');
  for(const entry of data.navigation){sideRow(entry,data.navigation);if(entry.type==='group')entry.children.forEach(child=>{sideRow(child,entry.children,true);articleRows(child.id,true);});else articleRows(entry.id);}
}
function element(tag,cls='',content='') {const node=document.createElement(tag);node.className=cls;node.textContent=content;return node;}
function field(parent,object,key,label,{textarea=false,options,callback,type='text'}={}) {
  const wrapper=element('label','',label);const input=document.createElement(options?'select':textarea?'textarea':'input');
  if (!options && !textarea) input.type=type;
  if(options)for(const [value,name] of options){const option=element('option','',name);option.value=value;input.append(option);}
  input.value=object[key]??'';input.addEventListener(options?'change':'input',()=>{object[key]=input.value;callback?.();changed();});wrapper.append(input);parent.append(wrapper);return input;
}
function settingField(parent, settings, key, label, spec, refresh = changed) {
  const wrapper = element('label','style-field',label);
  const input = document.createElement(spec.options ? 'select' : 'input');
  if (spec.options) {
    for (const [value,name] of spec.options) {
      const option = element('option','',name); option.value=value; input.append(option);
    }
  } else {
    input.type = spec.type || 'text';
    if (spec.min != null) input.min=spec.min;
    if (spec.max != null) input.max=spec.max;
    if (spec.step != null) input.step=spec.step;
    input.placeholder=spec.placeholder || '';
  }
  input.value=settings[key]??spec.fallback??'';
  input.addEventListener('input',()=>{settings[key]=input.value;refresh();});
  wrapper.append(input);parent.append(wrapper);
  return input;
}

function collapsible(parent,label,cls='design-settings') {
  const details=element('details',cls);
  details.append(element('summary','',label));
  parent.append(details);
  return details;
}

function richField(parent, object, key, label, {inline=false, kind='body', callback}={}) {
  const wrapper=element('div','rich-field');
  wrapper.append(element('div','field-label',label));
  const toolbar=element('div','text-toolbar');
  toolbar.setAttribute('role','toolbar'); toolbar.setAttribute('aria-label',`${label} formatlama alətləri`);
  const editor=element('div',`rich-editable rich-content ${kind==='heading'?'heading-editable':''}`);
  editor.contentEditable='true'; editor.setAttribute('role','textbox');
  editor.setAttribute('aria-label',label); editor.setAttribute('aria-multiline','true');
  editor.dataset.placeholder=label+' daxil edin…';
  editor.innerHTML=richContent(object,key,inline);
  object.typography ??= {};
  const settings=object.typography[key] ??= {};
  let range=null;
  const stateButtons=[];
  const updateAppearance=()=>{editor.style.cssText=typographyCss(settings);};
  updateAppearance();

  function rememberSelection() {
    const selection=window.getSelection();
    if (!selection?.rangeCount || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return;
    range=selection.getRangeAt(0).cloneRange();
    for (const [control,command] of stateButtons) {
      const active=document.queryCommandState(command);
      control.setAttribute('aria-pressed',String(active));
    }
  }
  function restoreSelection() {
    editor.focus();
    const selection=window.getSelection();
    if (!range || !editor.contains(range.startContainer) || !editor.contains(range.endContainer)) {
      range=document.createRange();range.selectNodeContents(editor);range.collapse(false);
    }
    selection.removeAllRanges();selection.addRange(range);
  }
  function commit() {
    object.rich ??= {};
    object.rich[key]=sanitizeRich(editor.innerHTML,inline);
    object[key]=editor.innerText.trim();
    callback?.(); changed();
    rememberSelection();
  }
  function command(name,value=null) {
    restoreSelection();
    document.execCommand('styleWithCSS',false,true);
    document.execCommand(name,false,value);
    commit();
  }
  function tool(title, glyph, action, stateCommand) {
    const control=button(glyph,action,'text-tool');
    control.title=title;control.setAttribute('aria-label',title);
    control.addEventListener('mousedown',event=>event.preventDefault());
    if(stateCommand){control.setAttribute('aria-pressed','false');stateButtons.push([control,stateCommand]);}
    toolbar.append(control);return control;
  }
  function toolSelect(label, options, action) {
    const select=document.createElement('select');select.title=label;select.setAttribute('aria-label',label);
    const placeholder=element('option','',label);placeholder.value='';select.append(placeholder);
    for (const [value,name] of options) {const option=element('option','',name);option.value=value;select.append(option);}
    select.addEventListener('mousedown',rememberSelection);
    select.addEventListener('change',()=>{if(select.value) action(select.value);select.value='';});
    toolbar.append(select);
  }
  function toolColor(label, initial, action) {
    const picker=document.createElement('input');picker.type='color';picker.value=initial;
    picker.title=label;picker.setAttribute('aria-label',label);
    picker.addEventListener('mousedown',rememberSelection);
    picker.addEventListener('change',()=>action(picker.value));
    const control=element('span','toolbar-color');control.append(element('span','',label),picker);toolbar.append(control);
  }

  tool('Qalın','B',()=>command('bold'),'bold').classList.add('tool-bold');
  tool('Maili','I',()=>command('italic'),'italic').classList.add('tool-italic');
  tool('Altıxətli','U',()=>command('underline'),'underline').classList.add('tool-underline');
  tool('Üstüxətli','S',()=>command('strikeThrough'),'strikeThrough').classList.add('tool-strike');
  toolSelect('Şrift',fontOptions.filter(([value])=>value),value=>command('fontName',value));
  toolSelect('Ölçü',[['1','10 px'],['2','13 px'],['3','16 px'],['4','18 px'],['5','24 px'],['6','32 px'],['7','48 px']],value=>command('fontSize',value));
  toolColor('Mətn rəngi','#25372e',value=>command('foreColor',value));
  toolColor('Vurğu','#fff0ad',value=>command('hiliteColor',value));
  if(!inline) {
    tool('Sol tərəfə düzləndir','⇤',()=>command('justifyLeft'),'justifyLeft');
    tool('Ortala','≡',()=>command('justifyCenter'),'justifyCenter');
    tool('Sağ tərəfə düzləndir','⇥',()=>command('justifyRight'),'justifyRight');
    tool('Hər iki tərəfə düzləndir','☰',()=>command('justifyFull'),'justifyFull');
    tool('Nöqtəli siyahı','• ≡',()=>command('insertUnorderedList'),'insertUnorderedList');
    tool('Nömrəli siyahı','1. ≡',()=>command('insertOrderedList'),'insertOrderedList');
    toolSelect('Abzas',[['p','Adi abzas'],['h2','Böyük başlıq'],['h3','Alt başlıq'],['h4','Kiçik başlıq'],['blockquote','Sitat']],value=>command('formatBlock',value));
  }
  tool('Formatı təmizlə','Tx',()=>command('removeFormat'));
  tool('Geri qaytar','↶',()=>command('undo'));
  tool('İrəli qaytar','↷',()=>command('redo'));
  editor.addEventListener('input',commit);
  for(const event of ['keyup','mouseup','focus']) editor.addEventListener(event,rememberSelection);
  editor.addEventListener('paste',event=>{event.preventDefault();document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));commit();});
  editor.addEventListener('drop',event=>event.preventDefault());
  wrapper.append(toolbar,editor);
  wrapper.append(element('p','rich-help','Mətnin hissəsini seçib formatlayın və ya aşağıdan bütün mətnin görünüşünü dəyişin.'));
  const panel=collapsible(wrapper,'Bütün mətnin dizaynı');
  const grid=element('div','style-grid');panel.append(grid);
  const refresh=()=>{updateAppearance();changed();};
  const controls=[];
  const options=[
    ['font','Şrift',{options:fontOptions}],['size','Ölçü (px)',{type:'number',min:10,max:100,placeholder:'Avtomatik'}],
    ['color','Mətn rəngi',{type:'color',fallback:'#25372e'}],['background','Fon rəngi',{type:'color',fallback:'#fffefa'}],
    ['weight','Qalınlıq',{options:[['','Avtomatik'],['400','Normal'],['500','Orta'],['600','Yarı qalın'],['700','Qalın'],['800','Çox qalın']]}],
    ['italic','Maililik',{options:[['','Avtomatik'],['normal','Normal'],['italic','Maili']]}],
    ['align','Düzülüş',{options:[['','Avtomatik'],['left','Sol'],['center','Mərkəz'],['right','Sağ'],['justify','Hər iki tərəf']]}],
    ['lineHeight','Sətir aralığı',{type:'number',min:1,max:3,step:.1,placeholder:'Avtomatik'}],
    ['spacing','Hərf aralığı (px)',{type:'number',min:-2,max:10,step:.5,placeholder:'Avtomatik'}]
  ];
  for(const [key,name,spec] of options) controls.push([settingField(grid,settings,key,name,spec,refresh),key,spec]);
  panel.append(button('Mətn dizaynını sıfırla',()=>{for(const [input,key,spec] of controls){delete settings[key];input.value=spec.fallback??'';}refresh();}));
  parent.append(wrapper);
}

function blockDesign(parent,block,isCard=false) {
  const label=isCard?'Kartın dizaynı':'Bölmənin dizaynı';
  const panel=collapsible(parent,label);
  const grid=element('div','style-grid');panel.append(grid);
  const settings=block.appearance??={};
  const options=[
    ['background','Fon rəngi',{type:'color',fallback:'#fffefa'}],['border','Çərçivə rəngi',{type:'color',fallback:'#dce2d8'}],
    ['padding','Daxili boşluq (px)',{type:'number',min:0,max:70,placeholder:'Avtomatik'}],['radius','Künc radiusu (px)',{type:'number',min:0,max:40,placeholder:'Avtomatik'}],
    ['shadow','Kölgə',{options:[['','Avtomatik'],['soft','Yumşaq'],['none','Kölgəsiz']]}]
  ];
  if(!isCard)options.splice(4,0,['width','Maksimum en (px)',{type:'number',min:320,max:1160,placeholder:'Avtomatik'}]);
  const inputs=options.map(([key,label,spec])=>[settingField(grid,settings,key,label,spec),key,spec]);
  panel.append(button(`${isCard?'Kartın':'Bölmənin'} dizaynını sıfırla`,()=>{for(const [input,key,spec] of inputs){delete settings[key];input.value=spec.fallback??'';}changed();}));
}
function imageEditor(parent,object,kind='section') {
  const wrapper=element('div','image-editor');
  const thumbnail=element('div',`image-thumb image-thumb-${kind}`);
  const control=element('div','image-controls');
  const actions=element('div','row-actions');
  const label=element('label','','Şəkil yüklə');
  const input=document.createElement('input');input.type='file';input.accept='image/*';label.append(input);
  const feedback=element('p','image-feedback');feedback.setAttribute('role','status');control.append(label,actions,feedback);
  let busy=false;
  const edit=button('Kəsimi dəyiş',()=>crop());
  const remove=button('Şəkli sil',()=>{object.image='';delete object.imageSource;delete object.imageCrop;delete object.thumbnail;delete object.imageWidth;delete object.imageHeight;changed(true);},'small-button danger');
  function update() {
    const hasImage=Boolean(imageUrl(object.image));
    thumbnail.innerHTML=hasImage?`<img src="${imageUrl(object.image)}" alt="Şəkil önizləməsi">`:'Şəkil əlavə et';
    edit.disabled=remove.disabled=!hasImage||busy;
    input.disabled=busy;
  }
  async function crop(file) {
    if(busy)return;
    busy=true;feedback.textContent='Şəkil hazırlanır…';update();
    try {
      const source=file?await prepareImage(file):(object.imageSource||object.image);
      if(!source)return;
      const result=await openImageCrop(source,kind,file?null:object.imageCrop);
      if(result) {
        if(kind==='gallery')result.thumbnail=await galleryThumbnail(result.image);
        Object.assign(object,result);
        if(file&&!object.imageAlt)object.imageAlt=file.name.replace(/\.[^.]+$/,'');
        changed(true);
      }
    } catch {feedback.textContent='Şəkli açmaq mümkün olmadı. Başqa fayl seçin.';}
    finally {busy=false;input.value='';if(feedback.textContent==='Şəkil hazırlanır…')feedback.textContent='';update();}
  }
  input.addEventListener('change',()=>{if(input.files[0])crop(input.files[0]);});
  actions.append(edit,remove);wrapper.append(thumbnail,control);parent.append(wrapper);
  field(parent,object,'imageAlt','Şəklin təsviri (əlçatanlıq)');update();
}
function editorCard(parent,title) {const card=element('section','editor-card');if(title)card.append(element('h2','',title));parent.append(card);return card;}
function renderProfile(editor) {
  editor.append(element('h1','','Ümumi məlumat'),element('p','hint','Saytın başlığını, müəllim məlumatlarını və alt hissəsini redaktə edin.'));
  const card=editorCard(editor,'Müəllim məlumatları');
  richField(card,data.profile,'name','Ad və soyad',{inline:true,kind:'heading'});
  for(const [key,label] of [['role','Peşə / ixtisas'],['location','Məkan'],['email','E-poçt']])field(card,data.profile,key,label);
  const logoCard=editorCard(editor,'Navbar loqosu');
  const brand=data.profile.brand??={mode:'initial',text:'',image:'',imageAlt:''};
  logoCard.append(element('p','hint','Adın solunda görünən loqonu dəyişin. Hərf, şəxsi loqo və ya loqosuz görünüş seçə bilərsiniz.'));
  field(logoCard,brand,'mode','Loqonun növü',{options:[['initial','Hərf və ya qısa mətn'],['image','Şəkil və ya loqo'],['hidden','Loqonu göstərmə']],callback:render});
  if(brand.mode==='image') imageEditor(logoCard,brand,'logo');
  if(brand.mode==='initial') {
    const input=field(logoCard,brand,'text','Loqodakı hərflər');
    input.maxLength=4;
    input.placeholder=data.profile.name.trim().charAt(0);
    logoCard.append(element('p','hint','Boş saxlanılsa, adın ilk hərfi avtomatik göstərilir.'));
  }
  renderResumeEditor(editor);
}
function fileEditor(parent,object,label) {
  const wrapper=element('div','file-editor');
  const uploadLabel=element('label','',label);const upload=document.createElement('input');upload.type='file';upload.accept='application/pdf,.pdf';uploadLabel.append(upload);wrapper.append(uploadLabel);
  if(object.file)wrapper.append(element('p','hint',object.fileName||'PDF'),button('PDF faylını sil',()=>{delete object.file;delete object.fileName;changed(true);},'small-button danger'));
  upload.addEventListener('change',()=>{const file=upload.files[0];if(!file)return;if(file.type!=='application/pdf'&&!/\.pdf$/i.test(file.name)){status('PDF faylı seçin.');return;}const reader=new FileReader();reader.onload=()=>{object.file=String(reader.result).replace(/^data:[^;]+;/,'data:application/pdf;');object.fileName=file.name;changed(true);};reader.onerror=()=>status('Fayl oxunmadı.');reader.readAsDataURL(file);});
  parent.append(wrapper);
}
function renderResumeEditor(parent) {
  const resume=data.profile.resume??=defaultResume();
  const card=editorCard(parent,'Tam CV / Resume');
  card.append(element('p','hint','PDF faylını yükləyin və ya xarici CV keçidini əlavə edin. CV təcrübə bölməsində göstərilir.'));
  field(card,resume,'label','Düymənin yazısı').placeholder='Tam CV';
  fileEditor(card,resume,'CV faylını yüklə');
  field(card,resume,'url','Xarici CV keçidi (https://)');
  checkField(card,resume,'showNavbar','CV keçidini navbarda göstər');
}
function footerLinkEditor(parent,links,item,index) {
  const card=element('div','item-editor');const header=element('div','block-heading');header.append(element('strong','',`Keçid ${index+1}`));
  const controls=element('div','row-actions');controls.append(button('↑',()=>move(links,index,-1)),button('↓',()=>move(links,index,1)),button('Sil',()=>{links.splice(index,1);changed(true);},'small-button danger'));header.append(controls);card.append(header);
  field(card,item,'label','Görünən yazı');
  field(card,item,'target','Saytdakı səhifə',{options:[['','Xarici keçid'],...pages(data).map(page=>[page.id,page.title])]});
  field(card,item,'url','Keçid ünvanı').placeholder='https://… və ya mailto:…';
  parent.append(card);
}
function renderFooter(editor) {
  const footer=data.footer??=defaultFooter();
  editor.append(element('h1','','Alt hissə (footer)'),element('p','hint','Saytın bütün səhifələrində görünən alt hissəni burada idarə edin.'));
  const brand=editorCard(editor,'Ad, loqo və məlumat');
  field(brand,footer,'title','Footerdə görünən ad').placeholder=data.profile.name;
  field(brand,footer,'logoMode','Footer loqosu',{options:[['navbar','Navbar loqosu ilə eyni'],['image','Ayrıca şəkil'],['none','Loqonu göstərmə']],callback:render});
  if(footer.logoMode==='image')imageEditor(brand,footer.logo??={image:'',imageAlt:''},'logo');
  richField(brand,data.profile,'footer','Alt hissənin mətni');
  const nav=editorCard(editor,'Səhifə keçidləri');
  richField(nav,footer,'navigationHeading','Sütunun başlığı',{inline:true,kind:'heading'});
  field(nav,footer,'navigationMode','Səhifələrin göstərilməsi',{options:[['all','Bütün səhifələr avtomatik'],['custom','Seçilmiş keçidlər'],['hidden','Sütunu gizlət']],callback:render});
  if(footer.navigationMode==='custom') {
    footer.navigationLinks.forEach((item,index)=>footerLinkEditor(nav,footer.navigationLinks,item,index));
    nav.append(button('+ Keçid əlavə et',()=>{footer.navigationLinks.push({label:'',target:'home',url:''});changed(true);},'button secondary'));
  }
  const contact=editorCard(editor,'Əlaqə keçidləri');
  richField(contact,footer,'contactHeading','Sütunun başlığı',{inline:true,kind:'heading'});
  checkField(contact,footer,'showEmail','E-poçtu göstər');
  field(contact,footer,'email','E-poçt (istəyə görə)').placeholder=data.profile.email||'ad@numune.az';
  checkField(contact,footer,'showResume','CV keçidini göstər');
  field(contact,footer,'resumeLabel','CV keçidinin yazısı');
  footer.contactLinks.forEach((item,index)=>footerLinkEditor(contact,footer.contactLinks,item,index));
  contact.append(button('+ Əlaqə keçidi əlavə et',()=>{footer.contactLinks.push({label:'',target:'',url:''});changed(true);},'button secondary'));
  const bottom=editorCard(editor,'Alt sətir və dizayn');
  field(bottom,footer,'copyright','Müəllif hüququ mətni');bottom.append(element('p','hint','{year} avtomatik cari ili, {name} müəllimin adını göstərir.'));
  richField(bottom,footer,'note','Sağ tərəfdəki qeyd',{inline:true});
  const grid=element('div','style-grid');bottom.append(grid);const style=footer.appearance??={};
  for(const [key,label,fallback] of [['background','Fon rəngi','#e8ede5'],['textColor','Mətn rəngi','#637268'],['linkColor','Keçid rəngi','#637268'],['headingColor','Başlıq rəngi','#25372e'],['border','Çərçivə rəngi','#dce2d8']])settingField(grid,style,key,label,{type:'color',fallback});
  settingField(grid,style,'padding','Daxili boşluq (px)',{type:'number',min:0,max:70,placeholder:'Avtomatik'});
  bottom.append(button('Footer dizaynını sıfırla',()=>{footer.appearance={};changed(true);}));
}
function portraitBadgeEditor(editor,page) {
  const card=editorCard(editor,'Şəklin ətrafındakı yazılar');
  card.append(element('p','hint','Dairəvi şəklin ətrafındakı nömrələri və yazıları əlavə edin, dəyişin və sıralayın.'));
  const badges=page.portraitBadges??=[];
  badges.forEach((badge,index)=>{
    const item=element('div','item-editor');const header=element('div','block-heading');header.append(element('strong','',`Yazı ${index+1}`));const controls=element('div','row-actions');controls.append(button('↑',()=>move(badges,index,-1)),button('↓',()=>move(badges,index,1)),button('Sil',()=>{badges.splice(index,1);changed(true);},'small-button danger'));header.append(controls);item.append(header);
    richField(item,badge,'number','Nömrə',{inline:true});richField(item,badge,'text','Görünən yazı',{inline:true});blockDesign(item,badge,true);card.append(item);
  });
  card.append(button('+ Nömrəli yazı əlavə et',()=>{badges.push({number:String(badges.length+1).padStart(2,'0'),text:'Yeni yazı'});changed(true);},'button secondary'));
}
function renderGroup(editor,group) {
  editor.append(element('h1','','Açılan menyu'),element('p','hint','Bu menyunun içərisində bir neçə səhifə yerləşdirə bilərsiniz.'));
  const card=editorCard(editor,'Menyu məlumatları');field(card,group,'title','Menyu adı',{callback:renderList});
  card.append(button('+ Alt səhifə əlavə et',()=>{const page=emptyPage();group.children.push(page);selected=page.id;changed(true);},'button primary'));
  for(const child of group.children)card.append(pageButton(child,()=>select(child.id),'side-link page-name'));
  card.append(button('Menyunu sil',()=>{if(!confirm('Menyu və daxilindəki bütün səhifələr silinsin?'))return;data.navigation.splice(data.navigation.indexOf(group),1);selected='home';changed(true);},'small-button danger'));
}
function itemEditor(container,block,item,index) {
  const isCard=block.type==='cards';
  const card=element('div',`item-editor${isCard?' card-editor':''}`);
  const actions=element('div','block-heading');actions.append(element('strong','',`${isCard?'Kart':'Şəkil'} ${index+1}`));
  const controls=element('div','row-actions');controls.append(button('↑',()=>move(block.items,index,-1)),button('↓',()=>move(block.items,index,1)),button('Sil',()=>{if(confirm(`${isCard?'Kart':'Şəkil'} silinsin?`)){block.items.splice(index,1);changed(true);}},'small-button danger'));actions.append(controls);card.append(actions);
  let fields=card;
  if(isCard) {
    const visual=element('div','rendered-card-preview');visual.inert=true;
    card.append(visual);
    cardPreviews.push({node:visual,item,index,editor:card});
    fields=collapsible(card,'Kartı redaktə et','card-edit-settings');
    fields.open=expandedCards.has(item);
    fields.addEventListener('toggle',()=>{if(fields.open)expandedCards.add(item);else expandedCards.delete(item);});
  }
  richField(fields,item,'title','Başlıq',{inline:true,kind:'heading'});
  richField(fields,item,'text','Mətn');imageEditor(fields,item,'card');
  if(isCard) {
    const iconChoice={value:item.icon||'auto'};
    const iconInput=field(fields,iconChoice,'value','Kartın ikonu',{options:cardIconOptions,callback:()=>{item.icon=iconChoice.value;}});
    iconInput.disabled=Boolean(imageUrl(item.image));
    fields.append(element('p','hint','Şəkil əlavə edildikdə kartın ikonu yerinə şəkil göstərilir.'));
    blockDesign(fields,item,true);
    field(fields,item,'target','Keçid ediləcək səhifə',{options:[['','Keçid yoxdur'],...pages(data).map(page=>[page.id,page.title])]});
    field(fields,item,'linkLabel','Səhifə keçidinin mətni').placeholder='Ətraflı oxu';
    field(fields,item,'url','Xarici resursun keçidi (https://)');
    field(fields,item,'resourceLabel','Resurs keçidinin mətni').placeholder='Resursa bax';
    const label=element('label','','PDF materialı əlavə et');
    const upload=document.createElement('input');upload.type='file';upload.accept='application/pdf,.pdf';label.append(upload);fields.append(label);
    field(fields,item,'downloadLabel','PDF düyməsinin mətni').placeholder='PDF yüklə';
    if(item.file)fields.append(element('p','hint',item.fileName),button('PDF faylını sil',()=>{delete item.file;delete item.fileName;changed(true);}));
    upload.addEventListener('change',()=>{
      const file=upload.files[0];if(!file)return;
      if(file.type!=='application/pdf'){status('PDF faylı seçin.');return;}
      const reader=new FileReader();reader.onload=()=>{item.file=reader.result;item.fileName=file.name;changed(true);};reader.onerror=()=>status('Fayl oxunmadı.');reader.readAsDataURL(file);
    });
  }
  container.append(card);
}
function newCard() {return {title:'Yeni kart',text:'',image:'',imageAlt:'',target:'',icon:'auto'};}
function galleryEditor(card,block) {
  const uploadState=galleryUploads.get(block)||{busy:false,message:''};galleryUploads.set(block,uploadState);
  const drop=element('div','gallery-dropzone');
  const uploadLabel=element('label','gallery-upload-label');
  uploadLabel.append(sidebarIcon('gallery'),element('strong','','Şəkilləri əlavə et'),element('span','','Bir və ya bir neçə şəkil seçin, yaxud buraya sürükləyin. Tək şəkil seçildikdə kəsmə pəncərəsi açılır.'));
  const upload=document.createElement('input');upload.type='file';upload.accept='image/*';upload.multiple=true;upload.disabled=uploadState.busy;uploadLabel.append(upload);drop.append(uploadLabel);card.append(drop);
  const feedback=element('p','gallery-upload-feedback',uploadState.message);feedback.setAttribute('role','status');card.append(feedback);
  async function addImages(files) {
    if(uploadState.busy||!files.length)return;
    uploadState.busy=true;upload.disabled=true;drop.classList.add('is-busy');
    const added=[];let failed=0;let cancelled=false;
    for(const [index,file] of files.entries()) {
      uploadState.message=`Şəkil hazırlanır: ${index+1} / ${files.length}`;feedback.textContent=uploadState.message;
      try {
        let images=await prepareGalleryImage(file);
        if(files.length===1) {
          const crop=await openImageCrop(images.image,'gallery');
          if(!crop){cancelled=true;continue;}
          if(crop.imageCrop.aspect!=='original'||crop.imageCrop.zoom!==1)images={...crop,thumbnail:await galleryThumbnail(crop.image)};
        }
        added.push({...images,title:'',text:'',imageAlt:file.name.replace(/\.[^.]+$/,'')});
      } catch {failed++;}
    }
    block.items.push(...added);uploadState.busy=false;
    uploadState.message=cancelled?'Şəkil əlavə edilmədi.':`${added.length} şəkil əlavə edildi.${failed?` ${failed} fayl oxunmadı.`:''}`;
    if(files.length===1&&added.length)gallerySelections.set(block,added[0]);
    changed(true);
    if(files.length===1&&added.length)requestAnimationFrame(()=>document.getElementById(`gallery-edit-${block.id}`)?.scrollIntoView({block:'nearest'}));
  }
  upload.addEventListener('change',()=>{const files=[...upload.files];upload.value='';addImages(files);});
  drop.addEventListener('dragover',event=>{if(!event.dataTransfer.types.includes('Files'))return;event.preventDefault();drop.classList.add('drag-over');});
  drop.addEventListener('dragleave',()=>drop.classList.remove('drag-over'));
  drop.addEventListener('drop',event=>{if(!event.dataTransfer.files.length)return;event.preventDefault();drop.classList.remove('drag-over');addImages([...event.dataTransfer.files]);});
  const settings=collapsible(card,'Qalereya görünüşü');
  const layout={value:galleryLayout(block)};field(settings,layout,'value','Şəkillərin düzülüşü',{options:galleryLayouts,callback:()=>{block.galleryLayout=layout.value;}});
  const columns={value:String(galleryColumns(block))};field(settings,columns,'value','Masaüstündə sütun sayı',{options:[['2','2 sütun'],['3','3 sütun'],['4','4 sütun']],callback:()=>{block.galleryColumns=Number(columns.value);}});
  if(block.showCaptions==null)block.showCaptions=true;checkField(settings,block,'showCaptions','Şəkil başlıqlarını və təsvirlərini göstər');
  const header=element('div','gallery-manager-header');header.append(element('h3','',`Şəkillər (${block.items.length})`),element('p','hint','Redaktə etmək üçün şəkli seçin. Sürüşdürərək və ya oxlarla sıranı dəyişdirin.'));card.append(header);
  const grid=element('div','gallery-admin-grid');card.append(grid);
  let selectedPhoto=gallerySelections.get(block);
  if(!block.items.includes(selectedPhoto))selectedPhoto=null;
  let draggedIndex=null;
  function selectPhoto(item) {
    gallerySelections.set(block,item);render();
    requestAnimationFrame(()=>document.getElementById(`gallery-edit-${block.id}`)?.scrollIntoView({block:'nearest'}));
  }
  block.items.forEach((item,index)=>{
    const tile=element('div',`gallery-admin-tile ${item===selectedPhoto?'active':''}`);
    tile.draggable=true;tile.dataset.index=String(index);
    const selectButton=button('',()=>selectPhoto(item),'gallery-admin-photo');selectButton.setAttribute('aria-label',`${index+1}. şəkli redaktə et`);
    const src=imageUrl(item.thumbnail)||imageUrl(item.image);
    if(src){const img=document.createElement('img');img.src=item.thumbnail&&imageUrl(item.thumbnail)?item.thumbnail:item.image;img.alt=item.imageAlt||item.title||'Foto';img.loading='lazy';img.draggable=false;selectButton.append(img);}
    else selectButton.append(element('span','gallery-admin-placeholder','▧'));
    selectButton.append(element('span','gallery-order',String(index+1)));tile.append(selectButton);
    const name=element('span','gallery-admin-name',item.title||item.imageAlt||`Şəkil ${index+1}`);tile.append(name);
    const actions=element('div','gallery-tile-actions');
    const up=button('←',()=>move(block.items,index,-1));up.disabled=index===0;up.title='Əvvələ köçür';up.setAttribute('aria-label','Əvvələ köçür');
    const down=button('→',()=>move(block.items,index,1));down.disabled=index===block.items.length-1;down.title='Sonraya köçür';down.setAttribute('aria-label','Sonraya köçür');
    actions.append(up,down,button('Sil',()=>{if(!confirm('Bu şəkil silinsin?'))return;block.items.splice(index,1);if(gallerySelections.get(block)===item)gallerySelections.delete(block);changed(true);},'small-button danger'));tile.append(actions);
    tile.addEventListener('dragstart',event=>{draggedIndex=index;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(index));tile.classList.add('dragging');});
    tile.addEventListener('dragend',()=>{draggedIndex=null;grid.querySelectorAll('.dragging,.drag-target').forEach(node=>node.classList.remove('dragging','drag-target'));});
    tile.addEventListener('dragover',event=>{if(draggedIndex==null||draggedIndex===index)return;event.preventDefault();event.dataTransfer.dropEffect='move';tile.classList.add('drag-target');});
    tile.addEventListener('dragleave',()=>tile.classList.remove('drag-target'));
    tile.addEventListener('drop',event=>{if(draggedIndex==null||draggedIndex===index)return;event.preventDefault();const [moved]=block.items.splice(draggedIndex,1);block.items.splice(index,0,moved);changed(true);});
    grid.append(tile);
  });
  if(!block.items.length)grid.append(element('p','gallery-manager-empty','Qalereya boşdur. İlk şəkilləri yuxarıdan əlavə edin.'));
  if(selectedPhoto) {
    const panel=element('div','gallery-edit-panel');panel.id=`gallery-edit-${block.id}`;
    const heading=element('div','block-heading');heading.append(element('h3','','Şəkli redaktə et'),button('Bağla',()=>{gallerySelections.delete(block);render();}));panel.append(heading);
    imageEditor(panel,selectedPhoto,'gallery');
    richField(panel,selectedPhoto,'title','Şəklin başlığı',{inline:true,kind:'heading',callback:()=>{grid.querySelector('.gallery-admin-tile.active .gallery-admin-name').textContent=selectedPhoto.title||selectedPhoto.imageAlt||'Şəkil';}});richField(panel,selectedPhoto,'text','Şəklin təsviri');
    card.append(panel);
  }
}
function revealCard(item) {
  expandedCards.add(item);
  changed(true);
  requestAnimationFrame(()=>cardPreviews.find(entry=>entry.item===item)?.editor.scrollIntoView({block:'nearest'}));
}
function listEntry(parent,items,item,index,label) {
  const outer=element('div','item-editor');const header=element('div','block-heading');header.append(element('strong','',`${label} ${index+1}`));
  const actions=element('div','row-actions');actions.append(button('↑',()=>move(items,index,-1)),button('↓',()=>move(items,index,1)),button('Sil',()=>{if(confirm(`${label} silinsin?`)){items.splice(index,1);if(selectedArticle===item.id)selectedArticle=null;changed(true);}},'small-button danger'));header.append(actions);outer.append(header);parent.append(outer);return outer;
}
function experienceEditor(card,block) {
  block.items.forEach((item,index)=>{
    const entry=listEntry(card,block.items,item,index,'Təcrübə');
    richField(entry,item,'date','Tarix aralığı',{inline:true});
    richField(entry,item,'organization','Təşkilat / məktəb və şəhər',{inline:true});
    richField(entry,item,'title','Vəzifə / fəaliyyət',{inline:true,kind:'heading'});
    richField(entry,item,'text','Təcrübənin təsviri');
    field(entry,item,'mark','Loqodakı hərflər').maxLength=5;
    imageEditor(entry,item,'logo');
    field(entry,item,'tags','Mövzu və bacarıqlar (hər sətirdə bir dəyər)',{textarea:true});
    blockDesign(entry,item,true);
  });
  card.append(button('+ Təcrübə əlavə et',()=>{block.items.push(emptyExperience());changed(true);},'button secondary add-card-button'));
  renderResumeEditor(card);
}
function writingEditor(card,block) {
  const writing=data.writing;
  field(card,block,'target','Bütün yazılar keçidi',{options:[['','Keçidi gizlət'],...pages(data).map(item=>[item.id,item.title])]});
  field(card,block,'linkLabel','Keçidin yazısı');
  settingField(card,block,'limit','Göstərilən yazı sayı (0 — hamısı)',{type:'number',min:0,max:100});
  field(card,writing,'pageId','Yazıların əsas səhifəsi',{options:pages(data).map(item=>[item.id,item.title]),callback:renderList});
  card.append(element('p','hint','Yazılar bir dəfə idarə edilir və bütün yazı bölmələrində avtomatik yenilənir.'));
  writing.items.forEach((article,index)=>{
    const outer=listEntry(card,writing.items,article,index,'Yazı');
    const summary=element('div','writing-admin-summary');summary.append(element('strong','',article.title||'Yeni yazı'),element('p','hint',article.category||''));outer.append(summary);
    outer.append(button('Yazını redaktə et ↗',()=>select(writingPage(data).id,article.id),'button secondary'));
  });
  card.append(button('+ Yazı əlavə et',()=>{const article=emptyArticle(id());writing.items.unshift(article);save();select(writingPage(data).id,article.id);},'button secondary add-card-button'));
}
function renderArticleEditor(editor,article) {
  const parentPage=writingPage(data);
  editor.append(button('← Yazılar səhifəsinə qayıt',()=>select(parentPage.id),'small-button article-back'));
  editor.append(element('h1','',article.title||'Yeni yazı'),element('p','hint','Bu yazının ayrıca səhifəsi avtomatik yaradılır. Sağdakı önizləmədə tam yazı görünür.'));
  const details=editorCard(editor,'Yazının məzmunu');
  richField(details,article,'category','Kateqoriya',{inline:true});
  richField(details,article,'title','Yazının başlığı',{inline:true,kind:'heading',callback:()=>{editor.querySelector('h1').textContent=article.title||'Yeni yazı';renderList();}});
  richField(details,article,'text','Qısa təsvir');richField(details,article,'body','Yazının tam mətni');
  field(details,article,'date','Tarix');imageEditor(details,article,'section');
  const card=editorCard(editor,'Yazılar siyahısındakı kart');
  const visual=element('div','rendered-card-preview article-card-preview');visual.inert=true;card.append(visual);articleCardPreview={node:visual,article};
  field(card,article,'linkLabel','Ətraflı oxu düyməsinin yazısı').placeholder='Ətraflı oxu';
  const iconChoice={value:article.icon||'book'};field(card,iconChoice,'value','Yazının ikonu',{options:cardIconOptions,callback:()=>{article.icon=iconChoice.value;}});
  blockDesign(card,article,true);
  card.append(element('p','hint','Kart avtomatik olaraq bu yazının səhifəsinə keçid edir.'));
  const address=element('div','article-address',articleUrl(data,article));card.append(address);
  card.append(button('Yazını sil',()=>{
    if(!confirm('Bu yazı silinsin?'))return;
    data.writing.items.splice(data.writing.items.indexOf(article),1);save();select(parentPage.id);
  },'small-button danger'));
}
function blockEditor(editor,page,block,index) {
  const card=editorCard(editor);const header=element('div','block-heading');header.append(element('h3','',labels[block.type]));const actions=element('div','row-actions');actions.append(button('↑',()=>move(page.blocks,index,-1)),button('↓',()=>move(page.blocks,index,1)),button('Sil',()=>{if(confirm('Bu məzmun bloku silinsin?')){page.blocks.splice(index,1);changed(true);}},'small-button danger'));header.append(actions);card.append(header);
  if(block.type==='gallery') {
    galleryEditor(card,block);
    const details=collapsible(card,'Bölmənin başlığı, mətni və dizaynı');richField(details,block,'title','Bölmənin başlığı',{inline:true,kind:'heading'});richField(details,block,'text','Mətn');blockDesign(details,block);
    return;
  }
  if(['experience','writing'].includes(block.type))richField(card,block,'kicker','Bölmənin kiçik başlığı',{inline:true});
  richField(card,block,'title','Bölmənin başlığı',{inline:true,kind:'heading'});richField(card,block,'text','Mətn');blockDesign(card,block);
  if(block.type==='experience')experienceEditor(card,block);
  if(block.type==='writing')writingEditor(card,block);
  if(block.type==='image')imageEditor(card,block);
  if(block.type==='cards'){
    block.items.forEach((item,index)=>itemEditor(card,block,item,index));
    card.append(button('+ Kart əlavə et',()=>{const item=newCard();block.items.push(item);revealCard(item);},'button secondary add-card-button'));
  }
}
function checkField(parent,object,key,label,refresh=changed) {
  const wrapper=element('label','check-field');
  const input=document.createElement('input');input.type='checkbox';input.checked=Boolean(object[key]);
  input.addEventListener('change',()=>{object[key]=input.checked;refresh();});
  wrapper.append(input,element('span','',label));parent.append(wrapper);
}

function renderContactFields(editor,page) {
  const existing=contactFormFor(page);
  if(!existing) {
    const card=editorCard(editor,'Əlaqə forması');
    card.append(button('+ Əlaqə forması əlavə et',()=>{page.contactForm=defaultContactForm();changed(true);}));
    return;
  }
  const config=page.contactForm??=existing;
  const card=editorCard(editor,'Əlaqə forması');
  card.append(element('p','hint','Formadakı bütün sahələri və mesajları özünüz müəyyənləşdirin. Göndərilən məlumatlar seçdiyiniz e-poçta çatdırılır.'));
  checkField(card,config,'enabled','Formanı saytda göstər');
  const email=field(card,config,'recipient','Mesajların göndəriləcəyi e-poçt',{type:'email'});
  email.placeholder='ad@numune.az';
  const emailStatus=element('p','hint');
  const checkEmail=()=>{emailStatus.textContent=validRecipient(config.recipient)?'E-poçt ünvanı düzgündür. İlk müraciətdən sonra FormSubmit təsdiq məktubu göndərəcək.':'Formanı aktivləşdirmək üçün e-poçt ünvanını daxil edin.';};
  email.addEventListener('input',checkEmail);checkEmail();card.append(emailStatus);
  field(card,config,'subject','Məktubun mövzusu');
  field(card,config,'button','Göndər düyməsinin yazısı');
  field(card,config,'success','Uğurlu göndəriş mesajı',{textarea:true});
  card.append(element('h3','','Formanın sahələri'));
  config.fields.forEach((input,index)=>{
    const fieldCard=element('div','item-editor contact-field-editor');
    const header=element('div','block-heading');header.append(element('strong','',`Sahə ${index+1}`));
    const actions=element('div','row-actions');
    actions.append(button('↑',()=>move(config.fields,index,-1)),button('↓',()=>move(config.fields,index,1)),button('Sil',()=>{if(confirm('Bu sahə silinsin?')){config.fields.splice(index,1);changed(true);}},'small-button danger'));
    header.append(actions);fieldCard.append(header);
    field(fieldCard,input,'label','Sahənin adı');
    field(fieldCard,input,'type','Sahənin növü',{options:contactFieldTypes,callback:render});
    field(fieldCard,input,'placeholder','Nümunə / köməkçi mətn');
    if(input.type==='select')field(fieldCard,input,'options','Seçimlər (hər sətirdə bir seçim)',{textarea:true});
    checkField(fieldCard,input,'required','Doldurulması vacibdir');
    checkField(fieldCard,input,'full','Tam en boyunca göstər');
    card.append(fieldCard);
  });
  card.append(button('+ Yeni forma sahəsi',()=>{config.fields.push({id:id(),label:'Yeni sahə',type:'text',placeholder:'',required:false,full:false});changed(true);},'button secondary'));
}
function renderPage(editor,page) {
  editor.append(element('h1','',page.id==='home'?'Ana səhifə':page.title),element('p','hint','Başlığı, məzmunu və şəkilləri dəyişin. Nəticə canlı önizləmədə görünür.'));
  if(page.id==='gallery')page.blocks.forEach((block,index)=>{if(block.type==='gallery')blockEditor(editor,page,block,index);});
  const card=editorCard(editor,'Səhifənin görünüşü');field(card,page,'title','Menyuda görünən ad',{callback:renderList});richField(card,page,'heading','Əsas başlıq',{inline:true,kind:'heading'});richField(card,page,'intro','Giriş mətni');imageEditor(card,page,page.id==='home'?'portrait':contactFormFor(page)?.enabled?'contact':'hero');
  if(page.id!=='home'){
    const place=locate(page.id);const groups=data.navigation.filter(item=>item.type==='group');const placement={value:place.parent?.id||''};
    const input=field(card,placement,'value','Menyuda yerləşmə',{options:[['','Əsas menyu'],...groups.map(group=>[group.id,group.title])]});input.addEventListener('change',()=>{place.list.splice(place.list.indexOf(page),1);const destination=groups.find(group=>group.id===input.value);(destination?destination.children:data.navigation).push(page);changed(true);});
    card.append(button('Səhifəni sil',()=>{if(!confirm('Bu səhifə silinsin?'))return;place.list.splice(place.list.indexOf(page),1);selected='home';changed(true);},'small-button danger'));
  }
  if(page.id==='home')portraitBadgeEditor(editor,page);
  editor.append(element('h2','','Məzmun bölmələri'));page.blocks.forEach((block,index)=>{if(page.id!=='gallery'||block.type!=='gallery')blockEditor(editor,page,block,index);});
  const add=editorCard(editor,'Bölmə əlavə et');const buttons=element('div','add-blocks');for(const [type,description] of Object.entries({text:'Başlıq və mətn',image:'Böyük şəkil və izah',cards:'Ana səhifədəki kimi kartlar',gallery:'Foto və təsvirlər',experience:'Tarix üzrə təcrübə və CV',writing:'Yazılar və məqalələr'})){const control=button(`+ ${labels[type]}`,()=>{
    const block=type==='experience'?createExperienceBlock(id()):type==='writing'?createWritingBlock(id(),data.writing.pageId,3):type==='gallery'?createGalleryBlock(id(),page.id==='gallery'?'':labels[type]):{id:id(),type,title:labels[type],text:'',image:'',imageAlt:'',items:[]};
    page.blocks.push(block);
    if(type==='cards'){const item=newCard();block.items.push(item);revealCard(item);}else changed(true);
  });control.append(element('span','',description));buttons.append(control);}add.append(buttons);
  renderContactFields(editor,page);
}
function render() {
  const article=selectedArticle?data.writing.items.find(item=>item.id===selectedArticle):null;
  if(selectedArticle&&!article)selectedArticle=null;
  renderList();const editor=$('#editor');cardPreviews=[];articleCardPreview=null;editor.replaceChildren();
  if(article)renderArticleEditor(editor,article);
  else if(selected==='profile')renderProfile(editor);
  else if(selected==='footer')renderFooter(editor);
  else{const {item}=locate(selected);if(item?.type==='group')renderGroup(editor,item);else renderPage(editor,item||data.home);}
  preview();
}
async function publish(event) {
  event.preventDefault();const form=event.currentTarget;const values=new FormData(form);const repo=values.get('repo');const branch=values.get('branch');const token=values.get('token');const submit=form.querySelector('[type=submit]');const message=$('#publish-message');submit.disabled=true;message.textContent='GitHub ilə əlaqə qurulur…';
  const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','Content-Type':'application/json'};
  const url=`https://api.github.com/repos/${repo}/contents/data/site.json`;
  try {
    const metadata=await fetch(`${url}?ref=${encodeURIComponent(branch)}`,{headers});if(!metadata.ok)throw new Error(`GitHub faylı oxunmadı (${metadata.status}). Repоzitoriya, branch və açarı yoxlayın.`);const {sha}=await metadata.json();
    const raw=await fetch(`${url}?ref=${encodeURIComponent(branch)}`,{headers:{...headers,Accept:'application/vnd.github.raw+json'}});if(!raw.ok)throw new Error('GitHub məlumatı oxunmadı.');const remote=await raw.json();if(serial(remote)!==base)throw new Error('Saytda daha yeni dəyişikliklər var. Cari qaralamanı qorumaq üçün repozitoriya sahibinə müraciət edin.');
    const snapshot=clone(data);const bytes=new TextEncoder().encode(JSON.stringify(snapshot,null,2)+'\n');let binary='';for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
    const response=await fetch(url,{method:'PUT',headers,body:JSON.stringify({message:'Portfolio məzmununu yenilə',content:btoa(binary),sha,branch})});if(!response.ok)throw new Error(`Yayımlama uğursuz oldu (${response.status}). GitHub icazələrini və branch-i yoxlayın.`);
    base=serial(snapshot);published=snapshot;save();message.textContent='Dəyişikliklər GitHub-a göndərildi. GitHub Pages yeniləndikdən sonra saytda görünəcək.';form.elements.token.value='';localStorage.setItem('portfolio-repository',repo);localStorage.setItem('portfolio-branch',branch);
  }catch(error){message.textContent=error.message;}finally{submit.disabled=false;}
}
export async function init(logout){
  $('#logout').onclick=async()=>{
    $('#logout').disabled=true;
    if(saveTimer) await saveDraft();
    else await pendingSave;
    logout();
  };
  published=validate(await loadSite());base=serial(published);data=clone(published);
  try{draftDb=await openDb();const draft=await storage('readonly',store=>store.get('current'));if(draft){data=validate(draft.data);base=draft.base;}}catch{status('Qaralama yaddaşı əlçatan deyil.');}
  upgradePortfolio(data);render();status('Redaktəyə hazırdır');
  $('#profile-button').onclick=()=>select('profile');$('#footer-button').onclick=()=>select('footer');$('#add-page').onclick=()=>{const page=emptyPage();data.navigation.push(page);selected=page.id;selectedArticle=null;changed(true);};$('#add-group').onclick=()=>{const group={id:id(),type:'group',title:'Yeni menyu',children:[]};data.navigation.push(group);selected=group.id;selectedArticle=null;changed(true);};
  $('#preview').onload=preview;$('#preview-size').onclick=()=>{const mobile=$('.preview-frame').classList.toggle('mobile');$('#preview-size').textContent=mobile?'Masaüstü görünüş':'Mobil görünüş';resizePreview();};new ResizeObserver(resizePreview).observe($('.preview-frame'));window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===$('#preview').contentWindow&&event.data?.type==='portfolio-navigate')select(event.data.id,event.data.articleId,event.data.fragment);});
  $('#reset').onclick=async()=>{if(!confirm('Qaralama silinsin və yayımlanmış versiya açılsın?'))return;try{published=validate(await loadSite());base=serial(published);data=upgradePortfolio(clone(published));selected='home';selectedArticle=null;changed(true);}catch(error){status(error.message);}};
  $('#publish-open').onclick=()=>{const form=$('#publish-form');form.elements.repo.value=localStorage.getItem('portfolio-repository')||'';form.elements.branch.value=localStorage.getItem('portfolio-branch')||'main';$('#publish-message').textContent='';$('#publish-dialog').showModal();};$('#publish-close').onclick=()=>{$('#publish-form').elements.token.value='';$('#publish-dialog').close();};$('#publish-form').onsubmit=publish;
}
