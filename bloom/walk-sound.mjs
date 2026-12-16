// Quiet procedural water and shelter-belt noise. Nothing is downloaded,
// recorded or played until the listener opts in.
export function soundscape(){
 const ac=new AudioContext()
 const bus=ac.createGain()
 bus.gain.value=0
 bus.connect(ac.destination)
 const position=ac.createStereoPanner(),cascade=ac.createGain()
 position.connect(cascade).connect(bus)
 function stream(destination,kind,hz,amount,cycle,seconds){
   const audio=ac.createBuffer(1,Math.round(ac.sampleRate*seconds),ac.sampleRate)
   const noise=audio.getChannelData(0)
   for(let j=0;j<noise.length;j++)noise[j]=Math.random()*2-1
   const source=ac.createBufferSource(),filter=ac.createBiquadFilter()
   filter.type=kind;filter.frequency.value=hz;filter.Q.value=.53
   source.buffer=audio;source.loop=true
   const gain=ac.createGain()
   gain.gain.value=amount
   const drift=ac.createOscillator(),depth=ac.createGain()
   drift.frequency.value=cycle;depth.gain.value=amount*.19
   drift.connect(depth).connect(gain.gain)
   source.connect(filter).connect(gain).connect(destination)
   source.start();drift.start()
 }
 stream(bus,'lowpass',370,.085,.079,3.84)
 stream(bus,'bandpass',1300,.016,.137,4.1)
 stream(position,'bandpass',730,.061,.28,2.81)
 stream(position,'bandpass',3400,.021,.73,2.67)
 stream(position,'bandpass',1850,.025,1.81,3.3)
 return {
   async start(){await ac.resume();bus.gain.setTargetAtTime(.75,ac.currentTime,.28)},
   stop(){return ac.suspend()},
   locate(camera,wet){
     const x=-1.12-camera.position.x,z=camera.position.z+.85
     const pan=Math.sin(Math.atan2(x,z)+camera.rotation.y)
     position.pan.setTargetAtTime(Math.min(.95,Math.max(-.95,pan)),ac.currentTime,.11)
     cascade.gain.setTargetAtTime(wet?3/Math.hypot(x,z):0,ac.currentTime,.15)
   },
   dispose(){ac.close()}
 }
}
