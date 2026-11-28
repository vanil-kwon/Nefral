import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {addLibraryItem,createStudio,deleteStudioProject,ensureProfile,getAvatarUrl,getCatalog,getLibrary,getMyStudio,getProfile,getSession,getStudioProjects,getWatchProgress,publishStudioProject,uploadStudioVideo,deleteStudioVideo,refreshIfNeeded,removeLibraryItem,saveWatchProgress,signIn,signOut,signUp,updateProfile,uploadAvatar,type AuthSession,type CatalogRecord,type NewStudioProject,type StudioRecord,type WatchProgressRecord} from './lib/supabase';
import {Search,Home as HomeIcon,Clapperboard,Tv,Sparkles,Film,Bookmark,Plus,Play,ChevronRight,ChevronLeft,Star,Menu,X,SlidersHorizontal,WandSparkles,ArrowUpRight,Check,Globe2,Zap,LogOut} from 'lucide-react';

type Page='Home'|'Movies'|'Series'|'Anime'|'Shorts'|'Originals'|'Library'|'Studio'|'Search';
type Item={id:string,title:string,description:string,type:string,genres:string[],year:number,duration:string,rating:string,creator:string,image:string,backdrop:string,badge?:string,progress?:number,featured?:boolean,videoUrl?:string,resumeSeconds?:number};
const NEFRAL='https://i.ibb.co/cc8wK54w/112-20261128174135.png',NEFIR='https://i.ibb.co/Z6335RXr/110-20261122220841.png';
const I={
 space:'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1400&q=85',
 planet:'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?auto=format&fit=crop&w=1000&q=85',
 cyber:'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=85',
 ocean:'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1000&q=85',
 mountain:'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=85',
 desert:'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1000&q=85',
 forest:'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=85',
 abstract:'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&w=1000&q=85'
};
const items:Item[]=[
{id:'orbit',title:'ORBIT: 9',description:'После исчезновения Земли экипаж исследовательского корабля получает сигнал с планеты, которой нет ни на одной звёздной карте.',type:'Movie',genres:['Sci-Fi','Adventure'],year:2026,duration:'1 ч 48 мин',rating:'9.1',creator:'Northstar AI',image:I.planet,backdrop:I.space,badge:'NEFRAL PREMIERE'},
{id:'neon',title:'Neon Dust',description:'В городе, где воспоминания продаются на чёрном рынке, один курьер пытается вернуть собственное прошлое.',type:'Series',genres:['Cyberpunk','Thriller'],year:2026,duration:'8 серий',rating:'8.8',creator:'Future Frame',image:I.cyber,backdrop:I.cyber,badge:'TRENDING',progress:42},
{id:'garden',title:'The Last Garden',description:'Последний ботаник на далёкой станции ищет способ вернуть жизнь планете.',type:'Movie',genres:['Sci-Fi','Drama'],year:2025,duration:'42 мин',rating:'8.7',creator:'Moss Studio',image:I.forest,backdrop:I.forest},
{id:'blue',title:'Blue Hour',description:'Тихая история о путешествии через океан на краю известной вселенной.',type:'Anime',genres:['Anime','Fantasy'],year:2026,duration:'24 мин',rating:'9.3',creator:'Koi Motion',image:I.ocean,backdrop:I.ocean,badge:'NEW EPISODE'},
{id:'red',title:'Red Horizon',description:'На раскалённой планете колонисты обнаруживают следы цивилизации, которая предсказывала их прибытие.',type:'Movie',genres:['Sci-Fi','Mystery'],year:2025,duration:'56 мин',rating:'8.5',creator:'Redshift Lab',image:I.desert,backdrop:I.desert},
{id:'clouds',title:'Above the Clouds',description:'Юная пилотесса отправляется за пределы облачного королевства, чтобы найти источник ветра.',type:'Anime',genres:['Anime','Adventure'],year:2026,duration:'31 мин',rating:'8.9',creator:'Koi Motion',image:I.mountain,backdrop:I.mountain},
{id:'signal',title:'Signal Zero',description:'Странный радиосигнал меняет жизнь небольшой научной станции.',type:'Short',genres:['Sci-Fi','Mystery'],year:2026,duration:'12 мин',rating:'8.4',creator:'Static Dreams',image:I.abstract,backdrop:I.space},
{id:'afterlight',title:'Afterlight',description:'Когда ночь длится годами, маленькое сообщество ищет свет.',type:'Series',genres:['Fantasy','Drama'],year:2025,duration:'6 серий',rating:'8.6',creator:'Northstar AI',image:I.planet,backdrop:I.space,progress:68},
{id:'void',title:'Void Runners',description:'Команда контрабандистов берётся за самый опасный рейс в своей жизни.',type:'Short',genres:['Sci-Fi','Action'],year:2026,duration:'9 мин',rating:'8.2',creator:'Future Frame',image:I.cyber,backdrop:I.cyber},
{id:'dream',title:'Dream Engine',description:'Экспериментальная история о машине, которая научилась видеть сны.',type:'Original',genres:['Sci-Fi','Drama'],year:2026,duration:'38 мин',rating:'9.0',creator:'NEFRAL Originals',image:I.abstract,backdrop:I.abstract,badge:'NEFRAL ORIGINAL'}
];

const mapCatalogItem=(record:CatalogRecord):Item=>({
 id:record.id,
 title:record.title,
 description:record.description,
 type:record.content_type,
 genres:record.genres||[],
 year:record.release_year,
 duration:record.duration,
 rating:String(record.rating),
 creator:record.creator_name,
 image:record.poster_url,
 backdrop:record.backdrop_url,
 ...(record.badge?{badge:record.badge}:{}),
 featured:record.is_featured
});

const genres=['All','Sci-Fi','Anime','Fantasy','Cyberpunk','Adventure','Mystery','Drama','Action','Thriller'];
const nav:{id:Page,label:string,icon:any}[]=[{id:'Home',label:'Главная',icon:HomeIcon},{id:'Movies',label:'Фильмы',icon:Clapperboard},{id:'Series',label:'Сериалы',icon:Tv},{id:'Anime',label:'Аниме',icon:Sparkles},{id:'Shorts',label:'Короткие видео',icon:Film},{id:'Originals',label:'NEFRAL Originals',icon:Globe2}];
const titles:Record<Page,string>={Home:'Открой своё следующее любимое',Movies:'Фильмы',Series:'Сериалы',Anime:'Аниме',Shorts:'Короткие видео',Originals:'NEFRAL Originals',Library:'Моя библиотека',Studio:'Твоя творческая студия',Search:'Поиск'};
const readSaved=()=>{try{return JSON.parse(localStorage.getItem('nefral-library')||'[]') as string[]}catch{return []}};
export default function App(){
 const [page,setPage]=useState<Page>('Home'),[saved,setSaved]=useState<string[]>(readSaved),[selected,setSelected]=useState<Item|null>(null),[query,setQuery]=useState(''),[genre,setGenre]=useState('All'),[mobile,setMobile]=useState(false),[toast,setToast]=useState(''),[playing,setPlaying]=useState(false),[sort,setSort]=useState('Для вас');
 const [catalog,setCatalog]=useState<Item[]>(items),[watchProgress,setWatchProgress]=useState<Record<string,WatchProgressRecord>>({});
 const videoRef=useRef<HTMLVideoElement|null>(null),lastProgressSave=useRef<Record<string,number>>({});
 const [session,setSession]=useState<AuthSession|null>(null),[authOpen,setAuthOpen]=useState(false),[authMode,setAuthMode]=useState<'signin'|'signup'>('signin'),[authEmail,setAuthEmail]=useState(''),[authPassword,setAuthPassword]=useState(''),[authName,setAuthName]=useState(''),[authBusy,setAuthBusy]=useState(false),[authError,setAuthError]=useState(''),[authNotice,setAuthNotice]=useState('');
 const [profileName,setProfileName]=useState(''),[avatarPath,setAvatarPath]=useState<string|null>(null),[avatarBusy,setAvatarBusy]=useState(false),[profileBusy,setProfileBusy]=useState(false);
 const [studioProjects,setStudioProjects]=useState<CatalogRecord[]>([]);
 const [studioRecord,setStudioRecord]=useState<StudioRecord|null>(null),[studioName,setStudioName]=useState(''),[studioSlug,setStudioSlug]=useState(''),[studioDescription,setStudioDescription]=useState(''),[studioBusy,setStudioBusy]=useState(false),[studioError,setStudioError]=useState('');
 const [projectTitle,setProjectTitle]=useState(''),[projectDescription,setProjectDescription]=useState(''),[projectType,setProjectType]=useState('Movie'),[projectGenres,setProjectGenres]=useState('Sci-Fi'),[projectYear,setProjectYear]=useState(String(new Date().getFullYear())),[projectDuration,setProjectDuration]=useState(''),[projectPoster,setProjectPoster]=useState(''),[projectBackdrop,setProjectBackdrop]=useState(''),[projectVideoFile,setProjectVideoFile]=useState<File|null>(null),[uploadProgress,setUploadProgress]=useState(0),[projectBusy,setProjectBusy]=useState(false);
  const videoInputRef=useRef<HTMLInputElement|null>(null);
 const notify=(s:string)=>{setToast(s);window.setTimeout(()=>setToast(''),2300)};
 useEffect(()=>{
  let active=true;
  getSession().then(current=>{
   if(active){setSession(current);if(current){ensureProfile(current).then(()=>Promise.all([getProfile(current),getLibrary(current)])).then(([profile,cloudLibrary])=>{if(!active)return;setProfileName(profile.display_name);setAvatarPath(profile.avatar_path);const merged=[...new Set([...readSaved(),...cloudLibrary])];setSaved(merged);localStorage.setItem('nefral-library',JSON.stringify(merged));merged.filter(id=>!cloudLibrary.includes(id)).forEach(id=>addLibraryItem(current,id).catch(error=>console.warn('NEFRAL library sync:',error)))}).catch(error=>console.warn('NEFRAL account sync:',error))}}
  }).catch(error=>console.warn('NEFRAL auth:',error));
  const timer=window.setInterval(()=>{
   refreshIfNeeded().then(current=>{if(active)setSession(current)}).catch(error=>console.warn('NEFRAL session refresh:',error));
  },30000);
  return ()=>{active=false;window.clearInterval(timer)};
 },[]);
 useEffect(()=>{
  let active=true;
  if(session){
   getWatchProgress(session).then(records=>{
    if(!active)return;
    const next:Record<string,WatchProgressRecord>={};
    records.forEach(record=>{next[record.item_id]=record});
    setWatchProgress(next);
   }).catch(error=>console.warn('NEFRAL watch progress:',error));
   getMyStudio(session).then(record=>{if(active){setStudioRecord(record);if(record){setStudioName(record.name);setStudioSlug(record.slug);setStudioDescription(record.description)}}}).catch(error=>console.warn('NEFRAL studio:',error));
  }else{setWatchProgress({});setStudioRecord(null)}
  return ()=>{active=false};
 },[session]);
 useEffect(()=>{
  let active=true;
  if(session&&studioRecord){getStudioProjects(session).then(records=>{if(active)setStudioProjects(records)}).catch(error=>console.warn('NEFRAL studio projects:',error))}
  else setStudioProjects([]);
  return ()=>{active=false};
 },[session,studioRecord]);
 useEffect(()=>{
  let active=true;
  getCatalog().then(records=>{if(active&&records.length>0)setCatalog(records.map(mapCatalogItem))}).catch(error=>console.warn('NEFRAL catalog:',error));
  return ()=>{active=false};
 },[]);
 const submitAuth=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();setAuthBusy(true);setAuthError('');setAuthNotice('');
  try{
   if(authMode==='signup'){
    const next=await signUp(authEmail.trim(),authPassword,authName.trim());
    if(next){setSession(next);ensureProfile(next).catch(error=>console.warn('NEFRAL profile sync:',error));setAuthOpen(false);notify('Аккаунт NEFRAL создан')}
    else setAuthNotice('Письмо для подтверждения отправлено. Открой его и перейди по ссылке, чтобы активировать аккаунт.');
   }else{
    const next=await signIn(authEmail.trim(),authPassword);setSession(next);ensureProfile(next).catch(error=>console.warn('NEFRAL profile sync:',error));setAuthOpen(false);notify('Вход выполнен');
   }
  }catch(error){setAuthError(error instanceof Error?error.message:'Не удалось выполнить запрос. Попробуй ещё раз.')}
  finally{setAuthBusy(false)}
 };
 const handleCreateStudio=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(!session)return;setStudioBusy(true);setStudioError('');
  try{const created=await createStudio(session,studioName.trim(),studioSlug.trim().toLowerCase(),studioDescription.trim());setStudioRecord(created);notify('Студия создана')}
  catch(error){setStudioError(error instanceof Error?error.message:'Не удалось создать студию')}
  finally{setStudioBusy(false)}
 };
 const handleDeleteProject=async(projectId:string)=>{
  if(!session||!window.confirm('Удалить этот проект? Он исчезнет из каталога, а прогресс просмотра будет удалён.'))return;
  try{await deleteStudioProject(session,projectId);setStudioProjects(current=>current.filter(project=>project.id!==projectId));setCatalog(current=>current.filter(project=>project.id!==projectId));notify('Проект удалён')}
  catch(error){setStudioError(error instanceof Error?error.message:'Не удалось удалить проект')}
 };
 const handlePublishProject=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(!session||!studioRecord)return;setProjectBusy(true);setStudioError('');setUploadProgress(0);
  const project:NewStudioProject={title:projectTitle.trim(),description:projectDescription.trim(),content_type:projectType,genres:projectGenres.split(',').map(x=>x.trim()).filter(Boolean),release_year:Number(projectYear),duration:projectDuration.trim(),poster_url:projectPoster.trim(),backdrop_url:projectBackdrop.trim()||projectPoster.trim(),video_url:''};
  let uploadedPath='';
  try{
   if(!projectVideoFile)throw new Error('Выбери видеофайл для публикации.');
   const uploaded=await uploadStudioVideo(session,studioRecord,projectVideoFile,setUploadProgress);
   uploadedPath=uploaded.path;project.video_url=uploaded.url;
   await publishStudioProject(session,studioRecord,project);
   const [records,owned]=await Promise.all([getCatalog(),getStudioProjects(session)]);
   setCatalog(records.map(mapCatalogItem));setStudioProjects(owned);setProjectTitle('');setProjectDescription('');setProjectDuration('');setProjectPoster('');setProjectBackdrop('');setProjectVideoFile(null);setUploadProgress(0);
   if(videoInputRef.current)videoInputRef.current.value='';
   notify('Видео загружено, проект опубликован');
  }catch(error){
   if(uploadedPath)deleteStudioVideo(session,uploadedPath).catch(cleanupError=>console.warn('NEFRAL video cleanup:',cleanupError));
   setStudioError(error instanceof Error?error.message:'Не удалось опубликовать проект');
  }finally{setProjectBusy(false)}
 };

 const saveProfile=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();if(!session)return;setProfileBusy(true);setAuthError('');try{await updateProfile(session,profileName.trim()||session.user.email?.split('@')[0]||'NEFRAL');setProfileName(profileName.trim());notify('Профиль сохранён')}catch(error){setAuthError(error instanceof Error?error.message:'Не удалось сохранить профиль')}finally{setProfileBusy(false)}};
 const chooseAvatar=async(e:React.ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file||!session)return;setAvatarBusy(true);setAuthError('');try{const path=await uploadAvatar(session,file);await updateProfile(session,profileName.trim()||session.user.email?.split('@')[0]||'NEFRAL',path);setAvatarPath(path);notify('Аватар обновлён')}catch(error){setAuthError(error instanceof Error?error.message:'Не удалось загрузить аватар')}finally{setAvatarBusy(false);e.target.value=''}};
 const logout=async()=>{
  if(session)try{await signOut(session)}catch(error){console.warn('NEFRAL sign out:',error)}
  setSession(null);setAuthOpen(false);notify('Ты вышел из аккаунта');
 };
 const go=(p:Page)=>{setPage(p);setMobile(false);setSelected(null)};
 const save=async(id:string)=>{const adding=!saved.includes(id);const next=adding?[...saved,id]:saved.filter(x=>x!==id);setSaved(next);localStorage.setItem('nefral-library',JSON.stringify(next));if(session){try{if(adding)await addLibraryItem(session,id);else await removeLibraryItem(session,id)}catch(error){setSaved(saved);localStorage.setItem('nefral-library',JSON.stringify(saved));notify(error instanceof Error?error.message:'Не удалось синхронизировать библиотеку');return}}notify(adding?'Добавлено в библиотеку':'Удалено из библиотеки')};
 const catalogWithProgress=useMemo(()=>catalog.map(item=>{const progress=watchProgress[item.id];if(!progress||progress.completed||!progress.duration_seconds)return item;return {...item,progress:Math.min(99,Math.round(progress.position_seconds/progress.duration_seconds*100)),resumeSeconds:progress.position_seconds}}),[catalog,watchProgress]);
 const filtered=useMemo(()=>{let a=[...catalogWithProgress];if(page==='Movies')a=a.filter(x=>x.type==='Movie');if(page==='Series')a=a.filter(x=>x.type==='Series');if(page==='Anime')a=a.filter(x=>x.type==='Anime');if(page==='Shorts')a=a.filter(x=>x.type==='Short');if(page==='Originals')a=a.filter(x=>x.type==='Original');if(page==='Library')a=a.filter(x=>saved.includes(x.id));if(query.trim()){const q=query.toLowerCase();a=a.filter(x=>[x.title,x.description,x.creator,...x.genres].join(' ').toLowerCase().includes(q))}if(genre!=='All')a=a.filter(x=>x.genres.includes(genre));if(sort==='По рейтингу')a.sort((x,y)=>+y.rating-+x.rating);if(sort==='Сначала новые')a.sort((x,y)=>y.year-x.year);return a},[page,query,genre,saved,sort,catalogWithProgress]);

 const recordPlayback=(completed=false,force=false)=>{
  const video=videoRef.current;
  if(!session||!selected||!video||!Number.isFinite(video.duration)||video.duration<=0)return;
  const now=Date.now(),last=lastProgressSave.current[selected.id]||0;
  if(!completed&&!force&&now-last<10000)return;
  lastProgressSave.current[selected.id]=now;
  const position=completed?0:video.currentTime,duration=video.duration;
  saveWatchProgress(session,selected.id,position,duration,completed).then(()=>{
   setWatchProgress(current=>{
    const next={...current};
    if(completed)delete next[selected.id];
    else next[selected.id]={item_id:selected.id,position_seconds:Math.floor(position),duration_seconds:Math.floor(duration),completed:false,updated_at:new Date().toISOString()};
    return next;
   });
  }).catch(error=>console.warn('NEFRAL progress save:',error));
 };
 const restorePlayback=()=>{
  const video=videoRef.current;
  if(!video||!selected)return;
  const resume=watchProgress[selected.id]?.position_seconds||0;
  if(resume>0&&resume<video.duration)video.currentTime=resume;
 };
 const open=(x:Item)=>{setSelected(x);setPlaying(false)};
 return <div className="shell">
 <aside className={`sidebar ${mobile?'open':''}`}><div className="brand" onClick={()=>go('Home')}><div className="mark"><img src={NEFRAL} alt="NEFRAL" onError={e=>{e.currentTarget.style.display='none';const fallback=e.currentTarget.nextElementSibling as HTMLElement|null;if(fallback)fallback.style.display='block'}}/><b>N</b></div><div><strong>NEFRAL</strong><small>WATCH THE FUTURE</small></div><button className="close icon" onClick={()=>setMobile(false)}><X/></button></div><label className="nav-label">DISCOVER</label><nav>{nav.map(n=><button className={`nav-item ${page===n.id?'active':''}`} key={n.id} onClick={()=>go(n.id)}><n.icon size={18}/>{n.label}{n.id==='Originals'&&<i/>}</button>)}</nav><div className="nav-sep"/><label className="nav-label">YOUR SPACE</label><button className={`nav-item ${page==='Library'?'active':''}`} onClick={()=>go('Library')}><Bookmark size={18}/>Моя библиотека</button><button className={`nav-item ${page==='Studio'?'active':''}`} onClick={()=>go('Studio')}><WandSparkles size={18}/>Моя студия<em>BETA</em></button><div className="side-bottom"><div className="creator-box"><Sparkles size={18}/><div><b>Есть своя история?</b><small>Создай её в NEFRAL Studio</small></div><button onClick={()=>go('Studio')}><ArrowUpRight size={16}/></button></div><div className="nefir"><img src={NEFIR} alt="NEFIR" onError={e=>(e.currentTarget.style.display='none')}/>POWERED BY <b>NEFIR</b></div><small className="copyright">© 2026 NEFRAL · DEMO EXPERIENCE</small></div></aside>
 {mobile&&<div className="scrim" onClick={()=>setMobile(false)}/>}
 <main><header className="topbar"><button className="mobile-menu icon" onClick={()=>setMobile(true)}><Menu/></button><div className="crumb">NEFRAL <span>/</span> <b>{titles[page]}</b></div><div className="top-actions"><button className="search-trigger" onClick={()=>go('Search')}><Search size={16}/><span>Найти что-то особенное...</span><kbd>⌘ K</kbd></button><button className="icon notif" onClick={()=>notify('Уведомления подключим вместе с аккаунтами')}><Zap size={17}/></button><button className="avatar" aria-label="Аккаунт NEFRAL" onClick={()=>{setAuthError('');setAuthNotice('');setAuthOpen(true)}}>{session&&getAvatarUrl(avatarPath)?<img src={getAvatarUrl(avatarPath)} alt=""/>:session?(profileName.charAt(0).toUpperCase()||session.user.email?.charAt(0).toUpperCase()||'N'):'G'}</button></div></header>
 {page==='Home'?<Home hero={catalogWithProgress.find(x=>x.featured)||catalogWithProgress[0]||items[0]} items={catalogWithProgress} saved={saved} save={save} open={open} go={go}/>:page==='Studio'?<section className="studio-page"><div className="studio-hero"><label>✧ NEFRAL CREATOR SPACE</label><h1>Твоя история.<br/><em>Твоя вселенная.</em></h1><p>Создай студию, публикуй собственные фильмы, сериалы, аниме и короткие видео. Управляй только своими проектами.</p><div className="studio-glow"/></div>{!session?<div className="empty"><div className="empty-icon"><WandSparkles/></div><h3>Войди, чтобы создать студию</h3><p>Каждая студия привязана к аккаунту NEFRAL.</p><button className="primary" onClick={()=>{setAuthError('');setAuthNotice('');setAuthOpen(true)}}>Войти или зарегистрироваться</button></div>:!studioRecord?<><div className="studio-head"><div><label>CREATOR REGISTRATION</label><h2>Создать студию</h2></div><span className="beta">БЕСПЛАТНО</span></div><form className="studio-form" onSubmit={handleCreateStudio}><label>Название студии<input value={studioName} onChange={e=>setStudioName(e.target.value)} minLength={2} maxLength={50} placeholder="Например, Future Frame" required/></label><label>Адрес студии<input value={studioSlug} onChange={e=>setStudioSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,''))} minLength={3} maxLength={50} pattern="[a-z0-9-]{3,50}" placeholder="future-frame" required/><small>Латинские буквы, цифры и дефис</small></label><label>Описание<textarea value={studioDescription} onChange={e=>setStudioDescription(e.target.value)} maxLength={500} rows={3} placeholder="Расскажи о своей студии"/></label>{studioError&&<div className="auth-error">{studioError}</div>}<button className="primary" type="submit" disabled={studioBusy}>{studioBusy?'Создаём...':'Создать студию'}</button></form></>:<><div className="studio-head"><div><label>YOUR CREATOR PROFILE</label><h2>{studioRecord.name}</h2></div><span className="beta">CREATOR STUDIO</span></div><div className="studio-profile"><div className="studio-avatar"><Sparkles/></div><div><b>{studioRecord.name}</b><small>nefral.studio/{studioRecord.slug}</small></div></div><p className="studio-description">{studioRecord.description||'Описание студии пока не добавлено.'}</p><div className="stats"><div><small>ПРОЕКТЫ В КАТАЛОГЕ</small><b>{studioProjects.length}</b></div><div><small>СТАТУС</small><b>Активна</b></div><div><small>ВЛАДЕЛЕЦ</small><b>Ты</b></div></div><div className="studio-head"><div><label>YOUR LIBRARY</label><h2>Мои проекты</h2></div><span className="beta">{studioProjects.length} PROJECTS</span></div>{studioProjects.length===0?<div className="studio-empty">Здесь появятся твои опубликованные проекты.</div>:<div className="studio-project-list">{studioProjects.map(project=><div className="studio-project" key={project.id}><img src={project.poster_url} alt="" loading="lazy"/><div className="studio-project-info"><b>{project.title}</b><small>{project.content_type} · {project.release_year}</small><span className="studio-project-status">Опубликован</span></div><button type="button" className="studio-delete" onClick={()=>handleDeleteProject(project.id)} aria-label={"Удалить "+project.title}>Удалить</button></div>)}</div>}<div className="studio-head"><div><label>NEW RELEASE</label><h2>Опубликовать проект</h2></div></div><form className="studio-form" onSubmit={handlePublishProject}><label>Название<input value={projectTitle} onChange={e=>setProjectTitle(e.target.value)} maxLength={100} required placeholder="Название фильма или сериала"/></label><label>Описание<textarea value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} rows={3} maxLength={2000} required placeholder="О чём этот проект?"/></label><div className="studio-form-grid"><label>Тип контента<select value={projectType} onChange={e=>setProjectType(e.target.value)}><option value="Movie">Фильм</option><option value="Series">Сериал</option><option value="Anime">Аниме</option><option value="Short">Короткое видео</option><option value="Original">Original</option></select></label><label>Год выпуска<input type="number" min="1900" max="2100" value={projectYear} onChange={e=>setProjectYear(e.target.value)} required/></label></div><label>Жанры<input value={projectGenres} onChange={e=>setProjectGenres(e.target.value)} placeholder="Sci-Fi, Adventure"/></label><label>Длительность<input value={projectDuration} onChange={e=>setProjectDuration(e.target.value)} required placeholder="Например, 1 ч 30 мин или 8 серий"/></label><label>Ссылка на постер<input type="url" value={projectPoster} onChange={e=>setProjectPoster(e.target.value)} required placeholder="https://..."/></label><label>Ссылка на фон<input type="url" value={projectBackdrop} onChange={e=>setProjectBackdrop(e.target.value)} placeholder="Можно оставить пустым"/></label><label>Видеофайл<input ref={videoInputRef} type="file" accept="video/mp4,video/webm,video/quicktime" required onChange={e=>setProjectVideoFile(e.target.files?.[0]||null)} disabled={projectBusy}/><small>MP4, WebM или MOV · максимум 50 МБ. Файл загрузится в NEFRAL.</small></label>{projectBusy&&<div className="studio-upload-progress"><span>Загрузка видео: {uploadProgress}%</span><i><b style={{width:uploadProgress+"%"}}/></i></div>}<small className="studio-hint">После загрузки видео проект сразу появится в общем каталоге. Генерацию видео нейросетью добавим отдельным способом в будущем.</small>{studioError&&<div className="auth-error">{studioError}</div>}<button className="primary" type="submit" disabled={projectBusy}>{projectBusy?'Публикуем...':'Опубликовать в NEFRAL'}</button></form></>}</section>:
 <section className="catalog-page"><div className="page-heading"><div><label>NEFRAL COLLECTION</label><h1>{titles[page]}</h1><p>{page==='Library'?'Всё, что ты сохранил для просмотра.':page==='Search'?'Найди историю по названию, жанру или настроению.':'Подборка историй, которые стоит открыть.'}</p></div><div className="count">{filtered.length.toString().padStart(2,'0')}<small>PROJECTS</small></div></div>{page==='Search'&&<div className="big-search"><Search/><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Например: космос, киберпанк, история о будущем..."/><span>AI SEARCH</span></div>}<div className="filters"><div className="chips">{genres.map(g=><button className={genre===g?'chosen':''} key={g} onClick={()=>setGenre(g)}>{g==='All'?'Все жанры':g}</button>)}</div><label className="sort"><SlidersHorizontal size={14}/><select value={sort} onChange={e=>setSort(e.target.value)}><option>Для вас</option><option>По рейтингу</option><option>Сначала новые</option></select></label></div>{filtered.length?<div className="grid">{filtered.map(x=><Card key={x.id} item={x} open={open} saved={saved.includes(x.id)} save={save}/>)}</div>:<div className="empty"><div className="empty-icon"><Bookmark/></div><h3>{page==='Library'?'Библиотека пока пуста':'Ничего не найдено'}</h3><p>{page==='Library'?'Сохраняй фильмы и сериалы, чтобы вернуться к ним позже.':'Попробуй изменить запрос или выбрать другой жанр.'}</p><button className="primary" onClick={()=>{setGenre('All');setQuery('');go('Home')}}>Открыть главную <ChevronRight size={16}/></button></div>}</section>}
 <footer className="mobile-footer"><b>NEFRAL</b><span>WATCH THE FUTURE</span></footer></main>
 {selected&&<div className="modal-back" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div className="modal"><button className="modal-close icon" onClick={()=>setSelected(null)}><X/></button><div className="modal-image" style={{backgroundImage:`linear-gradient(0deg,#121219,transparent 90%),url("${selected.backdrop}")`}}>{playing&&selected.videoUrl?<video ref={videoRef} className="player-video" src={selected.videoUrl} controls autoPlay playsInline onLoadedMetadata={restorePlayback} onTimeUpdate={()=>recordPlayback(false)} onPause={()=>recordPlayback(false,true)} onEnded={()=>recordPlayback(true,true)}/>:playing?<div className="player-demo"><div><Play fill="currentColor"/></div><b>ДЕМО-ПЛЕЕР</b><small>Для этого материала ещё не добавлен видеопоток</small></div>:<button className="primary" onClick={()=>setPlaying(true)}><Play size={17} fill="currentColor"/> Смотреть</button>}</div><div className="modal-info"><label>{selected.type.toUpperCase()} · {selected.year}</label><h2>{selected.title}</h2><div className="modal-meta"><span><Star size={13} fill="currentColor"/> {selected.rating}</span><span>{selected.duration}</span><span>{selected.creator}</span></div><p>{selected.description}</p><div className="tags">{selected.genres.map(g=><span key={g}>{g}</span>)}</div><button className="secondary" onClick={()=>save(selected.id)}>{saved.includes(selected.id)?<Check/>:<Plus/>}{saved.includes(selected.id)?'В библиотеке':'Добавить в библиотеку'}</button></div></div></div>}
 {authOpen&&<div className="modal-back auth-back" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthOpen(false)}}><section className="auth-modal"><button className="modal-close icon" type="button" aria-label="Закрыть" onClick={()=>setAuthOpen(false)}><X/></button><div className="auth-kicker">NEFRAL ACCOUNT</div>{session?<div className="auth-account"><div className="auth-avatar">{getAvatarUrl(avatarPath)?<img src={getAvatarUrl(avatarPath)} alt="Аватар профиля"/>:profileName.charAt(0).toUpperCase()||session.user.email?.charAt(0).toUpperCase()||'N'}</div><h2>Мой профиль</h2><p>{session.user.email}</p><form className="profile-form" onSubmit={saveProfile}><label>Имя в NEFRAL<input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={40} placeholder="Твоё имя"/></label><button className="primary auth-submit" type="submit" disabled={profileBusy}>{profileBusy?'Сохраняем...':'Сохранить профиль'}</button><label className="avatar-upload">{avatarBusy?'Загружаем аватар...':'Изменить аватар'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseAvatar} disabled={avatarBusy}/><small>JPG, PNG или WebP · до 3 МБ</small></label></form>{authError&&<div className="auth-error">{authError}</div>}<button className="secondary auth-submit" type="button" onClick={logout}><LogOut size={16}/> Выйти из аккаунта</button></div>:<form onSubmit={submitAuth}><h2>{authMode==='signup'?'Создать аккаунт':'С возвращением'}</h2><p className="auth-description">{authMode==='signup'?'Смотри, сохраняй и открывай NEFRAL со своим аккаунтом.':'Войди, чтобы продолжить в NEFRAL.'}</p>{authMode==='signup'&&<label>Имя в NEFRAL<input value={authName} onChange={e=>setAuthName(e.target.value)} placeholder="Как тебя называть?" maxLength={40}/></label>}<label>Email<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label><label>Пароль<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Минимум 6 символов" autoComplete={authMode==='signup'?'new-password':'current-password'} minLength={6} required/></label>{authError&&<div className="auth-error">{authError}</div>}{authNotice&&<div className="auth-notice">{authNotice}</div>}<button className="primary auth-submit" type="submit" disabled={authBusy}>{authBusy?'Подожди...':authMode==='signup'?'Создать аккаунт':'Войти'}</button><button className="auth-switch" type="button" onClick={()=>{setAuthMode(authMode==='signup'?'signin':'signup');setAuthError('');setAuthNotice('')}}>{authMode==='signup'?'Уже есть аккаунт? Войти':'Нет аккаунта? Зарегистрироваться'}</button></form>}</section></div>}
 {toast&&<div className="toast"><Check size={15}/>{toast}</div>}
 </div>
}
function Home({hero,items,saved,save,open,go}:{hero:Item,items:Item[],saved:string[],save:(id:string)=>void,open:(x:Item)=>void,go:(p:Page)=>void}){
 const [slide,setSlide]=useState(0);
 return <div className="home"><section className="hero" style={{backgroundImage:`linear-gradient(90deg,rgba(8,9,14,.98),rgba(8,9,14,.75) 39%,rgba(8,9,14,.08)),linear-gradient(0deg,#09090d,transparent 45%),url("${hero.backdrop}")`}}><div className="hero-copy"><label><i/> NEFRAL ORIGINALS <span/></label><h1>THE FUTURE<br/><em>IS A STORY.</em></h1><p>{hero.description}</p><div className="hero-meta"><span><Star size={13} fill="currentColor"/> {hero.rating}</span><span>{hero.year}</span><span>{hero.duration}</span><b>4K CONCEPT</b></div><div className="hero-buttons"><button className="primary" onClick={()=>open(hero)}><Play size={16} fill="currentColor"/> Смотреть</button><button className="secondary" onClick={()=>save(hero.id)}>{saved.includes(hero.id)?<Check/>:<Plus/>} Мой список</button></div></div><div className="hero-index">01 <i/> 04</div><small className="hero-side">A NEW ERA OF ENTERTAINMENT</small></section><div className="home-lower">{items.some(x=>x.progress)&&<Row title="Продолжить просмотр" subtitle="Вернись туда, где остановился" data={items.filter(x=>x.progress)} open={open} saved={saved} save={save}/>}<Row title="Подобрано для тебя" subtitle="Истории в твоём вкусе" data={items.slice(2,8)} open={open} saved={saved} save={save}/><section className="genre-banner"><div><label>FIND YOUR NEXT OBSESSION</label><h2>Не ищи дольше.<br/><em>Находи точнее.</em></h2><p>Исследуй AI-истории по жанру, атмосфере и своему настроению.</p><button onClick={()=>go('Search')}>Исследовать каталог <ArrowUpRight size={15}/></button></div><div className="art"><div/><b><Sparkles/></b><span>SCI-FI</span><i>ANIME</i></div></section><Row title="Сейчас в тренде" subtitle="То, что обсуждают зрители" data={[...items].reverse().slice(0,5)} open={open} saved={saved} save={save}/></div></div>
}
function Row({title,subtitle,data,open,saved,save}:{title:string,subtitle:string,data:Item[],open:(x:Item)=>void,saved:string[],save:(id:string)=>void}){
 const [offset,setOffset]=useState(0);return <section className="row"><div className="row-head"><div><h2>{title}</h2><p>{subtitle}</p></div><div><button className="icon" onClick={()=>setOffset(Math.max(0,offset-1))}><ChevronLeft/></button><button className="icon" onClick={()=>setOffset(Math.min(Math.max(0,data.length-3),offset+1))}><ChevronRight/></button></div></div><div className="row-clip"><div className="row-track" style={{transform:`translateX(calc(${offset} * (var(--card) + 15px) * -1))`}}>{data.map(x=><Card key={x.id} item={x} open={open} saved={saved.includes(x.id)} save={save}/>)}</div></div></section>
}
function Card({item,open,saved,save}:{item:Item,open:(x:Item)=>void,saved:boolean,save:(id:string)=>void}){
 return <article className="card"><button className="poster" onClick={()=>open(item)}><img src={item.image} alt={item.title} loading="lazy"/><div className="poster-shade"/><span className="poster-play"><Play fill="currentColor"/></span>{item.badge&&<small>{item.badge}</small>}{item.progress&&<i className="progress"><b style={{width:item.progress+'%'}}/></i>}</button><div className="card-line"><button onClick={()=>open(item)}>{item.title}</button><button className={saved?'saved':''} onClick={()=>save(item.id)}>{saved?<Check size={14}/>:<Plus size={14}/>}</button></div><div className="card-meta">{item.type} <i/> {item.year} <i/> <span><Star size={10} fill="currentColor"/> {item.rating}</span></div></article>
}
