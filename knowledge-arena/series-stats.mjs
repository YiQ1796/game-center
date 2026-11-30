// The room host (or the solo game) owns the cumulative standings.
// They are separate from the wallet and lifetime history.
export function emptySeries(){
  return {played:0,wins:[0,0],draws:0,points:[0,0],lastMatchId:null};
}
export function normalizeSeries(value){
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  if(!value||!Array.isArray(value.wins)||value.wins.length!==2||
    !Array.isArray(value.points)||value.points.length!==2||
    ![value.played,value.draws,...value.wins,...value.points].every(valid)||
    value.played!==value.wins[0]+value.wins[1]+value.draws||
    (value.played>0&&!/^[0-9a-f]{32}$/.test(value.lastMatchId)))return emptySeries();
  return {played:value.played,wins:[...value.wins],draws:value.draws,
    points:[...value.points],lastMatchId:value.lastMatchId||null};
}
export function recordFinishedMatch(current,match){
  const series=normalizeSeries(current);
  if(match?.phase!=='finished'||series.lastMatchId===match.id||!/^([0-9a-f]{32})$/.test(match.id)||
    ![-1,0,1].includes(match.winner)||!Array.isArray(match.scores)||match.scores.length!==2||
    !match.scores.every(n=>Number.isSafeInteger(n)&&n>=0))return series;
  series.played++;
  if(match.winner===-1)series.draws++;
  else series.wins[match.winner]++;
  series.points=series.points.map((score,seat)=>score+match.scores[seat]);
  series.lastMatchId=match.id;
  return series;
}
export const seriesLeader=series=>series.wins[0]===series.wins[1]?-1:series.wins[0]>series.wins[1]?0:1;
