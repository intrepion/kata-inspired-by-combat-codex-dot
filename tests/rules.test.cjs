const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function game({reject=null, canvas=true, random=.5}={}){
 const elements={}, windowEvents={}, frames=[];
 const draw=[];
 const ctx=new Proxy({}, {get(_obj,key) {
  return (...args)=>draw.push([key,...args]);
 }});
 class Button {}
 class Select {}
 const el=key=>{
  if(key===reject)return null;
  if(elements[key])return elements[key];
  const node=key==='#mode'||key==='#shots'?new Select():new Button();
  const events={};
  elements[key]=Object.assign(node,{
   value:key==='#mode'?'human':'billiard',textContent:'',hidden:false,style:{},
   dataset:{},events,captured:[],
   addEventListener(type,handler){events[type]=handler;},
   click(){events.click?.();},
   setPointerCapture(id){this.captured.push(id);},
   getContext(){return canvas?ctx:null;}
  });
  return elements[key];
 };
 const good=el('touch1'),other=el('touch2'),badPlayer=el('badPlayer'),badControl=el('badControl');
 Object.assign(good.dataset,{player:'0',key:'up'});
 Object.assign(other.dataset,{player:'1',key:'fire'});
 Object.assign(badPlayer.dataset,{player:'2',key:'up'});
 Object.assign(badControl.dataset,{player:'0',key:'other'});
 const window={addEventListener:(type,listener)=>windowEvents[type]=listener};
 const math=Object.create(Math);
 math.random=()=>random;
 const c=vm.createContext({
  document:{querySelector:el,querySelectorAll:()=>[good,other,badPlayer,badControl]},
  window,requestAnimationFrame:callback=>frames.push(callback),Math:math,
  HTMLSelectElement:Select,HTMLButtonElement:Button
 });
 if(process.env.CROSSFIRE_COUNTS)coverageContexts.push(c);
 vm.runInContext(fs.readFileSync(process.env.CROSSFIRE_SCRIPT||'game.js','utf8'),c,{filename:'game.js'});
 const run=code=>vm.runInContext(code,c);
 Object.assign(run,{el,windowEvents,frames,draw,good,other,badPlayer,badControl});
 return run;
}
const coverageContexts=[];
if(process.env.CROSSFIRE_COUNTS)process.on('exit',()=>{
 const path=require('node:path');
 fs.writeFileSync(path.join(process.env.CROSSFIRE_COUNTS,process.pid+'.json'),
  JSON.stringify(coverageContexts.map(c=>c.__coverage__||{})));
});
function setup(run,shells,reverse=false){run(`reset();walls.splice(0);shots.value='${shells}';mode.value='human';tanks[0].x=100;tanks[0].y=100;tanks[0].a=${reverse?'Math.PI':'0'};tanks[1].x=${reverse?150:200};tanks[1].y=100;shoot(tanks[0],0);for(let i=0;i<100;i++)update(1/60)`);}
test('billiard direct hits do not score or protect their target',()=>{const r=game();setup(r,'billiard');assert.equal(r('tanks[0].score'),0);assert.equal(r('tanks[1].inv'),0);assert.equal(r('bullets.length'),0);});
test('a genuine boundary bank shot scores once and self crossing remains harmless',()=>{const r=game();setup(r,'billiard',true);assert.equal(r('tanks[0].score'),1);assert.equal(r('tanks[1].score'),0);assert.equal(r('bullets.length'),0);});
test('existing ricochet and straight modes retain direct-hit scoring',()=>{for(const mode of ['bounce','straight']){const r=game();setup(r,mode);assert.equal(r('tanks[0].score'),1);}});
test('shell choice is captured at launch and new rules reset scores, volleys and held input',()=>{const r=game();r('shots.value="billiard";shoot(tanks[0],0)');assert.equal(r('bullets[0].requiresBounce'),true);assert.equal(r('bullets[0].bounces'),4);r('tanks[0].score=5;controls[0].fire=true;settingsChanged()');assert.equal(r('tanks[0].score'),0);assert.equal(r('bullets.length'),0);assert.equal(r('controls[0].fire'),false);assert.equal(r('state'),'ready');});
test('shell lifetime and match time remain bounded',()=>{const r=game();r('walls.splice(0);shots.value="billiard";shoot(tanks[0],0);for(let i=0;i<151;i++)update(1/60)');assert.equal(r('bullets.length'),0);r('seconds=.01;state="playing";update(.02)');assert.equal(r('seconds'),0);assert.equal(r('state'),'ended');});

test('reports missing required elements or canvas instead of silently running',()=>{
 assert.throws(()=>game({reject:'#game'}),/Missing game element: #game/);
 assert.throws(()=>game({canvas:false}),/2D canvas unavailable/);
 assert.throws(()=>game({reject:'#pause'}),/Missing game element: #pause/);
});

test('match controls pause and resume without losing score, and focus loss clears held input',()=>{
 const r=game();
 r.el('#pause').click();
 assert.equal(r('state'),'ready');
 r.el('#start').click();
 assert.equal(r('state'),'playing');
 assert.equal(r.el('#overlay').hidden,true);
 r('tanks[0].score=3;seconds=60');
 const event={code:'KeyW',target:{},preventDefault(){this.prevented=true;}};
 r.windowEvents.keydown(event);
 assert.equal(event.prevented,true);
 assert.equal(r('controls[0].up'),true);
 r.windowEvents.blur();
 assert.equal(r('controls[0].up'),false);
 assert.equal(r('state'),'paused');
 assert.equal(r.el('#message').textContent,'Match paused');
 assert.equal(r.el('#overlay').hidden,false);
 r.windowEvents.blur();
 assert.equal(r('state'),'paused');
 r.el('#pause').click();
 assert.equal(r('state'),'playing');
 assert.equal(r('seconds'),60);
 assert.equal(r('tanks[0].score'),3);
 r.el('#pause').click();
 r.el('#start').click();
 assert.equal(r('tanks[0].score'),3);
 assert.equal(r.el('#overlay').hidden,true);
});

test('maps both players’ keys without intercepting native selects or buttons',()=>{
 const r=game();
 for(const [code,control] of [['KeyS','down'],['KeyA','left'],['KeyD','right'],['Space','fire'],['KeyW','up'],['ArrowUp','up'],['ArrowDown','down'],['ArrowLeft','left'],['ArrowRight','right'],['Enter','fire']]){
  const player=/^Arrow|Enter/.test(code)?1:0;
  for(const target of [r.el('#mode'),r.el('#pause')]){
   const event={code,target,preventDefault(){assert.fail('native control intercepted');}};
   r.windowEvents.keydown(event);
   assert.notEqual(r(`controls[${player}].${control}`),true);
  }
  const event={code,target:{},preventDefault(){this.prevented=true;}};
  r.windowEvents.keydown(event);
  assert.equal(event.prevented,true);
  assert.equal(r(`controls[${player}].${control}`),true);
  r.windowEvents.keyup(event);
  assert.equal(r(`controls[${player}].${control}`),false);
 }
 const unknown={code:'KeyX',target:{},preventDefault(){assert.fail('unknown key intercepted');}};
 r.windowEvents.keydown(unknown);r.windowEvents.keyup(unknown);
});

test('touch capture releases every hold and ignores invalid control markup',()=>{
 const r=game(), down={pointerId:42,preventDefault(){this.prevented=true;}};
 assert.deepEqual(Object.keys(r.badPlayer.events),[]);
 assert.deepEqual(Object.keys(r.badControl.events),[]);
 for(const [button,field] of [[r.good,'controls[0].up'],[r.other,'controls[1].fire']]){
  for(const release of ['pointerup','pointercancel','lostpointercapture']){
   button.events.pointerdown(down);
   assert.equal(down.prevented,true);
   assert.equal(button.captured.at(-1),42);
   assert.equal(r(field),true);
   button.events[release]();
   assert.equal(r(field),false);
  }
 }
});

test('mode changes reset the round and all outcome messages match the scoreboard',()=>{
 for(const [mode,a,b,message] of [['human',1,1,'A draw!'],['human',2,1,'Player 1 wins!'],['human',0,1,'Player 2 wins!'],['cpu',0,1,'Computer wins!']]){
  const r=game();r.el('#mode').value=mode;r.el('#mode').events.change();
  assert.equal(r.el('#touch2').hidden,mode==='cpu');
  assert.equal(r.el('#p2label').textContent,mode==='cpu'?'COMPUTER':'PLAYER 2');
  r.el('#shots').value='straight';r.el('#shots').events.change();
  assert.match(r.el('#submessage').textContent,/Outmaneuver/);
  r.el('#start').click();
  r(`tanks[0].score=${a};tanks[1].score=${b};seconds=.01;update(.02)`);
  assert.equal(r.el('#message').textContent,message);
  assert.equal(r.el('#time').textContent,'0:00');
  assert.match(r.el('#submessage').textContent,new RegExp(`${a} – ${b}`));
  assert.equal(r.el('#overlay').hidden,false);
  r.el('#start').click();
  assert.equal(r.el('#time').textContent,'2:16');
  assert.equal(r.el('#score1').textContent,'0');
  assert.equal(r.el('#score2').textContent,'0');
 }
});

test('frame clock caps long intervals and keeps rendering when paused',()=>{
 const r=game();
 r.frames.shift()(1000);
 assert.equal(r('seconds'),136);
 assert.ok(r.draw.some(([name])=>name==='fillRect'));
 r.el('#start').click();
 r.frames.shift()(1100);
 r.frames.shift()(5000);
 assert.ok(Math.abs(r('seconds')-135.96)<1e-8);
 r.el('#pause').click();
 const before=r.draw.length;
 r.frames.shift()(5050);
 assert.ok(r.draw.length>before);
 assert.ok(Math.abs(r('seconds')-135.96)<1e-8);
});

test('computer input chooses an open route, then backs away from a blocked tile',()=>{
 const r=game({random:.5});r.el('#mode').value='cpu';
 r('walls.splice(0); tanks[1].a=Math.PI;update(.02)');
 assert.equal(r('ai.up'),true);
 assert.ok(r('tanks[1].x')<800);
 const clock=r('aiClock');
 r('update(.02)');
 assert.ok(r('aiClock')<clock);
 r('aiClock=0;tanks[1].x=40;tanks[1].a=Math.PI;update(.02)');
 assert.equal(r('ai.up'),false);
 assert.equal(r('ai.down'),true);
 assert.ok(r('tanks[1].x')>40);
});

test('movement rejects walls and tank overlap but permits reverse and turning',()=>{
 const r=game();
 assert.equal(r('blocked(220,80)'),true);
 assert.equal(r('blocked(220,270)'),false);
 assert.equal(r('blocked(220,315)'),true);
 r('tanks[0].x=18;tanks[0].y=400;tanks[0].a=Math.PI;controls[0].up=true;update(.04)');
 assert.equal(r('tanks[0].x'),18);
 r('tanks[0].x=100;tanks[0].y=520;tanks[0].a=Math.PI/2;update(.04)');
 assert.equal(r('tanks[0].y'),520);
 r('tanks[0].x=100;tanks[0].y=270;tanks[0].a=0;tanks[1].x=137;tanks[1].y=270;update(.04)');
 assert.equal(r('tanks[0].x'),100);
 r('controls[0].up=false;controls[0].down=true;controls[0].left=true;controls[1].right=true;update(.04)');
 assert.ok(r('tanks[0].x')<100);
 assert.ok(r('tanks[0].a')<0);
 assert.ok(r('tanks[1].a')>Math.PI);
});

test('keeps the arcade cooldown and two-projectile cap per player',()=>{
 const r=game();
 r('controls[0].fire=controls[1].fire=true;update(.01);update(.01)');
 assert.equal(r('bullets.length'),2);
 assert.equal(r('bullets.map(b=>b.owner).join(",")'),'0,1');
 r('tanks.forEach(t=>t.cool=0);update(.01)');
 assert.equal(r('bullets.length'),4);
 r('tanks.forEach(t=>t.cool=0);update(.01)');
 assert.equal(r('bullets.length'),4);
 r('reset();tanks[0].x=18;tanks[0].a=Math.PI;shoot(tanks[0],0)');
 assert.equal(r('bullets.length'),0);
});

test('straight and ricochet game rules apply at the horizontal and vertical edges',()=>{
 const r=game();
 for(const [shell,heading,expected] of [['straight','0',0],['straight','Math.PI/2',0],['bounce','Math.PI/2',1]]){
  r(`reset();walls.splice(0);shots.value="${shell}";tanks[0].x=860;tanks[0].y=500;tanks[0].a=${heading};shoot(tanks[0],0);update(.1)`);
  assert.equal(r('bullets.length'),expected);
  if(expected){
   assert.equal(r('bullets[0].ricocheted'),true);
   assert.ok(r('bullets[0].vy')<0);
  }
 }
});

test('invulnerability flickers visually while the other player and active shells still draw',()=>{
 const r=game();
 r('shoot(tanks[1],1);tanks[0].inv=1;draw()');
 assert.equal(r.draw.filter(([name])=>name==='translate').length,1);
 assert.equal(r.draw.filter(([name])=>name==='arc').length,1);
 r.draw.length=0;
 r('tanks[0].inv=.93;draw()');
 assert.equal(r.draw.filter(([name])=>name==='translate').length,2);
 assert.equal(r.draw.filter(([name])=>name==='arc').length,1);
});
