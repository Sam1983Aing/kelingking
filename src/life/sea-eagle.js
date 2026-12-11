import * as THREE from 'three';

const ivory = '#cecfc5', smoke = '#626766', ink = '#353b3c';


// A strip has different colour on its dorsal and ventral faces. Both are real surfaces.
function plumage(material) {
  const positions = [], colours = [], indices = [], markings = [];
  function vertex(x, y, z, colour, u=0, width=0, tract=0, seed=0) {
    const c = new THREE.Color(colour);
    positions.push(x, y, z);
    colours.push(c.r, c.g, c.b);
    markings.push(u,width,tract,seed);
    return positions.length / 3 - 1;
  }
  function quad(a, b, c, d, reverse = false) {
    indices.push(...(reverse ? [a,c,b, a,d,c] : [a,b,c, a,c,d]));
  }
  function mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    g.setAttribute('aPlumage',new THREE.Float32BufferAttribute(markings,4));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
  return { vertex, quad, mesh };
}

// Rings run tail to bill. Their height offsets give the eagle a full chest, flat crown and
// sharply downturned culmen. A dorsal saddle meets the paler flanks below shoulder height.
function barrel(g, rings, top, bottom, sides = 16, originX = 0) {
  const rows = rings.map(([z, y, rx, ry]) => {
    const row = [];
    for (let j = 0; j < sides; j++) {
      const a = j * Math.PI * 2 / sides;
      row.push(g.vertex(originX + rx * Math.cos(a), y + ry * Math.sin(a), z, Math.sin(a) > 0.38 ? top : bottom));
    }
    return row;
  });
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides;
    g.quad(rows[i-1][j], rows[i-1][k], rows[i][k], rows[i][j]);
  }
}

// A cambred feather, broad near the root and tapering to an asymmetric, rounded tip.
function feather(g, root, tip, width, dorsal, ventral, bow = .014) {
  const dx = tip[0] - root[0], dz = tip[2] - root[2];
  const len = Math.hypot(dx,dz), nx = dz/len, nz = -dx/len;
  const id=THREE.MathUtils.euclideanModulo(root[0]*91.41+tip[2]*36.02,1);
  for (const face of [1,-1]) {
    let previous;
    for (let j = 0; j <= 13; j++) {
      const u = j/13, wave = Math.sin(Math.PI*u);
      const w = width * Math.max(.005, wave ** .49) * (1.1-.36*u);
      const mid = [root[0]+dx*u, root[1]+(tip[1]-root[1])*u+wave*bow, root[2]+dz*u];
      const row = [-.7,0,1].map(k => g.vertex(mid[0]+nx*w*k, mid[1]+face*(.0007+.025*w)*(1-.8*Math.abs(k))-.12*Math.abs(k)*w, mid[2]+nz*w*k, face>0?dorsal:ventral,u,k,1,id));
      if (previous) for(let k=0;k<2;k++) g.quad(previous[k],row[k],row[k+1],previous[k+1],face<0);
      previous=row;
    }
  }
}

// Cross-sections of the armwing and the palm of the handwing form a continuous aerofoil.
// Each tuple is span, height, leading edge and trailing edge. The secondaries overlap it.
function coverts(g, sign, stations, top, under) {
  for (const side of [1,-1]) {
    let prev;
    for (const [x,y,front,back] of stations){
      const row=[0,.22,.55,1].map(u=>g.vertex(sign*x,y+side*(.001+Math.sin(Math.PI*u)*(.023-.012*x))+.008*Math.sin(Math.PI*u),front+(back-front)*u,side>0?top:under));
      if(prev) for(let k=0;k<3;k++)g.quad(prev[k],row[k],row[k+1],prev[k+1],side*sign<0);
      prev=row;
    }
  }
}

export function createSeaEagle(immature, material) {
  const group = new THREE.Group();
  const pale = immature ? '#aa9479' : ivory;
  const mantle = immature ? '#665449' : smoke;
  const body = plumage(material);
  // The crown continues the mantle into a low, projecting brow. The chest tapers into
  // the neck without a ball-shaped seam. The cere and lower mandible stay distinct.
  barrel(body,[[-.32,.014,.004,.007],[-.25,.017,.049,.047],[-.16,.023,.081,.078],
    [-.055,.025,.099,.097],[.065,.022,.104,.105],[.14,.028,.089,.091],
    [.20,.040,.072,.075],[.24,.047,.060,.062],[.265,.052,.029,.037]],mantle,pale,24);
  barrel(body,[[.16,.05,.050,.05],[.215,.073,.060,.057],[.25,.082,.061,.052],
    [.277,.084,.059,.047],[.298,.080,.058,.044],[.318,.073,.047,.039],
    [.339,.064,.030,.028],[.346,.056,.013,.017]],pale,pale,24);
  barrel(body,[[.313,.062,.029,.022],[.340,.065,.027,.021],[.365,.065,.022,.018],
    [.379,.062,.016,.015],[.387,.054,.011,.014],[.390,.040,.006,.010],[.389,.032,.001,.003]],
    '#787b76','#4a4b45',16);
  barrel(body,[[.320,.044,.025,.014],[.350,.045,.020,.010],[.373,.049,.008,.006]],
    '#484b47','#655f58',12);
  for(const side of [-1,1]){
    // The exposed iris is small beneath a light overhanging orbital ridge.
    barrel(body,[[.278,.083,.002,.003],[.285,.084,.006,.008],[.293,.084,.004,.006],
      [.297,.084,.001,.003]],'#796751','#493e32',14,side*.055);
    barrel(body,[[.285,.084,.002,.003],[.289,.085,.002,.005],[.293,.085,.001,.002]],
      '#252726','#242321',12,side*.060);
    barrel(body,[[.265,.095,.002,.002],[.28,.095,.004,.004],[.302,.089,.003,.002]],
      pale,pale,12,side*.054);
  }
  const tailSurface=plumage(material);
  for(let i=-5;i<=5;i++){
    const u=i/5;
    feather(tailSurface,[.038*u,.009,0],[.126*u,.009-.012*Math.abs(u),-.275+.068*Math.abs(u)],.033,immature?mantle:ivory,immature?'#917d68':ivory,.004);
  }
  const tail=tailSurface.mesh();
  tail.position.z=-.21;
  group.add(body.mesh(),tail);
  const shoulders=[], wrists=[], surfaces=[];
  for (const s of [-1,1]) {
    const arm=plumage(material), hand=plumage(material);
    coverts(arm,s,[[0,0,.077,-.087],[.12,.016,.108,-.170],[.26,.032,.128,-.192],[.38,.044,.113,-.193],[.48,.053,.062,-.163],[.51,.052,.045,-.12]],mantle,pale);
    for(let i=0;i<9;i++){
      const u=i/8;
      feather(arm,[s*(.035+.390*u),.009+.055*u,.044+.036*Math.sin(u*Math.PI)],[s*(.060+.422*u),.002+.043*u,-.249+.038*u],.039, i%3===0?'#555b5a':mantle,immature?'#695d50':'#525655',.012);
    }
    // Overlapping greater and median coverts break the broad plane across the arm.
    for(let row=0;row<2;row++)for(let i=0;i<10-row;i++){
      const u=i/(9-row),x=.025+.394*u;
      const leading=.073+.033*Math.sin(Math.PI*u);
      const y=.026+.052*u+.005*row;
      const ends=-.133+.019*u+.077*row;
      const tone=(immature?['#776655','#80705f','#705f51']:['#686e6f','#717777','#5e6666'])[(i+2*row)%3];
      feather(arm,[s*x,y,leading],[s*(x+.046),y-.014,ends],.033,tone,pale,.006);
    }
    coverts(hand,s,[[0,0,.061,-.145],[.105,.005,.057,-.150],[.20,.012,.022,-.129],[.255,.010,-.012,-.112],[.29,.005,-.048,-.093]],mantle,pale);
    // The outer hand has five open slots and a shorter outermost primary. Inner
    // primaries overlap into the secondaries, giving the trailing edge a softer contour.
    const lengths=[.410,.476,.507,.510,.488,.445,.394,.327,.258];
    for(let i=0;i<lengths.length;i++){
      const u=i/8, outer=1-u;
      const dorsal=(immature?['#514a41','#49443e','#595044']:['#444a4b','#3c4345','#515759'])[i%3];
      feather(hand,[s*(.193-.165*u),.009+.0016*i,.049-.109*u],
        [s*lengths[i],.019+.026*outer-.017*u,.017-.276*u],
        .034+.008*u,dorsal,immature?'#5a5048':'#42484a',.004+.015*u);
    }
    for(let i=0;i<7;i++){
      const u=i/6;
      feather(hand,[s*(.040+.14*u),.018,.024-.017*u],[s*(.14+.170*u),.014,-.145+.074*u],
        .031, i%2?mantle:'#686c6b',pale,.006);
    }
    const shoulder=new THREE.Group(), wrist=new THREE.Group();
    shoulder.position.set(s*.064,.034,.005);
    wrist.position.set(s*.478,.053,.006);
    const armMesh=arm.mesh(),handMesh=hand.mesh();
    // Fold the same feather tracts onto the flanks. The wrist travels inward as the
    // primaries slide over the shorter secondaries, as on a bird settled on a ledge.
    for(const [mesh,isHand] of [[armMesh,false],[handMesh,true]]) {
      const g=mesh.geometry,p=g.attributes.position,folded=new Float32Array(p.count*3);
      for(let k=0;k<p.count;k++){
        const span=Math.abs(p.getX(k)),z=p.getZ(k),y=p.getY(k);
        const u=span/.51;
        folded[k*3]=s*((isHand?.006:.015)+.018*Math.sin(u*Math.PI)-.11*z+.1*y);
        folded[k*3+1]=y*.33+(isHand?.015:.03)+.15*z-.032*u;
        folded[k*3+2]=(isHand?.012:.080)-span*(isHand?.57:.62)+.24*z;
      }
      g.morphAttributes.position=[new THREE.Float32BufferAttribute(folded,3)];
      const foldedGeo=g.clone();
      foldedGeo.setAttribute('position',g.morphAttributes.position[0]);
      foldedGeo.computeVertexNormals();
      g.morphAttributes.normal=[foldedGeo.attributes.normal.clone()];
      foldedGeo.dispose();
      mesh.updateMorphTargets();surfaces.push(mesh);
    }
    shoulder.add(armMesh,wrist);
    wrist.add(handMesh);
    group.add(shoulder);
    shoulders.push(shoulder);
    wrists.push(wrist);
  }
  const legSurface=plumage(material);
  function shank(points,radii,colour) {
    const rows=[];
    for(let i=0;i<points.length;i++){
      const p=new THREE.Vector3(...points[i]);
      const axis=new THREE.Vector3().fromArray(points[Math.min(i+1,points.length-1)]).sub(new THREE.Vector3().fromArray(points[Math.max(0,i-1)])).normalize();
      const side=new THREE.Vector3(1,0,0).cross(axis).normalize(), front=axis.clone().cross(side);
      const row=[];
      for(let k=0;k<8;k++){
        const q=k*Math.PI/4;
        const v=p.clone().addScaledVector(side,radii[i]*Math.cos(q)).addScaledVector(front,radii[i]*Math.sin(q));
        row.push(legSurface.vertex(v.x,v.y,v.z,colour,0,0,2));
      }
      if(i)for(let k=0;k<8;k++)legSurface.quad(rows[i-1][k],rows[i-1][(k+1)%8],row[(k+1)%8],row[k]);
      rows.push(row);
    }
  }
  for(const s of [-1,1]){
    const x=.043*s;
    shank([[x,.002,.004],[x,-.059,-.026],[x,-.111,.018]],[.014,.010,.008],'#a49b83');
    for(const [dx,dz] of [[-.026,.054],[0,.072],[.027,.054],[.004,-.046]]){
      shank([[x,-.110,.017],[x+dx*.61,-.115,.017+dz*.6],[x+dx,-.113,.017+dz]],
        [.007,.005,.0035],'#918775');
      shank([[x+dx,-.113,.017+dz],[x+1.06*dx,-.115,.018+dz*1.12],[x+dx,-.119,.018+dz*1.13]],
        [.0038,.002,.0003],'#484942');
    }
  }
  const feet=legSurface.mesh();group.add(feet);
  function pose(lift, wristLift, sweep=0, fold=0, rudder=0, trim=0) {
    tail.rotation.set(trim-.05*fold, rudder*.14, -rudder*.18);
    feet.scale.set(1,.31+.69*fold,1);
    feet.position.set(0,-.041*(1-fold),-.105*(1-fold));
    for(const mesh of surfaces) mesh.morphTargetInfluences[0]=fold;
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      shoulders[j].rotation.set(0,s*(.035+sweep)*(1-fold),s*lift*(1-fold),'YXZ');
      wrists[j].rotation.set(0,s*sweep*.8*(1-fold),s*wristLift*(1-fold),'YXZ');
      wrists[j].position.set(s*(.478*(1-fold)+.024*fold),.053-.035*fold,.006-.195*fold);
    }
  }
  pose(.14,-.045);
  return {group, pose};
}

