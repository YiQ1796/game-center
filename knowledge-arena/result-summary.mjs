import {AvatarMotion} from './avatar-motion.mjs?v=100';
import {getSkin} from './skins.mjs?v=070';

// The authoritative winner is a seat number, not the position of a displayed card.
export function resultOutcome(winner, seat) {
  return winner === -1 ? 'draw' : winner === seat ? 'win' : 'loss';
}

const presentations = {
  win: {title:'勝利', caption:'本場知識霸主', icon:'laurel', motion:'celebrate'},
  loss: {title:'落敗', caption:'下次再戰！', icon:'notebook', motion:'dejected'},
  draw: {title:'平手', caption:'棋逢對手', icon:'handshake', motion:null},
};
const element = (tag, cls, text) => {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

function confetti() {
  const layer = element('div','result-confetti');
  layer.setAttribute('aria-hidden','true');
  for (let i=0; i<22; i++) {
    const piece = element('i','');
    piece.style.setProperty('--x', (8+(i*37)%86)+'%');
    piece.style.setProperty('--delay', (i%7)*.09+'s');
    piece.style.setProperty('--drift', ((i%5)-2)*18+'px');
    piece.style.setProperty('--spin', (i%2 ? 260 : -210)+'deg');
    piece.style.setProperty('--paint',['#f5d77a','#b68a3d','#fff4c0','#6c9a65'][i%4]);
    layer.append(piece);
  }
  return layer;
}

export function renderResultSummary(node, view, localSeat, {costumeArt,uiIcon,fmt,roundCount,winReward,mode}) {
  const localOutcome = resultOutcome(view.winner, localSeat);
  const draw = localOutcome === 'draw';
  const win = localOutcome === 'win';
  const banner = element('header','result-banner '+localOutcome);
  banner.dataset.outcome = localOutcome;
  const medal = element('div','result-medal');
  medal.append(uiIcon(win?'trophy':draw?'handshake':'notebook'));
  const title = draw?'本場平手！':win?'你是本場知識霸主！':'本場落敗・下次再戰！';
  const reward = element('p','result-reward');
  if(win) reward.append(element('span','','本局獲得'),uiIcon('coin'),element('span','',winReward+' 香蕉幣'));
  else reward.textContent=draw?'勢均力敵・本局不扣香蕉幣':'再接再厲・本局不扣香蕉幣';
  banner.append(element('div','result-kicker','腦力擂台 ／ 最終戰報'),medal,element('h2','',title),reward);

  const scores = element('div','result-scores');
  const animations = [];
  for(const seat of [localSeat,1-localSeat]) {
    const outcome = resultOutcome(view.winner,seat);
    const style = presentations[outcome];
    const card = element('article','result-score result-'+outcome);
    card.dataset.outcome=outcome;
    card.dataset.seat=String(seat);
    const heading=element('div','result-card-heading');
    const badge=element('span','result-outcome-badge');
    badge.append(uiIcon(style.icon),element('span','',style.title));
    heading.append(badge,element('span','result-player-role',seat===localSeat?'你':mode==='bot'?'電腦關主':'好友對手'));

    const portrait=element('div','result-portrait');
    const ornament=element('div','result-portrait-ornament');
    ornament.setAttribute('aria-hidden','true');
    const art=costumeArt(view.skins?.[seat],'result-costume');
    const pedestal=element('div','result-pedestal');
    pedestal.setAttribute('aria-hidden','true');
    pedestal.append(element('span','',outcome==='win'?'I':outcome==='loss'?'II':'＝'));
    if(outcome==='win') {
      portrait.append(confetti());
      const crown=uiIcon('trophy','result-crown');
      // An existing trophy illustration crowns the winning portrait, not a new costume.
      portrait.append(crown);
    }
    portrait.append(ornament,art,pedestal);
    const tag=element('div','result-rank-caption', style.caption);
    const name=element('h3','result-player-name',view.names[seat]);
    const skin=element('span','result-skin-name',getSkin(view.skins?.[seat]).name);
    const points=element('div','result-points');
    points.append(element('strong','',fmt(view.scores[seat])),element('span','','分'));
    const stats=element('div','result-stats');
    for(const [label,value] of [['答對題數',view.correctCounts[seat]+'/'+roundCount],['最高連答',view.bestStreaks[seat]+' 題']]) {
      const stat=element('div','result-stat');
      stat.append(element('small','',label),element('b','',value));stats.append(stat);
    }
    card.append(heading,portrait,tag,name,skin,points,stats);
    scores.append(card);
    if(style.motion) animations.push({art,skin:getSkin(view.skins?.[seat]),motion:style.motion});
  }

  const gap=Math.abs(view.scores[0]-view.scores[1]);
  const margin=element('div','result-margin');
  margin.append(element('span','',draw?'雙方同分':win?'領先對手':'落後對手'),element('strong','',fmt(gap)),element('span','','分'));
  node.append(banner,scores,margin);

  // One bounded animation per portrait. Existing rig stops automatically when removed;
  // reduced-motion users keep the full static visual distinction.
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    requestAnimationFrame(()=>{
      for(const {art,skin,motion} of animations) {
        if(art.isConnected && art.getBoundingClientRect().width>0) new AvatarMotion(art,skin.asset).play(motion);
      }
    });
  }
}
