import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import questions from "./questions";

function useSFX(){
  const ctxRef = useRef(null);
  useEffect(()=>{ try{ ctxRef.current = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ctxRef.current=null;} },[]);
  const tone=(f,d=120,t='sine')=>{ const ctx=ctxRef.current; if(!ctx)return; const o=ctx.createOscillator(); const g=ctx.createGain(); o.type=t; o.frequency.value=f; g.gain.value=0.03; o.connect(g); g.connect(ctx.destination); o.start(); setTimeout(()=>o.stop(),d); };
  return { ok:()=>tone(880,140,'sine'), bad:()=>tone(240,140,'square'), move:()=>tone(520,90,'sine'), win:()=>{ tone(1200,200,'sine'); setTimeout(()=>tone(1000,150,'sine'),200);} }
}

function makeCurvedPositions(count=20, radius=5.5, arc=Math.PI*0.95, height=0){
  const positions=[];
  const start=-arc/2;
  for(let i=0;i<count;i++){
    const t=i/(count-1);
    const angle = start + t*arc;
    const x = Math.sin(angle)*radius;
    const z = Math.cos(angle)*radius*0.92;
    const y = height + Math.sin(t*Math.PI)*0.02;
    const rot = -angle;
    positions.push({x,y,z,rot});
  }
  return positions;
}

function createToonMaterial(color){
  return new THREE.MeshStandardMaterial({color, metalness:0.05, roughness:0.45});
}

export default function App(){
  const mountRef = useRef(null);
  const tokensRef = useRef({A:null,B:null});
  const cellsRef = useRef([]);
  const positions = useRef(makeCurvedPositions(20,5.5,Math.PI*0.95,0)).current;
  const [posA,setPosA] = useState(0);
  const [posB,setPosB] = useState(0);
  const [turn,setTurn] = useState('A');
  const [scoreA,setScoreA] = useState(0);
  const [scoreB,setScoreB] = useState(0);
  const [current,setCurrent] = useState(()=>questions[Math.floor(Math.random()*questions.length)]);
  const [message,setMessage] = useState(null);
  const sfx = useSFX();
  const rendererRef = useRef(null);
  const requestRef = useRef(null);
  const cameraRef = useRef(null);

  useEffect(()=>{
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x071824, 0.02);
    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth/mount.clientHeight, 0.1, 1000);
    camera.position.set(0,3.2,9.8);
    camera.lookAt(0,0,0);
    cameraRef.current = camera;
    const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const hemi = new THREE.HemisphereLight(0xfff3e0, 0x222233, 0.5);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff,0.9);
    dir.position.set(5,10,6); dir.castShadow=true; scene.add(dir);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60,30), new THREE.ShadowMaterial({opacity:0.18}));
    ground.rotation.x = -Math.PI/2; ground.position.y = -0.6; ground.receiveShadow=true; scene.add(ground);

    const boxGeo = new THREE.BoxGeometry(1.0,0.18,1.2,6,1,6);
    const colors = [0xdff7ee, 0xfff3c9, 0xffe8e0, 0xe6f0ff];
    const specialForward = new Set([5,12]);
    const specialBack = new Set([8]);
    cellsRef.current = [];
    for(let i=0;i<positions.length;i++){
      const p = positions[i];
      const mat = createToonMaterial(colors[i%colors.length]);
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = p.rot;
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh);
      cellsRef.current.push(mesh);
      const canvas = document.createElement('canvas'); canvas.width=128; canvas.height=128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fillRect(0,0,128,128);
      ctx.fillStyle = '#022b3a'; ctx.font = 'bold 48px Nunito, sans-serif'; ctx.textAlign='center'; ctx.fillText((i+1).toString(),64,76);
      const tex = new THREE.CanvasTexture(canvas);
      const spMat = new THREE.SpriteMaterial({map:tex});
      const sp = new THREE.Sprite(spMat); sp.scale.set(0.8,0.8,1); sp.position.set(0,0.18,0.46);
      mesh.add(sp);
    }

    function createOwl(){
      const g = new THREE.Group();
      const bodyMat = createToonMaterial(0x6fb3d2);
      const headMat = createToonMaterial(0xfff0d6);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.35,32,32), bodyMat); body.scale.set(1,1.1,0.9); body.position.y = 0.25;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26,32,32), headMat); head.position.y = 0.68;
      const eyeMat = new THREE.MeshStandardMaterial({color:0x001529});
      const leye = new THREE.Mesh(new THREE.CircleGeometry(0.06,16), eyeMat); leye.position.set(-0.07,0.7,0.26);
      const reye = leye.clone(); reye.position.x = 0.07;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.06,0.12,8), createToonMaterial(0x3b2b1b)); tuft.position.set(0,0.95,0);
      g.add(body, head, leye, reye, tuft);
      g.traverse(n=>{ if(n.isMesh){ n.castShadow=true; n.receiveShadow=true; } });
      return g;
    }
    function createFox(){
      const g = new THREE.Group();
      const bodyMat = createToonMaterial(0xffa24b);
      const headMat = createToonMaterial(0xffe0c8);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.36,32,32), bodyMat); body.scale.set(1,1.05,0.9); body.position.y = 0.25;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26,32,32), headMat); head.position.y = 0.68;
      const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06,0.14,8), createToonMaterial(0xff7a2b)); earL.position.set(-0.12,0.95,0);
      const earR = earL.clone(); earR.position.x = 0.12;
      const eyeMat = new THREE.MeshStandardMaterial({color:0x001529});
      const leye = new THREE.Mesh(new THREE.CircleGeometry(0.06,16), eyeMat); leye.position.set(-0.07,0.7,0.26);
      const reye = leye.clone(); reye.position.x = 0.07;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12,0.5,8), createToonMaterial(0xffa24b)); tail.position.set(0,-0.05,-0.4); tail.rotation.x = -0.7;
      g.add(body, head, earL, earR, leye, reye, tail);
      g.traverse(n=>{ if(n.isMesh){ n.castShadow=true; n.receiveShadow=true; } });
      return g;
    }

    const owl = createOwl(); owl.position.set(positions[0].x-0.12, positions[0].y+0.03, positions[0].z); scene.add(owl);
    const fox = createFox(); fox.position.set(positions[0].x+0.12, positions[0].y+0.03, positions[0].z); scene.add(fox);
    tokensRef.current.A = owl; tokensRef.current.B = fox;

    let t = 0;
    function animate(){
      t += 0.004;
      camera.position.x = Math.sin(t)*0.45;
      camera.position.y = 3.2 + Math.sin(t*0.6)*0.08;
      renderer.render(scene, camera);
      requestRef.current = requestAnimationFrame(animate);
    }
    animate();

    function onResize(){ const w = mount.clientWidth, h = mount.clientHeight; renderer.setSize(w,h); camera.aspect = w/h; camera.updateProjectionMatrix(); }
    window.addEventListener('resize', onResize);

    return ()=>{ cancelAnimationFrame(requestRef.current); window.removeEventListener('resize', onResize); mount.removeChild(renderer.domElement); renderer.dispose(); };
  },[]);

  function lerp(a,b,t){ return a + (b-a)*t; }
  function moveToken(player,index){
    const token = tokensRef.current[player];
    if(!token) return;
    const p = positions[index];
    const start = token.position.clone();
    const end = {x: p.x + (player==='B'?0.12:-0.12), y: p.y+0.03, z: p.z};
    const dur = 420; const startTime = performance.now();
    function frame(now){
      const tt = Math.min(1,(now-startTime)/dur);
      const et = 1 - Math.pow(1-tt,3);
      token.position.x = lerp(start.x, end.x, et);
      token.position.y = lerp(start.y, end.y, et);
      token.position.z = lerp(start.z, end.z, et);
      if(tt<1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function answer(choiceId){
    if(!current) return;
    const correct = current.correct === choiceId;
    const player = turn;
    if(correct){
      sfx.ok();
      if(player==='A'){ setScoreA(v=>v+10); setPosA(v=>{ const nv=Math.min(19,v+1); setTimeout(()=>moveToken('A',nv),30); return nv; }); }
      else { setScoreB(v=>v+10); setPosB(v=>{ const nv=Math.min(19,v+1); setTimeout(()=>moveToken('B',nv),30); return nv; }); }
      setMessage({type:'ok', text:'✅ Correcto'});
      setTimeout(()=>{
        const idx = (player==='A'?posA+1:posB+1);
        if([5,12].includes(idx)){
          if(player==='A'){ setPosA(v=>Math.min(19,v+2)); setTimeout(()=>moveToken('A',Math.min(19,posA+2)),80); setMessage({type:'ok', text:'⭐ Avanzas 2'}); }
          else { setPosB(v=>Math.min(19,v+2)); setTimeout(()=>moveToken('B',Math.min(19,posB+2)),80); setMessage({type:'ok', text:'⭐ Avanzas 2'}); }
        }
        if([8].includes(idx)){
          if(player==='A'){ setPosA(v=>Math.max(0,v-2)); setTimeout(()=>moveToken('A',Math.max(0,posA-2)),80); setMessage({type:'bad', text:'⚠️ Retrocedes 2'}); }
          else { setPosB(v=>Math.max(0,v-2)); setTimeout(()=>moveToken('B',Math.max(0,posB-2)),80); setMessage({type:'bad', text:'⚠️ Retrocedes 2'}); }
        }
      },420);
    } else {
      sfx.bad();
      if(player==='A'){ setScoreA(v=>Math.max(0,v-5)); setPosA(v=>Math.max(0,v-1)); setTimeout(()=>moveToken('A',Math.max(0,posA-1)),30); }
      else { setScoreB(v=>Math.max(0,v-5)); setPosB(v=>Math.max(0,posB-1)); setTimeout(()=>moveToken('B',Math.max(0,posB-1)),30); }
      setMessage({type:'bad', text:'❌ Incorrecto'});
    }
    setTimeout(()=>{ setTurn(t=> t==='A'?'B':'A'); setCurrent(questions[Math.floor(Math.random()*questions.length)]); setMessage(null); },900);
  }

  useEffect(()=>{ if(posA>=19 || posB>=19){ sfx.win(); setMessage({type:'win', text: posA>posB? '🏆 Profesor Búho gana':'🏆 Aprendiz Zorro gana'}); } },[posA,posB]);

  function reset(){ setPosA(0); setPosB(0); setTurn('A'); setScoreA(0); setScoreB(0); setCurrent(questions[Math.floor(Math.random()*questions.length)]); setMessage(null); setTimeout(()=>{ moveToken('A',0); moveToken('B',0); },50); }

  return (
    <div className="app">
      <div className="hud">
        <div className="title">🎯 Caza el Material Correcto — Pixar Animals Edition</div>
        <div className="scores">
          <div className={`player ${turn==='A'?'active':''}`}><div className="avatar small blue">🦉</div><div>Profesor Búho</div><div>{scoreA} pts</div></div>
          <div className={`player ${turn==='B'?'active':''}`}><div className="avatar small orange">🦊</div><div>Aprendiz Zorro</div><div>{scoreB} pts</div></div>
        </div>
        <div className="controls"><button onClick={()=>reset()} className="btn">🔄 Reiniciar</button></div>
      </div>

      <div className="game-area">
        <div ref={mountRef} className="scene" />

        <div className="panel">
          <div className="turn-indicator">Turno: <strong>{turn==='A'?'Profesor Búho':'Aprendiz Zorro'}</strong></div>
          <div className="objective"><strong>Objetivo:</strong> {current.objective}</div>
          <div className="options">
            {current.options.map(opt=>(
              <button key={opt.id} className="opt" onClick={()=>answer(opt.id)}>
                <div className="emoji">{opt.emoji}</div>
                <div className="text"><div className="title">{opt.title}</div></div>
              </button>
            ))}
          </div>
          {message && <div className={`message ${message.type}`}>{message.text}</div>}
          <div className="legend"><strong>Casillas especiales:</strong> ⭐ avanza 2, ⚠️ retrocede 2</div>
        </div>
      </div>
    </div>
  );
}
