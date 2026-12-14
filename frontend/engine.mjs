// Shared by the browser demo and the map adapter. Missing values never count as matches.
export function number(v) {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return null;
  return Number.isFinite(+v) && +v >= 0 ? +v : null;
}

const fields = {rating:'评分',distance:'距离',price_per_person:'人均',review_count:'评价数',open_now:'营业中',parking:'可停车'};
const ops = {lt:'<',lte:'≤',gt:'>',gte:'≥',eq:'=',range:''};
export function label(c) {
  if (c.any_of || c.all_of) return (c.any_of || c.all_of).map(label).join(c.any_of?' 或 ':' 且 ');
  if (c.field==='other') return c.raw;
  if (typeof c.value==='boolean') return (c.value?'':'不')+fields[c.field];
  const unit={m:'米',km:'公里',CNY:'元'}[c.unit]||'';
  return (fields[c.field]||c.field)+(ops[c.op]||'')+[c.value].flat().join('–')+unit;
}
export function evidence(c,p) {
  const group=c.any_of||c.all_of;
  const text=label(c);
  if(group) {
    const children=group.map(k=>evidence(k,p));
    const decisive=c.any_of?'pass':'fail';
    const state=children.some(x=>x.state===decisive)?decisive:children.some(x=>x.state==='unknown')?'unknown':c.any_of?'fail':'pass';
    return {text,state,children};
  }
  const field=c.field==='price_per_person'?'cost':c.field;
  const boolean=['open_now','parking'].includes(field);
  const value=boolean?(typeof p[field]==='boolean'?p[field]:null):number(p[field]);
  const result={text,value,state:'unknown'};
  if(value===null || !(c.field in fields) || (field==='rating'&&value>5)) return result;
  const factor=c.unit==='km'?1000:1;
  const bound=boolean?c.value:Array.isArray(c.value)?c.value.map(x=>x*factor):c.value*factor;
  const ok={eq:()=>value===bound,lt:()=>value<bound,lte:()=>value<=bound,gt:()=>value>bound,
    gte:()=>value>=bound,range:()=>value>=bound[0]&&value<=bound[1]}[c.op]?.();
  if(ok!==undefined) result.state=ok?'pass':'fail';
  return result;
}

// Only interpret unambiguous daily hours. For overnight periods before dawn
// yesterday's schedule is needed unless this is an explicitly recurring schedule.
export function openNow(hours, date=new Date(), daily=false) {
  if(typeof hours!=='string' || !hours.trim()) return null;
  if(/^(24小时(营业)?|全天营业)$/.test(hours.trim())) return true;
  const minutes=(date.getUTCHours()+8)%24*60+date.getUTCMinutes();
  let open=false, uncertain=false;
  for(const segment of hours.trim().split(/[;,，；、\s]+/)) {
    const m=/^([01]?\d|2[0-3]):([0-5]\d)[-~至]([01]?\d|2[0-3]|24):([0-5]\d)$/.exec(segment);
    if(!m || (+m[3]===24 && +m[4])) return null;
    const a=+m[1]*60+ +m[2],b=+m[3]*60+ +m[4];
    if(a===b) return null;
    if(a<b) open ||= minutes>=a&&minutes<b;
    else {
      open ||= minutes>=a || (daily&&minutes<b);
      uncertain ||= !daily&&minutes<b;
    }
  }
  return open?true:uncertain?null:false;
}

export function decide(places,frame,limit=5) {
  const rules=frame.constraints||[], prefs=frame.preferences||[];
  const accepted=[], uncertain=[], rejected=[];
  const rows=places.map((p,index)=>({...p,index,checks:rules.map(c=>evidence(c,p))}));
  for(const p of rows) {
    if(p.checks.some(x=>x.state==='fail')) rejected.push(p);
    else if(p.checks.some(x=>x.state==='unknown')) uncertain.push(p);
    else accepted.push(p);
  }
  const weights={distance:4,price:3,rating:2};
  const scorePrefs=prefs.filter(c=>Object.hasOwn(weights,c.field));
  function rank(list) {
    const scales=scorePrefs.map(c=>{
      const field=c.field==='price'?'cost':c.field;
      const values=list.map(p=>number(p[field])).filter(v=>v!==null);
      const lo=Math.min(...values), hi=Math.max(...values);
      return p=>{
        const v=number(p[field]);
        if(v===null) return -1;
        const n=hi===lo?1:(v-lo)/(hi-lo);
        return weights[c.field]*(hi===lo||c.direction==='higher'?n:1-n);
      };
    });
    if(scorePrefs.length===1){
      const pref=scorePrefs[0];
      const key=pref.field==='price'?'cost':pref.field;
      list.sort((a,b)=>{
        const x=number(a[key]),y=number(b[key]);
        if(x===null||y===null)return Number(x===null)-Number(y===null);
        return pref.direction==='higher'?y-x:x-y;
      });
      return list.slice(0,limit).map(({index,...place},i)=>({...place,ordinal:i+1}));
    }
    const score=p=>scales.reduce((s,get)=>s+get(p),1-p.index/Math.max(rows.length,1));
    return list.sort((a,b)=>score(b)-score(a)||a.index-b.index).slice(0,limit)
      .map(({index,...place},i)=>({...place,ordinal:i+1}));
  }
  const suggestions=[];
  if(!accepted.length) rules.forEach((c,i)=>{
    const count=rows.filter(p=>p.checks.every((check,j)=>j===i||check.state==='pass')).length;
    if(count) suggestions.push({index:i,text:label(c),count});
  });
  return {places:rank(accepted),unverified:rank(uncertain),suggestions:suggestions.slice(0,3),
    examined:rows.length,rejected:rejected.length};
}
