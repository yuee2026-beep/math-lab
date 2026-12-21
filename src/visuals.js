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

export function experimentArt(index) {
  if (index === 1) return `<svg viewBox="0 0 260 110" fill="none" aria-hidden="true"><path d="M26 84h210M42 95V18" stroke="#c7d8bc"/><path d="M43 82C91 81 117 72 142 58s51-19 73-47" stroke="#5e8961" stroke-width="2"/>${[[55,81],[79,78],[103,73],[128,65],[153,53],[178,42],[203,26]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="#396947"/>`).join('')}<text x="170" y="91" font-family="Georgia,serif" font-size="19" font-style="italic" fill="#668764">x(t)</text></svg>`;
  const art = {
    2: '<rect x="93" y="28" width="60" height="60" rx="12" transform="rotate(-18 123 58)"/><path d="M65 73h127M124 20v75" stroke-dasharray="3 5"/>',
    3: '<circle cx="128" cy="57" r="31"/><ellipse cx="128" cy="57" rx="64" ry="23" transform="rotate(-23 128 57)"/><circle cx="178" cy="32" r="4" fill="currentColor"/>',
    4: '<path d="m128 20 43 25v30l-43 25-43-25V45Zm0 0v51m-43-26 43 26 43-26m-43 26v29"/>'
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
