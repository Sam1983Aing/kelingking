import * as THREE from 'three';

const ivory = '#cecfc5', smoke = '#626766', ink = '#353b3c';
const featherMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

// A strip has different colour on its dorsal and ventral faces. Both are real surfaces.
function plumage() {
  const positions = [], colours = [], indices = [];
  function vertex(x, y, z, colour) {
    const c = new THREE.Color(colour);
    positions.push(x, y, z);
    colours.push(c.r, c.g, c.b);
    return positions.length / 3 - 1;
  }
  function quad(a, b, c, d, reverse = false) {
    indices.push(...(reverse ? [a,c,b, a,d,c] : [a,b,c, a,c,d]));
  }
  function mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return new THREE.Mesh(g, featherMaterial);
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
  for (const face of [1,-1]) {
    let previous;
    for (let j = 0; j <= 9; j++) {
      const u = j/9, wave = Math.sin(Math.PI*u);
      const w = width * Math.max(.005, wave ** .62) * (1.1-.36*u);
      const mid = [root[0]+dx*u, root[1]+(tip[1]-root[1])*u+wave*bow, root[2]+dz*u];
      const row = [-.7,0,1].map(k => g.vertex(mid[0]+nx*w*k, mid[1]+face*(.0007+.025*w)*(1-.8*Math.abs(k))-.12*Math.abs(k)*w, mid[2]+nz*w*k, face>0?dorsal:ventral));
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

export function createSeaEagle(immature = false) {
  const group = new THREE.Group();
  const pale = immature ? '#aa9479' : ivory;
  const mantle = immature ? '#665449' : smoke;
  const body = plumage();
  barrel(body,[[-.32,.00,.012,.014],[-.23,.005,.065,.061],[-.06,.018,.102,.102],[.09,.01,.094,.105],[.17,.016,.071,.080],[.23,.04,.05,.056],[.24,.04,.003,.01]],mantle,pale);
  barrel(body,[[.13,.045,.044,.049],[.20,.070,.061,.056],[.255,.076,.066,.060],[.30,.070,.055,.050],[.321,.055,.041,.034],[.334,.054,.011,.013]],pale,pale);
  barrel(body,[[.305,.063,.038,.026],[.332,.068,.033,.024],[.359,.070,.023,.019],[.378,.062,.016,.014],[.387,.047,.010,.012],[.387,.036,.002,.003]],'#626158','#494b47',12);
  for(const s of [-1,1]){
    barrel(body,[[.263,.084,.002,.003],[.274,.085,.003,.006],[.280,.084,.002,.004]],'#39392e','#282921',10,s*.061);
  }
  const tailSurface=plumage();
  for(let i=-5;i<=5;i++){
    const u=i/5;
    feather(tailSurface,[.038*u,.009,0],[.126*u,.009-.012*Math.abs(u),-.275+.068*Math.abs(u)],.033,immature?mantle:ivory,immature?'#917d68':ivory,.004);
  }
  const tail=tailSurface.mesh();
  tail.position.z=-.21;
  group.add(body.mesh(),tail);
  const shoulders=[], wrists=[];
  for (const s of [-1,1]) {
    const arm=plumage(), hand=plumage();
    coverts(arm,s,[[0,0,.077,-.087],[.12,.016,.108,-.170],[.26,.032,.128,-.192],[.38,.044,.113,-.193],[.48,.053,.062,-.163],[.51,.052,.045,-.12]],mantle,pale);
    for(let i=0;i<9;i++){
      const u=i/8;
      feather(arm,[s*(.035+.390*u),.009+.055*u,.044+.036*Math.sin(u*Math.PI)],[s*(.060+.422*u),.002+.043*u,-.249+.038*u],.039, i%3===0?'#555b5a':mantle,immature?'#695d50':'#525655',.012);
    }
    coverts(hand,s,[[0,0,.061,-.145],[.13,.005,.050,-.152],[.25,.005,.009,-.132],[.35,.004,-.032,-.126],[.40,.003,-.065,-.116]],mantle,pale);
    for(let i=0;i<9;i++){
      const u=i/8;
      const span=.46-.22*u+.033*Math.sin(u*Math.PI);
      feather(hand,[s*(.27-.24*u),.008-.009*u,.019-.075*u],[s*span,-.008-.016*u,-.068-.209*u],.038-.010*(1-u),i%3===0?'#434744':ink,'#434849',.013);
    }
    const shoulder=new THREE.Group(), wrist=new THREE.Group();
    shoulder.position.set(s*.064,.034,.005);
    wrist.position.set(s*.478,.053,.006);
    shoulder.add(arm.mesh(),wrist);
    wrist.add(hand.mesh());
    group.add(shoulder);
    shoulders.push(shoulder);
    wrists.push(wrist);
  }
  function pose(lift, wristLift, sweep=0, fold=0, rudder=0, trim=0) {
    tail.rotation.set(trim, rudder*.14, -rudder*.18);
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      shoulders[j].rotation.set(0,s*(.035+sweep+.77*fold),s*(lift-.62*fold),'YXZ');
      wrists[j].rotation.set(0,s*(sweep*.8+.67*fold),s*(wristLift-.58*fold),'YXZ');
    }
  }
  pose(.14,-.045);
  return {group, pose};
}

