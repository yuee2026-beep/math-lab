import { POPULATION, YEARS } from './content.js';

export function icon(name, size = 20) {
  const paths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>', back: '<path d="M19 12H5m5-5-5 5 5 5"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9 6 6 6-6"/>',
    book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/>',
    graph: '<path d="M4 4v16h17M7 15l4-5 4 2 5-7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
    upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>',
    save: '<path d="M5 3h12l4 4v14H3V3Zm2 0v6h10V3M7 21v-8h10v8"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    file: '<path d="M14 3H5v18h14V8Zm0 0v5h5M8 12h8m-8 4h6"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    external: '<path d="M14 3h7v7m0-7L10 14M9 3H3v18h18v-6"/>',
    bulb: '<path d="M9 18h6m-6 3h6m-7-7a7 7 0 1 1 8 0c-1 .8-1 2-1 3H9c0-1 0-2.2-1-3Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    leaf: '<path d="M20 3C8 2 2 9 5 16c7 5 16-2 15-13ZM4 21l11-12"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
    reset: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
    spark: '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z"/>',
    shield: '<path d="m12 3 8 3v6c0 4-5 8-8 9-3-1-8-5-8-9V6Zm-4 9 3 3 5-6"/>',
    edit: '<path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14Z"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.file}</svg>`;
}

export function heroArt() {
  return `<svg class="hero-art" viewBox="0 0 440 280" fill="none" aria-hidden="true">
    <defs><pattern id="heroGrid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" stroke="#d6dfcd" stroke-width=".75"/></pattern><linearGradient id="heroArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a4c58b" stop-opacity=".25"/><stop offset="1" stop-color="#a4c58b" stop-opacity="0"/></linearGradient></defs>
    <rect x="40" y="18" width="360" height="230" rx="10" fill="url(#heroGrid)"/>
    <path d="M62 229C147 227 214 220 263 175S336 71 383 46V239H62Z" fill="url(#heroArea)"/>
    <path d="M62 229C147 227 214 220 263 175S336 71 383 46" stroke="#245f4e" stroke-width="3"/>
    <path d="M62 229C162 226 215 217 267 195S348 134 385 90" stroke="#b6b8a1" stroke-width="2" stroke-dasharray="5 6"/>
    ${[[76,229],[113,227],[152,222],[191,212],[230,194],[267,166],[306,127],[344,82],[381,48]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4.5" fill="#fbfcf7" stroke="#245f4e" stroke-width="2"/>`).join('')}
    <path d="M42 242H407m-348 9V13" stroke="#b3c4ad" stroke-width="1.2"/>
    <text x="366" y="268" fill="#7d8b77" font-size="12" font-family="sans-serif">时间 t</text>
    <rect x="112" y="35" width="153" height="47" rx="12" fill="white" stroke="#dce4d4"/>
    <text x="188" y="65" text-anchor="middle" fill="#315b45" font-size="23" font-family="Cambria Math,Georgia,serif" font-style="italic">dx/dt = r(t)x</text>
    <circle cx="381" cy="48" r="12" fill="#245f4e" fill-opacity=".08"/>
    <rect x="261" y="215" width="144" height="38" rx="10" fill="white" stroke="#dce4d4"/>
    <circle cx="278" cy="234" r="3" fill="#71975a"/>
    <text x="291" y="238" fill="#596d54" font-size="11" font-family="sans-serif">让数据，检验你的假设</text>
  </svg>`;
}

function scienceCover(n, title, drawing) {
  return `<style>
    .art-${n}{container-type:size;isolation:isolate}
    .art-${n} .art-index,.art-${n} .card-status{color:#345f59;background:#fffffff0;border-radius:4px;padding:4px 7px;z-index:1}
    .art-${n} .art-index{left:10px;top:10px}
    .art-${n}>svg.science-cover{position:absolute;inset:0;margin:0;width:100%;height:100%;transform:none}
    @media(max-width:600px){
      .art-${n}>svg.science-cover{inset:50% auto auto 50%;width:100cqh;height:100cqw;transform:translate(-50%,-50%) rotate(90deg)}
      .art-${n} .art-index{display:none}
    }
  </style><svg class="science-cover" role="img" aria-label="${title}" viewBox="0 0 320 130" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${drawing}</svg>`;
}

function potentialCover(){
  // Harmonic field on a 2:1 rectangle with a raised, sinusoidal top boundary.
  const h = Math.PI/2, sh = Math.sinh(h);
  const bands = ['#1d727c','#26858b','#349992','#55ac95','#82be98','#b2d398','#dce49d','#f7e391','#ffce71','#ffac55','#ed8146','#db5938'];
  const contours = bands.slice(1).map((color,k)=>{
    const v=(k+1)/bands.length, edge=Math.asin(v), points=[];
    for(let j=0;j<=64;j++){
      const a=edge+(Math.PI-2*edge)*j/64;
      points.push((200*a/Math.PI).toFixed(2)+','+(100-100*Math.asinh(v*sh/Math.sin(a))/h).toFixed(2));
    }
    return `<path d="M${points.join(' L')}Z" fill="${color}" stroke="#fffde0" stroke-opacity=".74" stroke-width=".65"/>`;
  }).join('');
  const dots=Array.from({length:105},(_,i)=>`<circle cx="${12.5*(1+i%15)}" cy="${12.5*(1+Math.floor(i/15))}" r="1" fill="#174f57" opacity=".53"/>`).join('');
  return scienceCover(3,'矩形区域的电势分布、等势线与五点差分模板',`
  <defs>
    <linearGradient id="fieldSky" x2=".3" y2="1"><stop stop-color="#eff6e7"/><stop offset="1" stop-color="#b6dfd4"/></linearGradient>
    <pattern id="fieldMesh" width="12.5" height="12.5" patternUnits="userSpaceOnUse"><path d="M0 12.5V0H12.5" stroke="#133e48" stroke-opacity=".52" stroke-width=".85" fill="none"/></pattern>
    <pattern id="fieldPaper" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".72" fill="#539e90" opacity=".38"/></pattern>
  </defs>
  <rect width="320" height="130" fill="url(#fieldSky)"/><rect width="320" height="130" fill="url(#fieldPaper)"/>
  <g transform="matrix(1.06 .082 -.56 .85 82 12)">
    <rect y="12" width="200" height="100" rx="3" fill="#216360" opacity=".15"/>
    <path d="M0 100H200V107H0Z" fill="#13535d"/><path d="M200 0V100H0V107H200V7Z" fill="#164d54"/>
    <rect width="200" height="100" fill="${bands[0]}"/>${contours}
    <rect width="200" height="100" fill="url(#fieldMesh)" stroke="#f5ffec" stroke-width="1.25"/>${dots}
    <path d="M87.5 50h25M100 37.5v25" fill="none" stroke="#153e46" stroke-width="3.4"/>
    <path d="M87.5 50h25M100 37.5v25" fill="none" stroke="#fffcee" stroke-width="1.65"/>
    ${[[87.5,50],[112.5,50],[100,37.5],[100,62.5],[100,50]].map(([x,y],k)=>`<circle cx="${x}" cy="${y}" r="${k===4?5:3.2}" fill="${k===4?'#f06831':'#16494e'}" stroke="#fffbe8" stroke-width="1.6"/>`).join('')}
  </g>`);
}

function gratingCover(){
  const rays=['#ff7850','#ffb342','#ffea79','#69efbe','#4cdcee','#78a5ff','#be95ff'].map((color,j)=>{
    const y=21+15*j;
    return `<path d="M162 70L337 ${y-5}V${y+5}Z" fill="${color}" opacity=".34"/><path d="M162 70L337 ${y}" stroke="${color}" stroke-width="3" filter="url(#beamGlow)"/><path d="M162 70L337 ${y}" stroke="${color}" stroke-width="1.5"/>`;
  }).join('');
  const fins=Array.from({length:11},(_,j)=>`<g transform="translate(${3.9*j} ${-2.7*j})">
    <path d="M0 0l7 3v76l-7-3Z" fill="url(#finFace)" stroke="#d6fff5" stroke-width=".55"/>
    <path d="M7 3l3-2v76l-3 2Z" fill="#206477"/>
    <path d="M0 0l3-2 7 3-3 2Z" fill="#cefff4"/>
  </g>`).reverse().join('');
  return scienceCover(4,'复色入射光经周期光栅分成不同方向的光束，颜色与角度为示意',`
    <defs>
      <linearGradient id="opticNight" x2="1" y2=".4"><stop stop-color="#123e47"/><stop offset=".56" stop-color="#15515c"/><stop offset="1" stop-color="#0b293e"/></linearGradient>
      <linearGradient id="finFace" x2="0" y2="1"><stop stop-color="#bcfff1"/><stop offset=".28" stop-color="#4eb5ba"/><stop offset=".71" stop-color="#2996a9"/><stop offset="1" stop-color="#6fdbd8"/></linearGradient>
      <radialGradient id="lightFocus"><stop stop-color="white"/><stop offset=".18" stop-color="#fffcc8" stop-opacity=".94"/><stop offset="1" stop-color="#64fafa" stop-opacity="0"/></radialGradient>
      <filter id="beamGlow" x="-50%" y="-500%" width="200%" height="1100%"><feGaussianBlur stdDeviation="2.4"/></filter>
      <pattern id="opticGrid" width="25" height="25" patternTransform="skewY(-15)" patternUnits="userSpaceOnUse"><path d="M0 25V0H25" fill="none" stroke="#9ae8df" stroke-opacity=".18"/></pattern>
    </defs>
    <rect width="320" height="130" fill="url(#opticNight)"/><rect width="320" height="130" fill="url(#opticGrid)"/>
    <g fill="none" stroke="#9ffae7" opacity=".25">${[36,63,90,117,144].map(r=>`<circle cx="162" cy="70" r="${r}" stroke-dasharray="2 4"/>`).join('')}</g>
    <path d="M135 46l48-33 10 5v81l-48 33-10-5Z" fill="#6dcfd0" fill-opacity=".47" stroke="#9fe6db" stroke-width=".8"/>
    <path d="M145 51l48-33v81l-48 33Z" fill="#0e5c75" opacity=".82"/>
    <g transform="translate(137 44)">${fins}</g>
    <path d="M0 49L162 70" stroke="#ffdf90" opacity=".62" stroke-width="9" filter="url(#beamGlow)"/>
    <path d="M0 49L162 70" stroke="#ffed99" stroke-width="4"/><path d="M0 49L162 70" stroke="#fffdf1" stroke-width="2"/>
    ${rays}<circle cx="162" cy="70" r="28" fill="url(#lightFocus)"/>
    <path d="M138 70h48M162 53v34" stroke="white" opacity=".8"/>
  `);
}

export function experimentArt(index) {
  if (index === 1) return `<svg viewBox="0 0 260 110" fill="none" aria-hidden="true"><path d="M26 84h210M42 95V18" stroke="#c7d8bc"/><path d="M43 82C91 81 117 72 142 58s51-19 73-47" stroke="#5e8961" stroke-width="2"/>${[[55,81],[79,78],[103,73],[128,65],[153,53],[178,42],[203,26]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="#396947"/>`).join('')}<text x="170" y="91" font-family="Georgia,serif" font-size="19" font-style="italic" fill="#668764">x(t)</text></svg>`;
  if (index === 2) {
    // A valley in relief. The shrinking steps alternate across its centre line.
    const rings = Array.from({length: 13}, (_, k) => {
      const r = 13 + 12*k;
      return `<ellipse cx="186" cy="${88-k*k*.23}" rx="${r}" ry="${r*.255}" />`;
    }).join('');
    const route = [[55,43],[101,83],[132,68],[153,86],[167,82],[177,88],[186,88]];
    const pines = [[7,102,20],[17,98,28],[27,100,17],[39,105,22],[49,107,12],[65,112,16],[75,114,10],[263,104,12],[274,99,20],[283,102,16],[296,93,27],[308,93,18],[319,88,30]];
    return `<svg aria-hidden="true" class="valley-cover" viewBox="0 0 320 130" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;margin:0;transform:none">
      <defs>
        <linearGradient id="vSky" x2="0" y2="1"><stop stop-color="#e3f1e8"/><stop offset=".45" stop-color="#fff6d9"/></linearGradient>
        <radialGradient id="vLand" cx=".58" cy=".68" r=".64"><stop stop-color="#ffebaf"/><stop offset=".34" stop-color="#c7d99c"/><stop offset=".73" stop-color="#6da788"/><stop offset="1" stop-color="#377b69"/></radialGradient>
        <clipPath id="vFloor"><path d="M0 37Q49 31 98 52T193 60Q231 60 270 42T320 32V130H0Z"/></clipPath>
      </defs>
      <path fill="url(#vSky)" d="M0 0H320V130H0Z"/>
      <circle cx="205" cy="34" r="21" fill="#fff9d9" opacity=".65"/><circle cx="205" cy="34" r="15" fill="#ffce78"/>
      <path fill="#c1d9c8" d="M0 44L54 33L77 39L115 23L126 26L137 22L183 45L217 34L226 36L245 25L282 41L320 26V92H0Z"/>
      <path fill="#91bdac" d="M0 48L43 31L58 35L73 30L128 52L156 38L181 46L192 43L221 50L271 28L320 47V92H0Z"/>
      <path fill="#589784" d="M0 30Q37 23 93 49T190 56Q240 57 278 35L320 22V97H0Z"/>
      <path d="M156 21q4 -1 6 3q2 -4 6 -4M171 15q3 -1 5 2q1 -3 4 -3" fill="none" stroke="#49766a" stroke-width="1.2" stroke-linecap="round"/>
      <g clip-path="url(#vFloor)">
        <path fill="url(#vLand)" d="M0 0H320V130H0Z"/>
        <g fill="none" stroke="#fff9da" stroke-opacity=".64" stroke-width=".85">${rings}</g>
      </g>
      <g fill="#226253">${pines.map(([x,y,h])=>`<path transform="translate(${x} ${y}) scale(${h/20})" d="M-1 1V-4H-6L-3-10H-5L-2-15H-3L0-22L3-15H2L5-10H3L6-4H1V1Z"/>`).join('')}</g>
      <path fill="#236454" d="M0 87Q45 112 120 117T255 105Q295 97 320 79V130H0Z"/>
      <path fill="#164b44" d="M0 99Q67 114 104 125T243 119Q297 98 320 99V130H0Z"/>
      <g stroke-linejoin="round" fill="none">${['#fffbe4','#e56925'].map((c,k)=>`<polyline points="${route.map(p=>p.join(',')).join(' ')}" stroke="${c}" stroke-width="${k?2.7:5}"/>`).join('')}</g>
      ${route.map(([x,y],k)=>`<circle cx="${x}" cy="${y}" r="${k===6?5:k===0?5.5:4-k*.24}" fill="${k===6?'#145949':'#e56620'}" stroke="#fffbea" stroke-width="1.8"/>`).join('')}
    </svg>`;
  }
  if(index===3)return potentialCover();
  if(index===4)return gratingCover();
  const art = {
    5: '<g stroke="#347d69" stroke-width="2"><path d="M32 86H232M48 14V86M48 28H80V46H104V51H140V70H178V76H224"/><path stroke="#be733c" d="M48 28H62V34H80V63H115V70H135V79H224"/></g>',
  };
  return `<svg viewBox="0 0 260 110" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">${art[index]}</svg>`;
}

export function populationChart({ selected = null, connect = false, reference = null } = {}) {
  const left = 54, top = 24, width = 610, height = 236;
  const x = index => left + index / 22 * width;
  const y = value => top + height - value / 350 * height;
  const ticks = [0, 100, 200, 300];
  const lines = ticks.map(value => `<line x1="${left}" y1="${y(value)}" x2="${left+width}" y2="${y(value)}" stroke="#e7ece4"/><text x="${left-12}" y="${y(value)+4}" text-anchor="end" class="chart-label">${value}</text>`).join('');
  const years = [0, 6, 12, 18, 22].map(i => `<text x="${x(i)}" y="284" text-anchor="middle" class="chart-label">${YEARS[i]}</text>`).join('');
  const model = reference ? `<path d="M54 257 C190 255 323 243 425 201 C536 157 616 97 664 48" fill="none" stroke="#c8a96a" stroke-width="2.5" ${reference === 'd' ? 'stroke-dasharray="6 5"' : ''}/>${reference === 'd' ? '<path d="M54 257 C163 254 254 242 330 219 C422 188 475 153 516 126 C576 91 626 67 664 52" fill="none" stroke="#246951" stroke-width="2.5"/>' : ''}` : '';
  const dots = POPULATION.map((value, i) => `<circle cx="${x(i)}" cy="${y(value)}" r="${selected === i ? 6 : 3.6}" class="${reference ? 'reference-dot' : 'data-point'} ${selected === i ? 'selected' : ''}" ${reference ? '' : `data-action="select-data" data-index="${i}" tabindex="0" role="button" aria-label="${YEARS[i]}年，人口${value}百万"`}><title>${reference ? '实际人口观测' : `${YEARS[i]}年 · ${value}百万`}</title></circle>`).join('');
  return `<svg class="population-chart" viewBox="0 0 710 305" role="img" aria-label="${reference ? '教学参考：实际人口与模型曲线的总体趋势，不是当前代码运行结果' : '1790至2010年美国人口散点图，点击或键盘选择观测点'}">${lines}<text x="16" y="17" class="chart-label">人口 / 百万</text>${years}<text x="678" y="300" class="chart-label" text-anchor="end">年份</text>${connect ? `<polyline points="${POPULATION.map((v,i)=>`${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#a2bca2" stroke-width="1.4"/>` : ''}${model}${dots}</svg>`;
}

export function referenceChart(stage) {
  if (stage === 'a' || stage === 'd') return `<div class="reference-chart">${populationChart({reference:stage})}<div class="chart-legend"><span><i class="legend-dot"></i>实际人口</span><span><i class="legend-line gold"></i>固定增长率模型</span>${stage === 'd' ? '<span><i class="legend-line"></i>改进模型趋势</span>' : ''}</div></div>`;
  // Deliberately schematic plot geometry; these are not numerical homework outputs.
  const heights = [49,58,66,71,63,57,96,100,101,119,130,141,170,183,208,205,197,194,212,224,222,226,238];
  return `<div class="reference-chart"><svg viewBox="0 0 710 305" role="img" aria-label="教学趋势示意：增长率散点随时间总体下降${stage === 'c' ? '，直线表示一次拟合趋势' : ''}"><text x="20" y="20" class="chart-label">相对增长率（示意）</text>${[55,110,165,220,260].map(y=>`<line x1="54" x2="664" y1="${y}" y2="${y}" stroke="#e7ece4"/>`).join('')}${heights.map((y,i)=>`<circle cx="${54+i/22*610}" cy="${y}" r="3.8" fill="#478270"/>`).join('')}${stage === 'c' ? '<path d="M54 45 664 245" stroke="#c3a16b" stroke-width="2.5"/>' : ''}<text x="54" y="285" class="chart-label">1790</text><text x="638" y="285" class="chart-label">2010</text><text x="664" y="300" class="chart-label">年份</text></svg><div class="chart-legend"><span><i class="legend-dot"></i>增长率趋势</span>${stage === 'c' ? '<span><i class="legend-line gold"></i>一次拟合示意</span>' : ''}</div></div>`;
}

const variable = text => `<mi>${text}</mi>`;
const term = text => `<mtext>${text}</mtext>`;
const frac = (a,b) => `<mfrac><mrow>${a}</mrow><mrow>${b}</mrow></mfrac>`;
const sub = (a,b) => `<msub>${variable(a)}<mrow>${b}</mrow></msub>`;
const x0 = sub('x','<mn>0</mn>');
const xk = k => sub('x',term(k));
const math = body => `<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">${body}</math>`;
export function formulaBlock(type, difference = 'middle') {
  if (type === 'exponential') return math(`${frac('<mi>d</mi><mi>x</mi>','<mi>d</mi><mi>t</mi>')}<mo>=</mo><mi>r</mi><mi>x</mi><mo>,</mo><mspace width=".6em"/><mi>x</mi><mo>(</mo><mn>0</mn><mo>)</mo><mo>=</mo>${x0}`) + `<div class="formula-divider">由初始条件求得</div>` + math(`<mi>x</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo>${x0}<msup><mi>e</mi><mrow><mi>r</mi><mi>t</mi></mrow></msup>`);
  if (type === 'linear') return math(`<mi>r</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><mi>a</mi><mo>+</mo><mi>b</mi><mi>t</mi>`);
  if (type === 'improved') return math(`${frac('<mi>d</mi><mi>x</mi>','<mi>d</mi><mi>t</mi>')}<mo>=</mo><mo>(</mo><mi>a</mi><mo>+</mo><mi>b</mi><mi>t</mi><mo>)</mo><mi>x</mi>`) + `<div class="formula-divider">对增长率积分后</div>` + math(`<mi>x</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo>${x0}<msup><mi>e</mi><mrow><mi>a</mi><mi>t</mi><mo>+</mo>${frac('<mi>b</mi><msup><mi>t</mi><mn>2</mn></msup>','<mn>2</mn>')}</mrow></msup>`);
  const numerators = {middle:`${xk('k+1')}<mo>−</mo>${xk('k−1')}`,left:`<mo>−</mo><mn>3</mn>${xk('0')}<mo>+</mo><mn>4</mn>${xk('1')}<mo>−</mo>${xk('2')}`,right:`${xk('n−2')}<mo>−</mo><mn>4</mn>${xk('n−1')}<mo>+</mo><mn>3</mn>${xk('n')}`};
  const index = {middle:'k',left:'0',right:'n'}[difference];
  return math(`<msup><mi>x</mi><mo>′</mo></msup><mo>(</mo>${sub('t',term(index))}<mo>)</mo><mo>≈</mo>${frac(numerators[difference],'<mn>2</mn><mi>Δt</mi>')}`) + `<div class="formula-divider">再除以对应人口，得到相对增长率</div>` + math(`${sub('r',term(index))}<mo>≈</mo>${frac(`<msup><mi>x</mi><mo>′</mo></msup><mo>(</mo>${sub('t',term(index))}<mo>)</mo>`,xk(index))}`);
}
