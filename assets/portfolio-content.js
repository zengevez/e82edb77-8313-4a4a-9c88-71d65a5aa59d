import {createGalleryBlock} from './gallery.js';

export function defaultFooter() {
  return {
    title:'',logoMode:'navbar',logo:{image:'',imageAlt:''},
    navigationHeading:'Səhifələr',navigationMode:'all',navigationLinks:[],
    contactHeading:'Əlaqə',showEmail:true,showResume:true,resumeLabel:'CV',contactLinks:[{label:'Mesaj göndər',target:'contact',url:''}],
    copyright:'© {year} {name}',note:'',appearance:{}
  };
}

export function defaultPortraitBadges() {
  return [
    {number:'01',text:'Tədris resursları'},
    {number:'02',text:'Pedaqoji təcrübə'},
    {number:'03',text:'Peşəkar inkişaf'}
  ];
}

export function emptyExperience() {
  return {date:'',organization:'',title:'Yeni təcrübə',text:'',mark:'',image:'',imageAlt:'',tags:''};
}

export function emptyArticle(id) {
  return {id,category:'',title:'Yeni yazı',text:'',body:'',date:'',icon:'book',image:'',imageAlt:'',linkLabel:'Ətraflı oxu'};
}

export function defaultResume() {return {label:'Tam CV',file:'',fileName:'',url:'',showNavbar:true};}

export function createExperienceBlock(id) {
  return {id,type:'experience',kicker:'Təcrübə',title:'Pedaqoji fəaliyyət və təcrübə',text:'',items:[]};
}

export function createWritingBlock(id, target='', limit=3) {
  return {id,type:'writing',kicker:'Yazılar',title:'Təhsil haqqında fikirlər və faydalı ideyalar',text:'',target,linkLabel:'Bütün yazılar',limit};
}

function ensureGalleryPage(data) {
  const page=data.navigation.flatMap(item=>item.type==='group'?item.children:[item]).find(item=>item.id==='gallery');
  if(!page||page.galleryInitialized)return;
  if(!page.blocks.some(block=>block.type==='gallery'))page.blocks.push(createGalleryBlock('gallery-photos'));
  page.galleryInitialized=true;
}

// Upgrade previously saved version-one drafts without overwriting personal content.
export function upgradePortfolio(data) {
  ensureGalleryPage(data);
  if (data.version !== 1) return data;
  const allPages = data.navigation.flatMap(item=>item.type==='group'?item.children:[item]);
  let writingPage = allPages.find(page=>page.id==='writing'||page.title.trim().toLocaleLowerCase('az')==='yazılar');
  if(!writingPage) {
    let id='writing';
    const ids=new Set([...allPages,...data.navigation].map(item=>item.id));
    for(let suffix=2;ids.has(id);suffix++)id=`writing-${suffix}`;
    writingPage={id,type:'page',title:'Yazılar',heading:'Pedaqoji yazılar',intro:'Təhsil, tədris metodları və müəllimlər üçün praktik ideyalar.',image:'',imageAlt:'',blocks:[]};
    const contactIndex=data.navigation.findIndex(item=>item.id==='contact');
    data.navigation.splice(contactIndex<0?data.navigation.length:contactIndex,0,writingPage);
  }
  data.footer??=defaultFooter();
  data.profile.resume??=defaultResume();
  data.home.portraitBadges??=defaultPortraitBadges();
  data.writing??={pageId:writingPage.id,items:[
    {...emptyArticle('active-learning'),category:'Tədris metodları',title:'Fəal öyrənmə üçün ideyalar',text:'Dərsdə şagirdlərin iştirakını artırmaq üçün sual, müzakirə və qrup işindən istifadə.',body:'Fəal öyrənmə şagirdlərin dərs prosesində iştirakını təşviq edir. Mövzuya uyğun suallar, kiçik qrup işləri və cütlərlə müzakirələr dərsin müxtəlif mərhələlərində tətbiq oluna bilər.\n\nMüəllim tapşırıqları sinfin ehtiyaclarına uyğun planlaşdıra və dərsin sonunda qısa refleksiya ilə öyrənməni qiymətləndirə bilər.'},
    {...emptyArticle('lesson-planning'),category:'Dərs planı',title:'Dərs planlaşdırılması üçün praktik yanaşmalar',text:'Dərsin məqsədlərini, fəaliyyətlərini və qiymətləndirməsini bir araya gətirmək.',body:'Dərs planı hazırlayarkən gözlənilən öyrənmə nəticələrini müəyyən etmək faydalıdır. Fəaliyyətlər həmin nəticələrə uyğun seçildikdə dərsin mərhələləri daha aydın qurulur.\n\nDərsin gedişində formativ qiymətləndirmə aparmaq və nəticəyə əsasən növbəti addımları planlaşdırmaq mümkündür.',icon:'diamond'},
    {...emptyArticle('professional-growth'),category:'Peşəkar inkişaf',title:'Müəllimlər arasında təcrübə mübadiləsi',text:'Birgə öyrənmə, müzakirə və gündəlik tədris təcrübəsinin paylaşılması.',body:'Həmkarlarla fikir mübadiləsi müəllimlərə müxtəlif yanaşmaları tanımaq imkanı verir. Dərs müşahidəsi, birgə planlaşdırma və metodik görüşlər bu mübadiləni dəstəkləyə bilər.',icon:'arrow'}
  ]};
  if(!data.home.blocks.some(block=>block.type==='experience')) {
    const block=createExperienceBlock('pedagogical-experience');
    block.items.push({...emptyExperience(),date:'Başlama — bitmə tarixi',organization:'Təhsil müəssisəsinin adı',title:'Müəllimlik təcrübəsi',text:'Burada müəllimlik fəaliyyətiniz, vəzifələriniz və tədris təcrübəniz haqqında məlumat yerləşdirə bilərsiniz.',mark:'M',tags:'Tədris\nPedaqogika'});
    data.home.blocks.push(block);
  }
  if(!data.home.blocks.some(block=>block.type==='writing'))data.home.blocks.push(createWritingBlock('home-writing',writingPage.id,3));
  if(!writingPage.blocks.some(block=>block.type==='writing'))writingPage.blocks.push({...createWritingBlock('all-writing',writingPage.id,0),title:'Bütün yazılar'});
  data.version=2;
  return data;
}

