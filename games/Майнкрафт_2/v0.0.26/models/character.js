import * as T from 'three';

// Dimensions in metres, measured from the ground in the neutral pose.
const models = {
  jenny: {skin: 0xf8caa7, shoulder: 1.725, hip: .89, depth: -.048, stockings: true},
  chel:  {skin: 0xa85d39, shoulder: 1.744, hip: .905, depth: -.025, cuffs: true}
};

// Bevel the corners while keeping the flat faces of the voxel silhouette.
const outline = [[-.8,-1],[.8,-1],[1,-.8],[1,.8],[.8,1],[-.8,1],[-1,.8],[-1,-.8]];

function surface(parent, upper, lower, rings, palette, sign) {
  const positions=[], indices=[], weights=[], joints=[], colors=[];
  const count=outline.length;
  // Each ring has a centre, two radii, a bend weight and a colour.
  rings.forEach(([x,y,width,depth,bend,tint=0],i)=>{
    for (const [u,v] of outline) {
      positions.push(sign*x+u*width,y,v*depth);
      joints.push(0,1,0,0);
      weights.push(1-bend,bend,0,0);
      colors.push(...palette[tint].toArray());
    }
    if (!i) return;
    for (let j=0;j<count;j++) {
      const a=(i-1)*count+j, b=(i-1)*count+(j+1)%count;
      indices.push(a,b,a+count,b,b+count,a+count);
    }
  });
  const last=positions.length/3-count;
  for(let i=1;i<count-1;i++) indices.push(0,i+1,i,last,last+i,last+i+1);
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  mesh.name=upper.name+'-surface';
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.position.copy(upper.position);
  parent.add(mesh);
  parent.updateWorldMatrix(true,true);
  mesh.bind(new T.Skeleton([upper,lower]),upper.matrixWorld.clone());
  mesh.updateMatrixWorld(true);
  return mesh;
}

function clearParts(pivot) {
  for (const child of [...pivot.children]) if(child.isMesh) child.removeFromParent();
}

export function buildCharacter(rig,id) {
  const cfg=models[id];
  const palette=[cfg.skin,0x30233e,0x463254,0x21c1bf,0x167d83].map(c=>new T.Color(c));
  // A continuous core joins the pelvis to the shoulder girdle.
  const height=cfg.shoulder-rig.pelvis.position.y;
  const core=[
    [0,height+.038,.224,.107,1],
    [0,height-.025,.295,.134,1],
    [0,height-.155,.257,.145,1],
    [0,height-.285,.221,.127,.91],
    [0,.33,.17,.112,.68],
    [0,.235,.17,.115,.39],
    [0,.122,.21,.13,.12],
    [0,.036,.23,.137,0]
  ];
  const body=surface(rig.root,rig.pelvis,rig.torso,core,palette,1);
  body.name='spine-surface';
  body.geometry.translate(0,0,cfg.depth);
  rig.bodySurface=body;
  const neck=new T.Mesh(new T.BoxGeometry(.195,.235,.184),
    new T.MeshStandardMaterial({color:cfg.skin}));
  neck.name='neck-bridge';
  neck.position.set(0,cfg.shoulder+.063-rig.pelvis.position.y,cfg.depth);
  rig.torso.add(neck);
  for (const side of ['L','R']) {
    const sign=side==='L'?1:-1;
    const arm=rig['arm'+side], forearm=rig['forearm'+side];
    const leg=rig['leg'+side], shin=rig['shin'+side];
    for (const part of [arm,forearm,leg,shin,rig['curves'+side],rig['knee'+side]]) clearParts(part);
    arm.name='shoulder'+side;
    forearm.name='elbow'+side;
    leg.name='hip'+side;
    shin.name='knee'+side;
    arm.position.set(sign*.31,cfg.shoulder-rig.pelvis.position.y,cfg.depth);
    forearm.position.set(sign*.134,-.409,0);
    leg.position.set(sign*.135,cfg.hip-rig.pelvis.position.y,cfg.depth);
    shin.position.set(0,.49-cfg.hip,0);

    const sleeve=[
      [-.016,.075,.07,.065,0],[-.012,.045,.098,.093,0],
      [.02,-.06,.099,.097,0],[.103,-.32,.095,.095,0],
      [.12,-.368,.098,.101,.14],[.134,-.409,.097,.102,.5],
      [.149,-.452,.095,.1,.86],[.164,-.5,.092,.092,1],
      [.215,-.657,.087,.086,1]
    ];
    if (cfg.cuffs) sleeve.push([.216,-.66,.111,.11,1,4],[.218,-.667,.111,.11,1,3],
      [.236,-.72,.111,.11,1,3],[.238,-.727,.111,.11,1,4],[.239,-.73,.087,.086,1]);
    sleeve.push([.264,-.808,.087,.087,1],[.268,-.82,.077,.077,1]);
    surface(rig.torso,arm,forearm,sleeve,palette,sign);

    const knee=.49-cfg.hip;
    const rows=[
      [0,.101,.094,.109,0],[.018,.04,.129,.131,0],
      [.028,-.073,.153,.144,0],[.021,-.18,.15,.146,0],
      [0,knee+.105,.118,.132,0],[0,knee+.047,.12,.134,.12],
      [0,knee,.121,.138,.5],[0,knee-.05,.12,.134,.88],
      [0,knee-.08,.117,.131,1]
    ];
    if (cfg.stockings) {
      for(let i=0;i<9;i++)rows.push([0,knee-.081-i*.046,.118,.132,1,1+i%2]);
    }
    rows.push([0,-cfg.hip+.012,.118,.132,1,cfg.stockings?1:0],
      [0,-cfg.hip,.111,.124,1,cfg.stockings?1:0]);
    surface(rig.pelvis,leg,shin,rows,palette,sign);
  }
}
