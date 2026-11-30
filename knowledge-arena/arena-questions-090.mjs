import {ARENA_090_BLOCKS} from './arena-question-data-090.mjs?v=090';

// Select verified reference URLs for exact facts rather than assigning a generic
// source to every question in a category. All remaining explanations are original.
const references=Object.freeze({
 'ka090-net-009':'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/404',
 'ka090-net-010':'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/201',
 'ka090-home-019':'https://www.nist.gov/pml/special-publication-330/sp-330-section-2'
});
export const ARENA_090_QUESTIONS=Object.freeze(ARENA_090_BLOCKS.flatMap(([block,category,difficulty,rows])=>
 rows.trim().split('\n').map((row,index)=>{
   const id='ka090-'+block+'-'+String(index+1).padStart(3,'0'),fields=row.split('|').map(s=>s.trim());
   if(fields.length!==6||fields.some(s=>!s))throw new Error('Invalid question: '+id);
   const [prompt,answer,d1,d2,d3,explanation]=fields,distractors=[d1,d2,d3];
   if(new Set([answer,...distractors]).size!==4)throw new Error('Duplicate choices: '+id);
   return Object.freeze({id,category,difficulty,prompt,answer,distractors:Object.freeze(distractors),explanation,source:references[id]||''});
 })
));
