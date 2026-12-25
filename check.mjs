// Offline preflight for the fictional CuePatch desk. No connection to equipment.
export function check(plan,cards) {
  const policy=cards.get('deskpolicy');
  const hold = reason => ({status:'HOLD',reason});
  if(policy?.link!=='identical-profile-and-start' || policy.firstSlot!==1 || policy.lastSlot!==512)
    return hold('Unsupported desk policy');
  if(!Array.isArray(plan)||plan.length===0) return hold('Supply at least one fixture');
  const ids=new Set(), spans=[];
  for(const item of plan) {
    const {id,universe,start,profile,link}=item??{};
    if(typeof id!=='string'||!id.trim()||ids.has(id)) return hold('Missing or duplicate fixture ID');
    ids.add(id);
    const card=cards.get(profile);
    if(!card?.slots?.length || card.key!==profile) return hold('Unknown profile for '+id);
    if(!Number.isSafeInteger(universe)||universe<1||!Number.isSafeInteger(start)||
       (link!==undefined && (typeof link!=='string'||!link.trim()||link.trim()!==link)))
      return hold('Malformed patch for '+id);
    const end=start+card.slots.length-1;
    if(start<policy.firstSlot||end>policy.lastSlot)
      return {status:'BLOCK',reason:'Out of bounds',id,universe,start,end};
    spans.push({id,universe,start,end,profile,link,slots:card.slots});
  }
  const conflicts=[], links=[];
  // A pairwise witness includes nested spans and the third member of a link group.
  for(const [i,a] of spans.entries()) for(const b of spans.slice(i+1)) {
    if(a.universe!==b.universe) continue;
    const first=Math.max(a.start,b.start),last=Math.min(a.end,b.end);
    if(first>last) continue;
    const pair=[a.id,b.id];
    if(a.link && a.link===b.link && a.profile===b.profile && a.start===b.start) {
      links.push(pair);
      continue;
    }
    conflicts.push({pair,universe:a.universe,first,last,
      roles:[a.slots[first-a.start],b.slots[first-b.start]]});
  }
  return {status:conflicts.length?'BLOCK':'CLEAR',conflicts,links};
}

// Suggest the nearest valid move of a single unlinked fixture. Do not split a group.
export function suggest(plan,cards,id) {
  if(!Array.isArray(plan)) return null;
  const moving=plan.find(x=>x?.id===id);
  if(!moving || moving.link!==undefined || !Number.isSafeInteger(moving.start) ||
     check(plan,cards).status!=='BLOCK') return null;
  const candidates=Array.from({length:512},(_,i)=>i+1);
  candidates.sort((a,b)=>Math.abs(a-moving.start)-Math.abs(b-moving.start)||a-b);
  for(const start of candidates) {
    const edited=plan.map(x=>x===moving?{...moving,start}:x);
    if(check(edited,cards).status==='CLEAR') return start;
  }
  return null;
}
