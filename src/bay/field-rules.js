// The Tideline models and Last Vacancy use the same distances, timers,
// boss exceptions and direct damage. Neither preview nor packing spends a charge.
export const fieldRules={
 Overdrive:{label:'Free',note:'12s free fire',radius:2,tone:0xffcc64,sound:'charge',time:12,color:'#ff9a4d'},
 'Cold front':{label:'Frost',note:'Freeze for 5s · 9 m',radius:9,tone:0x9ceaff,sound:'glass',time:5,color:'#6bd9ef'},
 'Live wire':{label:'Wire',note:'Discharge · 13 m',radius:13,tone:0xffd58f,sound:'spark',time:.83,color:'#b789e0',hit:310,bossHit:135}
};
export const fieldInterval=2;
export function fieldDescription(power){
 const rule=fieldRules[power];
 if(power==='Overdrive')return 'Fire without using ammunition for '+rule.time+' seconds.';
 if(power==='Cold front')return 'Freeze exposed pursuers within '+rule.radius+' m for '+rule.time+' seconds. Bosses resist.';
 return 'Discharge within '+rule.radius+' m for '+rule.hit+' damage, or '+rule.bossHit+' against a boss. Cover blocks it.';
}
