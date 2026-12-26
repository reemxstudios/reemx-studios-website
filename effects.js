import * as T from 'three'
export function start(canvas,context){
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true})
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.1,40)
 camera.position.z=7
 const group=new T.Group()
 scene.add(group,new T.HemisphereLight(0xffdddd,0x990000,2))
 const light=new T.DirectionalLight(0xffffff,4)
 light.position.set(3,5,2)
 scene.add(light)
 const gem=new T.OctahedronGeometry(.1)
 const ruby=new T.MeshStandardMaterial({color:0xcd0013,metalness:.38,roughness:.2,flatShading:true})
 const fragments=[[.49,.42],[.87,.29],[.56,.64],[.93,.59],[.79,.17]].map(([x,y])=>{
   const mesh=new T.Mesh(gem,ruby)
   mesh.scale.set(.55,1.42,.65)
   group.add(mesh)
   return {mesh,x,y}
 })
 const sparks=new T.InstancedMesh(new T.SphereGeometry(.008,5,4),new T.MeshBasicMaterial({color:0xff4926}),110)
 group.add(sparks)
 const obj=new T.Object3D()
 const seeds=Array.from({length:sparks.count},()=>[Math.random(),Math.random(),Math.random()])
 let width,height,px=0,py=0,t=0,last=0
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
   renderer.setSize(w,h,false)
   camera.aspect=w/h
   camera.updateProjectionMatrix()
   height=6.23
   width=height*w/h
   draw()
 }
 function draw(){
   group.position.x+=(px-group.position.x)*.04
   group.position.y+=(py-group.position.y)*.04
   fragments.forEach(({mesh,x,y},i)=>{
     mesh.position.set((x-.5)*width,(.5-y)*height+.13*Math.sin(t+i),0)
     mesh.rotation.set(i+t*.4,t*.65+i,.7)
   })
   seeds.forEach(([x,y,z],i)=>{
     const f=(y+t*(.04+.04*z))%1
     obj.position.set((x-.5)*width+.11*Math.sin(t+i),height*(f-.5),z)
     obj.scale.setScalar(z*Math.sin(f*Math.PI))
     obj.updateMatrix()
     sparks.setMatrixAt(i,obj.matrix)
   })
   sparks.instanceMatrix.needsUpdate=true
   renderer.render(scene,camera)
 }
 const button=document.querySelector('#motion')
 let running=!matchMedia('(prefers-reduced-motion: reduce)').matches,visible=true
 function sync(){
   button.hidden=false
   button.textContent=running?'Ⅱ':'▷'
   button.setAttribute('aria-label',running?'Pause animation':'Play animation')
   last=0
   renderer.setAnimationLoop(running&&visible?now=>{
     if(last)t+=Math.min(.06,(now-last)/1000)
     last=now
     draw()
   }:null)
 }
 button.onclick=()=>{running=!running;sync()}
 canvas.parentElement.onpointermove=e=>{
   px=(e.clientX/innerWidth-.5)*.45
   py=(.5-e.clientY/innerHeight)*.3
 }
 new ResizeObserver(resize).observe(canvas)
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas)
 resize()
 sync()
}
