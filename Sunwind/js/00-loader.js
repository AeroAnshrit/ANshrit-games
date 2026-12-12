// Collects the game parts, then starts them in the order index.html lists them.
// Each part's return value becomes available to later parts under its name (e.g. __core).
const Sunwind={
 parts:[],
 part(name,init){this.parts.push({name,init})},
 async start(){
  let current='';
  try{
   for(const {name,init} of this.parts){current=name;window[name]=await init()}
  }catch(error){
   console.error('Sunwind failed in part '+current,error);
   const loading=document.querySelector('#loading');
   if(!loading.textContent.includes('WebGL'))loading.textContent='Could not start the game ('+current+': '+error.message+')';
  }
 }
};
