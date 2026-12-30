const ENGINE_FILES = Array.from({ length: 6 }, (_, index) => import.meta.env.BASE_URL + 'audio/engine/loop_' + index + '.wav');
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class GameAudio {
  constructor() {
    this.context=null;this.master=null;this.engineVoices=[];this.engineSources=[];
    this.engineLoaded=false;this.loading=null;this.volume=.78;this.muted=false;
    this.noiseSource=null;this.skidFilter=null;this.skidGain=null;this.windFilter=null;this.windGain=null;
    this.fallbackOscillator=null;this.fallbackFilter=null;this.fallbackGain=null;
    this.disposed=false;this.unlocked=false;
    this.visibilityHandler=()=>{
      if(!this.context||!this.unlocked)return;
      if(document.hidden&&this.context.state==='running')void this.context.suspend();
      else if(!document.hidden&&this.context.state==='suspended')void this.context.resume();
    };
    document.addEventListener('visibilitychange',this.visibilityHandler);
  }

  unlock() {
    if(this.disposed)return false;
    if(!this.context){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)return false;
      this.context=new Context({latencyHint:'interactive'});
      this.master=this.context.createGain();
      this.master.gain.value=this.muted?0:this.volume;
      this.master.connect(this.context.destination);
      this.engineVoices=ENGINE_FILES.map(()=>{
        const gain=this.context.createGain();gain.gain.value=0;gain.connect(this.master);return gain;
      });
      this.createRoadNoise();
    }
    this.unlocked=true;
    if(this.context.state==='suspended')void this.context.resume();
    this.refreshMasterGain();
    if(!this.loading)this.loading=this.loadEngineLoops();
    return true;
  }

  async loadEngineLoops() {
    const context=this.context;
    const loaded=await Promise.allSettled(ENGINE_FILES.map(async(url)=>{
      const response=await fetch(url,{cache:'force-cache'});
      if(!response.ok)throw new Error('Audio moteur indisponible : '+response.status);
      return context.decodeAudioData(await response.arrayBuffer());
    }));
    if(this.disposed||!this.context)return;
    let count=0;
    loaded.forEach((result,index)=>{
      if(result.status!=='fulfilled')return;
      const source=context.createBufferSource();source.buffer=result.value;source.loop=true;
      source.connect(this.engineVoices[index]);source.start();this.engineSources.push(source);count++;
    });
    this.engineLoaded=count>0;
    if(!this.engineLoaded)this.createFallbackEngine();
  }

  createRoadNoise() {
    const context=this.context,length=Math.max(1,Math.floor(context.sampleRate*1.25));
    const buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
    let pink=0;
    for(let i=0;i<length;i++){const white=Math.random()*2-1;pink=(pink+.035*white)/1.035;data[i]=pink*3.2;}
    this.noiseSource=context.createBufferSource();this.noiseSource.buffer=buffer;this.noiseSource.loop=true;
    this.skidFilter=context.createBiquadFilter();this.skidFilter.type='bandpass';this.skidFilter.frequency.value=2600;this.skidFilter.Q.value=.72;
    this.skidGain=context.createGain();this.skidGain.gain.value=0;
    this.noiseSource.connect(this.skidFilter);this.skidFilter.connect(this.skidGain);this.skidGain.connect(this.master);
    this.windFilter=context.createBiquadFilter();this.windFilter.type='lowpass';this.windFilter.frequency.value=720;
    this.windGain=context.createGain();this.windGain.gain.value=0;
    this.noiseSource.connect(this.windFilter);this.windFilter.connect(this.windGain);this.windGain.connect(this.master);
    this.noiseSource.start();
  }

  createFallbackEngine() {
    if(!this.context||this.fallbackOscillator)return;
    const context=this.context;
    this.fallbackOscillator=context.createOscillator();this.fallbackOscillator.type='sawtooth';
    this.fallbackFilter=context.createBiquadFilter();this.fallbackFilter.type='lowpass';this.fallbackFilter.frequency.value=420;
    this.fallbackGain=context.createGain();this.fallbackGain.gain.value=.0001;
    this.fallbackOscillator.connect(this.fallbackFilter);this.fallbackFilter.connect(this.fallbackGain);
    this.fallbackGain.connect(this.master);this.fallbackOscillator.start();
  }

  setVolume(value){this.volume=clamp(Number(value)||0,0,1);this.refreshMasterGain();}
  toggle(){this.muted=!this.muted;if(!this.muted)this.unlock();this.refreshMasterGain();return !this.muted;}
  refreshMasterGain(){if(this.context&&this.master)this.master.gain.setTargetAtTime(this.muted?0:this.volume,this.context.currentTime,.08);}

  update(dt,state,input={},driftIntensity=0,active=true) {
    if(!this.context||!this.unlocked||!state)return;
    const context=this.context,now=context.currentTime;
    const speed=clamp(Math.abs(state.speed||0),0,78),speed01=speed/78;
    const rpm=active?clamp(state.rpm||900,850,8200):850;
    const rpm01=clamp((rpm-850)/(8200-850),0,1);
    const load=active?clamp(input.throttle||0,0,1):0;
    const position=rpm01*(ENGINE_FILES.length-1),lower=Math.floor(position);
    const upper=Math.min(ENGINE_FILES.length-1,lower+1),fraction=position-lower;
    const engineLevel=active ? (.16+load*.20+speed01*.10) : .035;
    this.engineVoices.forEach((voice,index)=>{
      const weight=index===lower?1-fraction:index===upper?fraction:0;
      voice.gain.setTargetAtTime(engineLevel*weight,now,.065);
    });
    if(this.fallbackOscillator){
      this.fallbackOscillator.frequency.setTargetAtTime(54+rpm01*154,now,.09);
      this.fallbackFilter.frequency.setTargetAtTime(240+rpm01*980,now,.12);
      this.fallbackGain.gain.setTargetAtTime(this.engineLoaded ? .0001 : engineLevel*.52,now,.08);
    }
    const tyreSlip=Math.max(
      Math.abs(state.wheelSlipAngle?.[2]||0),Math.abs(state.wheelSlipAngle?.[3]||0),
      Math.abs(state.wheelSlipRatio?.[2]||0)*.7,Math.abs(state.wheelSlipRatio?.[3]||0)*.7
    );
    const slide=active?Math.max(clamp(driftIntensity||0,0,1.5),clamp(tyreSlip,0,1.5)):0;
    const tyreVolume=clamp((speed01*.07+slide*.15)*(slide>.12?1:.12),0,.22);
    this.skidGain.gain.setTargetAtTime(tyreVolume,now,.09);
    this.skidFilter.frequency.setTargetAtTime(1700+slide*2350,now,.11);
    this.windGain.gain.setTargetAtTime(active?speed01*speed01*.105:0,now,.16);
    this.windFilter.frequency.setTargetAtTime(360+speed01*900,now,.18);
  }

  dispose() {
    if(this.disposed)return;this.disposed=true;
    document.removeEventListener('visibilitychange',this.visibilityHandler);
    this.engineSources.forEach(source=>{try{source.stop();source.disconnect();}catch{}});
    try{this.noiseSource?.stop();}catch{}try{this.fallbackOscillator?.stop();}catch{}
    if(this.context&&this.context.state!=='closed')void this.context.close();
  }
}
