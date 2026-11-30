import {BLOCKS_120,NEWS_ROWS_120,NEWS_SOURCES_120} from './arena-question-data-120.mjs?v=120';

function buildQuestions(key,category,difficulty,rows,hasSource=false){
  return rows.trim().split('\n').map((row,index)=>{
    const fields=row.split('|').map(s=>s.trim());
    const id='ka120-'+key+'-'+String(index+1).padStart(3,'0');
    if(fields.length!==(hasSource?7:6)||fields.some(s=>!s))throw Error('Invalid question fields '+id);
    const [prompt,answer,a,b,c,explanation,reference]=fields;
    const source=hasSource?NEWS_SOURCES_120[reference]:'';
    if(hasSource&&!source)throw Error('Invalid news reference '+id);
    return Object.freeze({id,category,prompt,answer,distractors:Object.freeze([a,b,c]),difficulty,explanation,source});
  });
}
export const ARENA_120_QUESTIONS=Object.freeze([
  ...BLOCKS_120.flatMap(([key,category,difficulty,rows])=>buildQuestions(key,category,difficulty,rows)),
  ...buildQuestions('news','新聞時事',2,NEWS_ROWS_120,true)
]);
