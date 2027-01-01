export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly';
export type Event = {id:string; title:string; start:string; end:string; allDay:boolean; location:string; memo:string; category:string; priority:string; repeat:Repeat; until:string; done:boolean; exceptions:Record<string, Event|null>};
export type Data = {version:1; events:Event[]; theme:'light'|'dark'};
export type Occurrence = {event:Event; source:Event; key:string; start:string; end:string};
export const categories:Record<string,string> = {'개인':'#5379d1','업무':'#7867c9','가족':'#d18a42','건강':'#2a9b87','기타':'#8993a5'};
export const empty:Data={version:1,events:[],theme:'light'};
export const dateKey=(d:Date)=>d.toISOString().slice(0,10);
export const parseDate=(s:string)=>new Date(s.slice(0,10)+'T00:00:00Z');
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const addDays=(s:string,n:number)=>{const d=parseDate(s);d.setUTCDate(d.getUTCDate()+n);return dateKey(d)};
export const monthStart=(s:string)=>s.slice(0,7)+'-01';
export const addMonths=(s:string,n:number)=>{const d=parseDate(monthStart(s));d.setUTCMonth(d.getUTCMonth()+n);return dateKey(d)};
export const weekStart=(s:string)=>addDays(s,-((parseDate(s).getUTCDay()+6)%7));
export const stamp=(s:string)=>Date.parse(s.length===10?s+'T00:00:00Z':s+'Z');
export const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&dateKey(parseDate(s))===s;
export const validTime=(s:string)=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)&&validDate(s.slice(0,10))&&Number.isFinite(stamp(s))&&new Date(stamp(s)).toISOString().slice(0,16)===s;
export function validateEvent(e:Event, nested=false):string {
 if(!e||typeof e!=='object'||typeof e.id!=='string'||typeof e.title!=='string'||!e.title.trim())return '제목을 입력하세요.';
 if(typeof e.allDay!=='boolean'||typeof e.done!=='boolean'||typeof e.start!=='string'||typeof e.end!=='string'||!(e.allDay?validDate(e.start)&&validDate(e.end):validTime(e.start)&&validTime(e.end))|| (e.allDay?e.end<e.start:e.end<=e.start))return '종료 날짜와 시간을 확인하세요.';
 if(!Object.hasOwn(categories,e.category)||!['low','normal','high'].includes(e.priority)||!['none','daily','weekly','monthly'].includes(e.repeat)||typeof e.location!=='string'||typeof e.memo!=='string'||typeof e.until!=='string'||(e.until&&(!validDate(e.until)||e.until<e.start.slice(0,10))))return '일정 속성 또는 반복 종료일이 올바르지 않습니다.';
 if(!e.exceptions||typeof e.exceptions!=='object'||Array.isArray(e.exceptions))return '반복 예외 데이터가 올바르지 않습니다.';
 if(nested&&Object.keys(e.exceptions).length)return '중첩 반복 예외는 지원하지 않습니다.';
 for(const [k,v] of Object.entries(e.exceptions))if(!validDate(k)||(v!==null&&(validateEvent(v,true)||v.repeat!=='none')))return '반복 예외 데이터가 올바르지 않습니다.';
 return '';
}
export function decode(raw:string):Data {const d=JSON.parse(raw) as Data;if(!d||d.version!==1||!Array.isArray(d.events)||!['light','dark'].includes(d.theme)||d.events.some(e=>validateEvent(e))||new Set(d.events.map(e=>e.id)).size!==d.events.length)throw Error('올바른 버전 1 백업 파일이 아닙니다.');return d;}
export function draft(day:string):Event{return {id:crypto.randomUUID(),title:'',start:day+'T09:00',end:day+'T10:00',allDay:false,location:'',memo:'',category:'개인',priority:'normal',repeat:'none',until:'',done:false,exceptions:{}}}
function recurringDay(base:string,repeat:Repeat,n:number):string|null {
 if(repeat==='none')return n===0?base:null;
 if(repeat==='daily'||repeat==='weekly')return addDays(base,n*(repeat==='weekly'?7:1));
 const m=addMonths(base,n);const d=m.slice(0,7)+base.slice(7);return validDate(d)?d:null;
}
export function occurrences(events:Event[],from:string,to:string):Occurrence[]{
 const result:Occurrence[]=[];
 const overlaps=(e:Event)=>e.start.slice(0,10)<=to&&(e.allDay?e.end>=from:stamp(e.end)>stamp(from));
 for(const source of events){
  const base=source.start.slice(0,10), duration=stamp(source.end)-stamp(source.start);
  const lookback=addDays(from,-Math.ceil(duration/86400000)-1);
  const delta=Math.floor((stamp(lookback)-stamp(base))/86400000);
  let first=source.repeat==='daily'?Math.max(0,delta):source.repeat==='weekly'?Math.max(0,Math.floor(delta/7)):source.repeat==='monthly'?Math.max(0,(+lookback.slice(0,4)-+base.slice(0,4))*12+(+lookback.slice(5,7)-+base.slice(5,7))-1):0;
  for(let n=first;;n++){
   if(source.repeat==='none'&&n>0)break;
   if(source.repeat==='monthly'&&addMonths(base,n)>to)break;
   const key=recurringDay(base,source.repeat,n);if(!key)continue;
   if(key>to||(source.until&&source.repeat!=='none'&&key>source.until))break;
   if(Object.hasOwn(source.exceptions,key))continue;
   const start=key+source.start.slice(10);const end=new Date(stamp(start)+duration).toISOString().slice(0,source.allDay?10:16);
   const event={...source,start,end};if(overlaps(event))result.push({event,source,key,start,end});
  }
  for(const [key,event] of Object.entries(source.exceptions))if(event&&overlaps(event))result.push({event,source,key,start:event.start,end:event.end});
 }
 return result.sort((a,b)=>a.start.localeCompare(b.start)||a.event.title.localeCompare(b.event.title,'ko'));
}
export function updateOccurrence(events:Event[],source:Event,key:string,event:Event|null,series:boolean):Event[]{
 if(series||source.repeat==='none')return event?events.map(e=>e.id===source.id?{...event,id:source.id}:e):events.filter(e=>e.id!==source.id);
 return events.map(e=>e.id===source.id?{...e,exceptions:{...e.exceptions,[key]:event?{...event,repeat:'none',until:'',exceptions:{}}:null}}:e);
}

