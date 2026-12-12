const DB_NAME='memerot-db', STORE='media';
let db, memes=[], filter='all', savedFilter='all', currentFile=null, profilePictureFile=null;
const mediaUrls={}; let activeDetailId=null,lastView='home',previousView='home',dailyMemeId=null;

function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>{db=r.result;resolve(db)};r.onerror=()=>reject(r.error)})}
function putMedia(id,b){return new Promise((res,rej)=>{const t=db.transaction(STORE,'readwrite');t.objectStore(STORE).put(b,id);t.oncomplete=res;t.onerror=()=>rej(t.error)})}
function getMedia(id){return new Promise((res,rej)=>{const r=db.transaction(STORE).objectStore(STORE).get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function deleteMedia(id){return new Promise((res,rej)=>{const t=db.transaction(STORE,'readwrite');t.objectStore(STORE).delete(id);t.oncomplete=res;t.onerror=()=>rej(t.error)})}
function setMediaUrl(id,b){if(mediaUrls[id])URL.revokeObjectURL(mediaUrls[id]);if(b)mediaUrls[id]=URL.createObjectURL(b)}
async function restoreMediaUrls(){for(const m of memes){try{const b=await getMedia(m.id);if(b)setMediaUrl(m.id,b)}catch(e){console.warn(e)}}}
function load(){try{memes=JSON.parse(localStorage.getItem('memerot_posts')||'[]')}catch{memes=[]}}
function persist(){localStorage.setItem('memerot_posts',JSON.stringify(memes))}
function profile(){try{return JSON.parse(localStorage.getItem('memerot_profile'))||{name:'MEME EXPLORER',bio:'Collector of internet humor.'}}catch{return {name:'MEME EXPLORER',bio:'Collector of internet humor.'}}}
function showToast(s){const t=document.getElementById('toast');t.textContent=s;t.style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>t.style.display='none',2600)}
function showView(v){
 const active=document.querySelector('.view.active')?.id||'home';
 if(v!=='detail' && active!=='detail' && active!==v) previousView=active;
 document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id===v));
 document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.view===v));
 if(v==='saved')renderSaved();if(v==='profile')renderProfile();if(v==='home')renderHomeHighlights();
 window.scrollTo({top:0,behavior:'smooth'});
}
function goBack(){showView(previousView && previousView!=='detail' ? previousView : 'home');}
function setFilter(f,el){filter=f;document.querySelectorAll('#home .tabs button').forEach(b=>b.classList.remove('active'));el.classList.add('active');renderFeed()}
function showSaved(f,el){savedFilter=f;document.querySelectorAll('#saved .tabs button').forEach(b=>b.classList.remove('active'));el.classList.add('active');renderSaved()}
function allMemes(){return [...memes].reverse()}
function safe(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function mediaMarkup(m){const u=mediaUrls[m.id];if(!u)return '<div class="fake-media"><small>MEDIA COULD NOT BE LOADED</small></div>';if(m.type==='image')return `<img class="media" src="${u}" alt="${safe(m.title)}">`;if(m.type==='video')return `<video class="media" src="${u}" controls playsinline preload="metadata"></video>`;return `<div class="fake-media audio-media">♫<small>${safe(m.title)}</small><audio controls preload="metadata" src="${u}" style="width:100%;margin-top:10px"></audio></div>`}
function card(m){const likes=JSON.parse(localStorage.getItem('memerot_likes')||'[]'),saves=savedIds(),liked=likes.includes(m.id),saved=saves.includes(m.id);return `<article class="meme-card"><div class="card-media-click" onclick="openDetail('${m.id}')">${mediaMarkup(m)}</div><div class="card-info"><span class="type-tag">${m.type.toUpperCase()}</span><div class="card-title" onclick="openDetail('${m.id}')">${safe(m.title)}</div><div class="card-meta">by ${safe(m.author||'anonymous')}</div><div class="card-actions"><button class="${liked?'on':''}" onclick="toggleLike('${m.id}')">${liked?'♥':'♡'} LIKE</button><button class="${saved?'on':''}" onclick="toggleSave('${m.id}')">${saved?'▣':'＋'} SAVE</button><button onclick="downloadMeme('${m.id}')">⬇ DOWNLOAD</button><button onclick="shareMeme('${m.id}')">↗ SHARE</button></div></div></article>`}
function renderFeed(){const q=document.getElementById('searchInput').value.toLowerCase(),a=allMemes().filter(m=>(filter==='all'||m.type===filter)&&(!q||(m.title+' '+m.caption+' '+m.tags+' '+m.author).toLowerCase().includes(q)));document.getElementById('feed').innerHTML=a.length?a.map(card).join(''):'<div class="empty">NO MEMES FOUND. TRY ANOTHER SEARCH!</div>'}
function savedIds(){try{return JSON.parse(localStorage.getItem('memerot_saved')||'[]')}catch{return []}}
function renderSaved(){const a=allMemes().filter(m=>savedIds().includes(m.id)&&(savedFilter==='all'||m.type===savedFilter));document.getElementById('savedFeed').innerHTML=a.length?a.map(card).join(''):'<div class="empty">YOUR SAVED FOLDER IS EMPTY.<br>FIND A MEME AND TAP SAVE!</div>'}
function toggleSave(id){let a=savedIds();a=a.includes(id)?a.filter(x=>x!==id):[...a,id];localStorage.setItem('memerot_saved',JSON.stringify(a));renderFeed();renderSaved();if(document.getElementById('profile').classList.contains('active'))renderProfile();showToast(a.includes(id)?'SAVED TO YOUR COLLECTION!':'REMOVED FROM SAVED.')}
function toggleLike(id){let a=JSON.parse(localStorage.getItem('memerot_likes')||'[]');a=a.includes(id)?a.filter(x=>x!==id):[...a,id];localStorage.setItem('memerot_likes',JSON.stringify(a));renderFeed();renderSaved();showToast(a.includes(id)?'YOU LIKED THIS MEME!':'LIKE REMOVED.')}
function renderHomeHighlights(){const a=allMemes(),hero=document.getElementById('heroRandom'),daily=document.getElementById('dailyMeme');if(!a.length){dailyMemeId=null;if(hero)hero.textContent='YOUR MEMES WILL APPEAR HERE';if(daily)daily.innerHTML='<div class="empty">NO MEMES YET. BE THE FIRST TO POST!</div>';return}const pick=a[Math.floor(Math.random()*a.length)];if(hero)hero.innerHTML=`<div class="highlight-media" onclick="openDetail('${pick.id}')">${mediaMarkup(pick)}</div><span>${safe(pick.title)}</span>`;if(daily){dailyMemeId=pick.id;daily.innerHTML=`<div class="daily-art" onclick="openDetail('${pick.id}')">${mediaMarkup(pick)}</div><div class="daily-copy" onclick="openDetail('${pick.id}')"><span class="type-tag">TODAY'S PICK</span><h3>${safe(pick.title)}</h3><p>${safe(pick.caption||'A fresh pick from the MEMEROT community.')}</p><small>MEMEROT DAILY DROP · ${safe((pick.tags||'DISCOVER').toUpperCase())}</small></div><button class="pixel-btn" onclick="toggleSave('${pick.id}')">＋ SAVE</button>`}}
async function openDetail(id){const m=allMemes().find(x=>x.id===id);if(!m)return;activeDetailId=id;lastView=document.querySelector('.view.active')?.id||'home';if(!mediaUrls[id]){const b=await getMedia(id);if(b)setMediaUrl(id,b)}document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id==='detail'));document.querySelectorAll('.nav button').forEach(x=>x.classList.remove('active'));const saved=savedIds().includes(id),liked=JSON.parse(localStorage.getItem('memerot_likes')||'[]').includes(id),own=memes.some(x=>x.id===id);document.getElementById('detailContent').innerHTML=`<article class="detail-card"><div class="detail-media">${mediaMarkup(m)}</div><div class="detail-copy"><span class="type-tag">${m.type.toUpperCase()}</span><h2>${safe(m.title)}</h2><p class="detail-description">${safe(m.caption||'No description added.')}</p><p class="card-meta">POSTED BY ${safe(m.author||'anonymous')} · ${safe(m.tags||'')}</p><div class="detail-actions"><button class="pixel-btn" onclick="toggleLike('${id}')">${liked?'♥ LIKED':'♡ LIKE'}</button><button class="pixel-btn" onclick="toggleSave('${id}')">${saved?'▣ SAVED':'＋ SAVE'}</button><button class="pixel-btn" onclick="downloadMeme('${id}')">⬇ DOWNLOAD</button><button class="pixel-btn primary" onclick="shareMeme('${id}')">↗ SHARE</button>${own?`<button class="pixel-btn danger" onclick="deletePost('${id}')">DELETE MY POST</button>`:''}</div></div></article>`;renderRecommendations(m);window.scrollTo({top:0,behavior:'smooth'})}
function renderRecommendations(current){const tags=new Set((current.tags||'').toLowerCase().split(/[ ,\s#]+/).filter(Boolean));const recs=allMemes().filter(m=>m.id!==current.id).map(m=>({...m,score:(m.type===current.type?2:0)+(m.tags||'').toLowerCase().split(/[ ,\s#]+/).filter(t=>tags.has(t)).length})).filter(m=>m.score>0).sort((a,b)=>b.score-a.score).slice(0,12);document.getElementById('recommendFeed').innerHTML=recs.length?recs.map(card).join(''):'<div class="empty">NO SIMILAR POSTS YET. TRY EXPLORING THE FEED!</div>'}
function backFromDetail(){showView(lastView==='detail'?'home':lastView)}
async function deletePost(id){if(!memes.some(x=>x.id===id))return;if(!confirm('Delete this post permanently from this browser?'))return;memes=memes.filter(x=>x.id!==id);persist();await deleteMedia(id);if(mediaUrls[id]){URL.revokeObjectURL(mediaUrls[id]);delete mediaUrls[id]}for(const k of ['memerot_saved','memerot_likes']){try{localStorage.setItem(k,JSON.stringify(JSON.parse(localStorage.getItem(k)||'[]').filter(x=>x!==id)))}catch{}}showToast('YOUR POST HAS BEEN DELETED.');showView('profile')}
async function downloadMeme(id){
 const m=allMemes().find(x=>x.id===id);if(!m)return;
 
 try{
   const blob=await getMedia(id);if(!blob)throw new Error('Media file not found');
   const ext=(blob.type.split('/')[1]||'bin').replace('jpeg','jpg');
   const filename=m.fileName||`memerot-${m.id}.${ext}`;
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),2000);
   showToast('DOWNLOAD STARTED!');
 }catch(e){console.error(e);showToast('COULD NOT DOWNLOAD THIS FILE.');}
}
async function shareMeme(id){
 const m=allMemes().find(x=>x.id===id);if(!m)return;
 
 try{
   const blob=await getMedia(id);if(!blob)throw new Error('Media file not found');
   const ext=(blob.type.split('/')[1]||'bin').replace('jpeg','jpg');
   const file=new File([blob],m.fileName||`memerot-${m.id}.${ext}`,{type:blob.type||'application/octet-stream'});
   const shareText=`${m.title}\n\n${m.caption||''}\n\n${m.tags?'Tags: '+m.tags+'\n':''}Shared from MEMEROT`;
   if(navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))){
     await navigator.share({title:m.title,text:shareText,files:[file]});
     showToast('MEDIA SHARED!');return;
   }
   // Browsers without file sharing can still copy the post details and download the file.
   if(navigator.clipboard?.writeText){
     await navigator.clipboard.writeText(shareText);
   }
   await downloadMeme(id);
   showToast('FILE DOWNLOADED; POST DETAILS COPIED. ATTACH THE FILE TO SHARE.');
 }catch(e){if(e.name!=='AbortError'){console.error(e);showToast('SHARING FAILED. TRY DOWNLOAD INSTEAD.');}}
}
document.getElementById('mediaFile').addEventListener('change',e=>{const f=e.target.files[0];currentFile=f||null;const box=document.getElementById('filePreview');if(!f){box.innerHTML='';return}const u=URL.createObjectURL(f);box.innerHTML=f.type.startsWith('image/')?`<img class="preview" src="${u}">`:f.type.startsWith('video/')?`<video class="preview" src="${u}" controls></video>`:`<audio class="preview" src="${u}" controls></audio><p>SELECTED: ${safe(f.name)} (${Math.round(f.size/1024)} KB)</p>`;const t=document.getElementById('postType');if(f.type.startsWith('image/'))t.value='image';else if(f.type.startsWith('video/'))t.value='video';else if(f.type.startsWith('audio/'))t.value='sound'});
document.getElementById('uploadForm').addEventListener('submit',async e=>{e.preventDefault();if(!currentFile){showToast('PLEASE CHOOSE A FILE FIRST.');return}const type=document.getElementById('postType').value;if((type==='image'&&!currentFile.type.startsWith('image/'))||(type==='video'&&!currentFile.type.startsWith('video/'))||(type==='sound'&&!currentFile.type.startsWith('audio/'))){showToast('FILE TYPE DOES NOT MATCH YOUR SELECTION.');return}const id='meme_'+Date.now();try{await putMedia(id,currentFile);setMediaUrl(id,currentFile);const p=profile();memes.push({id,title:document.getElementById('postTitle').value,caption:document.getElementById('postCaption').value,type,author:document.getElementById('postAuthor').value||p.name,tags:document.getElementById('postTags').value,fileName:currentFile.name,created:Date.now()});persist();e.target.reset();currentFile=null;document.getElementById('filePreview').innerHTML='';showToast('YOUR MEME IS LIVE IN THE FEED!');showView('home');renderFeed()}catch(err){showToast('UPLOAD FAILED. CHECK AVAILABLE BROWSER STORAGE.')}});
async function saveProfile(){const p={name:document.getElementById('editName').value.trim()||'MEME EXPLORER',bio:document.getElementById('editBio').value.trim()||'Collector of internet humor.'};try{if(profilePictureFile){await putMedia('profile-avatar',profilePictureFile);setMediaUrl('profile-avatar',profilePictureFile);profilePictureFile=null;document.getElementById('profilePictureFile').value='';document.getElementById('profilePicturePreview').innerHTML=''}localStorage.setItem('memerot_profile',JSON.stringify(p));renderProfile();showToast('PROFILE SAVED!')}catch(e){showToast('COULD NOT SAVE PROFILE PICTURE.')}}
function renderProfile(){const p=profile();document.getElementById('profileName').textContent=p.name.toUpperCase();document.getElementById('profileBio').textContent=p.bio;document.getElementById('editName').value=p.name;document.getElementById('editBio').value=p.bio;const u=mediaUrls['profile-avatar'];document.getElementById('profileAvatar').innerHTML=u?`<img src="${u}" alt="Profile picture">`:safe(p.name.charAt(0).toUpperCase());document.getElementById('topAvatar').innerHTML=u?`<img src="${u}" alt="Profile picture">`:safe(p.name.charAt(0).toUpperCase());document.getElementById('postCount').textContent=memes.length;document.getElementById('savedCount').textContent=savedIds().length;document.getElementById('likeCount').textContent=JSON.parse(localStorage.getItem('memerot_likes')||'[]').length;document.getElementById('myFeed').innerHTML=memes.length?[...memes].reverse().map(card).join(''):'<div class="empty">YOUR UPLOADS WILL APPEAR HERE.</div>'}
document.getElementById('profilePictureFile').addEventListener('change',e=>{const f=e.target.files[0];profilePictureFile=f||null;const box=document.getElementById('profilePicturePreview');if(!f){box.innerHTML='';return}if(!f.type.startsWith('image/')){profilePictureFile=null;e.target.value='';box.textContent='PLEASE CHOOSE AN IMAGE FILE.';return}const u=URL.createObjectURL(f);box.innerHTML=`<img class="preview profile-preview" src="${u}" alt="Profile picture preview">`});

async function clearOldPostsOnce(){
 const key='memerot_empty_feed_reset_v1';
 if(localStorage.getItem(key)==='done')return;
 localStorage.removeItem('memerot_posts');
 localStorage.removeItem('memerot_saved');
 localStorage.removeItem('memerot_likes');
 await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),req=store.openCursor();req.onsuccess=()=>{const cursor=req.result;if(cursor){if(cursor.key!=='profile-avatar')cursor.delete();cursor.continue()}};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
 localStorage.setItem(key,'done');
}

async function boot(){try{await openDB();await clearOldPostsOnce();load();await restoreMediaUrls();const a=await getMedia('profile-avatar');if(a)setMediaUrl('profile-avatar',a)}catch(e){load();showToast('Browser storage is unavailable; uploads may not persist.')}renderHomeHighlights();renderFeed();renderProfile()}boot();
