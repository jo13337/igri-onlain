import * as T from 'three';

// Attach garments to the same pivots as the model, keeping the GLB unchanged.
export function tailor(rig,id){
  const jade=id==='jenny';
  const cloth=jade?0x22615c:0x753752, edge=jade?0x133d43:0x412a45;
  const linen=0xffdfb1, gold=0xe6ab51, leather=0x553729;
  const garments=[], covered=[];
  for(const part of ['torso','hip','hipbend','upperBodyL','upperBodyR','boobL','boobR','cheekL','cheekR']){
    for(const child of rig[part]?.children||[]) if(child.isMesh&&child.visible)covered.push(child);
  }
  const styles=new Map();
  function panel(parent,w,h,d,x,y,z,color){
    if(!parent)return;
    if(!styles.has(color))styles.set(color,new T.MeshLambertMaterial({color}));
    const geo=new T.BoxGeometry(w,h,d);
    geo.translate(x,y,z);
    const mesh=new T.Mesh(geo,styles.get(color));
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);garments.push(mesh);
  }
  const torso=rig.torso,hip=rig.pelvis;
  const high=rig.head.getWorldPosition(new T.Vector3()).y-hip.getWorldPosition(new T.Vector3()).y;
  panel(torso,.59,high-.08,.42,0,high/2,0,cloth);
  panel(torso,.66,.39,.46,0,high-.29,0,cloth);
  panel(torso,.64,.105,.48,0,high-.09,0,edge);
  panel(torso,.45,.10,.46,0,high-.028,0,linen);
  panel(torso,.095,.36,.022,0,high-.27,.237,edge);
  for(let j=0;j<3;j++) panel(torso,.037,.037,.025,0,high-.19-j*.098,.255,gold);
  for(const sign of [-1,1]){
    panel(torso,.027,.36,.021,sign*.24,high-.29,.234,gold);
    const arm=sign===1?rig.armL:rig.armR;
    if(!arm)continue;
    const center=new T.Box3();
    for(const mesh of arm.children)if(mesh.isMesh)center.union(new T.Box3().setFromObject(mesh));
    if(center.isEmpty())continue;
    const c=arm.worldToLocal(center.getCenter(new T.Vector3()));
    const size=center.getSize(new T.Vector3());
    panel(arm,size.x+.045,size.y+.035,size.z+.05,c.x,c.y,c.z,cloth);
    panel(arm,size.x+.06,.064,size.z+.066,c.x,c.y-size.y*.39,c.z,linen);
  }
  panel(hip,.64,.36,.45,0,.21,0,cloth);
  panel(hip,.71,.22,.51,0,.025,0,cloth);
  panel(hip,.78,.20,.57,0,-.158,0,edge);
  panel(hip,.79,.037,.58,0,-.214,0,gold);
  panel(hip,.68,.117,.48,0,.22,0,leather);
  panel(hip,.135,.094,.032,0,.22,.25,gold);
  panel(hip,.075,.05,.034,0,.22,.253,leather);
  let worn;
  rig.dress=visible=>{
    if(worn===visible)return;
    worn=visible;
    for(const m of garments)m.visible=visible;
    for(const m of covered)m.visible=!visible;
  };
  rig.dress(true);
}
