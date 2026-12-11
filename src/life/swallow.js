// Pacific swallow. All construction coordinates below are millimetres, +Z toward the bill.
// The rig root is between the foot pads on the bamboo cut plane. X follows the rim.
import * as THREE from 'three';

const mm = 0.001;
const tau = 2 * Math.PI;
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const color = value => new THREE.Color(value);
const belly = color(0xa8a09a), flank = color(0x79716d), mantle = color(0x263442);
const crown = color(0x253241), breast = color(0x998983), cheek = color(0xa05d43);
const primary = color(0x414047), secondary = color(0x43505b), covert = color(0x334652);
const tailBlue = color(0x39414b), billHorn = color(0x373339), legTone = color(0x695552);

function surface() {
  return { positions: [], colors: [], indices: [] };
}

function vertex(s, point, tint) {
  s.positions.push(point.x * mm, point.y * mm, point.z * mm);
  s.colors.push(tint.r, tint.g, tint.b);
}

function quad(s, a, b, c, d) {
  s.indices.push(a, b, d, b, c, d);
}

function geometry(s) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.colors, 3));
  g.setIndex(s.indices);
  g.computeVertexNormals();
  return g;
}

// A succession of elliptical sections lets the back taper low over the tail and the lower
// breast turn up towards the throat. Each profile row is [z, centreHeight, width, height].
function plumage(s, profile, steps, tintAt, shiftX = 0) {
  const start = s.positions.length / 3;
  const profileAt = (i, k) => profile[THREE.MathUtils.clamp(i, 0, profile.length - 1)][k];
  for (let j = 0; j <= steps; j++) {
    const along = j / steps * (profile.length - 1);
    const i = Math.min(Math.floor(along), profile.length - 2), f = along - i;
    const [z, y, rx, ry] = Array.from({ length:4 }, (_, k) => {
      const a = profileAt(i - 1, k), b = profileAt(i, k), c = profileAt(i + 1, k), d = profileAt(i + 2, k);
      return b + .5 * f * ((c - a) + f * ((2*a - 5*b + 4*c - d) + f*(3*b - a - 3*c + d)));
    });
    for (let n = 0; n < 36; n++) {
      const a = tau * n / 36, nx = Math.cos(a), ny = Math.sin(a);
      vertex(s, v(shiftX + nx * Math.max(.06,rx), y + ny * Math.max(.06,ry), z), tintAt(z, nx, ny, a));
      if (j > 0) {
        const k = start + (j - 1) * 36 + n, next = start + (j - 1) * 36 + (n + 1) % 36;
        quad(s, k, next, next + 36, k + 36);
      }
    }
  }
}

// Joined, tapered rings follow each toe through its pad and nail.
function phalanx(s, points, tints, sides = 8) {
  const start = s.positions.length / 3;
  points.forEach(([x, y, z, radius], i) => {
    const prev = points[Math.max(0, i-1)], next = points[Math.min(points.length-1, i+1)];
    const dir = v(next[0]-prev[0], next[1]-prev[1], next[2]-prev[2]).normalize();
    const across = v(1,0,0).cross(dir).normalize(), normal = dir.clone().cross(across);
    for (let j = 0; j < sides; j++) {
      const a = tau*j/sides;
      const p = v(x,y,z).addScaledVector(across, radius*Math.cos(a)).addScaledVector(normal, radius*Math.sin(a));
      vertex(s, p, tints[Math.min(i, tints.length-1)]);
      if (i > 0) {
        const k = start + (i-1)*sides + j, n = start + (i-1)*sides + (j+1)%sides;
        quad(s, k, n, n+sides, k+sides);
      }
    }
  });
}

// The narrow vane sits on the leading side. A raised rachis, curved shaft and a dark edge
// catch the sun separately. The same vertices travel through every feather pose.
function feather(s, root, end, width, across, up, tint, bend = 1) {
  const start = s.positions.length / 3;
  const long = end.clone().sub(root);
  const widthDir = across.clone().addScaledVector(long, -across.dot(long)/long.lengthSq()).normalize();
  for (let row=0; row<=9; row++) {
    const u = row / 9;
    const envelope = Math.max(.02, Math.sin(Math.PI*Math.pow(u,.88))**.69);
    const mid = root.clone().lerp(end,u).addScaledVector(up, bend*Math.sin(Math.PI*u));
    for (const side of [-1,-.13,0,.18,1]) {
      const w = width * side * (side < 0 ? .68 : 1) * envelope;
      const p = mid.clone().addScaledVector(widthDir, w).addScaledVector(up, -Math.abs(w)*.18);
      const rim = Math.abs(side) === 1 ? .89 : side === 0 ? 1.15 : 1;
      vertex(s, p, tint.clone().multiplyScalar(rim*(.91+.09*u)));
    }
    if (row) for (let col=0;col<4;col++) {
      const k = start + (row-1)*5 + col;
      quad(s, k, k+5, k+6, k+1);
    }
  }
}

function wingShape(sign, pose) {
  const s = surface(), folded = pose === 'folded';
  const right = (x,y,z) => v(x*sign,y,z);
  const up = folded ? right(1,.27,0).normalize() : v(0,1,0);
  const across = folded ? right(.22,-1,0) : right(0,0,-1);
  function flex(p) {
    if (pose !== 'recovery') return p;
    const wrist = smooth(Math.abs(p.x), 32, 101);
    return v(p.x*(1-.17*wrist),p.y-17*wrist,p.z-11*wrist);
  }
  // Leading-edge skin over the arm and wrist. A continuous surface lies just inside the
  // overlapping feathers. It is especially visible in a swallow's pointed outer hand.
  const sections = [
    [0,7,-22, 1,4,7], [10,9,-24, 3,4,9], [28,11,-26, 5,4,11],
    [46,10,-28, 6,3,9], [60,6,-27, 6,2,-3], [79,0,-24, 5,1,-22],
    [94,-9,-20, 3,0,-47], [104,-16.1,-17.2, 2,-.4,-66],
  ];
  for (const [i,[x,front,back,fx,fy,fz]] of sections.entries()) {
    const taper=Math.sin(Math.PI*i/(sections.length-1))**.6;
    for (let k=0;k<=4;k++) {
      const chord=k/4;
      const p=folded ? right(fx+.35*Math.sin(chord*Math.PI),fy-6*taper*chord,fz-18*taper*chord) :
        right(x,1.65+.5*taper+1.0*Math.sin(Math.PI*chord)-2*chord,lerp(front,back,chord));
      vertex(s,flex(p),covert.clone().lerp(secondary,chord*.49));
      if (i && k) {
        const last=i*5+k;
        quad(s,last-6,last-1,last,last-5);
      }
    }
  }
  // Primaries form the outer, swept hand. The wrist folds forward above the secondaries.
  // On the upstroke the hand trails the elbow and narrows its area against the air.
  const tract = (foldRoot, foldTip, openRoot, openTip, w, col, camber) => {
    const root = folded ? foldRoot : openRoot, tip = folded ? foldTip : openTip;
    feather(s,flex(root),flex(tip),w*(folded?.74:1),across,up,col,camber);
  };
  for (let i=0;i<10;i++) {
    const u=i/9;
    tract(right(3.6+.8*u,3.6+.6*u,8.5-2*u),right(1.2+2.4*u,-7+7*u,-51-18*u),
      right(32+23*u,1.5+.5*u,6+3*u),right(39+66*u,1-1.8*u,-33+16*u),
      lerp(6.2,3.1,u),primary.clone().lerp(tailBlue,u*.28),1.15);
  }
  for (let i=0;i<11;i++) {
    const u=i/10;
    tract(right(1+3.1*u,1.4+2.2*u,1+7*u),right(2.2+3.1*u,-5.1-2.3*u,-19-28*u),
      right(.2+36*u,1.5+1.1*u,1+5*u),right(3+37*u,.5+.85*u,-27-6*u),
      5.1,secondary.clone().multiplyScalar(.93+.10*u),1.4);
  }
  // Greater and lesser coverts overlap by a quarter of their length at the wrist.
  for (let row=0;row<2;row++) for (let i=0;i<12;i++) {
    const u=i/11, lift=row*.52;
    tract(right(1.6+3.3*u+lift,3.5+2.1*u,4+8*u),
      right(4.5+3.4*u+lift,-3+3.2*row-1.4*u,-10-21*u+row*9),
      right(.8+49*u,2.5+lift,3+6*u),
      right(5+52*u,2.1+lift,-15+row*8.5-3*u),
      4.8-.7*row,covert.clone().lerp(secondary,.24+.23*u),1.3);
  }
  return s;
}

const edgeTint = color(0x39373b);
function feetShape() {
  const s=surface();
  for (const sign of [-1,1]) {
    const x=sign*7;
    phalanx(s,[[x,22,1,1.55],[x,12,-1.9,1.05],[x,6,-2.2,.83],[x,.91,0,.91]],[legTone,legTone,legTone]);
    for (const spread of [-1,0,1]) {
      const toe = x+spread*2.65;
      phalanx(s,[[x,1.15,0,.83],[x+spread*1.3,.74,2,.73],[toe,.66,4.3,.65],
        [toe+spread*.2,.55,5.1,.48],[toe+spread*.3,-.3,5.7,.28],[toe+spread*.3,-1.95,5.25,.06]],
        [legTone,legTone,legTone,edgeTint,edgeTint,edgeTint]);
    }
    phalanx(s,[[x,.94,.7,.72],[x+sign*.25,.65,-1.6,.62],[x+sign*.5,.48,-3.0,.46],
      [x+sign*.5,-.3,-3.6,.27],[x+sign*.5,-1.2,-3.45,.06]],[legTone,legTone,legTone,edgeTint]);
  }
  return s;
}

export function createSwallow() {
  const group=new THREE.Group(), body=new THREE.Group(), head=new THREE.Group(), tail=new THREE.Group();
  group.name='Pacific swallow';
  group.add(body);
  body.add(head,tail);
  head.position.set(0,9*mm,19*mm);
  tail.position.set(0,2*mm,-29*mm);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.73,side:THREE.DoubleSide});
  function add(parent,name,s) {
    const mesh=new THREE.Mesh(geometry(s),material);
    mesh.name=name; mesh.castShadow=true; mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  const trunk=surface();
  plumage(trunk,[[-48,5,.2,.3],[-43,5,5,5],[-34,4,10,8],[-18,2,14.1,12.4],
    [-1,.6,16.4,14.5],[9,1.5,15.5,14.4],[17,4,12.5,12.8],[23,6.8,7.5,9.5],[26,9,.3,.5]],
    49,(z,x,y,a)=>{
      const back=smooth(y+.09*Math.sin(1.5+.12*z)*Math.abs(x),-.03,.30);
      const base=belly.clone().lerp(flank,smooth(Math.abs(x),.35,.94)*.74).lerp(breast,smooth(z,6,20)*.50);
      const barb=Math.cos(z*.9+Math.cos(2*a)*1.8)*Math.sin(7*a+.019*z);
      return base.lerp(mantle,back).multiplyScalar(1+.041*barb);
    });
  add(body,'breast, flanks and mantle',trunk);

  const face=surface();
  plumage(face,[[-15,-1,.4,.6],[-11.4,0,8,7.5],[-5.8,1.5,12.0,10.9],[1.8,2.5,13.2,11.5],
    [7.7,2.2,12.0,10.1],[13,1.2,8.3,6.8],[17,1.1,2.1,2.5],[18,1.1,.2,.3]],
    42,(z,x,y)=>{
      const forehead=smooth(z+2.4*(1-Math.abs(x)),7.8,12.8)*smooth(y,.34,.61);
      const throat=(1-smooth(y+.06*Math.cos(.3*z),-.30,.10))*smooth(z,-9,1);
      const cheekPatch=smooth(z,-.4,6)*(1-smooth(y,.02,.26));
      return crown.clone().lerp(cheek,Math.max(forehead,throat,cheekPatch*.84));
    });
  const eyes=[];
  for (const sign of [-1,1]) {
    const x=sign*11.55;
    plumage(face,[[-3.15,0,.09,.10],[-2.6,0,.86,1.1],[-1.35,0,1.34,1.68],
      [0,0,1.55,1.76],[1.3,0,1.31,1.5],[2.3,0,.81,.9],[2.65,0,.09,.1]],16,
      (z,nx,ny)=>color(ny>.22 && z<-.9?0x45423e:0x221f1e),x);
    // Move the longitudinally built eye into its socket, slightly ahead of the cheek.
    const count=17*36*3;
    for (let i=face.positions.length-count;i<face.positions.length;i+=3) {
      face.positions[i+1]+=5.1*mm;
      face.positions[i+2]+=7.3*mm;
    }
    const eye=new THREE.Object3D(); eye.position.set(x*mm,5.1*mm,7.3*mm); head.add(eye); eyes.push(eye);
  }
  // A swallow's short bill is broad at the gape and almost flat in side view.
  plumage(face,[[11.6,1.0,6.3,1.90],[14.3,1.1,6.0,1.72],[18.9,.85,3.9,1.22],
    [22.5,.30,1.5,.62],[24,-.01,.12,.12]],14,(z,x,y)=>billHorn.clone().multiplyScalar(y>0?.91:1.07));
  add(head,'crown, rusty throat, eyes and bill',face);

  const train=surface();
  for (let i=-5;i<=5;i++) {
    const u=Math.abs(i)/5, lift=1.9*(1-u);
    feather(train,v(i*.53,lift*.2,0),v(i*2.2,lift,-50-10.6*u*u),
      2.9+.48*u,v(1,0,0),v(0,1,0),tailBlue.clone().multiplyScalar(1-.095*u),.85);
  }
  add(tail,'shallow-forked tail',train);
  const wings=[-1,1].map(sign=>{
    const wing=add(body,sign<0?'left wing':'right wing',wingShape(sign,'folded'));
    wing.position.set(sign*12.7*mm,7.2*mm,10.3*mm);
    const extended=geometry(wingShape(sign,'glide')), recovered=geometry(wingShape(sign,'recovery'));
    for (const key of ['position','normal']) wing.geometry.morphAttributes[key]=[extended.getAttribute(key),recovered.getAttribute(key)];
    wing.updateMorphTargets();
    return wing;
  });
  const feet=add(group,'fixed feet and curved claws',feetShape());
  const cue=(t,centre,width)=>Math.exp(-((t-centre)**2)/(width*width));
  function pose(time, flightWeight=0, beats=1, crouch=0) {
    const flight=THREE.MathUtils.clamp(flightWeight,0,1);
    const sitting=1-flight, pulse=Math.sin(time*tau*7.1), amp=THREE.MathUtils.clamp(beats,0,1)*flight;
    const cycle=((time%8.3)+8.3)%8.3;
    const scan=.43*cue(cycle,2,.47)-.62*cue(cycle,5.7,.71);
    body.position.y=mm*(24.7+(.27*Math.sin(4*time)-2*crouch)*sitting+.42*amp*pulse);
    body.rotation.x=sitting*(-.13+.07*crouch);
    head.rotation.set(.04*Math.sin(2.23*time)*sitting+.075*crouch,scan*sitting,.035*Math.sin(.91*time)*sitting);
    tail.rotation.x=-.048+(.10*cue(cycle,3.86,.15)-.048*cue(cycle,4.13,.18))*sitting+amp*.039*pulse;
    const recovery=amp*(.50+.50*Math.cos(time*tau*7.1-.38));
    wings.forEach((wing,i)=>{
      const sign=i?1:-1;
      wing.morphTargetInfluences[0]=flight-recovery;
      wing.morphTargetInfluences[1]=recovery;
      wing.rotation.z=sign*flight*(.105+beats*.80*pulse);
    });
    feet.scale.y=1-.66*flight;
    feet.position.set(0,.018*flight,-.004*flight);
    feet.rotation.x=-.75*flight;
  }
  pose(0);
  return {group,pose,feet,eyes};
}
