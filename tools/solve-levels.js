/*
  Exhaustive solver for every level in index.html.
  Searches all (position, turn, chord progress) states with the game's exact rules
  (walls, gates, lane-bound chords, deterministic fractures) and prints the shortest
  winning route and the minimum move budget it needs. Also writes tests/routes.json,
  which the QA test replays through real keyboard input.
  Usage: npm run solve
*/
const { chromium } = require('playwright');
const fs = require('fs');
const nodePath = require('path');
const routes = [];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + nodePath.resolve(__dirname, '../index.html')); await p.waitForTimeout(200);
  if (errs.length) { console.log('ERR', errs); }
  const data = await p.evaluate(() => ({ LEVELS, TILE_DEFS }));
  await b.close();
  const { LEVELS, TILE_DEFS } = data;
  const D = [[0,-1],[1,0],[0,1],[-1,0]];
  for (const L of LEVELS) {
    const map = L.map, R = map.length, Cc = map[0].length;
    const at = (c,r) => (c<0||r<0||c>=Cc||r>=R) ? null : map[r][c];
    const fs = (ch,t) => { const cfg=L.fractures[ch]; const f=cfg.activateTurn; if(t<f) return t>=f-cfg.warnTurns?'w':'d'; if(!cfg.activeTurns) return 'a'; const P=cfg.activeTurns+cfg.restTurns; return ((t-f)%P)<cfg.activeTurns?'a':'d'; };
    const chords = L.chords;
    const gateOpen = (ch, ci) => { const i = chords.findIndex(c=>c.gate===ch); if (i>=0) return i<ci; return TILE_DEFS[ch].exit ? ci>=chords.length : true; };
    const walk = (c,r,ci) => { const t=at(c,r); if(t===null) return false; const d=TILE_DEFS[t]; if(d.solid) return false; if(d.gate && !gateOpen(t,ci)) return false; return true; };
    const bells = []; let s;
    map.forEach((row,r)=>[...row].forEach((ch,c)=>{ if(TILE_DEFS[ch].bell) bells.push({c,r,id:ch}); if(ch==='S') s={c,r}; }));
    const dead = (c,r,t) => { const ch=at(c,r); return TILE_DEFS[ch].fracture && fs(ch,t)==='a'; };
    const key = (c,r,t,ci,pg)=>`${c},${r},${t},${ci},${pg}`;
    const start = {c:s.c,r:s.r,t:0,ci:0,pg:0,refund:0,prev:null,act:'start'};
    let frontier=[start]; const seen=new Set([key(s.c,s.r,0,0,0)]); let win=null;
    for (let t=0; t<160 && !win && frontier.length; t++) {
      const nf=[];
      for (const st of frontier) {
        const acts=[];
        for (const [dx,dy] of D) { const nc=st.c+dx,nr=st.r+dy; if(walk(nc,nr,st.ci)) acts.push({c:nc,r:nr,ci:st.ci,pg:st.pg,refund:st.refund,act:`${nc},${nr}`}); }
        const ch = chords[st.ci];
        if (ch) for (const bl of bells) if (Math.abs(bl.c-st.c)+Math.abs(bl.r-st.r)===1 && bl.id===ch.sequence[st.pg] && (!ch.lane || (bl.r>=ch.lane.rows[0] && bl.r<=ch.lane.rows[1]))) {
          let ci=st.ci,pg=st.pg+1,refund=st.refund; if(pg===ch.sequence.length){ci++;pg=0;refund+=ch.refund;}
          acts.push({c:st.c,r:st.r,ci,pg,refund,act:`STRIKE ${bl.id}`});
        }
        for (const a of acts) {
          const nt=st.t+1; if(dead(a.c,a.r,nt)) continue;
          const n={...a,t:nt,prev:st};
          if (at(a.c,a.r)==='E' && gateOpen('E',a.ci)) { win=n; break; }
          const k=key(a.c,a.r,nt,a.ci,a.pg); if(seen.has(k)) continue; seen.add(k); nf.push(n);
        }
        if (win) break;
      }
      frontier=nf;
    }
    if (!win) { console.log(L.name, 'UNSOLVABLE'); continue; }
    const path=[]; for(let n=win;n;n=n.prev) path.unshift(n);
    // required budget: at every non-final turn movesLeft = B - t + refund > 0
    let need=0; path.forEach((n,i)=>{ const req = (i===path.length-1) ? n.t - n.refund : n.t - n.refund + 1; need=Math.max(need,req); });
    console.log(`${L.name}: min turns ${win.t}, refunds ${win.refund}, min budget ${need}, budget set ${L.moveBudget}`);
    console.log('  strikes at turns:', path.filter(n=>n.act.startsWith('STRIKE')).map(n=>`${n.act}@${n.t}`).join(' '));
    console.log('  ROUTE:', JSON.stringify(path.slice(1).map(n=>n.act.startsWith('STRIKE')?n.act[7]:[n.c,n.r])));
    routes.push(path.slice(1).map(n=>n.act.startsWith('STRIKE')?n.act[7]:[n.c,n.r]));
  }
  fs.writeFileSync(nodePath.resolve(__dirname, '../tests/routes.json'), routes.map(r => JSON.stringify(r)).join('\n') + '\n');
  console.log('wrote tests/routes.json');
})();
