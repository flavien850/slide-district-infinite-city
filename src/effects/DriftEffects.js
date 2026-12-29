import * as THREE from 'three';

function smokeTexture() {
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'rgba(235,242,248,.72)');g.addColorStop(.28,'rgba(205,218,228,.32)');g.addColorStop(1,'rgba(150,170,190,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
}

export class DriftEffects {
  constructor(scene, quality) {
    this.scene=scene;this.maxSmoke=quality.name==='ÉLEVÉ'?150:quality.name==='ÉQUILIBRÉ'?95:45;
    this.smoke=[];this.spawnClock=0;this.markCount=420;this.markCursor=0;this.lastMarks=[null,null];
    this.positions=new Float32Array(this.maxSmoke*3);
    this.sizes=new Float32Array(this.maxSmoke);
    this.alphas=new Float32Array(this.maxSmoke);
    this.life=new Float32Array(this.maxSmoke);
    this.lifeMax=new Float32Array(this.maxSmoke);
    this.velocities=Array.from({length:this.maxSmoke},()=>new THREE.Vector3());
    this.geo=new THREE.BufferGeometry();
    this.geo.setAttribute('position',new THREE.BufferAttribute(this.positions,3));
    this.geo.setAttribute('aSize',new THREE.BufferAttribute(this.sizes,1));
    this.geo.setAttribute('aAlpha',new THREE.BufferAttribute(this.alphas,1));
    this.texture=smokeTexture();
    this.smokeMaterial = new THREE.ShaderMaterial({
      uniforms:{uSmokeMap:{value:this.texture}},
      vertexShader:`attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        void main(){
          vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
          gl_Position=projectionMatrix*mvPosition;
          gl_PointSize=clamp(aSize*(100.0/max(1.0,-mvPosition.z)),3.0,72.0);
          vAlpha=aAlpha;
        }`,
      fragmentShader:`uniform sampler2D uSmokeMap;
        varying float vAlpha;
        void main(){
          vec4 texel=texture2D(uSmokeMap,gl_PointCoord);
          float alpha=texel.a*vAlpha;
          if(alpha<0.012) discard;
          gl_FragColor=vec4(vec3(0.82,0.87,0.92)*texel.rgb,alpha);
        }`,
      transparent:true,
      depthWrite:false,
      blending:THREE.NormalBlending,
    });
    this.points=new THREE.Points(this.geo,this.smokeMaterial);
    this.points.frustumCulled=false;scene.add(this.points);
    this.maxSparks=96;this.sparkPositions=new Float32Array(this.maxSparks*3);this.sparkLife=new Float32Array(this.maxSparks);this.sparkVelocities=Array.from({length:this.maxSparks},()=>new THREE.Vector3());
    for(let i=0;i<this.maxSparks;i++)this.sparkPositions[i*3+1]=-1000;
    this.sparkGeo=new THREE.BufferGeometry();this.sparkGeo.setAttribute('position',new THREE.BufferAttribute(this.sparkPositions,3));
    this.sparkMaterial = new THREE.PointsMaterial({color:0xffc36a,size:.085,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending});
    this.sparkPoints=new THREE.Points(this.sparkGeo,this.sparkMaterial);this.sparkPoints.frustumCulled=false;scene.add(this.sparkPoints);
    this.sparkCursor=0;
    this.markGeo=new THREE.PlaneGeometry(.14,.66);
    this.markMat=new THREE.MeshBasicMaterial({color:0x111417,transparent:true,opacity:.53,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
    this.marks=new THREE.InstancedMesh(this.markGeo,this.markMat,this.markCount);this.marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.marks.frustumCulled=false;scene.add(this.marks);
    const dummy=new THREE.Object3D();for(let i=0;i<this.markCount;i++){dummy.position.set(0,-100,0);dummy.updateMatrix();this.marks.setMatrixAt(i,dummy.matrix);}this.marks.instanceMatrix.needsUpdate=true;
    this.dummy=dummy;
  }

  spawnSmoke(x,y,z,dirX,dirZ,amount=1){
    for(let n=0;n<amount;n++){
      const idx=this.findDead();const life=.65+Math.random()*.85;
      this.positions[idx*3]=x+(Math.random()-.5)*.24;this.positions[idx*3+1]=y+Math.random()*.18;this.positions[idx*3+2]=z+(Math.random()-.5)*.24;
      this.life[idx]=life;this.lifeMax[idx]=life;this.sizes[idx]=1.35+Math.random()*1.35;this.alphas[idx]=0;
      this.velocities[idx].set(-dirX*(1.0+Math.random()*2)+(Math.random()-.5)*.7,.45+Math.random()*1.3,-dirZ*(1.0+Math.random()*2)+(Math.random()-.5)*.7);
    }
  }

  findDead(){let best=0;for(let i=0;i<this.maxSmoke;i++)if(this.life[i]<=0)return i;else if(this.life[i]<this.life[best])best=i;return best;}

  spawnImpact(x,y,z,nx,nz,speed){
    if(speed<7)return;
    const count=Math.min(34,Math.round(speed*1.25));
    for(let n=0;n<count;n++){
      const i=this.sparkCursor++%this.maxSparks;this.sparkPositions[i*3]=x+(Math.random()-.5)*.24;this.sparkPositions[i*3+1]=y+(Math.random()-.5)*.18;this.sparkPositions[i*3+2]=z+(Math.random()-.5)*.24;
      const side=(Math.random()-.5)*2.8,up=.4+Math.random()*3.2,out=.7+Math.random()*3.8;
      this.sparkVelocities[i].set(-nx*out+nz*side,up,-nz*out-nx*side);this.sparkLife[i]=.22+Math.random()*.42;
    }
  }

  addMark(x,z,yaw,wheelSide){
    const dummy=this.dummy;dummy.position.set(x,.035+wheelSide*.001,z);dummy.rotation.set(-Math.PI/2,0,-yaw);dummy.scale.set(1,1,1);dummy.updateMatrix();this.marks.setMatrixAt(this.markCursor,dummy.matrix);this.markCursor=(this.markCursor+1)%this.markCount;this.marks.instanceMatrix.needsUpdate=true;
  }

  update(dt,state,input){
    this.spawnClock+=dt;
    const rearSlip=Math.max(Math.abs(state.wheelSlipRatio?.[2]??0),Math.abs(state.wheelSlipRatio?.[3]??0));
    const rearAngle=Math.max(Math.abs(state.wheelSlipAngle?.[2]??0),Math.abs(state.wheelSlipAngle?.[3]??0));
    const sliding=state.speed>3.5 && (rearSlip>.16 || rearAngle>.13 || input.handbrake>.2);
    if(sliding){
      const fx=Math.sin(state.yaw),fz=Math.cos(state.yaw);
      if(this.spawnClock>.028){this.spawnClock=0;for(const side of [-1,1]){
        const x=state.x+fx*-1.28+Math.cos(state.yaw)*side*.8;const z=state.z+fz*-1.28-Math.sin(state.yaw)*side*.8;
        this.spawnSmoke(x,.34,z,fx,fz,state.speed>18?2:1);
        this.addMark(x,z,state.yaw,side);
      }}
    } else this.spawnClock=Math.min(this.spawnClock,.06);
    for(let i=0;i<this.maxSmoke;i++){
      if(this.life[i]<=0){this.alphas[i]=0;continue;}
      this.life[i]=Math.max(0,this.life[i]-dt);
      const age=1-this.life[i]/Math.max(this.lifeMax[i],.001);
      const envelope=Math.sin(Math.PI*age);
      this.alphas[i]=envelope*.58;
      const v=this.velocities[i];
      this.positions[i*3]+=v.x*dt;
      this.positions[i*3+1]+=v.y*dt;
      this.positions[i*3+2]+=v.z*dt;
      v.multiplyScalar(Math.max(0,1-dt*.72));
      this.sizes[i]+=.9*dt;
    }
    this.geo.attributes.position.needsUpdate=true;
    this.geo.attributes.aSize.needsUpdate=true;
    this.geo.attributes.aAlpha.needsUpdate=true;
    this.points.position.set(0,0,0);
    for(let i=0;i<this.maxSparks;i++){if(this.sparkLife[i]<=0)continue;this.sparkLife[i]-=dt;if(this.sparkLife[i]<=0){this.sparkPositions[i*3+1]=-1000;continue;}const v=this.sparkVelocities[i];this.sparkPositions[i*3]+=v.x*dt;this.sparkPositions[i*3+1]+=v.y*dt;this.sparkPositions[i*3+2]+=v.z*dt;v.y-=8.5*dt;v.multiplyScalar(Math.max(0,1-dt*1.8));}
    this.sparkGeo.attributes.position.needsUpdate=true;
  }

  dispose(){
    this.scene.remove(this.points,this.marks,this.sparkPoints);
    this.geo.dispose();
    this.sparkGeo.dispose();
    this.smokeMaterial.dispose();
    this.sparkMaterial.dispose();
    this.texture.dispose();
    this.markGeo.dispose();
    this.markMat.dispose();
    this.marks.dispose();
  }
}
