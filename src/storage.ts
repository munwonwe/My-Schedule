import {decode,empty,type Data,type Event} from './model.ts';
export const storageKey='my-schedule.v1';
export function read():{data:Data;error:string}{try{const raw=localStorage.getItem(storageKey);return {data:raw?decode(raw):empty,error:''}}catch{return {data:empty,error:'저장 데이터를 읽을 수 없습니다. 기존 데이터는 유지됩니다. 백업을 복원하세요.'}}}
export function save(data:Data){localStorage.setItem(storageKey,JSON.stringify(data))}
export function download(name:string,content:string,type:string){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const esc=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const ical=(s:string)=>s.replace(/[-:]/g,'')+(s.length>10?'00':'');
function fold(line:string){let result='',bytes=0;for(const ch of line){const len=new TextEncoder().encode(ch).length;if(bytes+len>75){result+='\r\n ';bytes=1}result+=ch;bytes+=len}return result}
export function makeICS(events:Event[]):string{
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//My Schedule//KO','CALSCALE:GREGORIAN','BEGIN:VTIMEZONE','TZID:Asia/Seoul','BEGIN:STANDARD','DTSTART:19880101T000000','TZOFFSETFROM:+0900','TZOFFSETTO:+0900','TZNAME:KST','END:STANDARD','END:VTIMEZONE'];
 const next=(s:string)=>new Date(Date.parse(s+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const date=(label:string,s:string,all:boolean)=>label+(all?';VALUE=DATE':';TZID=Asia/Seoul')+':'+ical(s);
 const emit=(e:Event,uid:string,key?:string,source?:Event)=>{
 lines.push('BEGIN:VEVENT','UID:'+esc(uid)+'@my-schedule','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',date('DTSTART',e.start,e.allDay),date('DTEND',e.allDay?next(e.end):e.end,e.allDay),'SUMMARY:'+esc(e.title),'DESCRIPTION:'+esc(e.memo),'LOCATION:'+esc(e.location),'CATEGORIES:'+esc(e.category));
 if(key&&source)lines.push(date('RECURRENCE-ID',key+source.start.slice(10),source.allDay));
 if(e.repeat!=='none')lines.push('RRULE:FREQ='+e.repeat.toUpperCase()+(e.until?';UNTIL='+ical(e.until)+(e.allDay?'':'T145959Z'):''));
 if(e.repeat!=='none')for(const [k,v] of Object.entries(e.exceptions))if(v===null)lines.push(date('EXDATE',k+e.start.slice(10),e.allDay));
 lines.push('END:VEVENT');
 };
 for(const e of events){emit(e,e.id);for(const [k,v] of Object.entries(e.exceptions))if(v)emit(v,e.id,k,e)}
 lines.push('END:VCALENDAR');
 return lines.map(fold).join('\r\n')+'\r\n';
}

