import {richContent, typographyAttribute, sectionAttribute, sectionCss} from './text-format.js';
import {contactFormFor, contactMarkup, bindContactForm} from './contact.js';
import {upgradePortfolio, defaultFooter} from './portfolio-content.js';
import {galleryLayout, galleryColumns, openGalleryLightbox} from './gallery.js';

export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export const imageUrl = value => /^(data:image\/(png|jpeg|webp|gif);base64,|https:\/\/|assets\/)/i.test(value || '') ? escape(value) : '';
export const pages = data => [data.home, ...data.navigation.flatMap(item => item.type === 'group' ? item.children : [item])];
export const pageUrl = id => id === 'home' ? 'index.html' : `index.html?page=${encodeURIComponent(id)}`;
export const loadSite = async () => {
  const response = await fetch('data/site.json', {cache:'no-store'});
  if (!response.ok) throw new Error('Sayt məlumatı yüklənmədi.');
  return response.json();
};
const image = (src, alt, cls = '') => imageUrl(src) ? `<img class="${cls}" src="${imageUrl(src)}" alt="${escape(alt)}" loading="lazy">` : '';
const brandInitials = profile => String(profile.brand?.text || profile.name.trim().charAt(0)).slice(0,4);
export function brandMark(profile) {
  const brand = profile.brand || {};
  if (brand.mode === 'hidden') return '';
  if (brand.mode === 'image') {
    const src = imageUrl(brand.image);
    return src ? `<span class="brand-mark brand-image"><img src="${src}" alt="${escape(brand.imageAlt || '')}"></span>` : '';
  }
  const initials = brandInitials(profile);
  return initials ? `<span class="brand-mark${initials.length>2?' brand-initials-compact':initials.length>1?' brand-initials':''}" aria-hidden="true">${escape(initials)}</span>` : '';
}
export function brandFavicon(profile) {
  const brand=profile.brand||{};
  if(brand.mode==='image'&&imageUrl(brand.image))return {href:brand.image,type:brand.image.match(/^data:(image\/[^;]+);/)?.[1]||''};
  const initials=brand.mode==='hidden'||brand.mode==='image'?'':brandInitials(profile);
  const fontSize=initials.length>2?17:initials.length>1?26:38;
  const artwork=initials?`<rect width="64" height="64" rx="16" fill="#38634d"/><text x="32" y="32" dominant-baseline="central" text-anchor="middle" font-family="Georgia, serif" font-size="${fontSize}" font-weight="600" fill="white">${escape(initials)}</text>`:'';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${artwork}</svg>`;
  return {href:`data:image/svg+xml,${encodeURIComponent(svg)}`,type:'image/svg+xml'};
}
export function applyBrandFavicon(profile) {
  const {href,type}=brandFavicon(profile);
  let icon=document.querySelector('link[rel="icon"]');
  if(!icon) {icon=document.createElement('link');icon.rel='icon';document.head.append(icon);}
  if(icon.getAttribute('href')===href)return;
  if(type)icon.type=type;else icon.removeAttribute('type');
  if(type==='image/svg+xml')icon.setAttribute('sizes','any');else icon.removeAttribute('sizes');
  icon.setAttribute('href',href);
}
const link = (item, current) => `<a href="${pageUrl(item.id)}" ${current === item.id ? 'aria-current="page"' : ''}>${escape(item.title)}</a>`;
const cardIcons = {spark:'✧',book:'▤',arrow:'↗',diamond:'◇',star:'★',heart:'♡',check:'✓',photo:'▧'};
export const cardIconOptions = [['auto','Avtomatik ikon'],['none','İkonu göstərmə'],['spark','✧ Parıltı'],['book','▤ Kitab / material'],['arrow','↗ Keçid'],['diamond','◇ Romb'],['star','★ Nailiyyət'],['heart','♡ Ürək'],['check','✓ Təsdiq'],['photo','▧ Foto']];
function cardIcon(item,index) {
  if(item.icon==='none')return '';
  const glyph=Object.hasOwn(cardIcons,item.icon)?cardIcons[item.icon]:['✧','▤','↗','◇'][index%4];
  return `<span class="card-icon" aria-hidden="true">${glyph}</span>`;
}
function resourceLink(item,preview = false) {
  const file = item.file;
  if (typeof file === 'string' && /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(file)) {
    return `<a class="button secondary" href="${preview?'#':escape(file)}" download="${escape(item.fileName || 'material.pdf')}">${escape(item.downloadLabel || 'PDF yüklə')} <span aria-hidden="true">↓</span></a>`;
  }
  if (typeof item.url === 'string' && /^https:\/\//i.test(item.url)) {
    return `<a class="text-link" href="${preview?'#':escape(item.url)}" target="_blank" rel="noopener noreferrer">${escape(item.resourceLabel || 'Resursa bax')} <span aria-hidden="true">↗</span></a>`;
  }
  return '';
}
export function cardMarkup(item,index,validIds,{gallery=false,preview=false}={}) {
  return `<article class="content-card"${sectionAttribute(item)}>
    ${image(item.image,item.imageAlt||item.title,'card-image') || (gallery?'':cardIcon(item,index))}
    <div class="card-copy">
      ${item.title?`<h3${typographyAttribute(item,'title')}>${richContent(item,'title',true)}</h3>`:''}
      ${item.text?`<div class="card-description rich-content"${typographyAttribute(item,'text')}>${richContent(item,'text')}</div>`:''}
      ${validIds.has(item.target)?`<a class="text-link" href="${preview?'#':pageUrl(item.target)}">${escape(item.linkLabel||'Ətraflı oxu')} <span aria-hidden="true">↗</span></a>`:''}
      ${resourceLink(item,preview)}
    </div>
  </article>`;
}
export function resumeLink(resume, cls='text-link', label=resume?.label||'Tam CV') {
  if(!resume)return '';
  if(typeof resume.file==='string'&&/^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(resume.file))return `<a class="${cls}" href="${escape(resume.file)}" download="${escape(resume.fileName||'CV.pdf')}" data-resume-pdf>${escape(label)} <span aria-hidden="true">↗</span></a>`;
  if(/^https:\/\//i.test(resume.url||''))return `<a class="${cls}" href="${escape(resume.url)}" target="_blank" rel="noopener noreferrer">${escape(label)} <span aria-hidden="true">↗</span></a>`;
  return '';
}
function sectionHeader(block,action='') {
  return `<div class="portfolio-section-heading"><div>${block.kicker?`<div class="portfolio-kicker"${typographyAttribute(block,'kicker')}>${richContent(block,'kicker',true)}</div>`:''}${block.title?`<h2${typographyAttribute(block,'title')}>${richContent(block,'title',true)}</h2>`:''}${block.text?`<div class="section-description rich-content"${typographyAttribute(block,'text')}>${richContent(block,'text')}</div>`:''}</div>${action}</div>`;
}
export function experienceMarkup(block,data) {
  return `<section class="content-section experience-section" id="${escape(block.id)}"><div class="container"${sectionAttribute(block)}>${sectionHeader(block,resumeLink(data.profile.resume))}
    <div class="experience-timeline">${(block.items||[]).map(item=>`<article class="timeline-item">
      <div class="timeline-date"${typographyAttribute(item,'date')}>${richContent(item,'date',true)}</div><span class="timeline-dot" aria-hidden="true"></span>
      <div class="experience-card"${sectionAttribute(item)}>${image(item.image,item.imageAlt||item.organization,'experience-mark')||`<span class="experience-mark" aria-hidden="true">${escape(item.mark||item.organization?.charAt(0)||'▤')}</span>`}
        <div>${item.organization?`<div class="experience-organization"${typographyAttribute(item,'organization')}>${richContent(item,'organization',true)}</div>`:''}
          ${item.title?`<h3${typographyAttribute(item,'title')}>${richContent(item,'title',true)}</h3>`:''}${item.text?`<div class="experience-description rich-content"${typographyAttribute(item,'text')}>${richContent(item,'text')}</div>`:''}
          ${item.tags?`<div class="experience-tags">${String(item.tags).split(/\n|,/).map(tag=>tag.trim()).filter(Boolean).map(tag=>`<span>${escape(tag)}</span>`).join('')}</div>`:''}
        </div></div></article>`).join('')}</div>
  </div></section>`;
}
export function writingPage(data) {
  const available=pages(data);
  return available.find(page=>page.id===data.writing?.pageId)||available.find(page=>page.id!=='home'&&page.blocks.some(block=>block.type==='writing'))||data.home;
}
export function articleUrl(data,article) {return `index.html?page=${encodeURIComponent(writingPage(data).id)}&article=${encodeURIComponent(article.id)}`;}
export function resolveEditorSelection(data,key,articleId=null) {
  if(articleId&&data.writing.items.some(article=>article.id===articleId))return {pageId:writingPage(data).id,articleId};
  const exists=key==='profile'||key==='footer'||pages(data).some(page=>page.id===key)||data.navigation.some(item=>item.type==='group'&&item.id===key);
  return {pageId:exists?key:'home',articleId:null};
}
export function writingCardMarkup(article,index,data) {
  return `<article class="writing-card"${sectionAttribute(article)}>
    ${image(article.image,article.imageAlt||article.title,'writing-icon')||cardIcon(article,index)}<div>
      ${article.category?`<div class="writing-category"${typographyAttribute(article,'category')}>${richContent(article,'category',true)}</div>`:''}
      ${article.title?`<h3${typographyAttribute(article,'title')}>${richContent(article,'title',true)}</h3>`:''}
      ${article.text?`<div class="writing-description rich-content"${typographyAttribute(article,'text')}>${richContent(article,'text')}</div>`:''}
      <a class="button secondary writing-link" href="${articleUrl(data,article)}">${escape(article.linkLabel||'Ətraflı oxu')} <span aria-hidden="true">↗</span></a>
    </div></article>`;
}
export function writingMarkup(block,data,currentPage) {
  const page=pages(data).find(item=>item.id===block.target);
  const action=page&&page.id!==currentPage?`<a class="text-link" href="${pageUrl(page.id)}">${escape(block.linkLabel||'Bütün yazılar')} <span aria-hidden="true">→</span></a>`:'';
  const items=data.writing?.items||[];
  const limit=Math.max(0,Number(block.limit)||0);
  return `<section class="content-section writing-section" id="${escape(block.id)}"><div class="container"${sectionAttribute(block)}>${sectionHeader(block,action)}<div class="writing-grid">${(limit?items.slice(0,limit):items).map((article,index)=>writingCardMarkup(article,index,data)).join('')}</div></div></section>`;
}
function articleMarkup(data,article) {
  return `<section class="content-section detail-article"><div class="container"><a class="breadcrumb" href="${pageUrl(writingPage(data).id)}">← Bütün yazılar</a><div class="portfolio-kicker"${typographyAttribute(article,'category')}>${richContent(article,'category',true)}</div><h1${typographyAttribute(article,'title')}>${richContent(article,'title',true)}</h1>${article.date?`<p class="article-date">${escape(article.date)}</p>`:''}${article.text?`<div class="hero-intro rich-content"${typographyAttribute(article,'text')}>${richContent(article,'text')}</div>`:''}${image(article.image,article.imageAlt||article.title,'section-image')}<div class="article-body rich-content"${typographyAttribute(article,'body')}>${richContent(article,'body')}</div></div></section>`;
}
export function galleryPhotos(block) {return (block.items||[]).filter(item=>imageUrl(item.image));}
function galleryImage(item) {
  const src=imageUrl(item.thumbnail)||imageUrl(item.image);
  const width=Number(item.imageWidth),height=Number(item.imageHeight);
  const dimensions=Number.isFinite(width)&&width>0&&Number.isFinite(height)&&height>0?` width="${Math.round(width)}" height="${Math.round(height)}"`:'';
  return `<img class="gallery-image" src="${src}" alt="${escape(item.imageAlt||item.title||'Foto')}" loading="lazy" decoding="async"${dimensions}>`;
}
export function galleryMarkup(block) {
  const photos=galleryPhotos(block);
  return `<section class="content-section gallery-section" id="${escape(block.id)}"><div class="container"${sectionAttribute(block)}>
    <div class="gallery-section-heading">${block.title?`<h2${typographyAttribute(block,'title')}>${richContent(block,'title',true)}</h2>`:''}${block.text?`<div class="section-description rich-content"${typographyAttribute(block,'text')}>${richContent(block,'text')}</div>`:''}${photos.length?`<span class="gallery-count">${photos.length} şəkil</span>`:''}</div>
    ${photos.length?`<div class="photo-gallery gallery-${galleryLayout(block)}" style="--gallery-columns:${galleryColumns(block)}">${photos.map((item,index)=>`<figure class="gallery-tile">
      <button type="button" class="gallery-photo" data-gallery-id="${escape(block.id)}" data-gallery-index="${index}" aria-label="${escape(item.title?`${item.title} — şəkli böyüt`:`Şəkli ${index+1} böyüt`)}">
        ${galleryImage(item)}<span class="gallery-enlarge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M10.5 7.5v6m-3-3h6"/></svg></span>
      </button>${block.showCaptions!==false&&(item.title||item.text)?`<figcaption class="gallery-caption">${item.title?`<h3${typographyAttribute(item,'title')}>${richContent(item,'title',true)}</h3>`:''}${item.text?`<div class="gallery-caption-text rich-content"${typographyAttribute(item,'text')}>${richContent(item,'text')}</div>`:''}</figcaption>`:''}
      </figure>`).join('')}</div>`:'<div class="gallery-empty"><span aria-hidden="true">▧</span><p>Şəkillər əlavə olunduqda burada görünəcək.</p></div>'}
    </div></section>`;
}
function blocksMarkup(blocks, data,currentPage) {
  const validIds = new Set(pages(data).map(page => page.id));
  return blocks.map(block => {
    if(block.type==='experience')return experienceMarkup(block,data);
    if(block.type==='writing')return writingMarkup(block,data,currentPage);
    if(block.type==='gallery')return galleryMarkup(block);
    const content = block.type==='cards' ? `<div class="card-grid">${(block.items || []).map((item,index)=>cardMarkup(item,index,validIds)).join('')}</div>` : '';
    return `<section class="content-section ${block.type === 'text' ? 'text-section' : ''}"><div class="container"${sectionAttribute(block)}>
      ${block.title ? `<h2${typographyAttribute(block,'title')}>${richContent(block,'title',true)}</h2>` : ''}
      ${block.text ? `<div class="section-description rich-content"${typographyAttribute(block,'text')}>${richContent(block,'text')}</div>` : ''}
      ${block.type === 'image' ? image(block.image, block.imageAlt, 'section-image') : ''}
      ${content}
    </div></section>`;
  }).join('');
}
function portraitBadges(items=[]) {
  return items.map(badge=>`<div class="portrait-badge"${sectionAttribute(badge)}>${badge.number?`<span class="portrait-badge-number"${typographyAttribute(badge,'number')}>${richContent(badge,'number',true)}</span>`:''}${badge.text?`<span${typographyAttribute(badge,'text')}>${richContent(badge,'text',true)}</span>`:''}</div>`).join('');
}
function heroMarkup(page, profile, contact, isHome) {
  const hasForm = contact?.enabled;
  let heroImage = '';
  if (imageUrl(page.image)) {
    const badges=(page.portraitBadges||[]).filter(badge=>badge.number||badge.text);
    heroImage = isHome ? `<div class="home-portrait-composition"><div class="portrait-stage-wrap"><div class="home-portrait-stage">
      <span class="portrait-ring portrait-ring-inner" aria-hidden="true"></span>
      <span class="portrait-ring portrait-ring-outer" aria-hidden="true"></span>
      <div class="home-portrait-card">${image(page.image,page.imageAlt,'home-portrait-image')}</div>
    </div>${badges.length?`<div class="portrait-badges">${portraitBadges(badges.slice(0,4))}</div>`:''}</div>${badges.length>4?`<div class="portrait-badge-extra">${portraitBadges(badges.slice(4))}</div>`:''}</div>` : `<div class="hero-visual">${image(page.image,page.imageAlt,'hero-image')}</div>`;
  }
  const intro = `<div class="hero-copy">
    ${isHome ? `<div class="eyebrow"><span></span>${escape(profile.location)} · ${escape(profile.role)}</div><p class="hero-name"${typographyAttribute(profile,'name')}>${richContent(profile,'name',true)}</p>` : `<a class="breadcrumb" href="index.html">Ana səhifə</a> <span class="breadcrumb-separator">/</span> <span class="breadcrumb">${escape(page.title)}</span>`}
    <h1${typographyAttribute(page,'heading')}>${page.heading ? richContent(page,'heading',true) : escape(page.title)}</h1>
    <div class="hero-intro rich-content"${typographyAttribute(page,'intro')}>${richContent(page,'intro')}</div>
    ${isHome ? '<a class="button primary" href="#portfolio-content">Portfolionu kəşf et ↓</a>' : ''}
    ${hasForm && imageUrl(page.image) ? (isHome ? heroImage : image(page.image,page.imageAlt,'contact-image')) : ''}
  </div>`;
  const galleryPage=page.id==='gallery'||page.blocks.some(block=>block.type==='gallery');
  return `<section class="hero ${isHome ? 'home-hero' : 'inner-hero'} ${hasForm ? 'contact-section' : ''} ${galleryPage&&!isHome&&!hasForm?'gallery-page-hero':''}">
    <div class="container hero-grid ${hasForm ? 'contact-panel' : heroImage ? '' : 'without-image'}">
      ${intro}${hasForm ? contactMarkup(contact,previewMode) : heroImage}
    </div>
  </section>`;
}
function footerLink(item,data) {
  const target=pages(data).find(page=>page.id===item.target);
  if(target)return `<a href="${pageUrl(target.id)}">${escape(item.label||target.title)}</a>`;
  const url=String(item.url||'').trim();
  if(!/^(https:\/\/|mailto:[^\s@]+@[^\s@]+|tel:[+\d ()-]+$)/i.test(url))return '';
  return `<a href="${escape(url)}"${url.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':''}>${escape(item.label||url.replace(/^(mailto:|tel:)/i,''))}</a>`;
}
function footerMarkup(data,currentPage) {
  const profile=data.profile;
  const config=data.footer||defaultFooter();
  const logo=config.logoMode==='none'?'':config.logoMode==='image'?brandMark({...profile,brand:{mode:'image',...config.logo}}):brandMark(profile);
  const colors=['textColor','linkColor','headingColor'].map((key,index)=>/^#[0-9a-f]{6}$/i.test(config.appearance?.[key]||'')?`--footer-${['text','link','heading'][index]}:${config.appearance[key]}`:'').filter(Boolean);
  const css=[sectionCss(config),...colors].filter(Boolean).join(';');
  const navigation=config.navigationMode==='hidden'?'':config.navigationMode==='custom'?(config.navigationLinks||[]).map(item=>footerLink(item,data)).join(''):pages(data).map(page=>link(page,currentPage)).join('');
  const email=config.email||profile.email;
  const copyright=String(config.copyright??'© {year} {name}').replaceAll('{year}',String(new Date().getFullYear())).replaceAll('{name}',profile.name);
  return `<footer class="site-footer"${css?` style="${escape(css)}"`:''}><div class="container footer-grid">
    <div class="footer-brand-column"><a class="brand" href="index.html">${logo}${escape(config.title||profile.name)}</a><div class="footer-description rich-content"${typographyAttribute(profile,'footer')}>${richContent(profile,'footer')}</div></div>
    ${config.navigationMode==='hidden'?'':`<div class="footer-column"><h3${typographyAttribute(config,'navigationHeading')}>${richContent(config,'navigationHeading',true)}</h3>${navigation}</div>`}
    <div class="footer-column"><h3${typographyAttribute(config,'contactHeading')}>${richContent(config,'contactHeading',true)}</h3>${config.showEmail&&email?`<a href="mailto:${escape(email)}">${escape(email)}</a>`:''}${config.showResume?resumeLink(profile.resume,'footer-resume',config.resumeLabel||'CV'):''}${(config.contactLinks||[]).map(item=>footerLink(item,data)).join('')}</div>
    </div><div class="container footer-bottom"><span>${escape(copyright)}</span>${config.note?`<span${typographyAttribute(config,'note')}>${richContent(config,'note',true)}</span>`:''}</div></footer>`;
}
let navigationEvents;
function bindNavigation(root) {
  navigationEvents?.abort();
  navigationEvents = new AbortController();
  const options = {signal:navigationEvents.signal};
  const menu = root.querySelector('.menu-toggle');
  const nav = root.querySelector('nav');
  const header = root.querySelector('.site-header');
  const dropdowns = [...nav.querySelectorAll('.nav-dropdown')];
  function closeDropdowns(except = null) {
    for (const dropdown of dropdowns) if (dropdown !== except) dropdown.open = false;
  }
  function setMenu(open) {
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    if (!open) closeDropdowns();
  }
  menu.addEventListener('click',()=>setMenu(!nav.classList.contains('open')),options);
  for (const dropdown of dropdowns) {
    dropdown.addEventListener('toggle',()=>{if(dropdown.open) closeDropdowns(dropdown);},options);
  }
  document.addEventListener('click',event=>{
    for (const dropdown of dropdowns) {
      if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
    }
    if (!header.contains(event.target) && nav.classList.contains('open')) setMenu(false);
  },options);
  document.addEventListener('keydown',event=>{
    if (event.key !== 'Escape') return;
    const openDropdown = dropdowns.find(dropdown=>dropdown.open);
    if (openDropdown) {
      closeDropdowns();
      openDropdown.querySelector('summary').focus();
    } else if (nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  },options);
}
export function renderSite(root, data, pageId, articleId = null) {
  upgradePortfolio(data);
  root.querySelector('.gallery-lightbox')?.close();
  const page = pages(data).find(item => item.id === pageId);
  const profile = data.profile;
  applyBrandFavicon(profile);
  const isHome = page?.id === 'home';
  const contact = page ? contactFormFor(page) : null;
  const article=articleId?data.writing?.items.find(item=>item.id===articleId):null;
  document.title = `${articleId?(article?.title||'Yazı tapılmadı'):(page?.title||'Səhifə tapılmadı')} | ${profile.name}`;
  root.innerHTML = `<header class="site-header"><div class="container nav-shell">
    <a class="brand" href="index.html">${brandMark(profile)}<span>${escape(profile.name)}<small>${escape(profile.role)}</small></span></a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="navigation">☰ <span>Menyu</span></button>
    <nav id="navigation" aria-label="Əsas menyu">${link(data.home,pageId)}${data.navigation.map(item => item.type === 'group' ? `<details class="nav-dropdown" ${item.children.some(child => child.id === pageId) ? 'data-active' : ''}><summary>${escape(item.title)} <span class="nav-chevron" aria-hidden="true"></span></summary><div class="dropdown-menu">${item.children.map(child => link(child,pageId)).join('')}</div></details>` : link(item,pageId)).join('')}${profile.resume?.showNavbar?resumeLink(profile.resume,'nav-resume'):''}</nav>
    </div></header>
    <main>${articleId ? (article?articleMarkup(data,article):`<section class="content-section"><div class="container"><h1>Yazı tapılmadı</h1><a class="button primary" href="${pageUrl(writingPage(data).id)}">Bütün yazılara qayıt</a></div></section>`) : page ? `${heroMarkup(page,profile,contact,isHome)}<div id="portfolio-content">${blocksMarkup(page.blocks,data,page.id)}</div>` : '<section class="content-section"><div class="container"><h1>Səhifə tapılmadı</h1><a class="button primary" href="index.html">Ana səhifəyə qayıt</a></div></section>'}</main>
    ${footerMarkup(data,pageId)}`;
  if (contact?.enabled&&!articleId) bindContactForm(root,contact,previewMode);
  bindNavigation(root);
  if(page&&!articleId) {
    const galleries=new Map(page.blocks.filter(block=>block.type==='gallery').map(block=>[block.id,galleryPhotos(block)]));
    root.querySelectorAll('.gallery-photo[data-gallery-id]').forEach(control=>control.addEventListener('click',()=>openGalleryLightbox(root,galleries.get(control.dataset.galleryId)||[],Number(control.dataset.galleryIndex),control)));
  }
  root.querySelectorAll('a').forEach(anchor => anchor.addEventListener('click', event => {
    if(anchor.hasAttribute('data-resume-pdf')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey) {
      try {
        const bytes=Uint8Array.from(atob(anchor.getAttribute('href').split(',')[1]),character=>character.charCodeAt(0));
        const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
        const viewer=document.createElement('a');viewer.href=url;viewer.target='_blank';viewer.rel='noopener noreferrer';viewer.click();
        event.preventDefault();setTimeout(()=>URL.revokeObjectURL(url),60000);
      } catch {/* The download link remains available if the viewer cannot be opened. */}
      return;
    }
    if (!previewMode) return;
    const href=anchor.getAttribute('href')||'';
    if(!href||href.startsWith('#'))return;
    if(!URL.canParse(anchor.href,location.href))return;
    const destination=new URL(anchor.href,location.href);
    const entry=new URL('index.html',location.href);
    const directory=new URL('./',entry);
    if(destination.origin!==entry.origin||![entry.pathname,directory.pathname].includes(destination.pathname))return;
    event.preventDefault();
    const params=destination.searchParams;
    window.parent.postMessage({type:'portfolio-navigate',id:params.get('page')||'home',articleId:params.get('article'),fragment:destination.hash}, location.origin);
  }));
}
const previewMode = new URLSearchParams(location.search).has('preview') && window.parent !== window;
const root = document.querySelector('#site');
if (root) {
  const params=new URLSearchParams(location.search);
  const id = params.get('page') || 'home';
  if (previewMode) window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === window.parent && event.data?.type === 'portfolio-preview') {
      renderSite(root,event.data.data,event.data.id,event.data.articleId);
      if(event.data.fragment) {
        let id=event.data.fragment.slice(1);try{id=decodeURIComponent(id);}catch{}
        document.getElementById(id)?.scrollIntoView({block:'start'});
      } else if(event.data.scrollToFooter)root.querySelector('.site-footer')?.scrollIntoView({block:'start'});
      else if(event.data.scrollToTop)window.scrollTo(0,0);
    }
  });
  if (!previewMode) loadSite().then(data => renderSite(root,data,id,params.get('article'))).catch(error => {root.textContent = error.message;});
}
