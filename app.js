/* ============================================================
   十二系情感主人格 · 逻辑层
   计分与参考站一致；结果页按主人格注入 THEME 主题色整页换肤
   ?demo=shenhai（或 深海系 / 深海）可直接预览某人格结果页
   ============================================================ */
function ico(inner){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

function bandOf(score){
  if(score>=60) return "比较接近";
  if(score>=40) return "视情况而定";
  return "较少出现";
}

function computeResult(answers){
  const raw = {}, max = {};
  TYPES.forEach(t=>{raw[t.key]=0;max[t.key]=0});
  QUESTIONS.forEach((qs,i)=>{
    if(qs.opts){
      const chosen = answers[i];
      const opt = qs.opts[chosen];
      qs.opts.forEach(o=>{ max[o.type] = (max[o.type]||0) + 3; });
      if(opt){ raw[opt.type] = (raw[opt.type]||0) + 3; }
    } else {
      max[qs.type] = (max[qs.type]||0) + 5;
      const v = answers[i] || 0;
      raw[qs.type] = (raw[qs.type]||0) + v;
    }
  });
  const rows = TYPES.map((t,idx)=>({
    ...t,
    score: max[t.key] ? Math.round(raw[t.key]/max[t.key]*100) : 0,
    idx
  }));
  rows.sort((a,b)=> b.score - a.score || a.idx - b.idx);
  return {rows, master:rows[0], assistant:rows[1], deficient:rows[rows.length-1]};
}

// ---------- demo：把指定系顶为主人格，并保持榜单自洽 ----------
const params = new URLSearchParams(location.search);
const DEMO_RAW = (params.get('demo')||'').trim().toLowerCase();
let DEMO_KEY = null;
if(DEMO_RAW){
  const found = TYPES.find(t =>
    t.key.toLowerCase()===DEMO_RAW ||
    t.name.toLowerCase()===DEMO_RAW ||
    t.name.replace('系','').toLowerCase()===DEMO_RAW
  );
  if(found) DEMO_KEY = found.key;
}
function demoResult(key){
  const base = computeResult(new Array(QUESTIONS.length).fill(2)).rows;
  const others = base.filter(r=>r.key!==key);
  // 其余系按原相对高低映射到 30~76，主人格固定 88
  const minS = Math.min(...others.map(r=>r.score)), maxS = Math.max(...others.map(r=>r.score));
  const mapped = others.map(r=>{
    const norm = maxS>minS ? (r.score-minS)/(maxS-minS) : 0.5;
    return {...r, score: Math.round(30 + norm*46)};
  });
  const master = {...base.find(r=>r.key===key), score:88};
  const rows = [master].concat(mapped).sort((a,b)=>b.score-a.score || a.idx-b.idx);
  return {rows, master:rows[0], assistant:rows[1], deficient:rows[rows.length-1]};
}

// ---------- 主题注入 ----------
function applyTheme(key){
  const th = THEME[key] || THEME.yueguang;
  const rs = document.documentElement.style;
  rs.setProperty('--main', th.main);
  rs.setProperty('--bg', th.bg);
  rs.setProperty('--g1', th.g1);
  rs.setProperty('--g2', th.g2);
  rs.setProperty('--chip', th.chip);
  rs.setProperty('--border', th.border);
  rs.setProperty('--soft', th.soft);
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', th.bg);
}
function resetTheme(){
  ['--main','--bg','--g1','--g2','--chip','--border','--soft'].forEach(k=>document.documentElement.style.removeProperty(k));
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content','#F2F4F8');
}

const view = document.getElementById('view');
const backBtn = document.getElementById('backBtn');
const toastEl = document.getElementById('toast');
let answers = new Array(QUESTIONS.length).fill(null);
let cur = 0;
let autoTimer = null;

function toast(msg){
  toastEl.textContent = msg; toastEl.classList.add('show');
  setTimeout(()=>toastEl.classList.remove('show'), 1500);
}

function renderStart(){
  resetTheme();
  backBtn.style.visibility = 'hidden';
  document.body.classList.add('on-home');
  const cloud = TYPES.map(t=>`<span><i style="background:${THEME[t.key].main}"></i>${t.name}</span>`).join('');
  view.innerHTML = `
    <div class="start">
      <div class="kicker">TWELVE KEI · 情感人格图鉴</div>
      <h1>十二系<br><em>情感主人格</em></h1>
      <p class="lead">看看你在亲密关系里，最像哪一系</p>
      <div class="cloud">${cloud}</div>
      <p class="note">
        重力、浮力、电波、深海、月光、地雷、郁娇、傲沉、清醒、守护、依赖、轻浮，十二种恋爱里的样子。24 道小题，看看你更像哪一系。<br>
        没有标准答案，凭第一感觉选就好，两三分钟的事。结果仅供娱乐与自我探索参考。
      </p>
      <button class="btn-primary" id="startBtn">开 始 测 试</button>
    </div>`;
  document.getElementById('startBtn').onclick = ()=>{ cur=0; renderQuiz(); };
  window.scrollTo(0,0);
}

function renderQuiz(){
  clearTimeout(autoTimer);
  resetTheme();
  document.body.classList.remove('on-home');
  backBtn.style.visibility = cur>0 ? 'visible' : 'hidden';
  backBtn.onclick = ()=>{ if(cur>0){cur--; renderQuiz();} };
  const qs = QUESTIONS[cur];
  const isScale = !!qs.scale;
  const sel = answers[cur];

  let optsHtml;
  if(isScale){
    optsHtml = `<div class="scale">` + qs.scale.map((t,i)=>
      `<button class="opt ${sel===i+1?'sel':''}" data-i="${i+1}"><span class="tag">${i+1}</span>${t}</button>`
    ).join('') + `</div>`;
  } else {
    optsHtml = `<div class="opts">` + qs.opts.map((o,i)=>
      `<button class="opt ${sel===i?'sel':''}" data-i="${i}"><span class="tag">${'ABCD'[i]}</span>${o.text}</button>`
    ).join('') + `</div>`;
  }

  const isLast = cur === QUESTIONS.length-1;
  view.innerHTML = `
    <div class="quiz">
      <div class="q-meta"><span>第 <b>${cur+1}</b> / ${QUESTIONS.length} 题</span><span>${Math.round(cur/QUESTIONS.length*100)}%</span></div>
      <div class="progress"><i style="width:${cur/QUESTIONS.length*100}%"></i></div>
      <div class="q-text">${qs.q}</div>
      ${optsHtml}
      <div class="q-foot">
        <button class="btn-ghost" id="prevBtn" ${cur===0?'disabled':''}>上一题</button>
        <button class="btn-next" id="nextBtn" ${sel===null?'disabled':''}>${isLast?'查看结果':'下一题'}</button>
      </div>
    </div>`;

  view.querySelectorAll('.opt').forEach(b=>{
    b.onclick = ()=>{
      answers[cur] = parseInt(b.dataset.i,10);
      renderQuiz();
      autoTimer = setTimeout(()=>{
        if(isLast){ renderResult(); } else { cur++; renderQuiz(); }
      }, 200);
    };
  });
  document.getElementById('prevBtn').onclick = ()=>{ if(cur>0){cur--; renderQuiz();} };
  document.getElementById('nextBtn').onclick = ()=>{
    if(answers[cur]===null){ toast('请先选择一个选项'); return; }
    if(isLast){ renderResult(); } else { cur++; renderQuiz(); }
  };
  window.scrollTo(0,0);
}

function renderResult(){
  clearTimeout(autoTimer);
  document.body.classList.remove('on-home');
  backBtn.style.visibility = 'visible';
  backBtn.onclick = ()=>{ cur = QUESTIONS.length-1; renderQuiz(); };
  const {rows, master, assistant, deficient} = DEMO_KEY ? demoResult(DEMO_KEY) : computeResult(answers);
  applyTheme(master.key);
  const th = THEME[master.key];
  const lucky = LUCKY[master.key];

  // 十二维竖向柱状榜（两排 × 六个，按分数降序，用各系固有辨识色）
  const rankHtml = rows.map(r=>`<div class="rk">
    <div class="rk-score" style="color:${r.score?r.color:'var(--ink2)'}">${r.score}</div>
    <div class="rk-bar"><i style="height:${r.score}%;background:${r.color}"></i></div>
    <div class="rk-name"><span class="rk-ico" style="background:${r.color}">${ico(r.icon)}</span>${r.name.replace('系','')}</div>
  </div>`).join('');

  // 雷达图（12 轴，固定 TYPES 顺序，主色填充）
  const CX=180, CY=180, R=112, N=12;
  const ang = i => (-90 + i*30)*Math.PI/180;
  const ptOf = (i, ratio) => [CX + R*ratio*Math.cos(ang(i)), CY + R*ratio*Math.sin(ang(i))];
  const fmt = p => p.map(v=>v.toFixed(1)).join(',');
  let radar='';
  [0.25,0.5,0.75,1].forEach(k=>{
    const poly = Array.from({length:N},(_,i)=>fmt(ptOf(i,k))).join(' ');
    radar += `<polygon points="${poly}" fill="none" stroke="var(--border)" stroke-width="1"/>`;
  });
  for(let i=0;i<N;i++){
    const [x,y]=ptOf(i,1);
    radar += `<line x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1" opacity=".7"/>`;
  }
  const dataPts = TYPES.map((t,i)=>ptOf(i, rows.find(r=>r.key===t.key).score/100));
  radar += `<polygon points="${dataPts.map(fmt).join(' ')}" fill="${th.main}" fill-opacity=".16" stroke="${th.main}" stroke-width="2" stroke-linejoin="round"/>`;
  dataPts.forEach(p=>{ radar += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${th.main}"/>`; });
  TYPES.forEach((t,i)=>{
    const [x,y]=ptOf(i,1.18);
    const anchor = Math.abs(x-CX)<6 ? 'middle' : (x>CX?'start':'end');
    radar += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" font-size="11" font-weight="700" fill="${t.color}">${t.name.replace('系','')} ${rows.find(r=>r.key===t.key).score}</text>`;
  });

  // 完整维度解释（按分数降序）
  const dimHtml = rows.map(r=>`
    <div class="dim">
      <div class="dim-head">
        <div class="dim-name"><span class="dot" style="background:${r.color}"></span>${r.name}</div>
        <div class="dim-score">${r.score}<small> / 100</small></div>
      </div>
      <div class="dim-tag">${bandOf(r.score)} · ${r.label}</div>
      <div class="dim-bar"><i style="width:${r.score}%;background:${r.color}"></i></div>
      ${r.full.map(p=>`<p>${p}</p>`).join('')}
    </div>`).join('');

  view.innerHTML = `
    <div class="result">
      <div class="hero">
        <div class="hero-no">NO.${String(master.idx+1).padStart(2,'0')} · 你的情感主人格</div>
        <div class="hero-top">
          <span class="hero-ico">${ico(master.icon)}</span>
          <div>
            <div class="hero-name">${master.name}</div>
            <div class="hero-label">${master.label}</div>
          </div>
        </div>
        <p class="hero-tag">${master.tagline}</p>
      </div>

      <div class="mini-row">
        <div class="mini">
          <div class="t">辅助人格</div>
          <div class="v"><span class="mi" style="background:${assistant.color}">${ico(assistant.icon)}</span>${assistant.name}</div>
          <div class="d">本次得分第二高的一系</div>
        </div>
        <div class="mini">
          <div class="t">匮乏人格</div>
          <div class="v"><span class="mi" style="background:${deficient.color}">${ico(deficient.icon)}</span>${deficient.name}</div>
          <div class="d">本次得分最低的一系</div>
        </div>
      </div>

      <div class="lucky-row">
        <div class="lucky-card">
          <div class="lucky-t">幸运色</div>
          <div class="lucky-color-val">
            <span class="swatch" style="background:${th.main}"></span>
            <span class="lucky-cn">${lucky.colorName}</span>
          </div>
          <div class="lucky-hex">${th.main}</div>
        </div>
        <div class="lucky-card">
          <div class="lucky-t">幸运数字</div>
          <div class="lucky-num">${lucky.num}</div>
          <div class="lucky-note">${lucky.note}</div>
        </div>
      </div>

      <div class="sec">
        <h2 class="sec-title">你的十二维情感倾向</h2>
        <p class="sec-sub">按本次得分从高到低排列</p>
        <div class="rank">${rankHtml}</div>
        <div class="sec-title" style="margin-bottom:6px">十二维雷达图</div>
        <div class="radar-wrap"><svg viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg">${radar}</svg></div>
        <div class="kv">
          <div class="k"><div class="t">核心关注</div><div class="v">${master.coreFocus}</div></div>
          <div class="k"><div class="t">相处时看重</div><div class="v">${master.valueInRel}</div></div>
        </div>
      </div>

      <div class="sec">
        <h2 class="sec-title">情感人格解读</h2>
        <div class="read-block">
          <div class="read-head"><span class="dot" style="background:${master.color}"></span>${master.name}<span class="role">主人格</span></div>
          ${master.master.map(p=>`<p>${p}</p>`).join('')}
        </div>
        <div class="read-block">
          <div class="read-head"><span class="dot" style="background:${assistant.color}"></span>${assistant.name}<span class="role">辅助人格</span></div>
          <p>该系是你本次得分第二高的人格维度。它代表了你在感情中的另一种倾向。</p>
          ${assistant.assistant.map(p=>`<p>${p}</p>`).join('')}
        </div>
      </div>

      <div class="sec">
        <h2 class="sec-title">完整维度解释</h2>
        <p class="sec-sub">十二系按本次得分从高到低排列</p>
        ${dimHtml}
      </div>

      <div class="disclaimer">
        测试属于娱乐心理测试，仅供娱乐与自我探索参考。结果仅呈现人格、行为及亲密关系中的倾向，不构成对人格、品行或价值的定性，不能替代心理咨询或医学检查，也不能作为医学结论。
      </div>
    </div>`;
  window.scrollTo(0,0);
}

if(DEMO_KEY){ renderResult(); } else { renderStart(); }
