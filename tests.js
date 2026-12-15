// node tests.js  (run next to index.html). Pure-logic + stubbed-DOM smoke test; NOT a browser test.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
let js=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
js=js.replace(/\(async\(\)=>\{db=migrate[\s\S]*\}\)\(\);\s*$/,''); // drop boot IIFE
let sheetValues=null,lastSheetHtml='';
const stub=new Proxy(function(){},{get:(t,k)=>k==='querySelector'&&sheetValues?q=>sheetValues[q]||null:k===Symbol.toPrimitive?()=>'':k==='length'?0:k==='then'?undefined:stub,set:(t,k,v)=>{if(k==='innerHTML')lastSheetHtml=v;return true},apply:()=>stub});
const els=[];const doc={querySelector:()=>stub,querySelectorAll:q=>q==='[data-chart]'?els:[],addEventListener(){},createElement:()=>stub};
const ctx={document:doc,indexedDB:{open:()=>stub},localStorage:{getItem:()=>null,setItem(){}},history:stub,addEventListener(){},navigator:{},console,setTimeout,clearTimeout,Date,Math,alert(){},confirm:()=>true};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(js+';this.api={slideH,chipsH,sessF,jobF,menu,gripMeter,racketSince,lastPlayed,sTxt,stringers,fatSeries,episodes,loadView,bodyF,fatF,workoutF,partF,syncParts,updatePain,pick,norm,upgradeFatigueScale,FN,buildIx,render,mainList,detail,bodyView,fitDisplay,fitProfile,cmpTxt,blockHours,blockLimit,stoppedDates,strAgeMeter,strTarget,rangeControls,timeLabel,wkBlock,racketOverview,thoughtView,thoughtItems,thoughtLinkLabel,thoughtLinksHtml,sessionGroups,sessionHistory,sessionCopyText,loadRecords,loadRecordText,loadHistoryText,copyLoadRecord,copyLoadHistory,lentUseEntries,lentMinutesFit,deleteRacketData,activityRecords,dailyActivity,adaptiveLoad,projectLoad,planRecords,planExpiry,loadSettings,recoveryCue,bodyTrend,painBurden,prunePastWhatIf,whatIfView,whatIfF,loadModelSettings,INFO,equipmentHours:f=>H(f),personalHours:f=>PH(f),FIT,LOOK_FLAGS,VERDICTS,LEGACY_VERDICTS,today,get db(){return db},set db(v){db=v},set bt(v){bt=v},set tab(v){tab=v},set projection(v){projectionOn=v},CS,bindChartScrolls,today}',ctx);
const A=ctx.api;
{
 const position=v=>vm.runInContext(`fatiguePosition(${v})`,ctx);
 assert.deepStrictEqual([0,1.5,2.5,3.5,5].map(position),[1,2,3,4,4],'continuous fatigue positions use the feedback targets and cap at the scale endpoints');
 assert(position(2.1)<position(2.2)&&position(2.2)<position(2.3),'small load changes produce small fatigue-position changes');
}
{
 const scenario=[{id:'p',date:'2026-12-13',kind:'other',minutes:60,intensity:1},{id:'q',date:'2026-12-14',kind:'tennis',minutes:60,intensity:2}];
 A.db={settings:{},whatIf:scenario,entries:[],workouts:[],rackets:[],sessionMetrics:[]};
 assert.strictEqual(A.dailyActivity().size,0,'scenario does not contribute to historical load');
 assert.strictEqual(JSON.parse(JSON.stringify(A.db)).whatIf.length,2,'scenario is included in the exported data object');
 A.db.whatIf=[{id:'yesterday',date:'2026-12-13'},{id:'today',date:'2026-12-14'},{id:'future',date:'2026-12-15'},
  {id:'ended',date:'2026-12-14',time:'10:00',minutes:60},{id:'ongoing',date:'2026-12-14',time:'11:30',minutes:60},
  {id:'overnight',date:'2026-12-13',time:'23:30',minutes:60}];
 assert.strictEqual(A.prunePastWhatIf(new Date(2026,11,14,0,15)),true,'untimed yesterday expires at midnight');
 assert.deepStrictEqual(Array.from(A.db.whatIf,x=>x.id),['today','future','ended','ongoing','overnight'],'a timed overnight activity survives until it ends');
 assert.strictEqual(A.prunePastWhatIf(new Date(2026,11,14,12,0)),true,'timed plans expire at their planned end');
 assert.deepStrictEqual(Array.from(A.db.whatIf,x=>x.id),['today','future','ongoing'],'ongoing and untimed today remain');
 assert.strictEqual(A.prunePastWhatIf(new Date(2026,11,14,12,30)),true,'a plan expires exactly at its end');
 assert.deepStrictEqual(Array.from(A.db.whatIf,x=>x.id),['today','future']);
 assert.strictEqual(A.prunePastWhatIf(new Date(2026,11,14,12,30)),false,'a second cleanup makes no changes');
 assert.strictEqual(A.dailyActivity().size,0,'automatic scenario cleanup never changes actual history');
}
{
 const date=n=>vm.runInContext(`dateOffset(${-n})`,ctx);
 A.db={settings:{parts:[]},rackets:[],stringJobs:[],overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],fatigue:[],whatIf:[
  {id:'a',date:date(0),kind:'tennis',minutes:60,intensity:2},{id:'b',date:date(6),kind:'other',minutes:30,intensity:1},{id:'c',date:date(7),kind:'padel',minutes:90,intensity:2},
  {id:'boundary',date:date(14),kind:'tennis',minutes:60,intensity:2},{id:'later',date:date(15),kind:'tennis',minutes:60,intensity:2}]};
 A.buildIx();const view=A.loadView(),popup=A.whatIfView(date(0));
 assert(view.includes('toggleProjection()')&&view.includes('aria-pressed="false"'),'the timeline offers optional future modelling');
 assert.strictEqual(A.db.whatIf.length,5,'displaying the timeline preserves saved plans');
 assert(popup.includes('Tennis')&&popup.includes('data-plan-edit="a"')&&popup.includes('data-plan-delete="a"'),'the selected day exposes edit and delete');
 assert(view.includes('Insights')&&view.includes('Load settings')&&view.includes('Fatigue log'),'the timeline and fatigue log replace the Now card');
 assert(A.INFO.load().includes('provisional')&&A.INFO.load().includes('held since the last report')&&A.INFO.load().includes('cutoffs 2, 6 and 12'),'the info panel explains the chart legend');
 assert(!view.includes('Fatigue episodes')&&!view.includes('Recovery time')&&!view.includes('Session reports'),'load omits the removed summary cards');
 const chart=A.CS['run-load'];assert(chart.timeline&&chart.dates.length===chart.fatigue.length);
 assert(chart.fatigue.every(x=>x===null),'no fatigue estimate is invented before any activity or check-in');
 A.db.workouts.push({id:'future-actual',date:date(30),durationMinutes:60,intensity:2});A.buildIx();
 A.projection=true;const futureView=A.loadView(),projected=A.CS['run-load'],todayIndex=projected.dates.indexOf(A.today()),nextIndex=projected.dates.indexOf(date(1));
 assert(futureView.includes('aria-pressed="true"')&&projected.projection,'the toggle reveals the projected timeline');
 assert.strictEqual(projected.dates.at(-1),date(14),'the timeline ends 14 days after today even with later actual records');
 assert(projected.segs.at(-1).some(x=>x.planned),'the final future date accepts planned activity');
 assert(futureView.includes('1 later plan saved')&&A.db.whatIf.some(x=>x.id==='later'),'plans beyond the horizon remain saved and disclosed');
 assert(projected.max>=projected.reference&&projected.line.every(v=>v==null||v<=projected.max)&&projected.projectionLine.every(v=>v==null||v<=projected.max),'axis ceiling covers the reference and both curves');
 assert.strictEqual(projected.line[nextIndex],null,'future dates do not masquerade as historical load');
 assert(projected.projectionLine[todayIndex]>projected.line[todayIndex],'a pending plan for today changes only its end-of-day projection');
 assert(projected.projectionLine[nextIndex]>0&&projected.fatigue[nextIndex].projected,'future load and fatigue are modelled');
 assert(projected.segs[todayIndex].some(x=>x.planned),'planned activity is visually separated from actual bars');
 assert(projected.tip(todayIndex).includes(' · projected '),'today details distinguish actual and projected load');
 assert.strictEqual(A.dailyActivity().size,1,'plans never enter actual activity history');
 assert(A.dailyActivity().has(date(30)),'the separately recorded future activity is preserved');A.projection=false;
}
{
 const date=n=>vm.runInContext(`dateOffset(${n})`,ctx);
 A.db={settings:{parts:[]},rackets:[],stringJobs:[],overgripJobs:[],entries:[],sessionMetrics:[],whatIf:[],
  workouts:[{id:'w',date:date(4),durationMinutes:60,intensity:2}],
  fatigue:[{id:'f',date:date(2),time:'10:00',level:3},{id:'g',date:date(2),time:'20:00',level:2}]};
 A.buildIx();A.loadView();const chart=A.CS['run-load'],index=d=>chart.dates.indexOf(d);
 assert.strictEqual(chart.fatigue[index(date(5))],null,'no estimate exists before the first recorded activity');
 assert.strictEqual(chart.fatigue[index(date(4))].loggedLevel,null,'an unlogged fatigue day has no recorded dot');
 assert.strictEqual(chart.fatigue[index(date(2))].loggedLevel,3,'recorded fatigue displays the daily peak');
 assert.strictEqual(chart.fatigue[index(date(2))].level,3,'the line passes exactly through the recorded daily peak');
 assert(chart.tip(index(date(2))).includes('fatigue peak Very tired'),'details show the recorded fatigue peak');
 assert(chart.tip(index(date(3))).includes('estimated fatigue'),'details label model estimates');
 assert(A.loadView().includes('data-fatigue-edit="f"')&&A.loadView().includes('data-fatigue-edit="g"'),'fatigue log entries remain editable');
}
{
 const date=A.today();
 A.db={settings:{parts:[]},rackets:[],stringJobs:[],overgripJobs:[],entries:[],sessionMetrics:[],workouts:[],whatIf:[],
  fatigue:[{id:'f',date,time:'12:00',level:2}]};
 A.projection=true;A.buildIx();A.loadView();let chart=A.CS['run-load'],f=chart.fatigue[chart.dates.indexOf(date)];
 assert.strictEqual(f.level,2,'today uses the recorded rating rather than the model estimate');
 assert.strictEqual(f.projectedLevel,2,'projection starts at the logged point when no plans change today');
 A.db.whatIf.push({id:'p',date,kind:'other',minutes:60,intensity:2});A.loadView();chart=A.CS['run-load'];f=chart.fatigue[chart.dates.indexOf(date)];
 assert.strictEqual(f.level,2,'a plan does not move the logged point');
 assert(f.projectedLevel>2&&f.projectedLevel<=4,'today’s projected change starts at the logged point');
 A.projection=false;
}
{
 const date=A.today();
 A.db={settings:{parts:[]},rackets:[],stringJobs:[],overgripJobs:[],entries:[],sessionMetrics:[],whatIf:[],
  workouts:[{id:'w',date,durationMinutes:60,intensity:2}],fatigue:[{id:'f',date,time:'13:41',level:4}]};
 A.buildIx();A.loadView();const chart=A.CS['run-load'],i=chart.dates.indexOf(date);
 assert(!chart.tip(i).includes('untimed activity')&&chart.tip(i).includes('fatigue peak Exhausted'),'day details stay concise while retaining the fatigue peak');
}
{
 const date=n=>vm.runInContext(`dateOffset(${n})`,ctx);
 A.db={settings:{parts:[{key:'shoulder',name:'Shoulder'},{key:'hip',name:'Hip',hidden:true}]},rackets:[],stringJobs:[],overgripJobs:[],whatIf:[],fatigue:[],
  entries:[{id:'zero',date:date(3),body:{shoulder:0}},{id:'low',date:date(2),body:{shoulder:2}},{id:'three',date:date(1),body:{shoulder:3}}],
  workouts:[{id:'w',date:date(1),durationMinutes:60,intensity:2,pain:{hip:5}}],
  sessionMetrics:[{date:date(0),pain:{shoulder:4}}]};
 A.buildIx();A.loadView();const chart=A.CS['run-load'],i=n=>chart.dates.indexOf(date(n));
 assert(chart.tip(i(3)).includes('pain/soreness index')&&!chart.tip(i(3)).includes('Shoulder'),'day details summarize pain without listing body parts');
 assert(chart.tip(i(0)).includes('pain/soreness index')&&chart.tip(i(0)).includes('(worsening)'),'the pain index shows its direction of change');
}
{
 const dates=Array.from({length:20},(_,i)=>`2026-01-${String(i+1).padStart(2,'0')}`),parts=[{key:'s',name:'Shoulder'},{key:'e',name:'Elbow'}],obs=[
  {date:dates[0],body:{s:4,e:0}},{date:dates[0],body:{s:2}},{date:dates[1],body:{s:4,e:0}},
  {date:dates[2],body:{s:4,e:0}},{date:dates[3],body:{e:2}},{date:dates[8],body:{e:3}},{date:dates[10],body:{e:3}},
  {date:dates[18],body:{s:9}}],b=A.painBurden(dates,obs,parts,dates[17]);
 assert.strictEqual(b[0].value,4,'same-day ratings use one daily maximum and zero does not inflate the index');
 assert.strictEqual(b[1].value,5);assert.strictEqual(b[2].value,6,'repeated reports increase persistence weighting');
 assert.strictEqual(b[3].value,6.75,'separate body parts contribute without summing zeroes');
 assert.strictEqual(b[4].value,b[3].value);assert.strictEqual(b[4].reported,false,'unrecorded days hold the last result instead of inventing new observations');
 assert.strictEqual(b[10].breakBefore,true);assert(Array.from(b[10].expired).includes('Shoulder'),'a positive part expiring from the window breaks the line');
 assert.strictEqual(b[17],null,'the held result becomes unknown after six unrecorded days');
 assert.strictEqual(b[18],null,'future reports are never included');
 const zeros=A.painBurden(dates,[{date:dates[0],body:{s:6}},{date:dates[1],body:{s:0}},{date:dates[2],body:{s:0}}],parts,dates[2]);
 assert(zeros[2].value<zeros[0].value,'actual zero ratings contribute to the rolling mean');
}
{
 const date=n=>vm.runInContext(`dateOffset(${n})`,ctx);
 A.db={settings:{parts:[{key:'s',name:'Shoulder'},{key:'e',name:'Elbow'}]},rackets:[],stringJobs:[],overgripJobs:[],workouts:[],sessionMetrics:[],fatigue:[],whatIf:[],
  entries:[{id:'p1',date:date(3),body:{s:4,e:6}},{id:'p2',date:date(0),body:{s:0,e:0}},{id:'p3',date:date(-1),body:{s:8}}]};
 A.buildIx();A.projection=true;const view=A.loadView(),chart=A.CS['run-load'],i=chart.dates.indexOf(date(0));
 assert.strictEqual(chart.painBurden[i].contributors.length,2,'the index combines the reported parts');
 assert(chart.painBurden.slice(i+1).every(b=>b===null),'future pain is never projected');
 assert(!view.includes('All pain changes')&&!view.includes('Accum. load:')&&!view.includes('logged fatigue')&&!view.includes('held since last report'),'legend explanations are moved off the card');
 assert(view.includes('Tennis · ')&&view.includes('Pádel · ')&&view.includes('Other'),'activity labels remain visible');
 assert(view.includes('width:7px;height:7px;background:')&&view.includes('data-ro="run-load" hidden'),'activity keys stay square and details appear only after a date is tapped');
 assert(chart.tip(chart.dates.indexOf(date(1))).includes('(stable)'),'held pain is described as stable between reports');
 assert(chart.tip(i).includes('pain/soreness index (improving)')&&!chart.tip(i).includes('Shoulder')&&!chart.tip(i).includes('Elbow'),'day details summarize pain direction without listing contributors');
 A.projection=false;
}
{
 const date=n=>vm.runInContext(`dateOffset(${n})`,ctx);
 A.db={settings:{parts:[]},rackets:[],stringJobs:[],overgripJobs:[],entries:[],sessionMetrics:[],whatIf:[],
  fatigue:Array.from({length:13},(_,i)=>({id:'f'+i,date:date(i),time:i?'':'12:00',level:2,stopped:!i,tipDate:i?'':date(1),tipTime:i?'':'09:00',note:i?'':'<fatigue>'})),
  workouts:Array.from({length:13},(_,i)=>({id:'w'+i,date:date(i),time:i?'':'13:00',durationMinutes:60,intensity:2,pain:i?{}:{elbow:0},note:i?'':'<workout>'}))};
 A.buildIx();const view=A.loadView();
 assert(view.includes('<summary class=history-heading><b>Fatigue log</b>')&&view.includes('<summary class=history-heading><b>Other workouts</b>'),'both sections use session history headings');
 assert(view.includes("copyLoadHistory('fatigue')")&&view.includes("copyLoadHistory('workout')")&&view.includes('13 records'),'each history has copy all and a record count');
 assert(view.includes('data-fatigue-edit="f12"')&&view.includes('data-fatigue-copy="f12"'),'older fatigue remains editable and copyable');
 assert(view.indexOf('data-fatigue-edit="f0"')<view.indexOf('data-fatigue-edit="f1"')&&view.indexOf('data-workout-edit="w0"')<view.indexOf('data-workout-edit="w1"'),'newest records come first');
 assert(view.includes('data-workout-edit="w12"')&&view.includes('data-workout-copy="w12"'),'older workouts remain accessible and copyable');
 assert(view.includes('&lt;fatigue&gt;')&&view.includes('&lt;workout&gt;'),'notes are escaped');
 const fatigue=A.loadRecordText('fatigue',A.db.fatigue[0]),workout=A.loadRecordText('workout',A.db.workouts[0]);
 assert(fatigue.includes('12:00')&&fatigue.includes('Stopped/skipped: Yes')&&fatigue.includes('09:00')&&fatigue.includes('Note: <fatigue>'),'fatigue copy includes all recorded details');
 assert(workout.includes('13:00')&&workout.includes('Pain: Elbow 0/10')&&workout.includes('Note: <workout>'),'workout copy includes all recorded details');
 assert(A.loadHistoryText('workout').includes(A.loadRecordText('workout',A.db.workouts[12])),'copy all includes older workouts');
 A.db.fatigue=[];A.db.workouts=[];A.buildIx();const empty=A.loadView();
 assert(empty.includes('0 records')&&empty.includes('No fatigue logged.')&&empty.includes('No Other workouts logged yet.')&&(empty.match(/disabled>Copy all/g)||[]).length===2,'empty histories disable copy all');
}
{
 const date=n=>vm.runInContext(`dateOffset(${-n})`,ctx),today=date(0),tomorrow=date(1);
 A.db={settings:{parts:[]},rackets:[],stringJobs:[],overgripJobs:[],entries:[],sessionMetrics:[],
  workouts:[{id:'w',date:today,time:'09:00',durationMinutes:210,intensity:2}],
  fatigue:[{id:'f',date:today,time:'20:00',level:1}],
  whatIf:[{id:'p',date:tomorrow,kind:'tennis',minutes:120,intensity:2}]};
 A.buildIx();A.projection=true;A.loadView();const chart=A.CS['run-load'],i=chart.dates.indexOf(today),j=chart.dates.indexOf(tomorrow);
 assert.strictEqual(chart.line[i],2.625,'a fatigue check-in corrects the displayed load');
 assert.strictEqual(chart.cues[i],null,'uncorrected activity reaching the reference does not create a cue');
 assert(chart.cues[j]?.projected,'projected load at or above the reference creates a projected cue');
 assert(chart.tip(i).includes('accumulated load 2.63'),'day details show two decimal places');
 assert(chart.tip(j).includes('projected load ')&&chart.tip(j).includes('(cue)'));
 A.projection=false;
}
{
 const dates=Array.from({length:12},(_,i)=>`2026-01-${String(i+1).padStart(2,'0')}`),s={sensitivity:1,retention:.75,reference:3.5,auto:false};
 const activity=(date,minutes=60,time='10:00')=>({id:date,date,time,minutes,intensity:2});
 const replay=(activities,fatigue=[],settings=s,observations=[],parts=[],stops=new Set())=>A.adaptiveLoad(dates,activities,fatigue,observations,parts,stops,settings);
 const plain=replay([activity(dates[0])]);
 assert.strictEqual(plain[0].balance,1);assert.strictEqual(plain[1].balance,.75);assert.strictEqual(plain[2].balance,.5625,'rest decays instead of resetting');
 const tuned=replay([activity(dates[0])],[],{...s,sensitivity:.5,retention:.6});
 assert.strictEqual(tuned[0].balance,.5);assert.strictEqual(tuned[1].balance,.3,'settings control both rise and recovery');
 const before=replay([activity(dates[0],60,'15:00')],[{date:dates[0],time:'10:00',level:1}]);
 const after=replay([activity(dates[0],60,'15:00')],[{date:dates[0],time:'18:00',level:1}]);
 assert.strictEqual(before[0].balance,1,'an earlier check-in cannot correct a later activity');
 assert.strictEqual(after[0].balance,.75,'a later fresh check-in moves the balance down gradually');
 const untimed=replay([activity(dates[0],60,null)],[{date:dates[0],sessionId:dates[0],level:1}]);
 assert.strictEqual(untimed[0].balance,1,'a session-start check-in precedes its untimed session');
 const mixed=[{date:dates[0],sessionId:dates[0],level:3},{date:dates[0],time:'13:41',level:4}];
 assert.strictEqual(replay([activity(dates[0],120,null)],mixed)[0].check.level,4,'a known check-in time takes precedence over an untimed session-start entry');
 assert.strictEqual(replay([activity(dates[0],120,null)],mixed.slice().reverse())[0].check.level,4,'timed check-in selection does not depend on input order');
 assert.strictEqual(replay([],[{date:dates[0],time:'09:00',level:4},{date:dates[0],level:2}])[0].check.level,2,'standalone untimed feedback retains its existing end-of-day convention');
 assert.strictEqual(replay([],[{date:dates[0],time:'09:00',level:4},{date:dates[0],time:'18:00',level:2}])[0].check.level,2,'the latest known check-in time is selected');
 assert.strictEqual(replay([activity(dates[0],60,'15:00')],[{date:dates[0],sessionId:dates[0],level:3},{date:dates[0],time:'13:41',level:4}])[0].check.level,3,'a session-start check-in inherits its known session time');
 const tired=replay([],[{date:dates[0],time:'12:00',level:4}]);
 assert.strictEqual(tired[0].balance,.875,'high fatigue nudges the balance up even without activity');
 const changed=replay([activity(dates[0]),activity(dates[5],180)],[{date:dates[5],level:4}]);
 assert.strictEqual(changed[0].balance,plain[0].balance,'later records do not affect earlier balances');
 const auto={...s,auto:true},hard=dates.slice(0,3).map(d=>activity(d,180)),fresh=dates.slice(0,3).map(d=>({date:d,time:'20:00',level:1}));
 const trained=replay(hard,fresh,auto);
 assert(Math.abs(trained[2].sensitivity-.95)<1e-10,'three consistent lower reports reduce sensitivity');
 assert.strictEqual(trained[11].sensitivity,trained[2].sensitivity,'the same feedback cannot be reused without new check-ins');
 const blocked=replay(hard,fresh,auto,[],[],new Set([dates[1]]));
 assert.strictEqual(blocked[2].sensitivity,1,'a recent stop blocks a sensitivity reduction');
 const parts=[{key:'hip',name:'Hip'}],obs=[{date:dates[0],body:{hip:1}},{date:dates[1],body:{hip:4}}];
 assert.strictEqual(replay(hard,fresh,auto,obs,parts)[2].sensitivity,1,'a worsening body rating blocks a sensitivity reduction');
 assert.strictEqual(replay(hard,fresh,auto,[{date:dates[1],body:{hip:6}}],parts)[2].sensitivity,1,'a high body rating blocks a sensitivity reduction without needing a baseline');
 assert.strictEqual(A.bodyTrend(obs,parts,dates[2]).name,'Hip');
 assert.strictEqual(A.bodyTrend(obs.slice(1),parts,dates[2]),null,'a missing earlier rating is not treated as zero');
 const light=dates.slice(0,3).map(d=>activity(d,6)),exhausted=dates.slice(0,3).map(d=>({date:d,time:'20:00',level:4}));
 assert(Math.abs(replay(light,exhausted,auto)[2].sensitivity-1.05)<1e-10,'repeated higher reports increase sensitivity');
 const sameDay=[1,2,3].map((n)=>({date:dates[0],time:`${17+n}:00`,level:1}));
 assert.strictEqual(replay(hard,sameDay,auto)[2].sensitivity,1,'multiple check-ins on one day are not independent feedback');
 assert.strictEqual(A.recoveryCue({balance:1,raw:4},3.5),null,'activity-only accumulation cannot override the fatigue-adjusted cue');
 assert.strictEqual(A.recoveryCue({balance:3.5,raw:1},3.5),'balance','the displayed balance can trigger the visual cue');
 assert.strictEqual(A.recoveryCue({balance:1,raw:2.9},3.5),null,'the removed early warning does not create a second threshold');
}
{
 const dates=['2026-01-01','2026-01-02','2026-01-03','2026-01-04'],at=new Date(2026,0,1,12),settings={sensitivity:1,retention:.75,reference:3.5,auto:true};
 const actual=[{id:'actual',date:dates[0],time:'08:00',minutes:60,intensity:2}],checks=[{date:dates[0],time:'10:00',level:2},{date:dates[2],time:'20:00',level:4}];
 const plans=[{id:'today',date:dates[0],time:'14:00',kind:'tennis',minutes:60,intensity:2},{id:'a',date:dates[1],kind:'tennis',minutes:60,intensity:2},{id:'b',date:dates[1],kind:'other',minutes:60,intensity:1}];
 const base=A.adaptiveLoad(dates,actual,checks.filter(f=>f.date<=dates[0]),[],[],new Set(),settings),projected=A.projectLoad(dates,actual,checks,[],[],new Set(),settings,plans,at);
 assert.strictEqual(projected[0].balance,base[0].balance+1,'today’s later plan adds after the recorded check-in');
 assert.strictEqual(projected[1].balance,projected[0].balance*.75+1.5,'multiple planned activities add their weighted load');
 assert.strictEqual(projected[2].balance,projected[1].balance*.75,'unplanned days decay without inventing future fatigue check-ins');
 assert.strictEqual(projected[2].sensitivity,projected[1].sensitivity,'future check-ins cannot train sensitivity');
 assert.strictEqual(actual.length,1);assert.strictEqual(checks.length,2,'projection does not mutate logged data');
 const cross=[{id:'night',date:dates[0],time:'23:30',kind:'other',minutes:60,intensity:2}],night=A.projectLoad(dates,[],[],[],[],new Set(),settings,cross,at);
 assert.strictEqual(night[0].balance,0);assert.strictEqual(night[1].balance,1,'an overnight plan contributes on its end date');
 assert.strictEqual(A.planRecords(cross,new Date(2026,0,2,0,29)).length,1);
 assert.strictEqual(A.planRecords(cross,new Date(2026,0,2,0,30)).length,0,'overnight plans expire only when completed');
 const fatigueOnly=dates.slice(0,3).map(date=>({date,time:'09:00',level:4})),latePlan=[{id:'later',date:dates[2],time:'18:00',kind:'tennis',minutes:60,intensity:2}];
 const noTraining=A.projectLoad(dates,[],fatigueOnly,[],[],new Set(),settings,latePlan,new Date(2026,0,3,12));
 assert.strictEqual(noTraining[2].sensitivity,1,'planned activity cannot qualify as past load for sensitivity adaptation');
}
{
 const realForm=ctx.form;let fields,save,remove;
 ctx.form=(title,fs,ok,del)=>{fields=fs;save=ok;remove=del};
 const date=vm.runInContext('dateOffset(-1)',ctx);
 A.db={settings:{},whatIf:[],entries:[],workouts:[],rackets:[],sessionMetrics:[]};
 A.whatIfF(null,date);
 assert.strictEqual(fields.find(f=>f.k==='duration').v,1);assert.strictEqual(fields.find(f=>f.k==='intensity').v,2,'new plans default to one hour at normal intensity');
 save({kind:'tennis',time:'18:00',duration:1,intensity:2});
 const first=A.db.whatIf[0];assert(first&&first.date===date&&first.time==='18:00');
 A.whatIfF(null,date);save({kind:'other',time:'',duration:.5,intensity:1});
 assert.strictEqual(A.db.whatIf.length,2,'multiple activities can share a day');
 assert(A.whatIfView(date).includes('data-plan-edit="'+first.id+'"')&&A.whatIfView(date).includes('data-plan-delete="'+first.id+'"'));
 A.whatIfF(first.id,date);save({kind:'padel',time:'19:00',duration:1.5,intensity:3});
 assert.strictEqual(first.kind,'padel');assert.strictEqual(first.minutes,90);remove();
 assert.strictEqual(A.db.whatIf.length,1,'deleting one plan leaves the other');assert.strictEqual(A.dailyActivity().size,0,'planning never creates an actual activity');
 const boundary=vm.runInContext('dateOffset(-14)',ctx),beyond=vm.runInContext('dateOffset(-15)',ctx),valid={kind:'tennis',time:'',duration:1,intensity:2};
 A.whatIfF(null,boundary);assert.notStrictEqual(save(valid),false,'a plan 14 days ahead is allowed');
 const count=A.db.whatIf.length;A.whatIfF(null,beyond);assert.strictEqual(save(valid),false,'new plans beyond the 14-day horizon are rejected');assert.strictEqual(A.db.whatIf.length,count);
 ctx.form=realForm;
}
{
 const realForm=ctx.form;let save;ctx.form=(title,fields,ok)=>{save=ok};
 A.db={settings:{}};A.loadModelSettings();
 assert.strictEqual(save({sensitivity:0,retention:.75,reference:3.5,auto:true}),false,'invalid settings cannot be saved');
 assert.strictEqual(A.db.settings.loadModel,undefined);
 save({sensitivity:.8,retention:.6,reference:4,auto:false});
 assert.strictEqual(JSON.stringify(A.loadSettings()),JSON.stringify({sensitivity:.8,retention:.6,reference:4,auto:false}),'settings persist in the existing backup data');
 ctx.form=realForm;
}
{
 const id='load-color-test',el={dataset:{chart:id},style:{},clientWidth:280,scrollWidth:280,scrollLeft:0,innerHTML:'',previousElementSibling:{style:{},innerHTML:''},firstChild:{}};
 A.CS[id]={timeline:true,dates:['2026-01-01','2026-01-02','2026-01-03'],line:[3,4,null],reference:3.5,max:5,bmax:1,cues:[null,'balance',null],body:[false,false,false],segs:[[],[],[]],fatigue:[{level:1,loggedLevel:1},{level:3.2,projectedLevel:3.4},{level:2.1,projected:true}],tip:()=>''};
 els.push(el);A.bindChartScrolls();els.pop();delete A.CS[id];
 assert(el.innerHTML.includes('stroke="var(--load-below)"')&&el.innerHTML.includes('stroke="var(--load-above)"'),'load changes color when it crosses the reference');
 assert(el.innerHTML.includes('fill="var(--load-above)"'),'recovery cues match the above-reference load color');
 assert(el.innerHTML.includes('y1=41')&&el.innerHTML.includes('stroke-dasharray="2 4"'),'the horizontal reference line is positioned at the reference value');
 assert(el.previousElementSibling.innerHTML.includes('>5.0</span>')&&el.previousElementSibling.innerHTML.includes('>0</span>'),'the load axis shows its ceiling and zero');
 assert(el.previousElementSibling.innerHTML.includes('>Load</span>')&&el.previousElementSibling.innerHTML.includes('>Fatig.</span>')&&el.previousElementSibling.innerHTML.includes('>Pain</span>')&&el.previousElementSibling.innerHTML.includes('>Act.</span>')&&el.previousElementSibling.innerHTML.includes('>Exh.</span>'),'each timeline lane is labeled within its narrow axis column');
 assert(html.includes('.timeline .chart-frame{grid-template-columns:34px minmax(0,1fr)}'),'the timeline axis column is no wider than other chart axes');
 assert(el.innerHTML.includes('fill="#16A34A" stroke="#16A34A"'),'logged fatigue uses a filled level-colored dot');
 assert(/y1=174 .*y2=141 .*stroke="url\(#load-fatigue-gradient\)"/.test(el.innerHTML)&&el.innerHTML.includes('cy=174 r=3.5'),'the line and the logged dot share the same position');
 assert(el.innerHTML.includes('stroke="url(#load-fatigue-gradient)" stroke-width=1.8  />'),'historical fatigue estimates use a solid gradient line');
 assert(/y1=138 .*y2=157\.5 .*stroke-dasharray="3 4"/.test(el.innerHTML),'projected fatigue starts from the planned end-of-day position rather than the actual position');
 assert(el.innerHTML.includes('stroke="url(#load-fatigue-gradient)" stroke-width=1.8 stroke-dasharray="3 4"'),'future fatigue is dotted');
 assert.strictEqual((el.innerHTML.match(/<circle /g)||[]).length,1,'only logged fatigue has a dot');
}
{
 const id='pain-burden-test',el={dataset:{chart:id},style:{},clientWidth:280,scrollWidth:560,scrollLeft:0,innerHTML:'',previousElementSibling:{style:{},innerHTML:''},firstChild:{}};
 const dates=Array.from({length:28},(_,i)=>`2026-01-${String(i+1).padStart(2,'0')}`),burden=dates.map(()=>null);
 burden[19]={value:3,reported:true,contributors:[{mean:3}]};burden[20]={value:7.2,reported:true,contributors:[{mean:5}]};burden[21]={value:7.2,reported:false,contributors:[{mean:5}]};
 burden[22]={value:2,reported:true,breakBefore:true,contributors:[{mean:2}]};burden[23]={value:0,reported:true,contributors:[{mean:0}]};
 burden[24]={value:14.3,reported:true,contributors:Array.from({length:4},()=>({mean:3.575}))};
 burden[25]={value:7.2,reported:true,contributors:Array.from({length:3},()=>({mean:2.4}))};
 A.CS[id]={timeline:true,dates,line:dates.map(()=>0),reference:3.5,max:5,bmax:1,cues:dates.map(()=>null),painBurden:burden,painMax:20,segs:dates.map(()=>[]),fatigue:dates.map(()=>null),tip:()=>''};
 els.push(el);A.bindChartScrolls();els.pop();delete A.CS[id];
 assert(el.innerHTML.includes('fill="#f08a00" opacity=.14')&&el.innerHTML.includes('fill="#2e9e5b" opacity=.14'),'pain areas use severity colors that change with the index');
 assert(el.innerHTML.includes('stroke="#d63a2f"')&&el.innerHTML.includes('stroke="#f08a00"'),'pain index 14.3 is red while 7.2 is orange on the doubled scale');
 assert(el.innerHTML.includes('stroke="#f08a00" stroke-width=1.8 stroke-dasharray="3 4"'),'held values use a dashed line in the matching severity color');
 assert(!el.innerHTML.includes('data-pain-score=')&&!el.innerHTML.includes('<circle '),'individual ratings and zeroes are not plotted as markers');
 assert.strictEqual((el.innerHTML.match(/fill="#(?:f08a00|2e9e5b|d63a2f)" opacity=.14/g)||[]).length,4,'a stale contributor breaks the area instead of connecting a false improvement');
 assert(el.previousElementSibling.innerHTML.includes('>Pain</span>')&&+el.innerHTML.match(/height=(\d+) viewBox/)[1]<370,'the index has a compact labelled lane');
}
{
 const date=n=>vm.runInContext(`dateOffset(${n})`,ctx),previousParts=vm.runInContext('JJ.map(([key,name,color])=>({key,name,color}))',ctx);
 A.db={settings:{parts:[{key:'s',name:'Shoulder',color:'#123456'},{key:'e',name:'Elbow',color:'#654321'},{key:'old',name:'Archived',hidden:true}]},rackets:[],stringJobs:[],overgripJobs:[],fatigue:[],whatIf:[],
  entries:[{id:'a',date:date(15),body:{s:2,e:0}},{id:'b',date:date(12),body:{s:3}},{id:'c',date:date(4),body:{s:4}},{id:'d',date:date(3),body:{s:5,e:0}}],
  workouts:[{id:'w',date:date(12),pain:{s:6}}],sessionMetrics:[{date:date(3),pain:{s:7,old:8}}]};
 A.syncParts();A.buildIx();A.bt='P';const view=A.bodyView(),chart=A.CS['pain-trends'],shoulder=chart.painSeries.find(p=>p.key==='s'),elbow=chart.painSeries.find(p=>p.key==='e'),i=n=>chart.dates.indexOf(date(n));
 assert.strictEqual(chart.painSeries.length,2,'only active parts appear in the trend chart');
 assert.strictEqual(shoulder.values[i(12)],6,'same-day reports use the maximum across sources');
 assert.strictEqual(shoulder.values[i(3)],7,'session pain contributes to the daily peak');
 assert.strictEqual(elbow.values[i(15)],0,'explicit zero stays a reported point');
 assert.strictEqual(elbow.values[i(12)],null,'missing values are not zero');
 assert(chart.tip(i(3)).includes('Shoulder 7/10')&&chart.tip(i(3)).includes('Elbow 0/10'),'day details include reported values');
 assert(view.includes('Check-in history')&&view.includes('data-pain-toggle="s"')&&view.includes('Manage Shoulder')&&view.includes('+ Add body part'),'management, history and series toggles remain available');
 assert(A.CS['pain-s']&&A.CS['pain-e']&&!A.CS['pain-old'],'individual active body-part cards and charts remain available');
 assert(view.indexOf('Pain trends')<view.indexOf('Manage Shoulder'),'the combined trend chart precedes the individual cards');
 const el={dataset:{chart:'pain-trends'},style:{},clientWidth:280,scrollWidth:560,scrollLeft:0,innerHTML:'',previousElementSibling:{style:{},innerHTML:''},firstChild:{}};
 els.push(el);A.bindChartScrolls();els.pop();const series=el.innerHTML.match(/<g data-pain-series="s"[^>]*>([\s\S]*?)<\/g>/)[1];
 assert.strictEqual((series.match(/<line /g)||[]).length,2,'long gaps are not connected');
 assert.strictEqual((series.match(/stroke-dasharray="3 4"/g)||[]).length,1,'nearby nonconsecutive reports use a dashed line');
 assert.strictEqual((series.match(/<circle /g)||[]).length,4,'each reported day has one dot');
 const group={dataset:{painSeries:'s'},style:{}},button={dataset:{painToggle:'s'},classList:{toggle(){}},setAttribute(k,v){this[k]=v}},originalQuery=doc.querySelector;
 doc.querySelector=()=>({querySelectorAll:()=>[group]});ctx.togglePainSeries(button);assert.strictEqual(group.style.display,'none');assert.strictEqual(button['aria-pressed'],'false');assert(!chart.tip(i(3)).includes('Shoulder'),'hidden series is excluded from day details');
 ctx.togglePainSeries(button);assert.strictEqual(group.style.display,'');assert.strictEqual(button['aria-pressed'],'true');doc.querySelector=originalQuery;A.db.settings.parts=previousParts;A.syncParts();
}
{
 A.db={rackets:[{id:'r',name:'Pure',sport:'tennis'},{id:'r2',name:'Aero',sport:'tennis'}],
  stringJobs:[{id:'sj',racketId:'r',startDate:'2026-11-01',name:'Thicker gauge'}],overgripJobs:[{id:'og',racketId:'r2',startDate:'2026-11-02',model:'Tacky'}],
  entries:[{id:'e1',sessionId:'S1',racketId:'r',date:'2026-11-03',time:'10:00',hours:1},{id:'e2',sessionId:'S1',racketId:'r2',date:'2026-11-03',time:'10:00',hours:1}],
  workouts:[],sessionMetrics:[],thoughts:[{id:'t1',date:'2026-11-04',time:'11:30',text:'Try the thicker gauge next time.',createdAt:'2026-11-04T10:30:00Z',links:[{type:'session',id:'S1'},{type:'racket',id:'r'},{type:'stringJob',id:'sj'},{type:'overgripJob',id:'og'}]}],settings:{}};
 A.norm();
 assert.strictEqual(A.thoughtItems('session').length,1,'multi-racket session appears as one link target');
 assert(A.thoughtItems('session')[0].label.includes('Pure, Aero'),'session target names every racket');
 assert.strictEqual(A.thoughtItems('racket').length,2);
 assert(A.thoughtLinkLabel({type:'stringJob',id:'sj'}).includes('Thicker gauge'));
 assert(A.thoughtLinkLabel({type:'overgripJob',id:'og'}).includes('Tacky'));
 const thoughts=A.thoughtView();
 assert(thoughts.includes('Try the thicker gauge next time.')&&thoughts.includes('Pure · Tennis'),'thought text and linked context are shown');
 assert.strictEqual((thoughts.match(/data-thought-edit/g)||[]).length,1);
 assert.strictEqual((A.thoughtLinksHtml(A.db.thoughts[0].links).match(/class="chip"/g)||[]).length,4,'a thought can display multiple links of different types');
 A.db={rackets:[],stringJobs:[],overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],settings:{}};
 A.norm();
 assert.deepStrictEqual(Array.from(A.db.thoughts),[],'older backups load with an empty thoughts collection');
 assert(A.mainList().includes('Thoughts'),'the global journal remains reachable without a racket');
}
{
 A.db={rackets:[{id:'r',name:'Pure',sport:'tennis'},{id:'r2',name:'Aero',sport:'tennis'},{id:'p',name:'Padel frame',sport:'padel'}],
  entries:[{id:'t1',sessionId:'T1',racketId:'r',date:'2026-11-20',time:'10:00',hours:1/3,intensity:2,note:'Long rally',fit:{spin:5},feelNote:'Easy spin'},
   {id:'t2',sessionId:'T1',racketId:'r2',date:'2026-11-20',time:'10:00',hours:.5,lookFlags:['breakage'],lookNote:'Main snapped'},
   {id:'p1',sessionId:'P1',racketId:'p',date:'2026-11-21',hours:1}],sessionMetrics:[{sessionId:'T1',sessionTypes:['Match'],opponentLevels:['above'],blocks:[{racketId:'r',minutes:20},{racketId:'r2',minutes:30}],brainFog:1,onsetMinutes:35,pain:{elbow:3},overheads:2,pref:{spin:'r2'}}],
  fatigue:[{id:'f1',sessionId:'T1',level:2}],stringJobs:[],overgripJobs:[],workouts:[],settings:{parts:[{key:'elbow',name:'Elbow'}]}};
 const tennis=A.sessionGroups('tennis'),padel=A.sessionGroups('padel'),html=A.sessionHistory('tennis'),text=A.sessionCopyText('T1');
 assert.strictEqual(tennis.length,1,'multi-racket tennis session is grouped into one history item');
 assert.strictEqual(tennis[0].entries.length,2,'group keeps all racket entries');
 assert.strictEqual(padel.length,1,'padel history excludes tennis entries');
 assert.strictEqual((html.match(/data-copy-session=/g)||[]).length,1,'one copy button is rendered per session');
 assert(html.includes('Pure, Aero')&&html.includes('Edit'),'history summary names all rackets and provides session editing');
 assert(html.includes('data-edit-session="t1"'),'normal session editing still targets its entry');
 assert(text.includes('Pure, Aero')&&text.includes('Racket rotation: Pure 20 min → Aero 30 min'),'copy includes every racket and the ordered rotation');
 assert(text.includes('Feel: Free spin Max')&&text.includes('Feel note: Easy spin')&&text.includes('String-bed condition: Breakage'),'copy includes per-racket Feel and Look details');
 assert(!text.includes('Pop 👎'),'unset racket ratings are not copied as dislikes');
 assert(text.includes('Session note: Long rally')&&text.includes('Body at start: A bit tired')&&text.includes('Peak pain: Elbow 3/10'),'copy includes shared notes and body metrics');
 assert(html.includes('Brain fog:</b> Some')&&html.includes('Brain fog onset:</b> 35 min')&&html.includes('Overheads:</b>'),'individual report details remain in session history');
 assert(!A.sessionHistory('padel').includes('Long rally'),'padel history does not show tennis content');
}
{
 A.db={rackets:[{id:'r',name:'Pure',sport:'tennis'},{id:'r2',name:'Aero',sport:'tennis'},{id:'r3',name:'Blade',sport:'tennis'}],
  stringJobs:[{id:'old',racketId:'r2',startDate:'2026-11-01',endDate:'2026-11-24',mains:{model:'a',tensionKg:24},crosses:{model:'a',tensionKg:24},knots:2},{id:'new',racketId:'r2',startDate:'2026-11-24',time:'10:00',mains:{model:'b',tensionKg:25},crosses:{model:'b',tensionKg:25},knots:2}],
  overgripJobs:[],entries:[{id:'e',sessionId:'S',racketId:'r',date:'2026-11-24',time:'09:00',hours:1,intensity:2}],
  sessionMetrics:[{sessionId:'S',date:'2026-11-24',lentUse:[{racketId:'r2',minutes:30},{racketId:'r3',minutes:15}]}],workouts:[],fatigue:[],settings:{parts:[]}};
 const lent=A.lentUseEntries()[0];
 assert.strictEqual(lent.stringJobId,'old','lent use follows the linked session time when attributing setup wear');
 assert.strictEqual(A.equipmentHours(e=>e.racketId==='r'),1,'equipment hours retain personal play on the played racket');
 assert.strictEqual(A.equipmentHours(e=>e.racketId==='r2'),.5,'equipment hours include a racket lent but not played by its owner');
 assert.strictEqual(A.personalHours(e=>e.racketId==='r2'),0,'lent-only racket has no personal hours');
 assert.strictEqual(A.activityRecords()[0].minutes,60,'lent time does not increase personal activity duration');
 assert.strictEqual(A.dailyActivity().get('2026-11-24').load,1,'lent time does not increase personal load');
 const usage=vm.runInContext("racketUseByDay().get('2026-11-24').get('r')",ctx);
 assert.strictEqual(usage.played,1);const lentUsage=vm.runInContext("racketUseByDay().get('2026-11-24').get('r2')",ctx);assert.strictEqual(lentUsage.played,0);assert.strictEqual(lentUsage.lent,.5,'racket chart data retains lent-only equipment use');
 assert(A.sessionHistory('tennis').includes('Lent use')&&A.sessionHistory('tennis').includes('Aero 30 min'),'session history shows lent racket and duration');
 assert(A.sessionCopyText('S').includes('Lent use: Aero 30 min, Blade 15 min'),'copied session includes all lent use without changing the personal total');
 A.buildIx();A.tab='O';const overview=A.detail('r2');assert(overview.includes('0.5 h</strong>')&&overview.includes('lifetime equipment use'),'lent-only racket overview shows equipment total');assert(overview.includes('0.0 h my play · 0 my-play sessions'),'lent-only racket overview keeps personal session totals explicit');
 assert(!overview.includes('Solid: my play')&&!A.wkBlock(A.db.rackets[1]).includes('lighter: lent use'),'racket charts omit the legend line');
 assert(A.CS['racket-r2'].tip(A.CS['racket-r2'].dates.indexOf('2026-11-24')).includes('30 min lent'),'chart day details still identify lent use');
 A.tab='S';assert(A.detail('r2').includes('Lent to opponent · 30 min'),'racket history shows lent use as its own event');
 A.buildIx();A.tab='O';A.detail('r2');assert.strictEqual(A.CS['racket-r2'].segs.find(x=>x.length)[0].o,.45,'lent chart remains a lighter stacked equipment segment');
 assert.strictEqual(A.lentMinutesFit([{racketId:'r2',minutes:30},{racketId:'r3',minutes:20}],60),true,'lent totals may fill or use part of the linked session');
 assert.strictEqual(A.lentMinutesFit([{racketId:'r2',minutes:40},{racketId:'r3',minutes:30}],60),false,'lent totals cannot exceed the linked session');
 assert.strictEqual(A.lentMinutesFit([{racketId:'r2',minutes:180}],0),true,'lent-only records allow up to three hours');
 assert.strictEqual(A.lentMinutesFit([{racketId:'r2',minutes:185}],0),false,'lent-only records cap aggregate time at three hours');
 A.deleteRacketData('r2');assert(!A.db.rackets.some(r=>r.id==='r2'),'permanent deletion removes the racket');assert.deepStrictEqual(Array.from(A.db.sessionMetrics[0].lentUse,x=>x.racketId),['r3'],'permanent deletion removes only that racket lending reference');
 A.db.sessionMetrics[0].lentUse=[{racketId:'r3',minutes:15}];A.deleteRacketData('r3');assert.strictEqual(A.db.sessionMetrics.length,0,'deleting the final lent-only racket removes the now-empty metric');
}
{
 A.db={rackets:[{id:'r',name:'Aero',sport:'tennis'}],stringJobs:[],overgripJobs:[],entries:[],sessionMetrics:[{sessionId:'L',date:'2026-11-24',time:'10:00',lentUse:[{racketId:'r',minutes:45}],createdAt:'2026-11-24T10:00:00Z'}],workouts:[],fatigue:[],settings:{parts:[]}};
 A.norm();assert.strictEqual(A.db.sessionMetrics.length,1,'lent-only equipment records survive normalization');
 const groups=A.sessionGroups('tennis');assert.strictEqual(groups.length,1);assert.strictEqual(groups[0].entries.length,0,'lent-only record is not a personal play session');
 assert(A.sessionHistory('tennis').includes('Lent · Aero · 45 min'),'lent-only record is visible and editable in history');
 assert(A.sessionHistory('tennis').includes('0 sessions · 1 lent record'),'lent-only history count is not presented as a personal session');
 assert(A.sessionCopyText('L').includes('Tennis lent equipment use')&&A.sessionCopyText('L').includes('Lent use: Aero 45 min'),'lent-only copy preserves its equipment context');
 assert.strictEqual(A.activityRecords().length,0,'lent-only record does not appear in personal activity');
 A.buildIx();A.tab='O';A.detail('r');assert(A.CS['racket-r'].segs.some(x=>x.length),'lent-only use appears in its racket chart');
}
{
 const realForm=ctx.form;
 let fields,save;
 ctx.form=(title,fs,ok)=>{fields=fs;save=ok};
 A.db={rackets:[{id:'r',name:'Pure',sport:'tennis',model:'Pure'}],stringJobs:[{id:'old',racketId:'r',startDate:'2026-10-01',mains:{model:'a',tensionKg:24},crosses:{model:'a',tensionKg:24},knots:2,stringer:' Alex '},{id:'old2',racketId:'r',stringer:'Jamie'},{id:'old3',racketId:'r',stringer:'Alex'},{id:'old4',racketId:'r',stringer:'  '}],overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],settings:{}};
 assert.deepStrictEqual(Array.from(A.stringers()),['Alex','Jamie'],'stringer suggestions use trimmed, unique saved names');
 A.jobF('s','new','r');
 const stringer=fields.find(f=>f.k==='stringer');
 assert(stringer,'new strings form includes a Stringer field');
 assert.strictEqual(stringer.l,'Stringer');
 assert.strictEqual(stringer.suggest,'stringer','stringer suggestions use the in-app picker instead of native datalist');
 assert.strictEqual(save({mm:'b',mt:25,cm:'b',ct:25,same:true,kn:2,nm:'',stringer:'  Jamie  ',sd:'2026-11-24',tm:'',nt:'',target:0,ageWeeks:6}),undefined);
 assert.strictEqual(A.db.stringJobs[4].stringer,'Jamie','stringer is trimmed and saved');
 assert(A.sTxt(A.db.stringJobs[4]).includes('Stringer: Jamie'),'stringer is shown in setup history');
 ctx.form=realForm;
}
{
 const realForm=ctx.form,realAlert=ctx.alert;let fields,save,warning;
 ctx.form=(title,fs,ok)=>{fields=fs;save=ok};ctx.alert=message=>warning=message;
 A.db={rackets:[{id:'r',name:'Pure',sport:'tennis',model:'Pure'}],stringJobs:[],overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],settings:{}};
 const values={mm:'Wilson Revolve',mt:24,cm:'',ct:null,same:true,kn:2,nm:'',sd:'2026-12-01',tm:'',nt:'',target:12,undegraded:6,ageWeeks:6};
 A.jobF('s','new','r');assert(fields.some(f=>f.k==='undegraded'&&f.v==null),'new string setups offer an optional undegraded estimate');
 assert.strictEqual(save(values),undefined);const job=A.db.stringJobs[0];assert.strictEqual(job.expectedUndegradedHours,6,'the estimate is saved on the string job');
 A.db.entries.push({stringJobId:job.id,hours:3});
 let meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx);
 assert(meter.includes('width:25%')&&meter.includes('left:50%')&&meter.includes('Estimated degradation begins after 6.0 h')&&!meter.includes('class=degraded-fill'),'marker uses the playable target without striping early usage');
 A.buildIx();assert(!vm.runInContext("card(db.rackets[0])",ctx).includes('Expected undegraded:'),'racket card omits the extra text');assert(A.racketOverview(A.db.rackets[0],A.db.entries).includes('Expected undegraded: 6.0 h'),'racket detail shows the estimate');
 A.db.entries[0].hours=6;meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx);assert(!meter.includes('class=degraded-fill'),'the fill is solid at the degradation threshold');
 A.db.entries[0].hours=9;meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx);assert(meter.includes('width:50%')&&meter.includes('class=degraded-fill style="width:25%'),'only the recorded use after the threshold is striped');
 A.db.entries[0].hours=15;meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx);assert(meter.includes('class=degraded-fill style="width:50%'),'striping stops at the playable target');A.db.entries[0].hours=3;
 assert.strictEqual(JSON.parse(JSON.stringify(A.db)).stringJobs[0].expectedUndegradedHours,6,'backups retain the estimate');
 A.jobF('s','new','r');assert.strictEqual(fields.find(f=>f.k==='undegraded').v,6,'new setups inherit the current estimate');
 A.jobF('s','fix','r',job);assert.strictEqual(fields.find(f=>f.k==='undegraded').v,6,'editing loads the estimate');
 assert.strictEqual(save({...values,undegraded:-1}),false);assert(warning.includes('zero or greater'));assert.strictEqual(job.expectedUndegradedHours,6,'invalid values do not change the job');
 assert.strictEqual(save({...values,undegraded:0}),undefined);meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx);assert(meter.includes('left:0%')&&meter.includes('Estimated degradation begins after 0.0 h')&&meter.includes('class=degraded-fill'),'zero places the marker at the beginning and stripes all recorded use');
 assert.strictEqual(save({...values,undegraded:15}),undefined);meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0],true)",ctx);assert(meter.includes('beyond expected playable hours')&&!meter.includes('aria-hidden=true')&&!meter.includes('class=degraded-fill'),'out-of-range estimates are explained rather than misplaced');
 delete job.targetHours;assert.strictEqual(save({...values,target:null,undegraded:6}),undefined);meter=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0],true)",ctx);assert(meter.includes('set playable hours to show marker')&&!meter.includes('aria-hidden=true'),'an estimate without a playable target remains visible without a misleading marker');
 assert.strictEqual(save({...values,undegraded:null}),undefined);assert(!('expectedUndegradedHours' in job),'clearing the field removes the estimate');assert(!vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx).includes('Expected undegraded:'),'existing jobs without an estimate have no new marker or label');
 A.jobF('g','new','r');assert(!fields.some(f=>f.k==='undegraded'),'overgrips do not receive a string-only field');
 ctx.form=realForm;ctx.alert=realAlert;
}
{
 const realForm=ctx.form,realAlert=ctx.alert;let fields,save,warning;
 ctx.form=(title,fs,ok)=>{fields=fs;save=ok};ctx.alert=message=>warning=message;
 A.db={rackets:[{id:'r',name:'Pure',sport:'tennis',model:'Pure'}],stringJobs:[],overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],settings:{}};
 const date=n=>vm.runInContext(`dateOffset(${n})`,ctx),values={mm:'Revolve',mt:24,same:true,kn:2,sd:date(21),target:12,undegraded:6,ageWeeks:4,undegradedWeeks:2};
 A.jobF('s','new','r');assert(fields.some(f=>f.k==='undegradedWeeks'&&f.v==null),'new string setups offer an optional undegraded age');
 assert.strictEqual(save(values),undefined);const job=A.db.stringJobs[0];assert.strictEqual(job.expectedUndegradedAgeDays,14,'undegraded weeks are stored as days');
 let age=A.strAgeMeter(job);
 assert(age.includes('left:50%')&&age.includes('width:50%')&&age.includes('class=degraded-fill style="width:25%')&&age.includes('Estimated degradation begins after 2.0 weeks'),'calendar gauge marks and stripes the age beyond the estimate');
 assert(!age.includes('Expected undegraded:'),'calendar estimate does not add text to the racket card');
 A.buildIx();assert(A.racketOverview(A.db.rackets[0],[]).includes('Expected undegraded: 2.0 weeks'),'racket details show the calendar estimate');
 assert(!A.strAgeMeter({...job,startDate:date(7)}).includes('class=degraded-fill')&&!A.strAgeMeter({...job,startDate:date(14)}).includes('class=degraded-fill'),'age before or at the marker remains solid');
 assert(A.strAgeMeter({...job,startDate:date(35)}).includes('class=degraded-fill style="width:50%'),'calendar striping stops at the playable target');
 assert.strictEqual(JSON.parse(JSON.stringify(A.db)).stringJobs[0].expectedUndegradedAgeDays,14,'backups retain the calendar estimate');
 A.jobF('s','new','r');assert.strictEqual(fields.find(f=>f.k==='undegradedWeeks').v,2,'new setups inherit the current calendar estimate');
 A.jobF('s','fix','r',job);assert.strictEqual(fields.find(f=>f.k==='undegradedWeeks').v,2,'editing restores the calendar estimate');
 assert.strictEqual(save({...values,undegradedWeeks:-1}),false);assert(warning.includes('undegraded age'));assert.strictEqual(job.expectedUndegradedAgeDays,14,'invalid age leaves the saved job unchanged');
 assert.strictEqual(save({...values,undegradedWeeks:0}),undefined);assert(A.strAgeMeter(job).includes('left:0%')&&A.strAgeMeter(job).includes('class=degraded-fill'),'zero age places the marker at the beginning');
 assert.strictEqual(save({...values,undegradedWeeks:5}),undefined);age=A.strAgeMeter(job,true);assert(age.includes('beyond expected playable age')&&!age.includes('aria-hidden=true')&&!age.includes('class=degraded-fill'),'out-of-range age is explained without a misplaced marker');
 assert.strictEqual(save({...values,undegradedWeeks:null}),undefined);assert(!('expectedUndegradedAgeDays' in job)&&job.expectedUndegradedHours===6,'clearing the age leaves the hours estimate intact');
 assert(!A.strAgeMeter(job).includes('aria-hidden=true'),'a job without an age estimate has no calendar marker');
 A.jobF('s','past','r');assert.strictEqual(fields.find(f=>f.k==='undegradedWeeks').v,null,'past jobs do not inherit the current age estimate');
 A.jobF('g','new','r');assert(!fields.some(f=>f.k==='undegradedWeeks'),'overgrips do not receive the string age field');
 ctx.form=realForm;ctx.alert=realAlert;
}
{
 A.db={rackets:[{id:'r',sport:'tennis'}],stringJobs:[{id:'s',racketId:'r',targetHours:12}],overgripJobs:[{id:'g',racketId:'r',targetHours:16}],entries:[{stringJobId:'s',hours:4.6},{overgripJobId:'g',hours:12.7}],sessionMetrics:[]};
 let string=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx),grip=vm.runInContext("gripMeter(db.rackets[0],db.overgripJobs[0])",ctx);
 assert(string.includes('Equipment-use hours · 7.4 h remaining'),'string gauge shows playable hours remaining');
 assert(grip.includes('Equipment-use hours · 3.3 h remaining'),'overgrip gauge shows playable hours remaining');
 A.db.stringJobs[0].expectedUndegradedHours=8;
 assert(vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx).includes('3.4/7.4 h remaining'),'string gauge shows remaining hours to degradation and playable thresholds');
 A.db.entries[0].hours=9;
 assert(vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx).includes('3.0 h remaining'),'string gauge shows playable hours remaining after the degradation threshold');
 A.db.entries[0].hours=4.6;
 delete A.db.stringJobs[0].expectedUndegradedHours;
 A.db.entries[0].hours=12;A.db.entries[1].hours=16;
 assert(vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx).includes('0.0 h remaining'),'string hours show zero remaining at the target');
 assert(vm.runInContext("gripMeter(db.rackets[0],db.overgripJobs[0])",ctx).includes('0.0 h remaining'),'overgrip hours show zero remaining at the target');
 A.db.entries[0].hours=13;A.db.entries[1].hours=20;
 assert(vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx).includes('1.0 h exceeded'),'string hours show the amount beyond the target');
 assert(vm.runInContext("gripMeter(db.rackets[0],db.overgripJobs[0])",ctx).includes('4.0 h exceeded'),'overgrip hours show the amount beyond the target');
 delete A.db.stringJobs[0].targetHours;
 string=vm.runInContext("strMeter(db.rackets[0],db.stringJobs[0])",ctx);assert(string.includes('Expectation not set')&&!string.includes('remaining'),'no string-hours remainder is invented without a target');
 const age=vm.runInContext("strAgeMeter({startDate:dateOffset(34),expectedAgeDays:42})",ctx),expired=vm.runInContext("strAgeMeter({startDate:dateOffset(50),expectedAgeDays:42})",ctx);
 assert(age.includes('Calendar age · 1.1 wks remaining'),'calendar remainder uses compact units and actual elapsed days');
 assert(vm.runInContext("strAgeMeter({startDate:dateOffset(34),expectedAgeDays:42,expectedUndegradedAgeDays:28})",ctx).includes('1.1 wks remaining'),'calendar gauge shows playable age remaining after the degradation threshold');
 assert(expired.includes('1.1 wks exceeded'),'calendar age shows the amount beyond the target');
 assert(vm.runInContext("strAgeMeter({startDate:dateOffset(34),expectedAgeDays:28})",ctx).includes('0.9 wks exceeded'),'calendar excess uses the unrounded number of days');
 assert(vm.runInContext("strAgeMeter({startDate:dateOffset(42),expectedAgeDays:42})",ctx).includes('0.0 wks remaining'),'calendar age shows zero remaining at the target');
 assert(vm.runInContext("strAgeMeter({startDate:dateOffset(34),expectedAgeDays:42},true)",ctx).includes('4.9 weeks elapsed · 1.1 weeks remaining'),'racket details retain full units');
 A.db.entries.forEach(e=>{e.racketId='r';e.date=date(2)});A.db.rackets[0].acquired=date(56);
 const since=A.racketSince(A.db.rackets[0]);
 assert(since.includes('Since '+vm.runInContext("sd(dateOffset(56))",ctx))&&since.includes('8 wks · 17.3 h use'),'racket summary separates the acquisition date and rounds shorter ages to weeks');
 assert(vm.runInContext("ln('Force + Air',4.6,{startDate:dateOffset(56)})",ctx).includes('8 wks')&&!vm.runInContext("ln('Force + Air',4.6,{startDate:dateOffset(56)})",ctx).includes('56d'),'setup summaries show short equipment ages in rounded weeks');
 assert.strictEqual(A.lastPlayed(A.db.rackets[0]),'last played 2d ago','last-played text is calculated independently of the selected chart range');
}
{
 A.db={rackets:[],stringJobs:[],overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],fatigue:[{level:2},{level:3}],settings:{}};
 A.norm();A.upgradeFatigueScale();
 assert.strictEqual(A.db.fatV,3,'legacy fatigue scale migration is versioned');
 assert.deepStrictEqual(Array.from(A.db.fatigue,f=>f.level),[4,4],'legacy levels that normalized to Exhausted stay Exhausted');
 assert.strictEqual(A.db.fatigue[1].stopped,true,'legacy exhausted stop marker is preserved');
 A.db={fatigue:[{level:2},{level:3,stopped:true}],fatV:2};A.upgradeFatigueScale();
 assert.deepStrictEqual(Array.from(A.db.fatigue,f=>f.level),[2,4],'version 2 A bit tired remains distinct from Exhausted');
 assert.strictEqual(A.db.fatV,3);
}
{
 A.db={entries:[{date:'2026-01-01',body:{stopped:true}},{date:'2026-01-02',body:{stopped:false}}],fatigue:[{date:'2026-01-01',stopped:true},{date:'2026-01-03',stopped:true}]};
 assert.strictEqual(JSON.stringify([...A.stoppedDates()].sort()),'["2026-01-01","2026-01-03"]','pain and fatigue stop markers share dates without duplicates');
}
{
 const realForm=ctx.form;let save;ctx.form=(title,fields,ok)=>{assert(Array.from(fields).some(f=>f.t==='chk'&&f.k==='stopped'&&f.l==='Stopped or skipped because of my body'),'pain check-in exposes the same checkbox as fatigue');save=ok};
 A.db={entries:[],fatigue:[]};A.bodyF();const values=Object.fromEntries(vm.runInContext('JJ.map(([k])=>[k,""])',ctx));Object.assign(values,{date:'2026-01-04',time:'',stopped:true,note:''});assert.strictEqual(save(values),undefined,'pain stop can be saved without a fatigue level or pain score');assert.strictEqual(A.db.entries[0].body.stopped,true,'stop-only pain check-in persists its marker');ctx.form=realForm;
}
const jobs=()=>[{id:'old',racketId:'r',startDate:'2026-10-01',endDate:'2026-11-01',auto:1},{id:'new',racketId:'r',startDate:'2026-11-01',time:'10:00',endDate:null}];
A.db={rackets:[{id:'r'}],stringJobs:jobs(),overgripJobs:[],entries:[],workouts:[],sessionMetrics:[],settings:{}};
assert.strictEqual(A.strTarget(A.db.stringJobs[1]),null,'string hours expectation stays unset without completed history');
A.db.stringJobs=[{id:'s1',racketId:'r',endDate:'2026-10-10'},{id:'s2',racketId:'r',endDate:'2026-10-20'},{id:'s3',racketId:'r',endDate:'2026-10-30'},{id:'current',racketId:'r',endDate:null}];
A.db.entries=[{stringJobId:'s1',hours:6},{stringJobId:'s2',hours:12}];
assert.strictEqual(A.strTarget(A.db.stringJobs[3]),null,'two completed jobs are not enough to suggest an expectation');
A.db.entries.push({stringJobId:'s3',hours:30});
assert.strictEqual(A.strTarget(A.db.stringJobs[3]),12,'three completed jobs suggest their median playable hours');
assert.strictEqual(A.strTarget({...A.db.stringJobs[3],targetHours:8}),8,'a saved expectation takes precedence over history');
assert.strictEqual(A.timeLabel(45),'45min');assert.strictEqual(A.timeLabel(60),'1h');assert.strictEqual(A.timeLabel(80),'1h 20min','slider durations use friendly hours/minutes');
assert(A.rangeControls('test',[7,14,28,9999]).includes('>All</button>'),'all-time range chip is available');
A.db.stringJobs=jobs();A.db.entries=[];
const p=(d,t,pin)=>A.pick('stringJobs','r',d,t,pin)?.id;
assert.strictEqual(p('2026-11-01'),'new','same day, no time -> new strings');
assert.strictEqual(p('2026-11-01','09:00'),'old','played before 10:00 change -> old');
assert.strictEqual(p('2026-11-01','11:00'),'new','played after change -> new');
assert.strictEqual(p('2026-11-01',undefined,'before'),'old','pinned before -> old');
assert.strictEqual(p('2026-10-15'),'old','earlier day -> old');
// deleting the newest job must leave the previous one current again
A.db.stringJobs=[jobs()[0]];A.norm();assert.strictEqual(A.db.stringJobs[0].endDate,null,'stale endDate cleared');
// local date format
assert.match(A.today(),/^\d{4}-\d{2}-\d{2}$/);
assert.strictEqual(A.FIT.find(x=>x.key==='confidence').question,'Does it feel stable enough to swing freely?','confidence prompt is concise and stability-linked');
assert.strictEqual(JSON.stringify(A.blockHours([{racketId:'r',minutes:20},{racketId:'r2',minutes:30},{racketId:'r',minutes:15}])),JSON.stringify({r:20/60+15/60,r2:0.5}),'ordered repeated racket blocks aggregate by racket');
assert.strictEqual(JSON.stringify(A.blockHours([{racketId:'r',minutes:0},{racketId:'r2',minutes:-1}])),JSON.stringify({}),'empty or invalid blocks do not add hours');
assert.strictEqual(A.blockLimit([{minutes:30},{minutes:10},{minutes:0}],2,60),20,'remaining time limits new blocks');
assert.strictEqual(A.blockLimit([{minutes:30},{minutes:10}],0,60),50,'an existing block can be adjusted without stealing other allocations');
assert.strictEqual(A.blockLimit([{minutes:50},{minutes:30}],0,60),50,'an old overallocated block is not silently truncated');
{
 const realForm=ctx.form,previousParts=vm.runInContext('JJ.map(([key,name,color])=>({key,name,color}))',ctx);let save,remove,fields,label;
 ctx.form=(title,fs,ok,del,delLabel)=>{fields=fs;save=ok;remove=del;label=delLabel};
 A.db={settings:{parts:[{key:'active',name:'Elbow'},{key:'old',name:'Knee',hidden:true}]},entries:[],workouts:[{id:'w',pain:{active:3,old:6},durationMinutes:60}],fatigue:[]};
 A.syncParts();
 assert.strictEqual(JSON.stringify(A.updatePain({active:3,old:6},{active:''})),JSON.stringify({old:6}),'hidden ratings survive while a visible rating can be cleared');
 const check={body:{active:3,old:6,stopped:true}};A.bodyF(check);save({active:'2',date:'2026-01-01',time:'',stopped:false,note:''});assert.strictEqual(JSON.stringify(check.body),JSON.stringify({active:2,old:6}),'editing a check-in preserves archived ratings and clears the stop');
 A.workoutF('w');save({active:'',date:'2026-01-01',time:'',d:1,iv:'2',note:''});assert.strictEqual(JSON.stringify(A.db.workouts[0].pain),JSON.stringify({old:6}),'editing a workout retains archived ratings');
 A.partF('active');assert.strictEqual(label,'Archive');remove();assert.strictEqual(A.db.settings.parts[0].hidden,true);
 A.partF();assert.strictEqual(fields[0].suggest,'part');save({n:'Knee',n_suggestKey:'old'});assert.strictEqual(A.db.settings.parts[1].hidden,false);assert.strictEqual(A.db.settings.parts[1].key,'old','restoring keeps the historical identity');
 A.db.settings.parts=previousParts;A.syncParts();ctx.form=realForm;
}
assert(A.fitDisplay({verdict:5}).includes('Earlier like scale: Loved'),'legacy verdict remains on the original scale');
assert(A.fitDisplay({verdict:5,verdictVersion:1}).includes('Match choice: Golden'),'new verdict uses match-choice scale');
A.db={rackets:[{id:'r',name:'Pure'},{id:'r2',name:'Aero'}],entries:[{sessionId:'new',racketId:'r',lookFlags:['breakage']},{sessionId:'new',racketId:'r2'}],sessionMetrics:[{sessionId:'new',sessionTypes:['Match','Drills'],opponentLevel:'mixed',blocks:[{racketId:'r',minutes:20},{racketId:'r2',minutes:30},{racketId:'r',minutes:15}],pref:{confidence:'r'},cmp:{spin:'r2'}}]};
const sessionText=A.cmpTxt(A.db.entries[0]);assert(sessionText.includes('Kind: Match, Drills')&&sessionText.includes('Opponent: Mixed')&&sessionText.includes('Pure 20 min → Aero 30 min → Pure 15 min'),'session context keeps racket order and durations');assert(sessionText.includes('Preferred for: Confidence: Pure')&&sessionText.includes('Earlier higher / more: Free spin: Aero'),'new preference and legacy comparison remain distinct');assert(sessionText.includes('String-bed: Breakage'),'look condition is shown in session history');
A.db.sessionMetrics.push({sessionId:'multi',opponentLevels:['below','above']});const multiEntry={...A.db.entries[0],sessionId:'multi'};A.db.entries.push(multiEntry);
assert(A.cmpTxt(multiEntry).includes('Opponent: Lower, Higher'),'new sessions display multiple opponent levels');
assert.strictEqual(JSON.stringify(A.LOOK_FLAGS.map(x=>x[0])),JSON.stringify(['fraying','snapback','breakage']),'only observable string-bed conditions are selectable');
// smoke: render every builder with seeded data, draw all charts, look for NaN/undefined
const T=(d,n)=>{const x=new Date(Date.UTC(2026,10,9));x.setUTCDate(x.getUTCDate()-d);return x.toISOString().slice(0,10)};
A.db={schemaVersion:1,app:'racket-tracker',rackets:[{id:'r',name:'Pure',sport:'tennis',model:'x'},{id:'r2',name:'Aero',sport:'tennis'},{id:'p',name:'Pad',sport:'padel'}],
 stringJobs:[{id:'s1',racketId:'r',startDate:T(40),mains:{model:'a',tensionKg:24},crosses:{model:'a',tensionKg:24},knots:2},{id:'s2',racketId:'r',startDate:T(5),time:'10:00',mains:{model:'b',tensionKg:25},crosses:{model:'b',tensionKg:25},knots:2}],
 overgripJobs:[{id:'g1',racketId:'r',startDate:T(20),model:'tacky'}],
 entries:[...[30,12,5,5,2].map((d,i)=>({id:'e'+i,racketId:'r',sessionId:'S'+i,date:T(d),time:i==2?'09:00':null,hours:1+i*.5,intensity:2,createdAt:T(d)+'T10:00:00Z',fit:{power:3},verdict:4})),
  {id:'x1',racketId:'r',sessionId:'X',date:T(3),hours:1,createdAt:'2026-11-06T10:00:00Z'},{id:'x2',racketId:'r2',sessionId:'X',date:T(3),hours:1,createdAt:'2026-11-06T10:00:00Z'},
  {id:'pd',racketId:'p',sessionId:'PD',date:T(2),hours:1.5,createdAt:T(2)+'T10:00:00Z'},
  {id:'c1a',racketId:'r',checkId:'C1',shared:true,about:'body',hours:null,date:T(4),body:{elbow:3,when:'after'},sessionRef:'S3',createdAt:'x'},{id:'c1b',racketId:'r2',checkId:'C1',shared:true,about:'body',hours:null,date:T(4),body:{elbow:3,when:'after'},sessionRef:'S3',createdAt:'x'},{id:'b1',racketId:null,about:'body',hours:null,date:T(2),body:{elbow:4,shoulderL:2,when:'after'},createdAt:T(2)+'T12:00:00Z'}],
 workouts:[{id:'w1',date:T(1),durationMinutes:50,intensity:2,pain:{elbow:3}}],fatigue:[{id:'f1',date:T(8),level:3,createdAt:'x'},{id:'f2',date:T(5),level:3,tipDate:T(6),tipTime:'20:00',createdAt:'x'},{id:'f3',date:T(3),level:1,createdAt:'x'}],sessionMetrics:[{sessionId:'S1',date:T(12),brainFog:1,onsetMinutes:35},{sessionId:'S3',date:T(5),brainFog:0}],settings:{},fatV:2};
A.norm();A.norm();A.upgradeFatigueScale();
const s5=A.db.entries.find(e=>e.id==='e2');assert.strictEqual(s5.stringJobId,'s1','09:00 session on 10:00 restring day -> old strings');
const s5b=A.db.entries.find(e=>e.id==='e3');assert.strictEqual(s5b.stringJobId,'s2','untimed same-day session -> new strings');
let out='';A.buildIx();vm.runInContext("chartPrefs['racket-home-r']={days:9999};chartPrefs['racket-r']={days:9999}",ctx);assert(A.wkBlock(A.db.rackets[0]).includes('data-range="racket-home-r"')&&!A.wkBlock(A.db.rackets[0]).includes('All time'),'racket home range is shown by the selected chip, not a duplicate label');assert(A.racketOverview(A.db.rackets[0],A.db.entries).includes('data-range="racket-r"')&&!A.racketOverview(A.db.rackets[0],A.db.entries).includes('Last 9999 days'),'racket detail range is shown by its selected chip');out+=A.mainList();A.tab='O';out+=A.detail('r');A.tab='S';out+=A.detail('r');A.tab='U';out+=A.detail('r');
for(const k of['P','L'])A.bt=k,out+=A.bodyView();
assert(!/NaN|undefined/.test(out),'builder HTML has NaN/undefined: '+(out.match(/.{40}(NaN|undefined).{40}/)||[''])[0]);
const bodies=A.db.entries.filter(e=>e.body&&e.checkId==='C1');assert.strictEqual(bodies.length,1,'duplicate per-racket check-ins merged');assert.strictEqual(bodies[0].racketId,null);assert.strictEqual(JSON.stringify(bodies[0].legacy.racketIds.slice().sort()),'["r","r2"]','legacy racket link kept as data');assert.strictEqual(bodies[0].body.when,undefined);
{const F=A.fatSeries(),a=A.CS['fatigue-level']?null:null;A.buildIx();const G=A.fatSeries(),dts=vm.runInContext('IX.dates',ctx),ix=n=>dts.indexOf(T(n));
 assert.strictEqual(G.lv[ix(8)]+G.kd[ix(8)],'4k');assert.strictEqual(G.lv[ix(6)]+G.kd[ix(6)],'4a','gap between two exhausted days stays exhausted (assumed)');
 assert.strictEqual(G.lv[ix(4)]+G.kd[ix(4)],'1a','gap before a 1 is recovering (assumed)');assert.strictEqual(G.kd[ix(2)],'u','after last entry = unknown');assert.strictEqual(G.lv[ix(2)],0);
 assert(G.st[ix(2)]<G.st[ix(3)]&&G.st[ix(1)]<G.st[ix(2)],'strain only decays on unknown days');
 {const RL=vm.runInContext('runLoad()',ctx);assert(RL[ix(6)]>0&&RL[ix(6)]<RL[ix(12)],'rest days decay the balance, not reset it');assert(RL[ix(5)]>0);const Z=vm.runInContext('zones()',ctx);assert.strictEqual(Z.red,3.5,'fallback zones until 3 episodes')}const E=A.episodes();assert.strictEqual(E.length,1);assert.strictEqual(E[0].d,4);assert.strictEqual(E[0].back,4);assert.strictEqual(E[0].tip.tipDate,T(6),'tipping point attached');}
{const un=A.slideH({k:'o',l:'Onset',min:30,max:150,step:5,bare:1,v:null}),old=A.slideH({k:'o',l:'Onset',min:30,max:150,step:5,bare:1,v:20}),pn=A.slideH({k:'e',l:'Elbow',min:0,max:10,u:'/10',v:null}),ch=A.chipsH({k:'iv',l:'Intensity',o:[['1','Low'],['2','Normal']],v:2});
 assert(/min=25 max=150/.test(un)&&/value=""/.test(un)&&!/Not recorded|<b data-sv>:/.test(un),'onset: unset stop below 30, bare label');assert(/min=15/.test(old)&&/value="20"/.test(old),'existing onset 20 preserved, range widened');
 assert(/min=-1 max=10/.test(pn)&&/Elbow<b data-sv>: –/.test(pn),'pain: unset at left');assert(!/Not recorded/.test(ch)&&/chip on" data-v="2"/.test(ch),'chips: no unset chip');
const sj=vm.runInContext("sessF.toString()",ctx);assert(!/rel/.test(sj.match(/Log session[\s\S]{0,400}/)[0].replace(/relative|rel=/g,'')),'rel field gone');assert(sj.includes("['2','A bit tired']")&&sj.includes("['3','Very tired']")&&sj.includes("['4','Exhausted']"),'session Body at start uses the four fatigue levels');assert(sj.includes('Select multiple for mixed levels')&&sj.includes('Your physical effort; opponent level is separate'),'session guidance is inline with its heading');assert(!sj.includes('data-block-up')&&!sj.includes('data-block-down'),'racket allocation rows no longer include reorder buttons');assert(sj.includes('useBlocks=sel.length>1')&&sj.includes('hidden=sel.length<2||!useBlocks'),'racket allocation activates only with multiple rackets');assert(sj.includes('class=session-context-chips')&&!html.includes('compact-choice'),'chips and session context headings use consistent styling');}
{
 const sj=ctx.sessF.toString();
 assert(sj.includes("section('lent'")&&sj.includes('Record each racket’s total time used by someone else'),'session form has a separate Lent accordion');
 assert(sj.includes('lentSel.map')&&sj.includes('lentUse.length?lentUse:null'),'lent selection and durations persist with session metrics');
}
for(const f of[()=>A.sessF('r'),()=>A.sessF('r',A.db.entries.find(e=>e.sessionId)),()=>A.bodyF(),()=>A.fatF(),()=>A.workoutF(),()=>A.bodyF(A.db.entries.find(e=>e.body)),()=>A.fatF(A.db.fatigue[0])])f();
A.buildIx();out='';A.tab='O';out+=A.mainList()+A.detail('r');for(const k of['P','L'])A.bt=k,out+=A.bodyView();assert(!/NaN|undefined/.test(out),'re-render has NaN/undefined: '+(out.match(/.{40}(NaN|undefined).{40}/)||[''])[0]);const ids=Object.keys(A.CS);assert(ids.includes('pain-trends')&&ids.includes('run-load'),'pain and load charts registered: '+ids.join(', '));
for(const id of ids){const el={dataset:{chart:id},style:{},clientWidth:330,scrollWidth:4000,scrollLeft:0,innerHTML:'',previousElementSibling:{style:{},innerHTML:''},firstChild:{}};els.push(el);}
A.bindChartScrolls();
for(const el of els){assert(/^<svg/.test(el.innerHTML),el.dataset.chart+' drew');assert(!/NaN|undefined|Infinity/.test(el.innerHTML),el.dataset.chart+' has NaN/undefined/Infinity in SVG');}
A.buildIx();const pv=vm.runInContext("padelView()+(tab='O',detail('p'))",ctx);assert(!/NaN|undefined/.test(pv),'padel html');assert(A.CS['padel']&&A.CS['padel-cumulative']&&A.CS['racket-p'],'padel charts');const w=A.CS['padel'];assert.strictEqual(w.dates.length>=28,true);
console.log('OK: logic asserts passed;',ids.length,'charts built and drawn without NaN:',ids.join(', '));
{
 const tennis=vm.runInContext("allSessionsCopyText('tennis')",ctx),padel=vm.runInContext("allSessionsCopyText('padel')",ctx);
 assert(tennis.includes('Pure')&&!tennis.includes('Pádel session'),'copy all is scoped to the current sport');
 assert(padel.includes('Pádel session')&&!padel.includes('Tennis session'),'padel copy all excludes tennis');
 assert.strictEqual((tennis.match(/Tennis session ·/g)||[]).length,A.sessionGroups('tennis').length,'copy all includes each grouped session exactly once');
 assert(A.sessionHistory('tennis').includes('Copy all')&&A.sessionHistory('padel').includes('Copy all'));
 assert(A.sessionHistory('tennis').includes('class=icon-button data-edit-session=')&&A.sessionHistory('tennis').includes('<rect x="8"'),'session actions are adjacent edit/copy icons');
 const age=A.strAgeMeter({startDate:A.today(),expectedAgeDays:42});
 assert(age.includes('0.0 wks elapsed')&&age.includes('6.0 wks expected'),'calendar age uses compact decimal weeks');
 const originalDate=A.db.entries[0].date;
 A.db.entries[0].date='2010-01-01';A.db.fatigue.push({id:'ancient',date:'2009-01-01',level:1});
 A.buildIx();const dates=vm.runInContext('IX.dates',ctx);
 assert.strictEqual(dates[0],'2009-01-01','all time includes fatigue before the first sport session');
 assert.strictEqual(dates.at(-1),A.today(),'long histories are not truncated after 4000 days');
 A.db.entries[0].date=originalDate;A.db.fatigue.pop();
 A.db.rackets.find(r=>r.id==='p').acquired=T(10);
 vm.runInContext("chartPrefs['racket-p']={days:9999}",ctx);
 A.buildIx();A.tab='O';A.detail('p');
 assert.strictEqual(A.CS['racket-p'].dates[0],T(10),'racket timeline starts at its own inception rather than global sport history');
 assert(!A.CS['racket-p'].dates.includes(T(30)),'racket timeline excludes unrelated earlier racket use');
 // Exercise every chart in All and a finite range, including the shared cumulative range.
 els.length=0;
 for(const [id,s] of Object.entries(A.CS)){
  vm.runInContext(`rangePref(${JSON.stringify(id)}).days=9999`,ctx);
  els.push({dataset:{chart:id},style:{},clientWidth:283,scrollWidth:6000,scrollLeft:10,innerHTML:'',previousElementSibling:{style:{},innerHTML:''}});
 }
 A.bindChartScrolls();
 for(const el of els){
  assert(el.innerHTML.startsWith('<svg width=283 '),el.dataset.chart+' All fits the available width');
  assert.strictEqual(el.style.overflowX,'hidden',el.dataset.chart+' All disables horizontal scrolling');
  assert.strictEqual(el.scrollLeft,0,el.dataset.chart+' All discards historical scroll offsets');
 }
 vm.runInContext("chartPrefs['racket-p']={days:7}",ctx);A.bindChartScrolls();
 const finite=els.find(e=>e.dataset.chart==='racket-p');
 assert.strictEqual(finite.style.overflowX,'auto','finite ranges retain historical scrolling');
 assert(+finite.innerHTML.match(/^<svg width=(\d+)/)[1]>finite.clientWidth,'finite range keeps its chosen daily scale');
 assert.strictEqual(vm.runInContext("racketDates({id:'brand-new',acquired:today()},'brand-new').length",ctx),28,'new racket finite charts retain full recent windows');
 vm.runInContext("chartPrefs['brand-new']={days:9999}",ctx);
 assert.strictEqual(vm.runInContext("racketDates({id:'brand-new',acquired:today()},'brand-new').length",ctx),1,'new racket All excludes days before its inception');
}
console.log('OK: all-time chart geometry, history copying, racket dates and week ages');
{
 const realRender=ctx.render,realQuery=doc.querySelector;
 let details=[{open:true},{open:false},{open:true}],position;
 const main={style:{},offsetHeight:2500,querySelectorAll:()=>details};
 ctx.scrollX=0;ctx.scrollY=1234;ctx.scrollTo=p=>position=p;
 doc.querySelector=q=>q==='#m'?main:stub;ctx.render=()=>{details=details.map(()=>({open:false}))};
 vm.runInContext("setRange('tennis',7)",ctx);
 assert.strictEqual(position.top,1234,'range changes restore the vertical page position');
 assert.deepStrictEqual(details.map(e=>e.open),[true,false,true],'range changes keep expanded session histories');
 assert.strictEqual(main.style.minHeight,'','temporary layout protection is removed after rendering');
 const savedPrefs=vm.runInContext('JSON.stringify(chartPrefs)',ctx),realSetItem=ctx.localStorage.setItem;let stored;
 ctx.localStorage.setItem=(key,value)=>{if(key==='rt_chart_prefs')stored=value};
 vm.runInContext("SC['tennis']=1;SC['tennis-cumulative']=2;SC['racket-home-r']=3;SC['padel']=4;setRange('racket-home-r',28)",ctx);
 for(const id of ['racket-home-r','racket-home-r2','usage','tennis','tennis-cumulative'])assert.strictEqual(vm.runInContext(`D(${JSON.stringify(id)})`,ctx),28,id+' follows the tennis selection');
 assert.strictEqual(vm.runInContext("SC['tennis']===undefined&&SC['tennis-cumulative']===undefined&&SC['racket-home-r']===undefined&&SC['padel']===4",ctx),true,'changing a range clears only that mode’s chart scroll positions');
 assert.strictEqual(JSON.parse(stored)['mode-tennis'].days,28,'the shared range is persisted');
 vm.runInContext("setRange('pain-elbow',7);setRange('usage-padel',14)",ctx);
 for(const id of ['pain-trends','pain-elbow','pain-shoulderL'])assert.strictEqual(vm.runInContext(`D(${JSON.stringify(id)})`,ctx),7,id+' follows the pain selection');
 for(const id of ['padel','padel-cumulative','racket-home-p','usage-padel'])assert.strictEqual(vm.runInContext(`D(${JSON.stringify(id)})`,ctx),14,id+' follows the padel selection');
 assert.strictEqual(vm.runInContext("D('tennis')",ctx),28,'other modes retain their selections');
 assert.strictEqual(vm.runInContext("D('racket-p')",ctx),7,'racket detail remains independent');
 vm.runInContext(`chartPrefs=JSON.parse(${JSON.stringify(stored)})`,ctx);
 assert.strictEqual(vm.runInContext("D('racket-home-r')",ctx),28,'the shared selection survives reloading preferences');
 const tennisPage=vm.runInContext("ht='T';mainList()",ctx);
 for(const id of ['racket-home-r','racket-home-r2','usage','tennis']){
  const controls=tennisPage.match(new RegExp(`data-range="${id}"[\\s\\S]*?<\\/div>`))[0];
  assert(controls.includes(`class="chip on" style="padding:5px 6px" onclick="event.stopPropagation();setRange('${id}',28)">4w`),'the active selector renders on '+id);
 }
 A.db.rackets.push({id:'new-racket',name:'New',sport:'tennis'});
 assert.strictEqual(vm.runInContext("D('racket-home-new-racket')",ctx),28,'new racket charts inherit their sport range');
 A.db.rackets.pop();
 vm.runInContext(`chartPrefs=${savedPrefs}`,ctx);ctx.localStorage.setItem=realSetItem;
 ctx.render=realRender;doc.querySelector=realQuery;
 A.db.rackets.push({id:'p2',name:'Padel spare',sport:'padel'});A.buildIx();
 for(const [tab,sp] of [['T','tennis'],['P','pádel']]){
  const page=vm.runInContext(`ht='${tab}';mainList()`,ctx),split=page.indexOf('Racket time split'),activity=page.indexOf(`All ${sp} activity`),history=page.indexOf('Sessions history');
  assert(page.indexOf('data-range="racket-home-')<split&&split<activity&&activity<history,sp+' home cards follow racket, split, activity, history order');
  const modes=page.match(/class="row mode-tabs"[\s\S]*?<\/div>/)[0];
  assert(modes.includes('>Pain<')&&modes.includes('>Load<')&&!modes.includes('>Body<'),'Pain and Load replace Body in the main mode row');
 }
 const load=vm.runInContext("ht='L';mainList()",ctx);
 assert(load.includes('Insights'),'saved Load mode opens load charts directly');
 vm.runInContext("ht='T'",ctx);
}
(async()=>{
 const realForm=ctx.form;let fields,onSave;
 ctx.form=(title,fs,save)=>{fields=fs;onSave=save};
 try{
  A.sessF('p');
  const play=fields.find(f=>f.t==='html').h;
  assert(play.includes('<textarea name=playNote')&&!play.includes('data-tennis-only'),'padel exposes the same Play note field');
  sheetValues={'[name=tot]':{value:'60'},'[name=playNote]':{value:'  Padel session note  '}};
  await onSave({date:A.today(),time:''});
  const entry=A.db.entries.find(e=>e.note==='Padel session note');
  assert(entry&&entry.racketId==='p','padel note is trimmed and saved');
  sheetValues=null;
  A.sessF('p',entry);
  assert(fields.find(f=>f.t==='html').h.includes('Padel session note'),'editing preloads the saved padel note');
  sheetValues={'[name=tot]':{value:'60'},'[name=playNote]':{value:'Updated padel note'}};
  await onSave({date:A.today(),time:''});sheetValues=null;
  A.tab='S';assert(A.detail('p').includes('Updated padel note'),'padel notes appear in per-racket history');
  A.jobF('g','new','p');
  assert(fields.some(f=>f.k==='target'&&f.v===10),'padel overgrip starts with the same expected hours as tennis');
  onSave({mm:'Tacky padel',sd:A.today(),tm:'',target:8,nt:''});A.norm();A.buildIx();
  const grip=A.db.overgripJobs.find(g=>g.racketId==='p');
  assert.strictEqual(entry.overgripJobId,grip.id,'padel session wear is attributed to the overgrip');
  assert.strictEqual(grip.targetHours,8,'padel overgrip expected life is saved');
  A.menu('p');assert(lastSheetHtml.includes('Edit overgrip'),'padel racket menu exposes editing its current overgrip');
  A.jobF('g','fix','p',grip);assert(fields.some(f=>f.k==='mm'&&f.v==='Tacky padel'),'padel overgrip editing preloads its model');
  assert(A.wkBlock(A.db.rackets.find(r=>r.id==='p')).includes('last played')&&!A.wkBlock(A.db.rackets.find(r=>r.id==='p')).includes('equipment use</div>'),'racket chart summary shows last-played context without duplicate equipment hours');
  const overview=A.racketOverview(A.db.rackets.find(r=>r.id==='p'),A.db.entries.filter(e=>e.racketId==='p'));
  assert(overview.includes('Tacky padel')&&overview.includes('8.0 h expected')&&overview.includes('last played'),'padel overview displays overgrip wear and last-played context');
  for(const metric of [{brainFog:0},{onsetMinutes:20},{brainFog:1,onsetMinutes:35}]){
   const old={id:'old',sessionId:'legacy',racketId:'r',date:A.today(),hours:null};
   A.db={settings:{parts:[]},rackets:[{id:'r',name:'Racket',sport:'tennis'}],entries:[old],sessionMetrics:[{sessionId:'legacy',...metric}],fatigue:[],workouts:[],stringJobs:[],overgripJobs:[]};
   A.syncParts();A.sessF('r',old);
   const formHtml=fields.find(f=>f.t==='html').h;
   assert(!/brain fog|brainfog|onset after start/i.test(formHtml),'legacy metrics are not shown in the session form');
   sheetValues={};await onSave({date:A.today(),time:''});sheetValues=null;
   const saved=A.db.sessionMetrics.find(m=>m.sessionId==='legacy');
   for(const [key,value] of Object.entries(metric))assert.strictEqual(saved?.[key],value,'editing preserves '+key);
   assert(A.db.entries.some(e=>e.sessionId==='legacy'),'a legacy-only session remains in history');
   if(metric.brainFog!=null)assert(A.sessionHistory('tennis').includes('Brain fog:</b>'),'recorded brain fog remains visible in history');
  }
  A.sessF('r');assert(!/brain fog|brainfog|onset after start/i.test(fields.find(f=>f.t==='html').h),'new sessions do not offer brain fog fields');
  A.db.fatigue=[{id:'one',date:A.today(),level:1,note:'First'},{id:'two',date:A.today(),level:2,note:'Second'}];
  A.db.workouts=[{id:'workout',date:A.today(),durationMinutes:60,intensity:2,note:'Workout note'}];
  let copied;ctx.navigator.clipboard={writeText:async text=>{copied=text}};
  await A.copyLoadRecord('fatigue','one');assert(copied.includes('Note: First')&&!copied.includes('Note: Second'),'copy one writes only the selected fatigue record');
  await A.copyLoadHistory('fatigue');assert(copied.includes('Note: First')&&copied.includes('Note: Second'),'copy all writes every fatigue record');
  await A.copyLoadRecord('workout','workout');assert(copied.includes('Note: Workout note'),'copy one writes the selected workout');
  await A.copyLoadHistory('workout');assert(copied.includes('Note: Workout note'),'copy all writes the workout history');
  delete ctx.navigator.clipboard;
  console.log('OK: range position, mode navigation, sport card order, padel note editing and overgrip wear');
 }finally{sheetValues=null;ctx.form=realForm}
})().catch(error=>{console.error(error);process.exitCode=1});
