import * as T from 'three';

// Sew a closed strip around successive cross sections of a joint.
function garment(parent, rows, color, pleat=0, shape=1) {
  const segments=32, positions=[], faces=[];
  rows.forEach(([y,width,depth,z=0,notch=0],i)=>{
    for(let j=0;j<segments;j++){
      const angle=2*Math.PI*j/segments;
      const curve=v=>Math.sign(v)*Math.abs(v)**shape;
      const x=curve(Math.sin(angle)), front=curve(Math.cos(angle));
      const radius=1+pleat*(j%2);
      const dip=notch*Math.max(0,front)**16;
      positions.push(width*x*radius,y-dip,z+depth*front*radius);
      if(!i)continue;
      const a=(i-1)*segments+j, b=(i-1)*segments+(j+1)%segments;
      faces.push(a,a+segments,b,b,a+segments,b+segments);
    }
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({
    color,side:T.DoubleSide,flatShading:true,roughness:.76
  }));
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
}

function strap(parent,from,to,width,color){
  const start=new T.Vector3(...from), end=new T.Vector3(...to);
  const mesh=new T.Mesh(new T.BoxGeometry(width,start.distanceTo(end)+.012,.018),
    new T.MeshStandardMaterial({color}));
  mesh.position.lerpVectors(start,end,.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
  parent.add(mesh);
}

export function tailor(rig,id){
  const jade=id==='jenny';
  const cloth=jade?0x137769:0x9c2855, trim=jade?0x0c3236:0x331729;
  const gold=0xf1ba63;
  const pieces=[], covered=[];
  function layer(joint){
    const group=new T.Group();
    joint.add(group);
    pieces.push(group);
    return group;
  }
  for(const part of ['hip','boobL','boobR','cheekL','cheekR']){
    for(const child of rig[part].children) if(child.isMesh&&child.visible)covered.push(child);
  }
  const top=layer(rig.torso), waist=layer(rig.pelvis);
  garment(top,[[.685,.284,.187,-.023,.105],[.57,.306,.219,-.022],
    [.43,.27,.2,-.024],[.332,.223,.176,-.025]],cloth,0,.48);
  garment(top,[[.376,.259,.204,-.024],[.318,.233,.191,-.025]],trim,0,.47);
  garment(top,[[.34,.249,.201,-.024],[.326,.244,.199,-.024]],gold,0,.47);
  for(const sign of [-1,1]){
    const side=sign>0?'L':'R';
    const cup=layer(rig['boob'+side]);
    cup.position.set(sign*.021,-.219,.037);
    cup.rotation.z=sign*.08;
    garment(cup,[[.191,.034,.047],[.139,.143,.141],[.064,.186,.191],
      [-.032,.195,.207],[-.119,.165,.173],[-.164,.089,.115],[-.17,0,0]],cloth);
    garment(cup,[[.143,.141,.14],[.124,.16,.158]],trim);
    garment(cup,[[.136,.152,.149],[.128,.158,.155]],gold);
    strap(top,[sign*.178,.636,.206],[sign*.205,.809,.076],.052,trim);
    strap(top,[sign*.205,.809,.076],[sign*.205,.804,-.117],.052,trim);
    strap(top,[sign*.205,.804,-.117],[sign*.172,.622,-.237],.052,trim);
    strap(top,[sign*.132,.639,-.251],[-sign*.132,.424,-.231],.033,trim);
    const thigh=layer(rig['leg'+side]);
    thigh.position.x=sign*.024;
    garment(thigh,[[-.245,.151,.157],[-.292,.146,.152]],trim,0,.29);
    garment(thigh,[[-.256,.154,.16],[-.268,.153,.159]],gold,0,.29);
  }
  const clasp=new T.Mesh(new T.OctahedronGeometry(.055),new T.MeshStandardMaterial({color:gold}));
  clasp.position.set(0,.486,jade ? .341 : .362);
  clasp.scale.set(.86,1.28,.77);
  top.add(clasp);
  garment(waist,[[.205,.225,.172,-.035],[.097,.329,.209,-.046],
    [-.045,.409,.293,-.063],[-.235,.477,.339,-.064]],cloth,.044);
  garment(waist,[[.208,.242,.185,-.035],[.146,.299,.211,-.045]],trim,0,.5);
  garment(waist,[[.188,.266,.198,-.04],[.175,.281,.203,-.04]],gold,0,.5);
  garment(waist,[[-.194,.471,.339,-.064],[-.249,.489,.35,-.064]],trim,.044);
  garment(waist,[[-.225,.486,.351,-.064],[-.238,.491,.354,-.064]],gold,.044);
  let worn;
  rig.dress=visible=>{
    if(worn===visible)return;
    worn=visible;
    for(const piece of pieces)piece.visible=visible;
    for(const mesh of covered)mesh.visible=!visible;
  };
  rig.dress(true);
}
