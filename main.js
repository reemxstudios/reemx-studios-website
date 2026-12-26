const modal = document.querySelector('dialog')
document.querySelector('#more').onclick = () => modal.showModal()
modal.onclick = e => {
  if (e.target === modal && !modal.matches(':hover')) modal.close()
}
const canvas = document.querySelector('canvas')
const context = canvas.getContext('webgl2',{alpha:true,antialias:true})
if(context) import('./effects.js').then(({start}) => start(canvas,context))
