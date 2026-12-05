const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Element{
 constructor(){this.listeners={};this.dataset={};}
 addEventListener(k,f){this.listeners[k]=f;}
 emit(k,data={}){this.listeners[k]?.({target:this,preventDefault(){},...data});}
 click(){this.emit('click');}
 setPointerCapture(id){this.capture=id;}
}
class Select extends Element{}
class Button extends Element{}
function game(){
 const elements=new Map(),touch=new Element(),invalid=new Element(),win=new Element();
 const operations=[];let frame;const drawing={};
 for(const name of ['fillRect','beginPath','moveTo','lineTo','stroke','save','translate','rotate','restore','arc','fill'])
  drawing[name]=(...args)=>operations.push([name,...args]);
 const el=k=>{if(!elements.has(k)){const e=k==='#mode'||k==='#shots'?new Select():new Button();e.value=k==='#mode'?'human':'billiard';e.getContext=()=>drawing;elements.set(k,e);}return elements.get(k);};
 Object.assign(touch.dataset,{player:'1',key:'up'});Object.assign(invalid.dataset,{player:'4',key:'fire'});
 const rig={document:{querySelector:el,querySelectorAll:()=>[touch,invalid]},window:win,requestAnimationFrame:f=>{frame=f;},HTMLSelectElement:Select,HTMLButtonElement:Button};
 const ctx=vm.createContext(rig);vm.runInContext('Math.random=()=>0.4',ctx);
 vm.runInContext(fs.readFileSync('game.js','utf8'),ctx);
 return {el,touch,invalid,win,operations,frame:n=>frame(n),run:code=>vm.runInContext(code,ctx)};
}
test('keyboard and touch drive the local game, blur pauses, and fresh presses resume movement',()=>{
 const {el,touch,invalid,win,operations,frame,run}=game();
 assert.equal(invalid.listeners.pointerdown,undefined);
 el('#mode').emit('change');assert.equal(el('#p2label').textContent,'PLAYER 2');
 assert.equal(el('#touch2').hidden,false);el('#start').click();
 win.emit('keydown',{code:'KeyW',target:el('#mode')});frame(100);frame(140);assert.equal(run('tanks[0].x'),100);
 win.emit('keydown',{code:'KeyW',target:{}});touch.emit('pointerdown',{pointerId:42});assert.equal(touch.capture,42);
 frame(180);assert.equal(run('tanks[0].x'),105);assert.equal(run('tanks[1].x'),795);
 touch.emit('lostpointercapture');win.emit('keyup',{code:'KeyW'});
 frame(220);assert.equal(run('tanks[1].x'),795);
 win.emit('keydown',{code:'Space',target:{}});frame(260);
 assert.ok(operations.some(([op])=>op==='arc'));
 win.emit('blur');assert.equal(el('#message').textContent,'Match paused');assert.equal(el('#overlay').hidden,false);
 const remaining=el('#time').textContent;frame(1260);assert.equal(el('#time').textContent,remaining);
 el('#start').click();assert.equal(run('controls[0].fire'),false);assert.equal(el('#overlay').hidden,true);
 el('#pause').click();el('#pause').click();assert.equal(run('state'),'playing');
});
test('CPU mode changes local controls and uses the correct final score announcement',()=>{
 const {el,frame,run}=game();
 el('#mode').value='cpu';el('#mode').emit('change');
 assert.equal(el('#p2label').textContent,'COMPUTER');assert.equal(el('#touch2').hidden,true);
 el('#shots').value='straight';el('#shots').emit('change');assert.match(el('#submessage').textContent,/Outmaneuver/);
 el('#start').click();frame(100);frame(140);frame(180);assert.ok(run('tanks[1].x<800'));
 run('seconds=.02;tanks[1].score=2');frame(220);
 assert.equal(el('#message').textContent,'Computer wins!');assert.match(el('#submessage').textContent,/0 – 2/);
 assert.equal(el('#time').textContent,'0:00');
 el('#start').click();assert.equal(el('#time').textContent,'2:16');assert.equal(el('#score2').textContent,'0');
 el('#mode').value='human';el('#mode').emit('change');el('#start').click();
 frame(500);run('seconds=.02;tanks[0].score=1');frame(540);assert.equal(el('#message').textContent,'Player 1 wins!');
 el('#start').click();frame(600);run('seconds=.02;tanks[1].score=1');frame(640);assert.equal(el('#message').textContent,'Player 2 wins!');
});
test('a tank boxed in by arena walls can back away and turn before moving again',()=>{
 const {el,win,frame,run}=game();el('#start').click();frame(100);
 run('tanks[0].x=184;tanks[0].y=150');
 const press=code=>win.emit('keydown',{code,target:{}});
 const release=code=>win.emit('keyup',{code});
 press('KeyW');frame(140);assert.equal(run('tanks[0].x'),184);
 release('KeyW');press('KeyS');frame(180);assert.equal(run('tanks[0].x'),179);
 release('KeyS');press('KeyA');frame(220);assert.ok(run('tanks[0].a<0'));
 release('KeyA');press('KeyD');frame(260);assert.equal(run('tanks[0].a'),0);
});

test('a drawn round restarts, and keyboard input stays with focused buttons',()=>{
 const {el,win,frame,run}=game();
 el('#start').click();frame(100);
 win.emit('keydown',{code:'KeyW',target:el('#pause')});
 win.emit('keydown',{code:'KeyZ',target:{}});
 win.emit('keyup',{code:'KeyZ'});
 frame(140);
 assert.equal(run('tanks[0].x'),100);
 run('seconds=.02;tanks[0].score=2;tanks[1].score=2');
 frame(180);
 assert.equal(el('#message').textContent,'A draw!');
 assert.match(el('#submessage').textContent,/2 – 2/);
 assert.equal(el('#overlay').hidden,false);
 el('#start').click();
 assert.equal(el('#score1').textContent,'0');
 assert.equal(el('#score2').textContent,'0');
});

test('a blocked muzzle defers firing until the tank backs away',()=>{
 const {el,win,frame,run}=game();
 el('#start').click();frame(100);
 run('tanks[0].x=184;tanks[0].y=150');
 win.emit('keydown',{code:'Space',target:{}});
 frame(140);
 assert.equal(run('bullets.length'),0);
 assert.equal(run('tanks[0].cool'),0);
 win.emit('keydown',{code:'KeyS',target:{}});
 frame(180);assert.equal(run('bullets.length'),0);
 frame(220);assert.equal(run('bullets.length'),1);
 assert.equal(run('bullets[0].owner'),0);
 win.emit('keyup',{code:'Space'});win.emit('keyup',{code:'KeyS'});
 frame(260);assert.equal(run('bullets.length'),1);
});

test('vertical wall shots rebound only when the configured shot mode allows it',()=>{
 for(const shot of ['straight','bounce']){
  const {el,win,frame,run}=game();
  el('#shots').value=shot;
  el('#shots').emit('change');
  el('#start').click();frame(100);
  run('tanks[0].x=100;tanks[0].y=40;tanks[0].a=-Math.PI/2');
  win.emit('keydown',{code:'Space',target:{}});
  frame(140);
  assert.equal(run('bullets.length'),shot==='straight'?0:1);
  if(shot==='bounce'){
   assert.equal(run('bullets[0].ricocheted'),true);
   assert.equal(run('bullets[0].bounces'),0);
   assert.ok(run('bullets[0].vy>0'));
  }
 }
});

test('a blocked CPU reverses instead of driving into the barrier',()=>{
 const {el,frame,run}=game();
 el('#mode').value='cpu';el('#mode').emit('change');
 el('#start').click();frame(100);
 run('tanks[1].x=255;tanks[1].y=150;tanks[1].a=Math.PI;aiClock=0');
 frame(140);
 assert.equal(run('ai.down'),true);
 assert.equal(run('ai.up'),false);
 assert.ok(run('tanks[1].x>255'));
});
