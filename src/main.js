import { createClient } from '@supabase/supabase-js';

{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ESTADOS={PEND:['Pendiente de aprobación','var(--yel)'],PROC:['En revisión','var(--org)'],OBS:['Pendiente de aprobación','var(--yel)'],CERR:['Finalizada · Aprobada','var(--green)'],RECH:['Finalizada · Rechazada','var(--red)'],ANUL:['Anulada','var(--grey)']};
const FINAL=['CERR','RECH','ANUL'];
const ROLES={ADM:'Adm. de depósitos',STK:'Control de Stock',ENC:'Encargado de depósito',AUD:'Auditoría'};
const ROLES_ALL={...ROLES,ALL:'Administrador general'};
const SENT={'-':'Sacar (−)','+':'Agregar (+)','=':'Dejar en (stock exacto)','>':'Transferir (→)'};
const DEF={depositos:['Cerámicos','Chapas','Aberturas','Corralón','Ferretería','Sanitarios y grifería','Pinturería','Dep. devolución a proveedor'],
 tipos:['Rotura / mal estado','Mal estado de origen – pasar a dev. proveedor','Sobrante físico – agregar al stock','Faltante físico – sacar del stock','Ajuste a stock exacto (conteo)','Cruce de artículos','Transferencia entre depósitos','Vencido / evaporado','Reclasificación a otro artículo','Pasar a outlet (venta con falla)'],
 origenes:['Recepción de proveedor','Manipuleo interno','Entrega a cliente','Conteo / inventario','Devolución de cliente','Otro'],
 rechazos:['Falta la firma del responsable','Cantidades no coinciden con el sistema','Artículo o código incorrecto','Novedad duplicada','No corresponde ajuste','Otro']};
let sb=null,myId=null,owner=false,me=null,upWho=()=>{};
let NOV=[],CFG={...DEF},USERS={},openId=null,loaded=false,seenAt=0;
const names={},mails={},SEL=new Set();
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const fdate=s=>{if(!s)return'';const [y,m,d]=String(s).slice(0,10).split('-');return d+'/'+m+'/'+y.slice(2)};
const fts=t=>t?new Date(t).toLocaleString('es-AR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const mesTxt=ym=>{const[y,m]=ym.split('-');return MES[+m-1]+' '+y};
const finAt=n=>n.cierre?.at||n.rechazo?.at||n.anulAt||null;
const endOfMonth=f=>{const[y,m]=String(f||today()).split('-').map(Number);const d=new Date(y,m,0);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const daysTo=s=>{const[y,m,d]=s.split('-').map(Number),t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(y,m-1,d)-t)/864e5)};
const isOpen=n=>!FINAL.includes(n.estado);
const isLate=n=>isOpen(n)&&daysTo(endOfMonth(n.fecha))<0;
const nm=id=>id?(names[id]||'Usuario'):'';
const role=()=>me&&me.activo?me.rol:null;
const can=a=>{const r=role();if(r==='ALL')return true;return({crear:['ADM'],editar:['ADM'],stock:['STK'],audit:['AUD']}[a]||[]).includes(r)};
const pill=e=>{const[t,c]=ESTADOS[e]||['?','var(--grey)'];return `<span class="pill" style="background:color-mix(in srgb,${c} 20%,transparent)"><i style="background:${c}"></i>${t}</span>`};
const lock=t=>{document.body.classList.toggle('locked',!!t);$('#lgMsg').hidden=false;$('#lgForm').hidden=true;$('#cpForm').hidden=true;$('#lockMsg').textContent=t||''};
const banner=t=>{const b=$('#banner');b.textContent=t||'';b.hidden=!t};
const copy=n=>JSON.parse(JSON.stringify(n));
const stage=n=>({PEND:1,OBS:1,PROC:2,CERR:3,RECH:3,ANUL:3}[n.estado]||1);
function steps(n){const s=stage(n),c=n.estado==='RECH'?'var(--red)':n.estado==='ANUL'?'var(--grey)':s===3?'var(--green)':s===2?'var(--org)':'var(--yel)';
  return `<div class="steps" style="--c:${c}"><i class="on"></i><b class="${s>1?'on':''}"></b><i class="${s>1?'on':''}"></i><b class="${s>2?'on':''}"></b><i class="${s>2?'on':''}"></i></div><div class="steplab"><span>Cargada</span><span>En revisión</span><span>${n.estado==='RECH'?'Rechazada':n.estado==='ANUL'?'Anulada':'Aprobada'}</span></div>`}

async function resolveNames(ids){for(const id of ids)if(USERS[id])names[id]=USERS[id].nombre||USERS[id].usuario}
function allUserIds(){const s=new Set();for(const n of NOV){s.add(n.creadoPor);s.add(n.tomadoPor);s.add(n.cierre?.by);s.add(n.rechazo?.by);s.add(n.auditoria?.by);(n.hist||[]).forEach(h=>s.add(h.by))}return[...s].filter(Boolean)}

/* ---------- bandeja ---------- */
function fillSelects(){
  const opt=(arr,all)=>`<option value="">${all}</option>`+arr.map(v=>`<option>${esc(v)}</option>`).join('');
  const fd=$('#fd').value,ft=$('#ft').value,fm=$('#fm').value;
  $('#fd').innerHTML=opt(CFG.depositos,'Todos');$('#fd').value=fd;
  $('#ft').innerHTML=opt(CFG.tipos,'Todos');$('#ft').value=ft;
  const ms=[...new Set(NOV.map(n=>String(n.fecha||'').slice(0,7)).filter(Boolean))].sort().reverse();
  $('#fm').innerHTML=`<option value="">Todos</option>`+ms.map(m=>`<option value="${m}">${mesTxt(m)}</option>`).join('');$('#fm').value=fm;
}
function filtered(){
  const q=$('#fq').value.trim().toLowerCase(),e=$('#fe').value,d=$('#fd').value,t=$('#ft').value,m=$('#fm').value;
  return NOV.filter(n=>{
    if(e==='ABIERTAS'){if(!isOpen(n))return false}else if(e==='FIN'){if(!['CERR','RECH'].includes(n.estado))return false}else if(e==='VENC'){if(!isLate(n))return false}else if(e==='PEND'){if(!['PEND','OBS'].includes(n.estado))return false}else if(e&&n.estado!==e)return false;
    if(d&&n.deposito!==d)return false;if(t&&n.tipo!==t)return false;if(m&&!String(n.fecha).startsWith(m))return false;
    if(q){const h=[n.nro,n.encargado,n.adm,n.deposito,n.tipo,n.obs,n.remito,n.cierre?.nro,n.rechazo?.motivo,...(n.items||[]).flatMap(i=>[i.cod,i.art])].join(' ').toLowerCase();if(!h.includes(q))return false}
    return true}).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.creadoAt||0)-(a.creadoAt||0));
}
function dueCell(n){
  if(!isOpen(n))return `<span class="due ok">${n.estado==='ANUL'?'—':'Finalizada '+fts(finAt(n)).slice(0,8)}</span>`;
  const e=endOfMonth(n.fecha),d=daysTo(e);
  return d<0?`<span class="due r">Vencida: mes cerrado</span>`:`<span class="due ${d<=3?'w':''}">${fdate(e)} · ${d} d</span>`;
}
const SIGN={'-':'−','+':'+','=':'=','>':'→'};
function card(n){
  const it=n.items||[],f=it[0]||{},st=stage(n);
  const col=n.estado==='CERR'?'var(--green)':n.estado==='RECH'?'var(--red)':n.estado==='ANUL'?'var(--grey)':st===2?'#d97706':'#e0a800';
  const qc=f.sent==='+'?'var(--green)':f.sent==='-'?'var(--red)':f.sent==='>'?'#d97706':'#2563eb';
  const qlab={'-':'SACAR DE STOCK','+':'AGREGAR A STOCK','=':'DEJAR EN STOCK','>':'TRANSFERIR'}[f.sent]||'AJUSTE STOCK';
  let rb;
  if(n.estado==='CERR')rb=`<div class="rbox" style="--rc:var(--green)"><small>✔ Ajuste Paljet cerrado</small><b>${esc(n.cierre?.nro||'')}</b><span>Por: ${esc(n.cierre?.resp||nm(n.cierre?.by))}</span></div>`;
  else if(n.estado==='RECH')rb=`<div class="rbox" style="--rc:var(--red)"><small>✕ Rechazada</small><b style="font:600 14px Inter,sans-serif">${esc(n.rechazo?.motivo||'')}</b><span>Por: ${esc(n.rechazo?.resp||nm(n.rechazo?.by))}</span></div>`;
  else if(n.estado==='ANUL')rb=`<div class="rbox" style="--rc:var(--grey)"><small>Anulada</small><span>${esc(n.anulMotivo||'')}</span></div>`;
  else rb=`<div class="rbox" style="--rc:${isLate(n)?'var(--red)':'#d97706'}"><small>${n.estado==='PROC'?'En revisión de Stock':'Esperando ajuste'}</small><b style="font:600 14px Inter,sans-serif">${dueCell(n)}</b><span>vence a fin de mes</span></div>`;
  const ok3=!isOpen(n),c3=n.estado==='RECH'?'var(--red)':n.estado==='ANUL'?'var(--grey)':'var(--green)';
  return `<article class="tc" data-id="${esc(n.id)}" style="--c:${col}">
  <div class="r1"><input type="checkbox" class="pick sel" data-sel="${esc(n.id)}" ${SEL.has(n.id)?'checked':''} aria-label="Seleccionar novedad ${esc(n.nro)}"><span class="code">NOV-${esc(n.nro)}</span>${pill(n.estado)}<span class="chip">${esc(n.deposito||'Sin depósito')}</span>${n.reclamo?'<span class="chip" style="color:#b45309">Reclamo proveedor</span>':''}<span class="meta">${fdate(n.fecha)} · ${esc(n.adm||nm(n.creadoPor)||'')}</span></div>
  <div class="r2"><div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="chip mono">${esc(f.cod||'')}</span><b style="font-size:14px">${esc(n.tipo)}</b>${n.remito?`<span class="chip mono">Ref: ${esc(n.remito)}</span>`:''}</div>
    <div class="art">${esc(f.art||'')}${it.length>1?` <span class="small">+${it.length-1} artículo${it.length>2?'s':''}</span>`:''}</div><div class="obs">${esc(n.obs||'')}</div></div>
    <div class="qbox" style="--qc:${qc}"><small>${qlab}</small><b>${SIGN[f.sent]||''}${esc(f.cant??'')}</b></div>${rb}</div>
  <div class="r3"><div class="flow" style="--fc:light-dark(#9c1210,#ff8a7a)"><span class="on"><i>✓</i> 1. Depósito</span><s class="${st>1?'on':''}" style="--fc:#d97706"></s><span class="${st>1?'on':''}" style="--fc:#d97706"><i>${st>1?'✓':'2'}</i> 2. Revisión</span><s class="${ok3?'on':''}" style="--fc:${c3}"></s><span class="${ok3?'on':''}" style="--fc:${c3}"><i>${n.estado==='RECH'?'✕':ok3?'✓':'3'}</i> 3. Control de Stock</span></div>
  <span class="ev">${(n.firmas||[]).length?'📎 Novedad firmada':''}${(n.cierre?.fotos||[]).length?' · 🖥 Ajuste en sistema':''}</span><button class="go">Ficha y evidencias</button></div></article>`;
}
function render(){
  const c={PEND:0,PROC:0,CERR:0,RECH:0};NOV.forEach(n=>{const k=n.estado==='OBS'?'PEND':n.estado;if(k in c)c[k]++});
  $('#kTOT').textContent=NOV.length;$('#kPEND').textContent=c.PEND;$('#kPROC').textContent=c.PROC;$('#kFIN').textContent=c.CERR+c.RECH;$('#kFINd').textContent=c.CERR+' aprob. · '+c.RECH+' rech.';
  const fin=NOV.filter(n=>!isOpen(n)&&!n.historico&&finAt(n)&&n.creadoAt),avg=fin.length?fin.reduce((t,n)=>t+(finAt(n)-n.creadoAt),0)/fin.length/6e4:null;
  $('#kAVG').textContent=avg==null?'—':avg<60?Math.round(avg)+'m':avg<1440?Math.floor(avg/60)+'h '+Math.round(avg%60)+'m':Math.floor(avg/1440)+'d '+Math.round(avg%1440/60)+'h';
  $$('#seg [data-e]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.e===$('#fe').value));
  const L=filtered();$('#cnt').textContent=L.length;
  $('#rows').innerHTML=L.length?L.map(card).join(''):`<div class="empty">${loaded?'No hay novedades con estos filtros.':'Cargando novedades…'}</div>`;
  renderMine();renderAlerts();renderBell();upBulk();
  if(!$('#v-tablero').hidden)renderBoard();
  const ap=$('#actPanel');if(openId&&!(ap&&ap.contains(document.activeElement)))renderDrawer();
}
$('#seg').addEventListener('click',e=>{const b=e.target.closest('[data-e]');if(b){$('#fe').value=b.dataset.e;render()}});
function renderMine(){
  const show=role()==='ADM';$('#mine').hidden=!show;if(!show)return;
  const L=NOV.filter(n=>n.creadoPor===myId&&isOpen(n)).sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||''));
  $('#mineCards').innerHTML=L.length?L.map(n=>`<button class="tk" data-open="${esc(n.id)}"><div class="h"><b>N° ${esc(n.nro)} · ${esc(n.deposito||'Sin depósito')}</b>${dueCell(n)}</div><div class="small">${esc(n.tipo)} · ${fdate(n.fecha)}</div>${steps(n)}</button>`).join(''):'<p class="small">No tenés subidas pendientes. Las novedades que cargues aparecen acá hasta que Control de Stock las finalice.</p>';
}
function renderAlerts(){
  const r=role();if(!r){$('#alerts').innerHTML='';return}
  const late=NOV.filter(isLate),open=NOV.filter(n=>isOpen(n)&&!isLate(n)),dl=daysTo(endOfMonth(today()));
  let h='';
  if(late.length)h+=`<div class="alert r"><b>${late.length} novedad${late.length>1?'es':''} de meses ya cerrados sin finalizar.</b> Todas deben quedar aprobadas o rechazadas dentro de su mes.<button data-late="1">Ver</button></div>`;
  if(open.length&&dl<=5)h+=`<div class="alert a">Cierre de ${MES[new Date().getMonth()]} en ${dl} día${dl===1?'':'s'}: quedan <b>${open.length}</b> novedad${open.length>1?'es':''} abiertas.</div>`;
  $('#alerts').innerHTML=h;
  $$('#alerts [data-late]').forEach(b=>b.addEventListener('click',()=>{$('#fe').value='VENC';$('#fm').value='';render()}));
}
$('#rows').addEventListener('click',e=>{const c=e.target.closest('input.pick');if(c){c.checked?SEL.add(c.dataset.sel):SEL.delete(c.dataset.sel);upBulk();return}const t=e.target.closest('.tc[data-id]');if(t)openDrawer(t.dataset.id)});
$('#mineCards').addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b)openDrawer(b.dataset.open)});
['#fq','#fd','#ft','#fm'].forEach(s=>$(s).addEventListener('input',render));
$$('.st').forEach(b=>b.addEventListener('click',()=>{$('#fe').value=b.dataset.f;showTab('bandeja');render()}));

/* ---------- campanita ---------- */
function bellItems(){
  const r=role();
  if(r==='ALL'||r==='STK')return{title:'Novedades esperando aprobación',items:NOV.filter(n=>['PEND','OBS','PROC'].includes(n.estado)).sort((a,b)=>(b.creadoAt||0)-(a.creadoAt||0)).map(n=>({n,t:n.creadoAt||0,txt:(n.estado==='PROC'?'En revisión · ':'Nueva · ')+'cargó '+(n.adm||nm(n.creadoPor))}))};
  if(r==='ADM')return{title:'Tus novedades finalizadas',items:NOV.filter(n=>n.creadoPor===myId&&['CERR','RECH'].includes(n.estado)).sort((a,b)=>(finAt(b)||0)-(finAt(a)||0)).slice(0,15).map(n=>({n,t:finAt(n)||0,txt:n.estado==='CERR'?'Aprobada · ajuste N° '+(n.cierre?.nro||''):'Rechazada · '+(n.rechazo?.motivo||'')}))};
  return null;
}
function renderBell(){
  const b=bellItems();$('#bellWrap').hidden=!b;if(!b)return;
  const nw=b.items.filter(x=>x.t>seenAt).length;$('#bellN').hidden=!nw;$('#bellN').textContent=nw>99?'99+':nw;
  $('#bell').setAttribute('aria-label','Notificaciones'+(nw?': '+nw+' nuevas':''));
  if(!$('#bellBox').hidden)fillBell(b);
}
function fillBell(b){
  $('#bellBox').innerHTML=`<h3>${esc(b.title)}</h3>`+(b.items.length?b.items.map(x=>`<button class="bi ${x.t>seenAt?'new':''}" data-open="${esc(x.n.id)}"><b>N° ${esc(x.n.nro)} · ${esc(x.n.tipo)}</b><span class="small">${esc(x.txt)} · ${fts(x.t)}</span></button>`).join(''):'<p class="small" style="padding:0 16px 14px">No hay novedades para mostrar.</p>');
}
$('#bell').addEventListener('click',async e=>{e.stopPropagation();const box=$('#bellBox'),op=box.hidden;box.hidden=!op;$('#bell').setAttribute('aria-expanded',op);
  if(op){const b=bellItems();fillBell(b);const now=Date.now();
    setTimeout(async()=>{seenAt=now;$('#bellN').hidden=true;try{await sb.rpc('marcar_visto')}catch(x){}},1500)}});
$('#bellBox').addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b){$('#bellBox').hidden=true;openDrawer(b.dataset.open)}});
document.addEventListener('click',e=>{if(!$('#bellWrap').contains(e.target))$('#bellBox').hidden=true});

/* ---------- selección y eliminación (solo administrador) ---------- */
function upBulk(){
  for(const id of [...SEL])if(!NOV.some(n=>n.id===id))SEL.delete(id);
  $('#bulk').hidden=!owner||!SEL.size;$('#bulkN').textContent=SEL.size+' seleccionada'+(SEL.size===1?'':'s');
  const vis=filtered().map(n=>n.id);$('#selAll').checked=vis.length>0&&vis.every(id=>SEL.has(id));
}
$('#selAll').addEventListener('change',e=>{for(const n of filtered())e.target.checked?SEL.add(n.id):SEL.delete(n.id);render()});
$('#bulkClr').addEventListener('click',()=>{SEL.clear();$('#bulkPanel').innerHTML='';render()});
async function hardDelete(list,m){
  await rpc('eliminar_novedades',{p_ids:list.map(x=>x.id),p_motivo:m});
  const files=list.flatMap(x=>[...(x.firmas||[]),...(x.fotos||[]),...(x.cierre?.fotos||[]),...(x.rechazo?.fotos||[])]);
  for(let i=0;i<files.length;i+=100){try{await sb.storage.from('evidencias').remove(files.slice(i,i+100))}catch(z){}}
  const ids=new Set(list.map(x=>x.id));NOV=NOV.filter(n=>!ids.has(n.id));for(const id of ids)SEL.delete(id);render();
}
$('#bulkDel').addEventListener('click',()=>{
  if(!owner||!SEL.size)return;const n=SEL.size,all=n===NOV.length;
  const p=$('#bulkPanel');p.innerHTML=`<div class="panel" style="margin-bottom:14px"><div class="note r">Vas a eliminar <b>${n}</b> novedad${n===1?'':'es'}${all?' (<b>todas</b> las cargadas)':''} con sus fotos. No se puede deshacer; queda una copia de cada una en el registro de bajas, visible solo para vos.</div>
  <div class="fg"><div class="full"><label for="bm">Motivo *</label><input id="bm"></div><div class="full"><label for="bc">Para confirmar escribí ELIMINAR</label><input id="bc" autocomplete="off"></div></div>
  <p class="err" id="be"></p><div class="acts"><button class="bad" id="bgo">Eliminar ${n}</button><button id="bno">Cancelar</button></div></div>`;
  $('#bm').focus();$('#bno').addEventListener('click',()=>p.innerHTML='');
  $('#bgo').addEventListener('click',async e=>{
    const m=$('#bm').value.trim(),er=$('#be');
    if(!m)return er.textContent='Indicá el motivo.';if($('#bc').value.trim().toUpperCase()!=='ELIMINAR')return er.textContent='Escribí ELIMINAR para confirmar.';
    e.target.disabled=true;$('#bno').disabled=true;const list=NOV.filter(n=>SEL.has(n.id));er.textContent='Eliminando '+list.length+'…';
    try{await hardDelete(list,m);p.innerHTML=`<div class="note g">Se eliminaron ${list.length} novedad${list.length===1?'':'es'}.</div>`}
    catch(z){er.textContent='No se pudo eliminar: '+z.message;e.target.disabled=false;$('#bno').disabled=false}});
});

/* ---------- pestañas ---------- */
function showTab(t){if(t==='config'&&!owner)t='bandeja';$$('nav.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===t));['bandeja','tablero','config'].forEach(v=>$('#v-'+v).hidden=v!==t);if(t==='tablero')renderBoard();if(t==='config')renderConfig();try{location.hash=t==='bandeja'?'':t}catch(e){}}
$$('nav.tabs button').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.t)));

/* ---------- tablero ---------- */
function bars(el,obj,color){
  const e=Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0,8),m=Math.max(1,...e.map(x=>x[1]));
  $(el).innerHTML=e.length?e.map(([k,v])=>`<div class="bar-row"><span>${esc(k)}</span><div class="bar" style="width:${v/m*100}%;background:${color||'var(--brand)'}"></div><b>${v}</b></div>`).join(''):'<p class="small">Sin datos.</p>';
}
function renderBoard(){
  const act=NOV.filter(n=>n.estado!=='ANUL'),open=act.filter(isOpen),late=act.filter(isLate),ap=act.filter(n=>n.estado==='CERR'),re=act.filter(n=>n.estado==='RECH');
  const fin=act.filter(n=>!isOpen(n)&&!n.historico&&finAt(n)&&n.creadoAt),avg=fin.length?fin.reduce((s,n)=>s+(finAt(n)-n.creadoAt),0)/fin.length/36e5:null;
  const K=[['Abiertas',open.length,'var(--yel)'],['Vencidas (mes cerrado)',late.length,'var(--red)'],['Aprobadas',ap.length,'var(--green)'],['Rechazadas',re.length,'#ff8a7a'],['Tiempo medio de resolución',avg==null?'—':avg<24?Math.round(avg)+' h':Math.round(avg/24)+' d','var(--org)']];
  $('#kpis').innerHTML=K.map(([l,v,c])=>`<div class="kpi" style="--c:${c}"><b>${v}</b><span>${esc(l)}</span></div>`).join('');
  const mes={};open.forEach(n=>{const k=mesTxt(String(n.fecha).slice(0,7));mes[k]=(mes[k]||0)+1});bars('#gMes',mes,'var(--red)');
  bars('#gRes',{'Aprobadas':ap.length,'Rechazadas':re.length,'Anuladas':NOV.filter(n=>n.estado==='ANUL').length},'var(--green)');
  const cnt=f=>{const o={};act.forEach(n=>{const k=f(n)||'Sin informar';o[k]=(o[k]||0)+1});return o};
  bars('#gTipo',cnt(n=>n.tipo));bars('#gDep',cnt(n=>n.deposito),'var(--yel)');
  const rm={};re.forEach(n=>{const k=n.rechazo?.motivo||'Sin motivo';rm[k]=(rm[k]||0)+1});bars('#gRech',rm,'#ff8a7a');
  const art={};act.forEach(n=>(n.items||[]).forEach(i=>{const k=(i.cod?i.cod+' · ':'')+(i.art||'');art[k]=(art[k]||0)+1}));bars('#gArt',art,'var(--yel)');
  const al=[];
  if(late.length)al.push(['r',`${late.length} novedad(es) de meses cerrados siguen abiertas.`]);
  const sod=ap.concat(re).filter(n=>n.creadoPor&&(n.cierre?.by||n.rechazo?.by)===n.creadoPor&&role()!=='ALL').length;
  if(sod)al.push(['r',`${sod} ticket(s) finalizados por la misma persona que los cargó.`]);
  const sinF=act.filter(n=>!n.historico&&!(n.firmas||[]).length).length;if(sinF)al.push(['a',`${sinF} novedad(es) cargadas sin la foto firmada por el responsable.`]);
  const sinA=ap.filter(n=>!(n.cierre?.fotos||[]).length).length;if(sinA)al.push(['a',`${sinA} aprobación(es) sin imagen del ajuste (registros migrados de Excel).`]);
  const rec=act.filter(n=>n.reclamo&&!n.nc&&n.estado==='CERR').length;if(rec)al.push(['a',`${rec} aprobada(s) con reclamo al proveedor sin N° de nota de crédito.`]);
  const dup={};ap.forEach(n=>{if(n.cierre?.nro)(dup[n.cierre.nro]=dup[n.cierre.nro]||new Set()).add(n.nro)});const d2=Object.entries(dup).filter(([k,s])=>s.size>1);
  if(d2.length)al.push(['a',`N° de ajuste usado en más de una novedad: ${d2.map(([k])=>k).join(', ')}.`]);
  const nod=act.filter(n=>!n.deposito).length;if(nod)al.push(['a',`${nod} novedad(es) sin depósito asignado.`]);
  $('#gAlert').innerHTML=al.length?al.map(([c,t])=>`<div class="note ${c}">${esc(t)}</div>`).join(''):'<div class="note g">Sin alertas.</div>';
}

/* ---------- detalle del ticket ---------- */
async function openDrawer(id){
  openId=id;renderDrawer();$('#ov').classList.add('on');$('#drawer').classList.add('on');$('#drawer').setAttribute('aria-hidden','false');$('#dClose').focus();
  const n=NOV.find(x=>x.id===id);
  if(n&&can('stock')&&n.estado==='PEND'){try{await rpc('tomar_novedad',{p_id:id})}catch(e){}}
}
function closeDrawer(){openId=null;$('#ov').classList.remove('on');$('#drawer').classList.remove('on');$('#drawer').setAttribute('aria-hidden','true')}
$('#dClose').addEventListener('click',closeDrawer);$('#ov').addEventListener('click',closeDrawer);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(openId||$('#drawer').classList.contains('on'))closeDrawer();$('#bellBox').hidden=true}});
const URLS={};
const photosHtml=(ids,kind)=>(ids||[]).length?`<div class="photos">${ids.map(i=>`<div><a data-path="${esc(i)}" target="_blank" rel="noopener"><img data-path="${esc(i)}" alt="Imagen adjunta"></a>${owner&&kind?`<button class="delp" data-delp="${kind}" data-pid="${esc(i)}" aria-label="Eliminar imagen">✕</button>`:''}</div>`).join('')}</div>`:'<p class="small">Sin imágenes.</p>';
async function hydrate(root){
  const els=[...root.querySelectorAll('[data-path]')],need=[...new Set(els.map(e=>e.dataset.path).filter(p=>!URLS[p]||URLS[p].exp<Date.now()))];
  if(need.length){const {data}=await sb.storage.from('evidencias').createSignedUrls(need,3600);(data||[]).forEach(d=>{if(d.signedUrl)URLS[d.path]={url:d.signedUrl,exp:Date.now()+3e6}})}
  els.forEach(e=>{const u=URLS[e.dataset.path]?.url;if(!u)return;if(e.tagName==='IMG')e.src=u;else e.href=u});
}

function renderDrawer(){
  const n=NOV.find(x=>x.id===openId);if(!n){$('#dBody').innerHTML='<p class="empty">Esta novedad ya no existe.</p>';return}
  $('#dTitle').textContent='Ticket N° '+n.nro;
  const kv=(l,v)=>`<div><span>${l}</span>${esc(v||'—')}</div>`;
  let h=`<section><div class="big">${pill(n.estado)}<span class="small">${dueCell(n)}</span></div>${steps(n)}</section>`;
  if(isLate(n))h+=`<div class="note r"><b>Mes cerrado:</b> esta novedad de ${mesTxt(String(n.fecha).slice(0,7))} tenía que finalizarse dentro de su mes.</div>`;
  if(n.historico)h+=`<div class="note a">Registro migrado de la planilla Excel.</div>`;
  h+=`<section><div class="kv">${kv('Fecha',fdate(n.fecha))}${kv('Depósito',n.deposito)}${kv('Tipo',n.tipo)}${kv('Origen',n.origen)}${kv('Responsable de depósito (firma)',n.encargado)}${kv('Adm. de depósitos',n.adm)}${kv('Remito proveedor',n.remito)}${kv('Reclamo a proveedor',n.reclamo?('Sí'+(n.nc?' · NC '+n.nc:' · sin NC')):'No')}</div></section>`;
  h+=`<section><h3>Artículos</h3><div class="scroll"><table><thead><tr><th>Código</th><th>Artículo</th><th>Cant.</th><th>Movimiento</th></tr></thead><tbody>${(n.items||[]).map(i=>`<tr><td>${esc(i.cod)}</td><td>${esc(i.art)}</td><td><b>${esc(i.cant)}</b></td><td>${esc(SENT[i.sent]||'')}</td></tr>`).join('')}</tbody></table></div></section>`;
  h+=`<section><h3>Observaciones</h3><p style="margin:0;white-space:pre-wrap">${esc(n.obs||'—')}</p></section>`;
  h+=`<section><h3>Novedad firmada por el responsable del depósito</h3>${photosHtml(n.firmas,'firmas')}</section>`;
  if((n.fotos||[]).length)h+=`<section><h3>Fotos de la mercadería</h3>${photosHtml(n.fotos,'fotos')}</section>`;
  if(n.cierre)h+=`<section><h3>Aprobación de Control de Stock</h3><div class="kv">${kv('Comprobante',n.cierre.comp)}${kv('N° de ajuste',n.cierre.nro)}${kv('Fecha del ajuste',fdate(n.cierre.fecha))}${kv('Aprobó',n.cierre.resp||nm(n.cierre.by))}</div>${n.cierre.nota?`<p class="small">${esc(n.cierre.nota)}</p>`:''}<h3 style="margin-top:10px">Ajuste en sistema con firma y sello</h3>${photosHtml(n.cierre.fotos,'cierre')}</section>`;
  if(n.rechazo)h+=`<section><h3>Rechazo de Control de Stock</h3><div class="note r"><b>${esc(n.rechazo.motivo)}</b>${n.rechazo.det?'<br>'+esc(n.rechazo.det):''}<br><span class="small">${esc(n.rechazo.resp||nm(n.rechazo.by))} · ${fts(n.rechazo.at)}</span></div>${(n.rechazo.fotos||[]).length?photosHtml(n.rechazo.fotos,'rechazo'):''}</section>`;
  if(n.estado==='ANUL')h+=`<section><div class="note">Anulada: ${esc(n.anulMotivo||'')}</div></section>`;
  if(n.auditoria)h+=`<section><h3>Revisión de auditoría</h3><div class="note ${n.auditoria.res==='OK'?'g':'r'}"><b>${n.auditoria.res==='OK'?'Verificada':'Con hallazgo'}</b> · ${esc(nm(n.auditoria.by))} · ${fts(n.auditoria.at)}${n.auditoria.nota?'<br>'+esc(n.auditoria.nota):''}</div></section>`;
  const a=[];
  if(isOpen(n)){
    if(can('stock'))a.push(['approve','Aprobar y finalizar','ok'],['reject','Rechazar y finalizar','bad']);
    if(n.estado!=='PROC'&&(owner||(can('editar')&&n.creadoPor===myId)))a.push(['edit','Editar',''],['void','Anular','']);
  }else{
    if(n.estado!=='ANUL'&&can('audit')&&role()!=='ALL'||n.estado!=='ANUL'&&owner)a.push(['audit','Revisión de auditoría','']);
    if(owner)a.push(['reopen','Reabrir','']);
  }
  if(n.reclamo&&n.estado==='CERR'&&(owner||can('editar')))a.push(['nc','Registrar NC proveedor','']);
  if(owner)a.push(['del','Eliminar definitivamente','bad']);
  h+=`<section><h3>Acciones</h3>${a.length?`<div class="acts">${a.map(([k,t,c])=>`<button data-a="${k}" class="${c}">${t}</button>`).join('')}</div>`:`<p class="small">${isOpen(n)?'Esperando la resolución de Control de Stock.':'Ticket finalizado.'}</p>`}<div id="actPanel" style="margin-top:12px"></div></section>`;
  h+=`<section><h3>Trazabilidad</h3><div class="tl">${(n.hist||[]).slice().reverse().map(x=>`<div><b>${esc(x.acc)}</b>${esc(nm(x.by)||x.quien||'')} · ${fts(x.at)}${x.nota?`<br><span class="small">${esc(x.nota)}</span>`:''}</div>`).join('')}</div></section>`;
  $('#dBody').innerHTML=h;
  $$('#dBody [data-a]').forEach(b=>b.addEventListener('click',()=>act(b.dataset.a,n)));
  $$('#dBody [data-delp]').forEach(b=>b.addEventListener('click',()=>delPhoto(n,b.dataset.delp,b.dataset.pid)));
  hydrate($('#dBody'));
}

/* ---------- Supabase: lectura ---------- */
const ms=t=>t?Date.parse(t):null;
const fromRow=r=>({id:r.id,nro:r.nro,fecha:r.fecha,deposito:r.deposito,tipo:r.tipo,origen:r.origen,remito:r.remito,encargado:r.encargado,adm:r.adm,
  reclamo:r.reclamo,nc:r.nc,items:r.items||[],obs:r.obs,firmas:r.firmas||[],fotos:r.fotos||[],estado:r.estado,creadoPor:r.creado_por,creadoAt:ms(r.creado_at),
  tomadoPor:r.tomado_por,tomadoAt:ms(r.tomado_at),cierre:r.cierre,rechazo:r.rechazo,anulMotivo:r.anul_motivo,anulAt:ms(r.anul_at),auditoria:r.auditoria,
  hist:r.hist||[],historico:r.historico});
async function loadNov(){
  const {data,error}=await sb.from('novedades').select('*').order('fecha',{ascending:false});
  if(error){banner('No se pudieron leer las novedades: '+error.message);return}
  loaded=true;banner('');NOV=data.map(fromRow);fillSelects();render();
}
async function loadUsers(){
  const {data,error}=await sb.from('perfiles').select('*');
  if(error)return;USERS={};for(const u of data){USERS[u.id]=u;names[u.id]=u.nombre||u.usuario}
  const m=USERS[myId];if(m){me=m;if(!m.activo){await sb.auth.signOut();return}}
  upWho();if(!$('#v-config').hidden)renderConfig();
}
async function loadCfg(){
  const {data}=await sb.from('config').select('*').eq('id',1).maybeSingle();
  if(data)CFG={depositos:data.depositos?.length?data.depositos:DEF.depositos,tipos:data.tipos?.length?data.tipos:DEF.tipos,origenes:data.origenes?.length?data.origenes:DEF.origenes,rechazos:data.rechazos?.length?data.rechazos:DEF.rechazos};
  fillSelects();render();if(!$('#v-config').hidden)renderConfig();
}
let chan=null,poll=null;const timers={};
const later=(k,f)=>{clearTimeout(timers[k]);timers[k]=setTimeout(f,300)};
function subscribe(){
  chan=sb.channel('cambios')
    .on('postgres_changes',{event:'*',schema:'public',table:'novedades'},()=>later('n',loadNov))
    .on('postgres_changes',{event:'*',schema:'public',table:'perfiles'},()=>later('u',loadUsers))
    .on('postgres_changes',{event:'*',schema:'public',table:'config'},()=>later('c',loadCfg))
    .subscribe();
  poll=setInterval(loadNov,120000);
}
function unsubscribe(){if(chan){sb.removeChannel(chan);chan=null}clearInterval(poll)}

/* ---------- Supabase: escritura ---------- */
async function rpc(fn,args){
  const {data,error}=await sb.rpc(fn,args);
  if(error)throw new Error(error.message);
  later('n',loadNov);return data;
}
async function compress(file){
  try{const bm=await createImageBitmap(file),s=Math.min(1,1800/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.85))}catch(e){return file}
}
async function uploadAll(input,status){
  const out=[];if(!input||!input.files.length)return out;
  let i=0;for(const f of input.files){i++;status.textContent=`Subiendo imagen ${i} de ${input.files.length}…`;
    const blob=await compress(f),t=today(),path=`${t.slice(0,4)}/${t.slice(5,7)}/${crypto.randomUUID()}.jpg`;
    const {error}=await sb.storage.from('evidencias').upload(path,blob,{contentType:'image/jpeg',upsert:false});
    if(error)throw new Error('No se pudo subir la imagen: '+error.message);out.push(path)}
  status.textContent='';return out;
}
function panel(html){const p=$('#actPanel');p.innerHTML=html;p.scrollIntoView({block:'nearest'});const f=p.querySelector('input,select,textarea');if(f)f.focus();return p}
async function delPhoto(n0,kind,pid){
  if(!owner)return;
  const p=panel(`<div class="panel"><div class="note r">¿Eliminar esta imagen? No se puede recuperar.</div><button class="bad" id="dpOk">Eliminar imagen</button> <button id="dpNo">Cancelar</button></div>`);
  p.querySelector('#dpNo').addEventListener('click',()=>p.innerHTML='');
  p.querySelector('#dpOk').addEventListener('click',async e=>{e.target.disabled=true;
    try{await rpc('quitar_imagen',{p_id:n0.id,p_tipo:kind,p_ruta:pid});await sb.storage.from('evidencias').remove([pid])}catch(x){p.innerHTML=`<p class="err">${esc(x.message)}</p>`}});
}
const fileField=(id,label,req)=>`<div class="full ${req?'req':''}"><label for="${id}">${label}${req?' *':''}</label><input id="${id}" type="file" accept="image/*" multiple></div>`;

async function act(k,n0){
  const n=copy(n0),fail=(el,x,btn)=>{el.textContent=x.message||String(x);if(btn)btn.disabled=false};
  if(k==='edit'){openForm(n);return}
  if(k==='approve'){
    const same=n.creadoPor&&n.creadoPor===myId&&role()!=='ALL';
    const p=panel(`<div class="panel">${same?'<div class="note r">Cargaste esta novedad vos: aprobarla rompe la segregación de funciones y quedará marcado.</div>':''}
    <div class="fg"><div><label for="xn">N° de ajuste *</label><input id="xn" inputmode="numeric" placeholder="ej. 4742199"></div>
    <div><label for="xc">Comprobante</label><select id="xc"><option>Ajuste de stock</option><option>Transferencia entre depósitos</option><option>Reclasificación</option></select></div>
    <div><label for="xf">Fecha del ajuste *</label><input id="xf" type="date" value="${today()}"></div>
    <div><label for="xr">Aprueba *</label><input id="xr" value="${esc(names[myId]||'')}"></div>
    ${fileField('xp','Imagen del ajuste en sistema con firma y sello',true)}
    <div class="full"><label for="xo">Nota</label><textarea id="xo" rows="2"></textarea></div>
    <label class="full" style="display:flex;gap:8px;align-items:center;font-size:15px;color:var(--ink)"><input id="xv" type="checkbox" style="width:22px;min-height:22px"> Verifiqué que artículos y cantidades del ajuste coinciden con la novedad firmada</label></div>
    <p class="err" id="xe"></p><button class="ok" id="xs">Aprobar y finalizar</button></div>`);
    p.querySelector('#xs').addEventListener('click',async e=>{
      const er=p.querySelector('#xe'),nro=p.querySelector('#xn').value.trim(),f=p.querySelector('#xf').value,rp=p.querySelector('#xr').value.trim(),ph=p.querySelector('#xp');
      if(!nro||!f||!rp)return er.textContent='Completá N° de ajuste, fecha y quién aprueba.';
      if(!ph.files.length)return er.textContent='Adjuntá la imagen del ajuste en sistema con tu firma y sello.';
      if(!p.querySelector('#xv').checked)return er.textContent='Confirmá la verificación.';
      e.target.disabled=true;
      try{const fotos=await uploadAll(ph,er);await rpc('aprobar_novedad',{p_id:n.id,p:{comp:p.querySelector('#xc').value,nro,fecha:f,resp:rp,nota:p.querySelector('#xo').value.trim(),fotos}})}catch(x){fail(er,x,e.target)}});
    return}
  if(k==='reject'){
    const p=panel(`<div class="panel"><div class="fg"><div class="full"><label for="rm">Motivo del rechazo *</label><select id="rm"><option value="">Elegí…</option>${CFG.rechazos.map(r=>`<option>${esc(r)}</option>`).join('')}</select></div>
    <div class="full"><label for="rd">Detalle *</label><textarea id="rd" rows="3" placeholder="Qué está mal y qué debe hacer el depósito"></textarea></div>
    <div><label for="rr">Rechaza *</label><input id="rr" value="${esc(names[myId]||'')}"></div>
    ${fileField('rp','Imagen de respaldo (opcional)',false)}</div>
    <p class="err" id="re"></p><button class="bad" id="rs">Rechazar y finalizar</button></div>`);
    p.querySelector('#rs').addEventListener('click',async e=>{const er=p.querySelector('#re'),m=p.querySelector('#rm').value,d=p.querySelector('#rd').value.trim(),r=p.querySelector('#rr').value.trim();
      if(!m||!d||!r)return er.textContent='Completá motivo, detalle y quién rechaza.';e.target.disabled=true;
      try{const fotos=await uploadAll(p.querySelector('#rp'),er);await rpc('rechazar_novedad',{p_id:n.id,p:{motivo:m,det:d,resp:r,fotos}})}catch(x){fail(er,x,e.target)}});
    return}
  if(k==='void'||k==='reopen'){
    const T={void:['Motivo de la anulación','Anular novedad','bad','anular_novedad'],reopen:['Motivo de la reapertura','Reabrir','blu','reabrir_novedad']}[k];
    const p=panel(`<div class="panel"><label for="mo">${T[0]} *</label><textarea id="mo" rows="3"></textarea><p class="err" id="me"></p><button class="${T[2]}" id="ms">${T[1]}</button></div>`);
    p.querySelector('#ms').addEventListener('click',async e=>{const m=p.querySelector('#mo').value.trim();if(!m)return p.querySelector('#me').textContent='Indicá el motivo.';e.target.disabled=true;
      try{await rpc(T[3],{p_id:n.id,p_motivo:m})}catch(x){fail(p.querySelector('#me'),x,e.target)}});
    return}
  if(k==='audit'){
    const p=panel(`<div class="panel"><div class="fg"><div><label for="ar">Resultado</label><select id="ar"><option value="OK">Verificada sin observaciones</option><option value="HALL">Con hallazgo</option></select></div><div class="full"><label for="an">Comentario</label><textarea id="an" rows="2"></textarea></div></div><p class="err" id="ae"></p><button class="pri" id="as" style="margin-top:10px">Guardar revisión</button></div>`);
    p.querySelector('#as').addEventListener('click',async e=>{e.target.disabled=true;try{await rpc('auditar_novedad',{p_id:n.id,p_res:p.querySelector('#ar').value,p_nota:p.querySelector('#an').value.trim()})}catch(x){fail(p.querySelector('#ae'),x,e.target)}});
    return}
  if(k==='nc'){
    const p=panel(`<div class="panel"><label for="nn">N° de nota de crédito del proveedor</label><input id="nn" value="${esc(n.nc||'')}"><p class="err" id="ne"></p><button class="pri" id="ns" style="margin-top:10px">Guardar</button></div>`);
    p.querySelector('#ns').addEventListener('click',async e=>{e.target.disabled=true;try{await rpc('registrar_nc',{p_id:n.id,p_nc:p.querySelector('#nn').value.trim()})}catch(x){fail(p.querySelector('#ne'),x,e.target)}});
    return}
  if(k==='del'){
    if(!owner)return;
    const p=panel(`<div class="panel"><div class="note r">La novedad N° ${esc(n.nro)} y sus imágenes se borran para siempre. Queda una copia en el registro de bajas, visible solo para el Administrador general.</div><label for="dm">Motivo de la eliminación *</label><textarea id="dm" rows="2"></textarea><p class="err" id="de"></p><button class="bad" id="ds">Eliminar definitivamente</button></div>`);
    p.querySelector('#ds').addEventListener('click',async e=>{const m=p.querySelector('#dm').value.trim();if(!m)return p.querySelector('#de').textContent='Indicá el motivo.';e.target.disabled=true;
      try{await hardDelete([n0],m);closeDrawer()}catch(x){fail(p.querySelector('#de'),x,e.target)}});
  }
}

/* ---------- alta / edición ---------- */
function itemRow(i={}){return `<div class="it"><input class="cod" placeholder="Código" value="${esc(i.cod)}" aria-label="Código"><input class="art" placeholder="Artículo" value="${esc(i.art)}" aria-label="Artículo"><input class="cant" type="number" step="any" min="0" placeholder="Cant." value="${esc(i.cant)}" aria-label="Cantidad"><select class="sent" aria-label="Movimiento">${Object.entries(SENT).map(([k,v])=>`<option value="${k}" ${i.sent===k?'selected':''}>${v}</option>`).join('')}</select><button type="button" class="rm" aria-label="Quitar artículo">✕</button></div>`}
function openForm(n){
  const isNew=!n;n=n||{fecha:today(),items:[{}]};
  openId=null;$('#dTitle').textContent=isNew?'Nueva novedad':'Editar novedad N° '+n.nro;
  const o=(arr,v)=>`<option value="">Elegí…</option>`+arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
  const hasF=(n.firmas||[]).length;
  $('#dBody').innerHTML=`<form id="nf" novalidate><div class="fg">
  <div><label for="nNro">N° de novedad (talonario) *</label><input id="nNro" value="${esc(n.nro||'')}"></div>
  <div><label for="nFec">Fecha *</label><input id="nFec" type="date" value="${esc(n.fecha)}" max="${today()}"></div>
  <div><label for="nDep">Depósito *</label><select id="nDep">${o(CFG.depositos,n.deposito)}</select></div>
  <div><label for="nTipo">Tipo de novedad *</label><select id="nTipo">${o(CFG.tipos,n.tipo)}</select></div>
  <div><label for="nOri">Origen *</label><select id="nOri">${o(CFG.origenes,n.origen)}</select></div>
  <div><label for="nRem">Remito proveedor (si aplica)</label><input id="nRem" value="${esc(n.remito||'')}"></div>
  <div><label for="nEnc">Responsable del depósito que firma *</label><input id="nEnc" value="${esc(n.encargado||'')}"></div>
  <div><label for="nAdm">Adm. de depósitos *</label><input id="nAdm" value="${esc(n.adm||names[myId]||'')}"></div>
  <label class="full" style="display:flex;gap:8px;align-items:center;font-size:15px;color:var(--ink)"><input id="nRec" type="checkbox" style="width:22px;min-height:22px" ${n.reclamo?'checked':''}> Requiere reclamo / nota de crédito al proveedor</label>
  <div class="full"><label>Artículos *</label><div id="nItems">${(n.items?.length?n.items:[{}]).map(itemRow).join('')}</div><button type="button" id="nAddIt">+ Agregar artículo</button></div>
  <div class="full"><label for="nObs">Observaciones *</label><textarea id="nObs" rows="3">${esc(n.obs||'')}</textarea></div>
  ${fileField('nFir','Foto de la novedad firmada por el responsable del depósito'+(hasF?` (ya tiene ${hasF}; podés sumar más)`:''),!hasF)}
  ${fileField('nFot','Fotos de la mercadería (opcional)',false)}
  </div><p class="err" id="nErr"></p><div class="acts"><button class="pri" type="submit" id="nSave">${isNew?'Enviar a Control de Stock':'Guardar cambios'}</button><button type="button" id="nCancel">Cancelar</button></div></form>`;
  $('#ov').classList.add('on');$('#drawer').classList.add('on');$('#drawer').setAttribute('aria-hidden','false');
  const box=$('#nItems');
  $('#nAddIt').addEventListener('click',()=>{box.insertAdjacentHTML('beforeend',itemRow());box.lastElementChild.querySelector('input').focus()});
  box.addEventListener('click',e=>{if(e.target.closest('.rm')&&box.children.length>1)e.target.closest('.it').remove()});
  $('#nCancel').addEventListener('click',()=>isNew?closeDrawer():openDrawer(n.id));
  $('#nNro').focus();
  $('#nf').addEventListener('submit',async e=>{
    e.preventDefault();const er=$('#nErr'),v=s=>$(s).value.trim();
    const items=[...box.children].map(r=>({cod:r.querySelector('.cod').value.trim(),art:r.querySelector('.art').value.trim(),cant:r.querySelector('.cant').value,sent:r.querySelector('.sent').value})).filter(i=>i.cod||i.art);
    if(!v('#nNro')||!v('#nFec')||!v('#nDep')||!v('#nTipo')||!v('#nOri')||!v('#nEnc')||!v('#nAdm')||!v('#nObs'))return er.textContent='Completá los campos con *.';
    if(!items.length)return er.textContent='Agregá al menos un artículo.';
    if(items.some(i=>!i.cod||!i.art))return er.textContent='Cada artículo necesita código y descripción.';
    if(items.some(i=>i.cant===''||+i.cant<0||(i.sent!=='='&&!(+i.cant>0))))return er.textContent='Cada artículo necesita una cantidad mayor a 0 (solo "Dejar en" admite 0).';
    if(!hasF&&!$('#nFir').files.length)return er.textContent='Adjuntá la foto de la novedad firmada por el responsable del depósito.';
    const dupe=NOV.find(x=>x.id!==n.id&&String(x.nro)===v('#nNro')&&x.deposito===v('#nDep')&&x.estado!=='ANUL');
    if(dupe&&!er.dataset.ok){er.dataset.ok=1;return er.textContent=`Ya existe la novedad N° ${dupe.nro} en ${dupe.deposito} (${fdate(dupe.fecha)}). Si es correcta, volvé a tocar el botón.`}
    $('#nSave').disabled=true;
    try{
      const firmas=[...(n.firmas||[]),...await uploadAll($('#nFir'),er)],fotos=[...(n.fotos||[]),...await uploadAll($('#nFot'),er)];
      const p={nro:v('#nNro'),fecha:v('#nFec'),deposito:v('#nDep'),tipo:v('#nTipo'),origen:v('#nOri'),remito:v('#nRem'),encargado:v('#nEnc'),adm:v('#nAdm'),reclamo:$('#nRec').checked,items,obs:v('#nObs'),firmas,fotos};
      let id=n.id;
      if(isNew)id=await rpc('crear_novedad',{p});else await rpc('editar_novedad',{p_id:n.id,p});
      await loadNov();openDrawer(id);
    }catch(x){er.textContent='No se pudo guardar: '+(x.message||x);$('#nSave').disabled=false}
  });
}
$('#btnNew').addEventListener('click',()=>openForm());

/* ---------- configuración: usuarios y listas ---------- */
const roleOpts=v=>Object.entries(ROLES_ALL).map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('');
async function api(body){
  const {data:{session}}=await sb.auth.getSession();
  const r=await fetch('/api/admin-usuarios',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(session?.access_token||'')},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({error:'Respuesta inválida del servidor ('+r.status+')'}));
  if(!r.ok)throw new Error(j.error||'Error '+r.status);
  later('u',loadUsers);return j;
}
function renderConfig(){
  if(!owner)return;
  if(!$('#v-config').contains(document.activeElement)){$('#cDep').value=CFG.depositos.join('\n');$('#cTipo').value=CFG.tipos.join('\n');$('#cOri').value=CFG.origenes.join('\n');$('#cRech').value=CFG.rechazos.join('\n')}
  if(!$('#uR').options.length)$('#uR').innerHTML=roleOpts('ADM');
  const L=Object.values(USERS).sort((a,b)=>(b.protegido?1:0)-(a.protegido?1:0)||(a.nombre||'').localeCompare(b.nombre||''));
  $('#userList').innerHTML=L.length?`<div class="scroll"><table class="stack"><thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Último ingreso</th><th>Acciones</th></tr></thead><tbody>${L.map(u=>{const self=u.id===myId,prot=!!u.protegido,ajena=prot&&!self;
    const est=prot?'<span class="pill" style="background:color-mix(in srgb,var(--brand) 18%,transparent)">🔒 Protegida</span>':!u.activo?'<span class="pill" style="background:color-mix(in srgb,var(--grey) 20%,transparent)">Desactivado</span>':u.debe_cambiar?'<span class="pill" style="background:color-mix(in srgb,var(--yel) 25%,transparent)">Código provisorio</span>':'<span class="pill" style="background:color-mix(in srgb,var(--green) 20%,transparent)">Activo</span>';
    return `<tr><td><b>${esc(u.nombre)}</b>${self?' <span class="small">(vos)</span>':''}<div class="small" style="font-family:var(--mono)">${esc(u.usuario)}</div></td><td><select data-ch="${esc(u.id)}" aria-label="Rol de ${esc(u.nombre)}" ${self||prot?'disabled':''}>${roleOpts(u.rol)}</select></td><td>${est}</td><td class="small">${u.ultimo_ingreso?fts(ms(u.ultimo_ingreso)):'Nunca'}</td><td>${ajena?'<span class="small">Cuenta del desarrollador: solo su dueño la modifica.</span>':`<div class="acts">${self?'<button data-mypw="1">Cambiar mi contraseña</button>':`<button data-reset="${esc(u.id)}">Blanquear contraseña</button><button data-tog="${esc(u.id)}">${u.activo?'Dar de baja':'Reactivar'}</button>`}</div>`}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="small">Todavía no hay usuarios.</p>';
  $$('#userList [data-ch]').forEach(x=>x.addEventListener('change',async()=>{try{await api({accion:'actualizar',id:x.dataset.ch,rol:x.value})}catch(e){$('#uE').textContent=e.message}}));
  $$('#userList [data-mypw]').forEach(x=>x.addEventListener('click',()=>showChange(true)));
  $$('#userList [data-tog]').forEach(x=>x.addEventListener('click',async()=>{const u=USERS[x.dataset.tog];if(u.activo&&!confirm(`¿Dar de baja a ${u.nombre}? No podrá ingresar hasta que lo reactives. Sus novedades y la trazabilidad se conservan.`))return;x.disabled=true;try{await api({accion:'actualizar',id:x.dataset.tog,activo:!USERS[x.dataset.tog].activo})}catch(e){$('#uE').textContent=e.message}x.disabled=false}));
  $$('#userList [data-reset]').forEach(x=>x.addEventListener('click',async()=>{x.disabled=true;try{const r=await api({accion:'blanquear',id:x.dataset.reset});showCode(USERS[x.dataset.reset],r.codigo,'Contraseña blanqueada')}catch(e){$('#uE').textContent='No se pudo blanquear: '+e.message}x.disabled=false}));
}
function showCode(u,code,title){
  $('#codeBox').innerHTML=`<div class="note g" style="margin-top:10px"><b>${esc(title)}: ${esc(u.nombre)}</b><br>Usuario: <b style="font-family:var(--mono)">${esc(u.usuario)}</b> · Código provisorio: <b style="font-family:var(--mono);font-size:20px;letter-spacing:.08em">${esc(code)}</b><br><span class="small">Pasáselo en persona. Se muestra una sola vez; al primer ingreso el sistema le pide crear su contraseña.</span><div class="acts" style="margin-top:8px"><button id="cbCopy">Copiar</button><button id="cbX">Listo</button></div></div>`;
  $('#cbCopy').addEventListener('click',async e=>{try{await navigator.clipboard.writeText('Usuario: '+u.usuario+' · Código provisorio: '+code);e.target.textContent='Copiado'}catch(x){e.target.textContent='No se pudo copiar'}});
  $('#cbX').addEventListener('click',()=>$('#codeBox').innerHTML='');
}
$('#uAdd').addEventListener('click',async e=>{
  const er=$('#uE'),u=$('#uU').value.trim().toLowerCase(),n=$('#uN').value.trim(),r=$('#uR').value;er.textContent='';
  if(!/^[a-z0-9._-]{3,30}$/.test(u))return er.textContent='El usuario debe tener 3 a 30 letras, números, punto o guion, sin espacios.';
  if(!n)return er.textContent='Completá nombre y apellido.';
  if(Object.values(USERS).some(x=>x.usuario===u))return er.textContent='Ese usuario ya existe.';
  e.target.disabled=true;
  try{const res=await api({accion:'crear',usuario:u,nombre:n,rol:r});$('#uU').value='';$('#uN').value='';showCode({usuario:u,nombre:n},res.codigo,'Usuario creado')}catch(x){er.textContent='No se pudo crear: '+x.message}
  e.target.disabled=false;
});
$('#cSave').addEventListener('click',async()=>{
  const sp=s=>$(s).value.split('\n').map(x=>x.trim()).filter(Boolean);
  const {error}=await sb.from('config').update({depositos:sp('#cDep'),tipos:sp('#cTipo'),origenes:sp('#cOri'),rechazos:sp('#cRech'),updated_at:new Date().toISOString()}).eq('id',1);
  $('#cMsg').textContent=error?'No se pudo guardar: '+error.message:'Guardado.';
});

/* ---------- exportar ---------- */
$('#btnExp').addEventListener('click',async e=>{
  const b=e.target;b.disabled=true;b.textContent='Preparando…';
  try{
    const rows=[];filtered().forEach(n=>(n.items||[]).forEach(i=>rows.push({'FECHA':fdate(n.fecha),'N° NOVEDAD':n.nro,'DEPÓSITO':n.deposito||'','TIPO':n.tipo,'ORIGEN':n.origen||'','COD ART.':i.cod,'ARTÍCULO':i.art,'CANTIDAD':+i.cant||0,'MOVIMIENTO':SENT[i.sent]||'','OBSERVACIONES':n.obs||'','REMITO PROV.':n.remito||'','RESPONSABLE DEPÓSITO':n.encargado||'','ADM. DEPÓSITOS':n.adm||'','NOVEDAD FIRMADA':(n.firmas||[]).length?'Sí':'No','ETAPA':ESTADOS[n.estado]?.[0]||'','N° AJUSTE':n.cierre?.nro||'','FECHA AJUSTE':fdate(n.cierre?.fecha),'APROBÓ':n.cierre?.resp||'','IMAGEN AJUSTE':(n.cierre?.fotos||[]).length?'Sí':'No','MOTIVO RECHAZO':n.rechazo?n.rechazo.motivo+' – '+(n.rechazo.det||''):'','RECHAZÓ':n.rechazo?.resp||'','VENCIDA':isLate(n)?'Sí':'No','AUDITORÍA':n.auditoria?(n.auditoria.res==='OK'?'Verificada':'Con hallazgo'):''})));
    const XLSX=await import('xlsx');const ws=XLSX.utils.json_to_sheet(rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Novedades');
    XLSX.writeFile(wb,'Novedades de deposito '+today()+'.xlsx');
  }catch(x){banner('No se pudo exportar: '+(x.message||x))}
  b.disabled=false;b.textContent='Exportar Excel';
});

/* ---------- modo claro / oscuro ---------- */
const SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
function applyMode(m){document.documentElement.dataset.mode=m;const dark=m==='dark';$('#modeBtn').innerHTML=dark?SUN:MOON;$('#modeBtn').setAttribute('aria-label',dark?'Cambiar a modo claro':'Cambiar a modo oscuro')}
{let m=null;try{m=localStorage.getItem('nov-mode')}catch(e){}if(m!=='dark'&&m!=='light')m=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';applyMode(m)}
$('#modeBtn').addEventListener('click',()=>{const m=document.documentElement.dataset.mode==='dark'?'light':'dark';applyMode(m);try{localStorage.setItem('nov-mode',m)}catch(e){}});

/* ---------- sesión ---------- */
const DOM=import.meta.env.VITE_EMAIL_DOMAIN||'usuarios.mercomat.app';
const IDLE=60*60*1000;let lastAct=Date.now(),logoutMsg='';
function showLogin(msg){unsubscribe();me=null;myId=null;owner=false;NOV=[];closeDrawer();document.body.classList.add('locked');$('#lgMsg').hidden=true;$('#cpForm').hidden=true;$('#lgForm').hidden=false;$('#lgE').textContent=msg||'';$('#lgP').value='';setTimeout(()=>$('#lgU').focus(),50);$('#bellWrap').hidden=true}
let cpVol=false; // true = cambio voluntario (ya está adentro); false = obligatorio
function showChange(vol=false){cpVol=!!vol;closeDrawer();document.body.classList.add('locked');$('#lgMsg').hidden=true;$('#lgForm').hidden=true;$('#cpForm').hidden=false;
  $('#cpHi').textContent=cpVol?'Ingresá tu contraseña actual y elegí una nueva.':'Hola '+(me?.nombre||'')+'. Es tu primer ingreso o se blanqueó tu contraseña: elegí una nueva para continuar.';
  $('#cpOldW').hidden=!cpVol;$('#cpX').hidden=!cpVol;$('#cpE').textContent='';$('#cp0').value='';$('#cp1').value='';$('#cp2').value='';(cpVol?$('#cp0'):$('#cp1')).focus()}
$('#cpX').addEventListener('click',()=>{cpVol=false;$('#cpForm').hidden=true;upWho()});
$('#btnPw').addEventListener('click',()=>showChange(true));
// Traduce los errores de Supabase a algo entendible (y distingue conexión de credenciales)
function errLogin(x){
  const m=String(x?.message||x||''),st=x?.status;
  if(x?.name==='AuthRetryableFetchError'||st===0||/fetch|network|NAME_NOT_RESOLVED|timeout/i.test(m))return 'No hay conexión con el servidor. Revisá internet; si sigue, avisá al desarrollador (el proyecto de Supabase puede estar pausado).';
  if(/rate|too many/i.test(m)||st===429)return 'Demasiados intentos. Esperá unos minutos o pedí que blanqueen tu contraseña.';
  if(/banned/i.test(m))return 'Tu usuario está dado de baja. Consultá al Administrador general.';
  if(/not confirmed/i.test(m))return 'Tu usuario no está confirmado. Pedile al Administrador general que lo revise.';
  if(/invalid login|invalid.*credentials/i.test(m))return 'Usuario o contraseña incorrectos.';
  return 'No se pudo ingresar: '+m;
}
const toEmail=u=>`${String(u).trim().toLowerCase().split('@')[0]}@${DOM}`;
upWho=()=>{const r=role();if(!r)return;
  document.body.classList.remove('locked');
  $('#who').innerHTML=`<span>Rol activo:</span> <b>${esc(r==='ALL'?'Administrador general':ROLES[r]||'')}</b> <span>· ${esc(names[myId]||'')}</span>`;
  $('#mode').innerHTML='<i></i>'+({ALL:'<b>Administrador general:</b> ves el circuito completo y todas las acciones, incluida la eliminación.',STK:'<b>Control de Stock:</b> revisás, aprobás con N° de ajuste o rechazás con motivo.',ADM:'<b>Adm. de depósitos:</b> cargás novedades firmadas y seguís su aprobación.',ENC:'<b>Encargado de depósito:</b> consulta de novedades.',AUD:'<b>Auditoría:</b> consulta y revisión de tickets finalizados.'}[r]||'');
  $('#btnNew').hidden=!can('crear');$('#btnOut').hidden=false;$('#btnPw').hidden=false;
  $('nav.tabs [data-t=config]').hidden=!owner;document.body.classList.toggle('adm',owner);if(!owner&&!$('#v-config').hidden)showTab('bandeja');render()};
async function afterLogin(fresh){
  const {data:{user:u}}=await sb.auth.getUser();
  if(!u)return showLogin('');
  const {data:p,error:pe}=await sb.from('perfiles').select('*').eq('id',u.id).maybeSingle();
  if(pe){logoutMsg='Ingresaste, pero no se pudo leer tu perfil ('+pe.message+'). Avisá al desarrollador: puede faltar ejecutar supabase/schema.sql.';await sb.auth.signOut();return}
  if(!p){logoutMsg='Tu usuario existe pero no tiene perfil en la app. El desarrollador debe ejecutar supabase/recuperar-acceso.sql o crearte desde Configuración y roles.';await sb.auth.signOut();return}
  if(!p.activo){logoutMsg=p.debe_cambiar&&!p.ultimo_ingreso?'Tu usuario todavía no fue habilitado. Consultá al Administrador general.':'Tu usuario está dado de baja. Consultá al Administrador general.';await sb.auth.signOut();return}
  me=p;myId=p.id;owner=p.rol==='ALL';names[myId]=p.nombre;
  if(p.debe_cambiar)return showChange();
  seenAt=ms(p.visto_at)||0;lastAct=Date.now();
  if(fresh)sb.rpc('marcar_ingreso').then(()=>{});
  $('#lgForm').hidden=true;$('#cpForm').hidden=true;
  upWho();await Promise.all([loadUsers(),loadCfg(),loadNov()]);subscribe();
  const h0=location.hash.slice(1);if(h0==='tablero'||h0==='config')showTab(h0);
}
$('#lgForm').addEventListener('submit',async e=>{
  e.preventDefault();const er=$('#lgE'),u=$('#lgU').value.trim().toLowerCase(),pw=$('#lgP').value;er.textContent='';
  if(!u||!pw)return er.textContent='Completá usuario y contraseña.';
  $('#lgB').disabled=true;
  try{const {error}=await sb.auth.signInWithPassword({email:toEmail(u),password:pw});
    if(error){er.textContent=errLogin(error);return}
    await afterLogin(true);
  }catch(x){er.textContent=errLogin(x)}finally{$('#lgB').disabled=false}
});
$('#cpForm').addEventListener('submit',async e=>{
  e.preventDefault();const er=$('#cpE'),a=$('#cp1').value,b=$('#cp2').value;er.textContent='';
  if(!me)return showLogin('');
  if(cpVol&&!$('#cp0').value)return er.textContent='Ingresá tu contraseña actual.';
  if(a.length<8||!/[a-zA-Z]/.test(a)||!/\d/.test(a))return er.textContent='Mínimo 8 caracteres, con letras y números.';
  if(a!==b)return er.textContent='Las contraseñas no coinciden.';
  if(a.toLowerCase().includes(me.usuario))return er.textContent='La contraseña no puede contener tu usuario.';
  $('#cpB').disabled=true;
  try{
    if(cpVol){ // confirma la contraseña actual antes de cambiarla (PC compartidas)
      const {error:e0}=await sb.auth.signInWithPassword({email:toEmail(me.usuario),password:$('#cp0').value});
      if(e0)throw new Error(/invalid/i.test(e0.message)?'La contraseña actual no es correcta.':errLogin(e0));
    }
    const {error}=await sb.auth.updateUser({password:a});if(error)throw error;
    const r=await sb.rpc('password_cambiada');if(r.error)throw r.error;
    if(cpVol){cpVol=false;$('#cpForm').hidden=true;upWho();banner('Tu contraseña se cambió correctamente.');setTimeout(()=>banner(''),5000)}
    else await afterLogin(true)}
  catch(x){er.textContent=/different|same/i.test(x.message||'')?'La contraseña nueva tiene que ser distinta a la anterior.':(x.message||String(x))}finally{$('#cpB').disabled=false}
});
$('#btnOut').addEventListener('click',async()=>{logoutMsg='Cerraste sesión.';await sb.auth.signOut()});
['click','keydown','pointermove'].forEach(ev=>document.addEventListener(ev,()=>{lastAct=Date.now()},{passive:true}));
setInterval(async()=>{if(me&&Date.now()-lastAct>IDLE){logoutMsg='Tu sesión se cerró por inactividad.';await sb.auth.signOut()}},60000);

/* ---------- arranque ---------- */
fillSelects();
window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);showTab(h==='tablero'||h==='config'?h:'bandeja')});
(async()=>{
  const URL_=import.meta.env.VITE_SUPABASE_URL,KEY=import.meta.env.VITE_SUPABASE_ANON_KEY;
  if(!URL_||!KEY){lock('Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (ver README).');return}
  sb=createClient(URL_,KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'){showLogin(logoutMsg);logoutMsg=''}});
  const {data:{session}}=await sb.auth.getSession();
  if(session)await afterLogin(false);else showLogin('');
})();
}
