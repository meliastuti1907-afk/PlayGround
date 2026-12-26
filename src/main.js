import * as THREE from 'three';

const game=document.getElementById('game');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x737454); scene.fog=new THREE.FogExp2(0x777655,.018);
const camera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,.1,180);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.75;game.appendChild(renderer.domElement);

const C=0xd0bc5d, wallMat=new THREE.MeshStandardMaterial({color:C,roughness:.78,side:THREE.DoubleSide});
const carpet=new THREE.MeshStandardMaterial({color:0x6a6041,roughness:1});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(96,96),carpet);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

const grid=[
'########################','##.....##.....#....##.','#.###.##.###.##.##.##.','##....#.....#......##.','#.##.###.#####.####..#','#.##...#...##......###','#.####.###.###.#######','#.##.....#.......#...#','#.###.#####.###.###.#','#......#...##...#...#','###.###.###.####.###.#','##..#.....#.........##','#.#.#####.###.#####.##','#.#.......#...#....###','#.####.######.###.##.#','#....#........#...##.#','###.##.#########.###.#','#..#..#.....##.....#..','#.###.##.####.###.####','#....#......#..#....##','########################']
const mapW=grid[0].length,mapH=grid.length,unit=4;const walls=[];
for(let z=0;z<mapH;z++)for(let x=0;x<mapW;x++)if(grid[z][x]=='#'){
 const w=new THREE.Mesh(new THREE.BoxGeometry(unit,3.8,unit),wallMat);w.position.set((x-mapW/2)*unit,1.9,(z-mapH/2)*unit);w.castShadow=w.receiveShadow=true;scene.add(w);walls.push(w);
 // stained wallpaper lower detail
 if((x+z)%3===0){const stain=new THREE.Mesh(new THREE.PlaneGeometry(unit*.55,unit*.7),new THREE.MeshBasicMaterial({color:0x777344,transparent:true,opacity:.14}));stain.position.set(w.position.x,1.5,w.position.z-unit/2+.02);scene.add(stain)}
}
const ceil=new THREE.Mesh(new THREE.PlaneGeometry(mapW*unit,mapH*unit),new THREE.MeshStandardMaterial({color:0xc5b878,roughness:.9,side:THREE.DoubleSide}));ceil.position.y=3.8;ceil.rotation.x=Math.PI/2;scene.add(ceil);

// ceiling lights
for(let z=-8;z<8;z+=8)for(let x=-16;x<16;x+=8){const light=new THREE.PointLight(0xffe99a,1.7,17,1.8);light.position.set(x,3.55,z);light.castShadow=true;scene.add(light);const fix=new THREE.Mesh(new THREE.BoxGeometry(3.2,.06,1.1),new THREE.MeshBasicMaterial({color:0xfff1b0}));fix.position.copy(light.position);fix.position.y=3.72;scene.add(fix)}

function isWall(x,z){const ix=Math.round(x/unit+mapW/2),iz=Math.round(z/unit+mapH/2);return !grid[iz]||!grid[iz][ix]||grid[iz][ix]=='#'}
function freeSpot(){let x,z;do{x=(Math.random()*mapW-mapW/2)*unit;z=(Math.random()*mapH-mapH/2)*unit}while(isWall(x,z)||Math.abs(x)<12&&Math.abs(z)<12);return new THREE.Vector3(x,0,z)}

// keys
const keyGroup=[];const keyPos=[new THREE.Vector3(-30,0,-20),new THREE.Vector3(28,0,26),new THREE.Vector3(20,0,-28)];
keyPos.forEach((p,i)=>{const g=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(.32,.07,8,20),new THREE.MeshStandardMaterial({color:0xe3ce46,metalness:.8,roughness:.25}));ring.rotation.x=Math.PI/2;ring.position.y=.65;g.add(ring);const shaft=new THREE.Mesh(new THREE.BoxGeometry(.12,1.1,.12),new THREE.MeshStandardMaterial({color:0xe3ce46,metalness:.8}));shaft.position.y=.05;g.add(shaft);g.position.copy(p);g.position.y=.15;g.userData.index=i;scene.add(g);keyGroup.push(g)});

// exit
const exit=new THREE.Group();const frame=new THREE.Mesh(new THREE.BoxGeometry(3.4,3.8,.25),new THREE.MeshStandardMaterial({color:0x3b3b32}));frame.position.y=1.9;exit.add(frame);const door=new THREE.Mesh(new THREE.BoxGeometry(2.8,3.45,.12),new THREE.MeshStandardMaterial({color:0x6b694d}));door.position.set(0,1.72,.12);exit.add(door);exit.position.set(38,0,-34);scene.add(exit);

// entity
const entity=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(.55,12,10),new THREE.MeshStandardMaterial({color:0x171711,roughness:.9}));body.scale.set(.75,1.8,.75);body.position.y=1.7;entity.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.42,10,8),new THREE.MeshStandardMaterial({color:0xd1ccb0}));head.position.y=2.85;entity.add(head);entity.position.set(-38,0,34);entity.visible=false;scene.add(entity);

const pos=new THREE.Vector3(0,1.65,0),vel=new THREE.Vector3();let yaw=0,pitch=0,keysCollected=0,running=false,started=false,dead=false,won=false,stamina=100,entityActive=false,entitySpeed=.02;
const message=document.getElementById('message'),staminaFill=document.getElementById('staminaFill');

function showMessage(t,d=1800){message.textContent=t;message.style.opacity=1;clearTimeout(showMessage.t);showMessage.t=setTimeout(()=>message.style.opacity=0,d)}
const keys={};addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='ShiftLeft'||e.code==='ShiftRight')running=true});addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ShiftLeft'||e.code==='ShiftRight')running=false});
renderer.domElement.addEventListener('click',()=>{if(started&&!dead&&!won)renderer.domElement.requestPointerLock()});document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement){yaw-=e.movementX*.0022;pitch-=e.movementY*.0020;pitch=Math.max(-1.25,Math.min(1.25,pitch))}});

// touch joystick
let joy={x:0,y:0},joyId=null;const joystick=document.getElementById('joystick'),stick=document.getElementById('stick');joystick.addEventListener('pointerdown',e=>{joyId=e.pointerId;joystick.setPointerCapture(e.pointerId)});joystick.addEventListener('pointermove',e=>{if(e.pointerId!==joyId)return;const r=joystick.getBoundingRect?.()||joystick.getBoundingClientRect();let x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2);const d=Math.hypot(x,y),m=38;if(d>m){x=x/d*m;y=y/d*m}joy={x:x/m,y:y/m};stick.style.transform=`translate(${x}px,${y}px)`});joystick.addEventListener('pointerup',()=>{joy={x:0,y:0};stick.style.transform='';joyId=null});document.getElementById('runBtn').addEventListener('pointerdown',()=>running=true);document.getElementById('runBtn').addEventListener('pointerup',()=>running=false);let lookLast=null;renderer.domElement.addEventListener('touchstart',e=>{if(e.touches[0].clientX>innerWidth*.35)lookLast={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});renderer.domElement.addEventListener('touchmove',e=>{if(lookLast){const t=e.touches[0];yaw-=((t.clientX-lookLast.x)*.008);pitch-=((t.clientY-lookLast.y)*.008);pitch=Math.max(-1.25,Math.min(1.25,pitch));lookLast={x:t.clientX,y:t.clientY}}},{passive:true});

const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(started&&!dead&&!won){
 const sin=Math.sin(yaw),cos=Math.cos(yaw);let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x,mz=(keys.KeyW?1:0)-(keys.KeyS?1:0)-joy.y;
 const len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len}
 let speed=(running&&stamina>2)?8:4.2;if(running&&len){stamina-=24*dt;if(stamina<0)stamina=0}else{stamina+=14*dt;if(stamina>100)stamina=100}staminaFill.style.width=stamina+'%';
 const forward=new THREE.Vector3(-sin,0,-cos),right=new THREE.Vector3(cos,0,-sin);const move=forward.multiplyScalar(mz).add(right.multiplyScalar(mx)).multiplyScalar(speed*dt);
 const nx=pos.x+move.x,nz=pos.z+move.z;if(!isWall(nx,pos.z))pos.x=nx;if(!isWall(pos.x,nz))pos.z=nz;
 pos.y=1.65+(len&&speed===8?Math.sin(performance.now*.012)*.035:Math.sin(performance.now*.006)*.018);
 camera.position.copy(pos);camera.rotation.set(pitch,yaw,0,'YXZ');
 keyGroup.forEach(g=>{if(g.visible){g.rotation.y+=dt;g.position.y=.25+Math.sin(performance.now*.003+i2?.1:0)*.08;if(g.position.distanceTo(pos)<1.5){g.visible=false;keysCollected++;document.getElementById('k'+keysCollected).classList.add('got');showMessage(keysCollected===3?'PINTU KELUAR SUDAH TERBUKA':'KUNCI DIPEROLEH')}}});
 if(pos.distanceTo(exit.position)<2.5){if(keysCollected===3){won=true;document.exitPointerLock?.();document.getElementById('won').classList.remove('hidden')}else showMessage('BUTUH '+(3-keysCollected)+' KUNCI LAGI',900)}
 if(!entityActive&&performance.now()>25000){entityActive=true;entity.visible=true;showMessage('ADA SESUATU DI RUANGAN INI');}
 if(entityActive){const to=pos.clone().sub(entity.position);to.y=0;if(to.length()>1){to.normalize();entity.position.add(to.multiplyScalar((.8+Math.min(keysCollected*.15,.4))*dt*entitySpeed*60));entity.lookAt(pos.x,entity.position.y,pos.z)}if(entity.position.distanceTo(pos)<1.15){dead=true;document.exitPointerLock?.();document.getElementById('dead').classList.remove('hidden')}}
 }else if(!started){camera.position.copy(pos);camera.rotation.set(pitch,yaw,0,'YXZ')}renderer.render(scene,camera)}animate();

function reset(){pos.set(0,1.65,0);yaw=0;pitch=0;keysCollected=0;stamina=100;entityActive=false;entity.visible=false;entity.position.set(-38,0,34);dead=false;won=false;keyGroup.forEach(g=>g.visible=true);document.querySelectorAll('#keys span').forEach(s=>s.classList.remove('got'))}
document.getElementById('start').onclick=()=>{document.getElementById('intro').classList.add('hidden');started=true;renderer.domElement.requestPointerLock?.()};document.getElementById('retry').onclick=()=>{document.getElementById('dead').classList.add('hidden');reset()};document.getElementById('again').onclick=()=>{document.getElementById('won').classList.add('hidden');reset()};addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
