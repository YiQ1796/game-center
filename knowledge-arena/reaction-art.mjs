// Every interaction uses locally served, original watercolor WebP cutouts.
// Keep the names independent of paths so the 11 choreographies do not depend on the art layout.
const art=Object.freeze({
  banana:'fx-banana',pan:'fx-pan',plane:'fx-plane',book:'ui-notebook',
  peel:'fx-peel',hand:'fx-hand',trophy:'ui-trophy',clock:'ui-clock',
  star:'ui-spark',burst:'fx-burst'
});
export const propNames=Object.freeze(Object.keys(art));
export function propUrl(name){
  if(!Object.hasOwn(art,name))throw new Error('Unknown reaction prop: '+name);
  return './art/'+art[name]+'.webp';
}
export function preloadReactionArt(){
  if(typeof Image!=='function')return [];
  return [...new Set([...propNames.map(propUrl),'./art/ui-letter.webp','./art/ui-ink.webp'])].map(src=>{
    const image=new Image();image.src=src;return image;
  });
}
