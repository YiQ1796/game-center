import {EXTRA_110_BLOCKS,NEWS_SOURCES_110,NEWS_110_ROWS} from './arena-question-data-110.mjs?v=110.3';

function buildQuestions(key,category,difficulty,rows,hasSource=false){
  return rows.trim().split('\n').map((row,index)=>{
    const [prompt,answer,a,b,c,explanation,reference]=row.split('|').map(s=>s.trim());
    const id='ka110-'+key+'-'+String(index+1).padStart(3,'0');
    const source=hasSource?NEWS_SOURCES_110[reference]:'';
    if(!prompt||!answer||!a||!b||!c||!explanation||(hasSource&&!source))throw Error('Invalid question '+id);
    return Object.freeze({id,category,prompt,answer,distractors:Object.freeze([a,b,c]),difficulty,explanation,source});
  });
}
export const ARENA_110_QUESTIONS=Object.freeze([
  ...EXTRA_110_BLOCKS.flatMap(([key,category,difficulty,rows])=>buildQuestions(key,category,difficulty,rows)),
  ...buildQuestions('news','新聞時事',2,NEWS_110_ROWS,true)
]);
