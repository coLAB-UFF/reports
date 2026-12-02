'use strict';
/* ReportLAB — editor de relatórios de análise de conjuntura do coLAB/UFF */

const PALETTE = ['#0088b0', '#d6006c', '#edbb00', '#004961', '#ffc0d0', '#9b9797', '#006786', '#aa0b56'];
const ED_COLORS = [['#d6006c', 'Magenta'], ['#0088b0', 'Ciano'], ['#edbb00', 'Amarelo'], ['#201e1d', 'Preto']];
const TYPES = {
  capa: 'Capa',
  episodio: 'Episódio (Texto + Sumário)',
  figura: 'Figura + 3 Chamadas',
  mapa: 'Figura + Legenda Externa',
  clusters: 'Imagem + 6 Thumbs',
  clusters3: 'Imagem + 3 Thumbs',
  clusters4: 'Imagem + 4 Thumbs',
  clusters5: 'Imagem + 5 Thumbs',
  compose: 'Síntese + 3 Imagens + Tabela',
  imagem169: 'Texto + Imagem 16:9',
  imagem45: 'Texto + Imagem 4:5',
  duas45: 'Texto + 2 Imagens Lado a Lado',
  tres: 'Texto + 3 Imagens Empilhadas',
  tresL: '3 Imagens Empilhadas',
  quatro: '4 Thumbs',
  oito: '8 Thumbs',
  grafico: 'Gráfico + Texto',
  g21x2: '2 Imagens Empilhadas',
  g076: 'Texto + Imagem 3:4',
  tabelaH: 'Texto + Tabela Horizontal',
  tabelaV: 'Texto + Tabela Vertical',
  texto: 'Texto Simples',
  expediente: 'Expediente'
};
/* tipos de versões anteriores, unificados: continuam sendo lidos e são convertidos em upgrade() */
const LEGACY = { mapaQ: 'mapa', g21: 'grafico', g156: 'grafico', g145: 'grafico', g130: 'grafico', g114: 'grafico', g107: 'grafico', g091: 'grafico' };
const LIBS = {
  h2c: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
  jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  jszip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
};
const L1 = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam. Sed nisi nulla quis sem at nibh elementum imperdiet.';
const L2 = 'Duis sagittis ipsum. Praesent mauris fusce nec tellus sed augue semper porta.';

const img = (fit = 'cover') => ({ src: '', fit });
const letter = n => String.fromCharCode(65 + (n % 26));

/* gráficos em proporção exata: [proporção, texto do espaço vazio] */
const GR = {
  g21: ['3060/1530', 'Gráfico 2:1 (3060 × 1530)'],
  g156: ['4320/2775', 'Gráfico 1,56:1 (4320 × 2775)'],
  g145: ['3360/2310', 'Gráfico 1,45:1 (3360 × 2310)'],
  g130: ['13/10', 'Gráfico 1,30:1 (3060 × 2355 ou 5200 × 3990)'],
  g114: ['3060/2685', 'Gráfico 1,14:1 (3060 × 2685)'],
  g107: ['3060/2850', 'Gráfico 1,07:1 (3060 × 2850)'],
  g091: ['3060/3358', 'Gráfico 0,91:1 (3060 × 3358)'],
  g076: ['3360/4410', 'Imagem vertical 3:4 (3360 × 4410)']
};
const gNew = (type, sec, long = true) => () => ({ type, sec, title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
  lede: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam.',
  fig: { img: img('contain'), cap: 'Lorem ipsum dolor sit amet. Fonte: coLAB/UFF.' }, body: long ? L1 + '\n\n' + L2 : L1 });
const FIT = (k, r, ph) => `<figure class="fig-fit" style="--r:${r}"><div class="arbox"><div class="ar">${S(k + '.img', ph)}</div></div>${CAP(k + '.cap')}</figure>`;
/* proporção do slot: a da imagem colocada (img.ar) ou, em páginas vindas de versões anteriores, a do template original (p.ar) */
const arOf = (p, im) => (im && im.src && im.ar) || p.ar || '';
const arNum = r => { const [a, b] = String(r).split('/').map(Number); return a > 0 && b > 0 ? a / b : (a > 0 && !b ? a : 0); };
const G_PH = 'Gráfico em qualquer proporção (2:1, 1,56:1, 1,45:1, 1,30:1, 1,14:1, 1,07:1, 0,91:1…): o espaço se ajusta à imagem';
function gPage(p, i, k) {
  let r, ph;
  if (p.type === 'grafico') { r = arOf(p, p.fig.img) || GR.g21[0]; ph = G_PH; }
  else [r, ph] = GR[p.type];
  const side = p.type === 'g076' || (p.type === 'grafico' && arNum(r) < 0.85);
  const head = KICK(i, k) + T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' });
  const lede = T(k + '.lede', { tag: 'p', cls: 'lede', ph: 'Parágrafo de abertura' });
  const mid = side
    ? `<div class="gside">${FIT(k + '.fig', r, ph)}<div class="split-txt">${lede}${T(k + '.body', { cls: 'small', ph: 'Texto' })}</div></div>`
    : FIT(k + '.fig', r, ph) + lede + T(k + '.body', { cls: 'body cols', ph: 'Texto' });
  return `<div class="inner">${RUN()}<div class="main">${head}${mid}</div>${FOOT(i)}</div>`;
}
async function hasAlpha(src) {
  if (!/^data:image\/(png|webp|gif)/.test(src || '')) return false;
  const im = await loadImg(src), s = Math.min(1, 600 / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s));
  const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}
async function flattenWhite(src) {
  const im = await loadImg(src), c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
  return c.toDataURL('image/png');
}
/* marca imagens com transparência (inclusive as colocadas antes desta versão) */
async function scanAlpha() {
  const list = [];
  const walk = x => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== 'object') return; if (typeof x.src === 'string' && x.src && x.alpha === undefined) list.push(x); Object.values(x).forEach(walk); };
  walk(state.pages);
  let ch = false;
  for (const im of list) { try { im.alpha = await hasAlpha(im.src); } catch { im.alpha = false; } if (im.alpha) ch = true; }
  if (ch) commit(); else if (list.length) save();
}

const NEW = {
  capa: () => ({ type: 'capa', tags: ['Desinformação', 'Humor político', 'Extremismo online'],
    title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    subtitle: 'Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation.', img: img() }),
  episodio: () => ({ type: 'episodio', sec: 'O episódio', tocLabel: 'Nesta edição', statsLabel: 'Corpus', tlLabel: 'Linha do tempo',
    title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do eiusmod',
    lede: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam. Sed nisi, nulla quis sem at nibh elementum imperdiet.',
    body: 'Duis sagittis ipsum. Praesent mauris. Fusce nec tellus sed augue semper porta. Mauris massa. Vestibulum lacinia arcu eget nulla. Class aptent taciti sociosqu ad litora torquent per conubia nostra, per inceptos himenaeos.\n\nCurabitur sodales ligula in libero. Sed dignissim lacinia nunc. Curabitur tortor. Pellentesque nibh. Aenean quam. In scelerisque sem at dolor. Maecenas mattis. Sed convallis tristique sem. Proin ut ligula vel nunc egestas porttitor.',
    stats: [{ v: '0.000', l: 'imagens coletadas' }, { v: '00 dias', l: '00/00 a 00/00/2026' }, { v: '0', l: 'plataformas: X, Instagram, TikTok, Telegram' }],
    tl: [{ d: '00 set.', t: 'Lorem ipsum dolor sit amet consectetur.' }, { d: '00 set.', t: 'Sed do eiusmod tempor incididunt ut labore.' },
      { d: '00 set.', t: 'Ut enim ad minim veniam, quis nostrud.' }, { d: '00 set.', t: 'Duis aute irure dolor in reprehenderit.' }],
    fig: { img: img(), cap: 'Lorem ipsum dolor sit amet. Fonte: plataforma, 00/00/2026.' } }),
  figura: () => ({ type: 'figura', sec: 'Metapicturing', title: 'Lorem ipsum dolor sit amet consectetur',
    intro: 'Praesent libero sed cursus ante dapibus diam. Sed nisi nulla quis sem at nibh elementum imperdiet, duis sagittis ipsum praesent mauris.',
    fig: { img: img(), cap: 'Metapicturing de 0.000 imagens ordenadas por lorem ipsum. Cada célula corresponde a uma imagem do corpus.' },
    reads: [{ l: 'A', t: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit integer nec odio.' },
      { l: 'B', t: 'Sed cursus ante dapibus diam, sed nisi nulla quis sem at nibh elementum.' },
      { l: 'C', t: 'Duis sagittis ipsum praesent mauris, fusce nec tellus sed augue semper porta.' }] }),
  mapa: () => ({ type: 'mapa', sec: 'Embeddings', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing', legLabel: 'Agrupamentos',
    fig: { img: img('contain'), cap: 'Projeção UMAP de embeddings visuais (modelo) de 0.000 imagens. Proximidade indica semelhança visual.' },
    leg: ['Lorem ipsum', 'Dolor sit', 'Amet consectetur', 'Adipiscing', 'Elit sed', 'Outros'].map((l, j) => ({ c: PALETTE[j], l, v: '00%' })),
    body: L1 + '\n\n' + L2 }),
  clusters: () => ({ type: 'clusters', sec: 'Clusters hierárquicos', title: 'Lorem ipsum dolor sit amet elit',
    intro: 'Curabitur sodales ligula in libero. Sed dignissim lacinia nunc, curabitur tortor pellentesque nibh aenean quam.',
    fig: { img: img('contain'), cap: 'Dendrograma (método de ligação lorem ipsum). O corte em k = 6 define os grupos abaixo.' },
    cls: ['Lorem ipsum', 'Dolor sit', 'Amet', 'Adipiscing', 'Elit sed', 'Outros'].map((name, j) => ({ c: PALETTE[j], name, n: 'n = 000', img: img() })) }),
  clusters4: () => ({ type: 'clusters4', sec: 'Clusters hierárquicos', title: 'Lorem ipsum dolor sit amet elit',
    intro: 'Curabitur sodales ligula in libero. Sed dignissim lacinia nunc, curabitur tortor pellentesque nibh aenean quam.',
    fig: { img: img('contain'), cap: 'Dendrograma (método de ligação lorem ipsum). O corte em k = 4 define os grupos abaixo.' },
    cls: ['Lorem ipsum', 'Dolor sit', 'Amet', 'Adipiscing'].map((name, j) => ({ c: PALETTE[j], name, n: 'n = 000', img: img() })) }),
  clusters3: () => ({ ...NEW.clusters4(), type: 'clusters3', fig: { img: img('contain'), cap: 'Dendrograma (método de ligação lorem ipsum). O corte em k = 3 define os grupos abaixo.' },
    cls: ['Lorem ipsum', 'Dolor sit', 'Amet'].map((name, j) => ({ c: PALETTE[j], name, n: 'n = 000', img: img() })) }),
  clusters5: () => ({ ...NEW.clusters4(), type: 'clusters5', fig: { img: img('contain'), cap: 'Dendrograma (método de ligação lorem ipsum). O corte em k = 5 define os grupos abaixo.' },
    cls: ['Lorem ipsum', 'Dolor sit', 'Amet', 'Adipiscing', 'Elit sed'].map((name, j) => ({ c: PALETTE[j], name, n: 'n = 000', img: img() })) }),
  compose: () => ({ type: 'compose', sec: 'Compose e síntese', title: 'Lorem ipsum dolor sit amet',
    cmps: [['A', 'Lorem ipsum'], ['B', 'Dolor sit'], ['C', 'Amet elit']].map(([l, name]) => ({ l, name, n: 'n = 000', img: img() })),
    cap: 'Compose: sobreposição de todas as imagens de cada grupo, alinhadas e com opacidade igual.',
    synLabel: 'Síntese', syn: L1 + ' Duis sagittis ipsum.',
    methLabel: 'Nota metodológica', meth: 'Coleta via lorem ipsum entre 00/00 e 00/00/2026. Embeddings extraídos com modelo dolor sit; redução por UMAP; clusterização aglomerativa (ligação de Ward). Dados e código no repositório indicado no expediente.',
    th: ['Plataforma', 'Imagens', 'Coleta'], rows: [['Lorem', '0.000', 'API'], ['Ipsum', '0.000', 'Raspagem'], ['Dolor', '000', 'Manual']] }),
  imagem169: () => ({ type: 'imagem169', sec: 'Imagem em destaque', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    lede: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam.',
    fig: { img: img(), cap: 'Lorem ipsum dolor sit amet. Fonte: plataforma, 00/00/2026.' }, body: [L1, L2].join('\n\n') }),
  imagem45: () => ({ type: 'imagem45', sec: 'Imagem em destaque', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    lede: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam.',
    fig: { img: img(), cap: 'Lorem ipsum dolor sit amet. Fonte: plataforma, 00/00/2026.' }, body: [L1, L2, L1].join('\n\n') }),
  duas45: () => ({ type: 'duas45', sec: 'Comparação', title: 'Lorem ipsum dolor sit amet consectetur',
    intro: 'Praesent libero sed cursus ante dapibus diam. Sed nisi nulla quis sem at nibh elementum imperdiet, duis sagittis ipsum praesent mauris.',
    figs: [{ img: img(), cap: 'Lorem ipsum dolor sit amet. Fonte: plataforma, 00/00/2026.' }, { img: img(), cap: 'Sed cursus ante dapibus diam. Fonte: plataforma, 00/00/2026.' }],
    body: [L1, L2].join('\n\n') }),
  tres: () => ({ type: 'tres', sec: 'Sequência', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    lede: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam.',
    figs: [0, 1, 2].map(() => ({ img: img(), cap: 'Lorem ipsum dolor sit amet. Fonte: plataforma, 00/00/2026.' })),
    body: [L1, L2].join('\n\n') }),
  tresL: () => ({ type: 'tresL', sec: 'Sequência', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    figs: [0, 1, 2].map(() => ({ img: img(), cap: 'Lorem ipsum dolor sit amet. Fonte: plataforma, 00/00/2026.' })) }),
  oito: () => ({ type: 'oito', sec: 'Comparação', title: 'Lorem ipsum dolor sit amet consectetur',
    intro: 'Praesent libero sed cursus ante dapibus diam. Sed nisi nulla quis sem at nibh elementum imperdiet, duis sagittis ipsum praesent mauris.',
    figs: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(l => ({ img: img(), cap: l + ' · Lorem ipsum dolor sit amet.' })),
    body: [L1, L2].join('\n\n') }),
  quatro: () => ({ type: 'quatro', sec: 'Comparação', title: 'Lorem ipsum dolor sit amet consectetur',
    intro: 'Praesent libero sed cursus ante dapibus diam. Sed nisi nulla quis sem at nibh elementum imperdiet, duis sagittis ipsum praesent mauris.',
    figs: ['A', 'B', 'C', 'D'].map(l => ({ img: img(), cap: l + ' · Lorem ipsum dolor sit amet.' })),
    body: [L1, L2, L1].join('\n\n') }),
  grafico: gNew('grafico', 'Distribuição'),
  g21x2: () => ({ type: 'g21x2', sec: 'Distribuição', title: 'Lorem ipsum dolor sit amet consectetur',
    intro: 'Praesent libero sed cursus ante dapibus diam. Sed nisi nulla quis sem at nibh elementum imperdiet.',
    figs: [0, 1].map(() => ({ img: img('contain'), cap: 'Lorem ipsum dolor sit amet. Fonte: coLAB/UFF.' })) }),
  g076: gNew('g076', 'Clusters hierárquicos'),
  tabelaH: () => ({ type: 'tabelaH', sec: 'Tabela de contingência', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    lede: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio praesent libero, sed cursus ante dapibus diam.',
    tbl: { title: 'Distribuição das imagens por cluster visual e plataforma', corner: 'Cluster',
      cols: ['X', 'Instagram', 'TikTok', 'Telegram', 'Total'],
      rows: [['C1 · Lorem ipsum', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000'],
        ['C2 · Dolor sit', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000'],
        ['C3 · Amet', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000'],
        ['C4 · Adipiscing', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000 (00,0%)', '000'],
        ['Total', '000', '000', '000', '000', '0.000']].map(([h, ...c]) => ({ h, c })),
      foot: [],
      note: 'Frequências absolutas; percentuais por linha entre parênteses. χ² = 00,00; gl = 0; p < 0,001; V de Cramér = 0,00. Fonte: elaboração própria a partir de dados coletados em plataforma, 00/00 a 00/00/2026.' },
    body: [L1, L2, L1, L2].join('\n\n') }),
  tabelaV: () => ({ type: 'tabelaV', sec: 'Regressão linear múltipla', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing',
    tbl: { title: 'Modelos de regressão linear múltipla para o engajamento (log) das imagens', corner: 'Variável',
      cols: ['Modelo 1', 'Modelo 2', 'Modelo 3'],
      rows: [['Intercepto', '0,000***\n(0,000)', '0,000***\n(0,000)', '0,000***\n(0,000)'],
        ['Presença de rosto', '0,000**\n(0,000)', '0,000**\n(0,000)', '0,000*\n(0,000)'],
        ['Texto sobreposto', '', '0,000***\n(0,000)', '0,000***\n(0,000)'],
        ['Saturação média', '', '−0,000\n(0,000)', '−0,000\n(0,000)'],
        ['Cluster C2 (ref.: C1)', '', '', '0,000*\n(0,000)'],
        ['Cluster C3 (ref.: C1)', '', '', '−0,000\n(0,000)'],
        ['Seguidores (log)', '0,000***\n(0,000)', '0,000***\n(0,000)', '0,000***\n(0,000)']].map(([h, ...c]) => ({ h, c })),
      foot: [['N', '0.000', '0.000', '0.000'], ['R²', '0,00', '0,00', '0,00'], ['R² ajustado', '0,00', '0,00', '0,00'], ['F', '00,00***', '00,00***', '00,00***']].map(([h, ...c]) => ({ h, c })),
      note: 'Coeficientes não padronizados; erros-padrão entre parênteses. *** p < 0,001; ** p < 0,01; * p < 0,05. Fonte: elaboração própria a partir de dados coletados em plataforma, 00/00 a 00/00/2026.' },
    body: [L1, L2, 'Curabitur sodales ligula in libero. Sed dignissim lacinia nunc, curabitur tortor pellentesque nibh aenean quam. In scelerisque sem at dolor.', L2].join('\n\n') }),
  texto: () => ({ type: 'texto', sec: 'Discussão', title: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
    lede: L1, body: [L1, L2, L1, L2].join('\n\n') }),
  expediente: () => ({ type: 'expediente', title: 'Expediente',
    methLabel: 'Nota metodológica', meth: 'Coleta via lorem ipsum entre 00/00 e 00/00/2026. Embeddings extraídos com modelo dolor sit; redução por UMAP; clusterização aglomerativa (ligação de Ward). Imagens duplicadas removidas por hash perceptual.',
    credits: [['Coordenação', 'Nome Sobrenome'], ['Pesquisa e redação', 'Nome Sobrenome\nNome Sobrenome\nNome Sobrenome'],
      ['Coleta e análise de dados', 'Nome Sobrenome\nNome Sobrenome'], ['Visualizações', 'Nome Sobrenome'],
      ['Projeto gráfico e diagramação', 'Nome Sobrenome'], ['Revisão', 'Nome Sobrenome']].map(([r, n]) => ({ r, n })),
    info: [['Como citar', 'SOBRENOME, Nome; SOBRENOME, Nome. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Análise de Conjuntura Memética coLAB, Niterói, n. 7, set. 2026. DOI: 10.0000/colab.conj.2026.07.'],
      ['DOI', 'doi.org/10.0000/colab.conj.2026.07'],
      ['Links', 'colab.meme\nDados e código: repositorio.org/colab/conj-07\nMaterial suplementar: colab.meme/conjuntura/07'],
      ['Contato', 'contato@colab.meme'],
      ['Licença', 'Creative Commons Atribuição 4.0 Internacional (CC BY 4.0). Imagens de terceiros reproduzidas para fins de análise.'],
      ['Apoio', 'Agência de fomento · Programa · Processo nº 000000']].map(([l, t]) => ({ l, t })),
    about: 'A Análise de Conjuntura Memética é uma publicação do coLAB sobre episódios de controvérsia pública em ambientes digitais: democracia digital, humor, desinformação, extremismo online e discurso de ódio.' })
};

const ITEM = {
  tag: () => 'Tema',
  stat: () => ({ v: '0', l: 'Descrição' }),
  tl: () => ({ d: '00 set.', t: 'Acontecimento.' }),
  read: a => ({ l: letter(a.length), t: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' }),
  leg: a => ({ c: PALETTE[a.length % PALETTE.length], l: 'Novo grupo', v: '00%' }),
  cl: a => ({ c: PALETTE[a.length % PALETTE.length], name: 'Lorem', n: 'n = 000', img: img() }),
  cmp: a => ({ l: letter(a.length), name: 'Lorem', n: 'n = 000', img: img() }),
  row: a => Array((a[0] || [0, 0, 0]).length).fill('—'),
  credit: () => ({ r: 'Função', n: 'Nome Sobrenome' }),
  info: () => ({ l: 'Rótulo', t: 'Texto' })
};

const defaultDoc = () => ({
  v: 1,
  meta: { serie: 'Análise de Conjuntura Memética', numero: '07', data: 'Setembro 2026', doi: '10.0000/colab.conj.2026.07', isbn: '000-00-00000-00-0', showIsbn: true,
    site: 'colab.meme', inst: 'Universidade Federal Fluminense', cor: '#d6006c', capaImagem: false },
  pages: ['capa', 'episodio', 'figura', 'mapa', 'clusters', 'compose', 'expediente'].map(t => NEW[t]())
});

/* ——— utilidades ——— */
const $ = s => document.querySelector(s);
const E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOGO = { white: 'assets/logo-white.svg', black: 'assets/logo-black.svg' };
async function rasterLogos() {
  for (const k of ['white', 'black']) {
    try {
      const im = await loadImg(LOGO[k]);
      const c = document.createElement('canvas'); c.width = 1200; c.height = 320;
      c.getContext('2d').drawImage(im, 0, 0, 1200, 320);
      LOGO[k] = c.toDataURL('image/png');
    } catch { /* mantém o SVG */ }
  }
}
const siteHref = () => { const s = String(state.meta.site || '').trim(); return !s ? '#' : /^https?:\/\//i.test(s) ? s : 'https://' + s; };
const pad = n => String(n).padStart(2, '0');
const clone = o => JSON.parse(JSON.stringify(o));
let state = defaultDoc();
let SEC = [];
let figN = 0;
let tabN = 0;
const get = p => p.split('.').reduce((o, k) => (o == null ? o : o[k]), state);
const set = (p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((o, k) => o[k], state)[last] = v; };
const CE = (() => { try { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; } catch { return 'true'; } })();

const urlCache = new Map();
function dataToBlob(d) {
  const [h, b] = d.split(','); const mime = h.slice(5).split(';')[0];
  const bin = atob(b); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
function urlFor(d) {
  if (!d || !d.startsWith('data:')) return d;
  let u = urlCache.get(d);
  if (!u) { u = URL.createObjectURL(dataToBlob(d)); urlCache.set(d, u); }
  return u;
}
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const libP = {};
const loadScript = src => libP[src] ||= new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = src; s.onload = res;
  s.onerror = () => { delete libP[src]; rej(new Error('Não foi possível carregar ' + src)); };
  document.head.appendChild(s);
});

function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function lum(hex) { return hexRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); }
function darken(hex, f) { return '#' + hexRgb(hex).map(v => Math.round(v * (1 - f)).toString(16).padStart(2, '0')).join(''); }
function edColors() {
  const c = (state.meta.cor || '#d6006c').toLowerCase();
  const light = lum(c) > 0.3;
  const known = { '#d6006c': '#aa0b56', '#0088b0': '#006786', '#201e1d': '#201e1d' };
  return { ed: c, ink: light ? '#201e1d' : '#f3f2f2', deep: known[c] || (light ? '#201e1d' : darken(c, 0.2)), light };
}

/* ——— componentes de template ——— */
function T(path, o = {}) {
  const tag = o.tag || 'div';
  return `<${tag} class="ed ${o.cls || ''}" data-k="${path}"${o.single ? ' data-single' : ''} contenteditable="${CE}" spellcheck="true" data-ph="${E(o.ph || 'Digite…')}">${E(get(path))}</${tag}>`;
}
const M = f => `<span data-m="${f}">${E(state.meta[f])}</span>`;
const RUN = () => `<div class="run"><span class="run-l"><i class="sq"></i><span>coLAB · ${M('serie')}</span></span><span>Nº ${M('numero')} · ${M('data')}</span></div>`;
const FOOT = i => `<div class="foot"><span>doi.org/${M('doi')}</span><b>${pad(i + 1)}</b></div>`;
const KICK = (i, k) => `<div class="kick"><span class="kn">${pad(SEC[i])}</span>${T(k + '.sec', { tag: 'span', cls: 'kl', single: true, ph: 'Seção' })}</div>`;
const CAP = (k, tag = 'figcaption', cls = '') => `<${tag} class="${cls}"><b>Fig. ${++figN}</b> ${T(k, { tag: 'span', ph: 'Legenda da figura' })}</${tag}>`;
function TABLE(k, t, cls) {
  const n = t.cols.length;
  const isTot = s => /^\s*total\s*$/i.test(s || '');
  const totCol = t.cols.map(isTot);
  const cell = (path, j) => `<td class="${totCol[j] ? 'tot' : ''}">${T(path, { tag: 'span', ph: '—' })}</td>`;
  const row = (list, r, j, extra = '') => `<tr class="${isTot(r.h) ? 'tot-row' : ''}${extra}"><th scope="row">${T(`${k}.${list}.${j}.h`, { tag: 'span', single: true, ph: 'Linha' })}</th>${r.c.map((_, m) => cell(`${k}.${list}.${j}.c.${m}`, m)).join('')}<td class="rowx ui"><button class="x" data-act="delrow" data-t="${k}" data-list="${list}" data-j="${j}" title="Remover linha" aria-label="Remover linha">×</button></td></tr>`;
  return `<div class="dtab ${cls}" data-fit>
    <p class="dtab-cap"><b>Tabela ${++tabN}</b> ${T(k + '.title', { tag: 'span', ph: 'Título da tabela' })}</p>
    <div class="dtab-w">
      <table class="dt">
        <thead><tr><th scope="col" class="corner">${T(k + '.corner', { tag: 'span', single: true, ph: '' })}</th>${t.cols.map((c, j) => `<th scope="col" class="${totCol[j] ? 'tot' : ''}"><span class="colh">${T(`${k}.cols.${j}`, { tag: 'span', single: true, ph: 'Coluna' })}<button class="x ui colx" data-act="delcol" data-t="${k}" data-j="${j}" title="Remover coluna" aria-label="Remover coluna">×</button></span></th>`).join('')}<th class="rowx ui"></th></tr></thead>
        <tbody>${t.rows.map((r, j) => row('rows', r, j)).join('')}</tbody>
        ${t.foot.length ? `<tbody class="dt-foot">${t.foot.map((r, j) => row('foot', r, j, j === 0 ? ' first' : '')).join('')}</tbody>` : ''}
      </table>
    </div>
      <div class="dtab-ctl ui">
        <button data-act="addrow" data-t="${k}" data-list="rows">+ Linha</button>
        ${cls === 'v' ? `<button data-act="addrow" data-t="${k}" data-list="foot">+ Estatística do modelo</button>` : ''}
        <button data-act="addcol" data-t="${k}">+ Coluna</button>
      </div>
    ${T(k + '.note', { tag: 'p', cls: 'dtab-note', ph: 'Nota e fonte dos dados' })}
  </div>`;
}
function LIST(k, arr, fn, o = {}) {
  return `<div class="list ${o.cls || ''}"${o.style ? ` style="${o.style}"` : ''}>${arr.map((it, j) =>
    `<div class="item">${fn(`${k}.${j}`, it, j)}<button class="x ui" data-act="del" data-list="${k}" data-j="${j}" title="Remover" aria-label="Remover">×</button></div>`).join('')
  }<button class="add ui" data-act="add" data-list="${k}" data-tpl="${o.tpl}">+ ${E(o.add || 'Adicionar')}</button></div>`;
}
function S(path, ph, o = {}) {
  const im = get(path) || {};
  const has = !!im.src;
  const fit = im.fit === 'contain' ? 'contain' : 'cover';
  const bg = has && !o.tint ? `background-image:url('${urlFor(im.src)}');background-size:${fit};${im.bg ? 'background-color:#fff;' : ''}` : '';
  const ctl = has
    ? `<button data-act="pick">Trocar</button>${o.tint ? '' : `<button data-act="fit">${fit === 'contain' ? 'Preencher' : 'Ajustar'}</button>`}${im.alpha && !o.tint ? `<button data-act="bg" title="A imagem tem fundo transparente">${im.bg ? 'Sem fundo' : 'Fundo branco'}</button>` : ''}<button data-act="rmimg">Remover</button>`
    : `<button data-act="pick">Escolher imagem</button>`;
  return `<div class="slot ${has ? 'has' : ''}" data-img="${path}"${o.tint && has ? ' data-tint="1"' : ''}${im.bg && has && !o.tint ? ' data-bg="1"' : ''}${bg ? ` style="${bg}"` : ''}>${has ? '' : `<span class="slot-ph">${E(ph)}</span>`}<div class="ctl ui">${ctl}</div></div>`;
}
const hex2rgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, +v || 0)).toString(16).padStart(2, '0')).join('');
function closeColorPop() { const p = document.getElementById('cpop'); if (p) p.remove(); document.removeEventListener('pointerdown', cpopOutside, true); document.removeEventListener('keydown', cpopKey, true); }
function cpopOutside(e) { if (!e.target.closest('#cpop') && !e.target.closest('.dot')) closeColorPop(); }
function cpopKey(e) { if (e.key === 'Escape') closeColorPop(); }
function openColorPop(dot) {
  closeColorPop();
  const k = dot.dataset.k2, cur = (get(k) || '#000000').toLowerCase(), [r, g, b] = hex2rgb(cur) || [0, 0, 0];
  const pop = document.createElement('div');
  pop.id = 'cpop'; pop.className = 'cpop ui';
  pop.innerHTML = `<div class="cpop-sw">${PALETTE.map(c => `<button class="sw" data-c="${c}" style="background:${c}" aria-pressed="${c === cur}" aria-label="${c}"></button>`).join('')}</div>
    <label class="cpop-row"><span>Escala</span><input type="color" id="cp-pick" value="${cur}"></label>
    <div class="cpop-row"><span>RGB</span><div class="cpop-rgb">${[r, g, b].map((v, j) => `<input class="input" type="number" min="0" max="255" data-ch="${j}" value="${v}" aria-label="${'RGB'[j]}">`).join('')}</div></div>
    <label class="cpop-row"><span>HEX</span><input class="input" id="cp-hex" value="${cur}" maxlength="7" spellcheck="false"></label>`;
  document.body.appendChild(pop);
  const rc = dot.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, rc.left - 8)) + 'px';
  pop.style.top = (rc.bottom + h + 8 > innerHeight ? rc.top - h - 8 : rc.bottom + 8) + 'px';
  const apply = (c, from) => {
    c = c.toLowerCase(); set(k, c); dot.style.background = c; save();
    const rgb = hex2rgb(c);
    if (from !== 'pick') pop.querySelector('#cp-pick').value = c;
    if (from !== 'hex') pop.querySelector('#cp-hex').value = c;
    if (from !== 'rgb') pop.querySelectorAll('[data-ch]').forEach((el, j) => { el.value = rgb[j]; });
    pop.querySelectorAll('[data-c]').forEach(el => el.setAttribute('aria-pressed', el.dataset.c === c));
  };
  pop.addEventListener('click', e => { const s = e.target.closest('[data-c]'); if (s) apply(s.dataset.c); });
  pop.querySelector('#cp-pick').addEventListener('input', e => apply(e.target.value, 'pick'));
  pop.querySelector('#cp-hex').addEventListener('input', e => { let v = e.target.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (hex2rgb(v)) apply(v, 'hex'); });
  pop.querySelectorAll('[data-ch]').forEach(el => el.addEventListener('input', () => { const v = [...pop.querySelectorAll('[data-ch]')].map(i => i.value); apply(rgb2hex(...v), 'rgb'); }));
  setTimeout(() => { document.addEventListener('pointerdown', cpopOutside, true); document.addEventListener('keydown', cpopKey, true); });
}
const dotBtn = (k, c) => `<button class="dot" data-act="cycle" data-k2="${k}" style="background:${c}" title="Trocar cor" aria-label="Trocar cor"></button>`;
/* sumário em minúsculas com inicial maiúscula (“Clusters hierárquicos”), sem alterar o texto salvo.
   Palavras em caixa alta ou mista dentro de um título em caixa baixa (UMAP, TikTok) são preservadas. */
function tocCase(s) {
  s = String(s ?? '').trim();
  const up = w => w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1);
  if (!/\p{Ll}/u.test(s)) return up(s.toLocaleLowerCase('pt-BR'));
  return up(s.split(/(\s+)/).map((w, j) => j && /^\p{Lu}[\p{Ll}'’-]*$/u.test(w) ? w.toLocaleLowerCase('pt-BR') : w).join(''));
}
function tocHTML() {
  const rows = state.pages.map((p, i) => SEC[i] ? `<b>${pad(SEC[i])}</b><span>${E(tocCase(p.sec))}</span>` : '').join('');
  const ex = state.pages.find(p => p.type === 'expediente');
  return rows + (ex ? `<b>—</b><span>${E(tocCase(ex.title))}</span>` : '');
}

/* ——— páginas ——— */
const R = {
  capa: (p, i, k) => `<div class="inner cv">
    <div class="cv-head">
      <div class="cv-hl"><img class="cv-logo" src="${edColors().light ? LOGO.black : LOGO.white}" alt="coLAB"><span>${M('inst')}</span></div>
      <div class="cv-hr"><b>${M('serie')}</b><span class="cv-doi">DOI ${M('doi')}</span></div>
    </div>
    ${state.meta.capaImagem ? `<div class="cv-img">${S(k + '.img', 'Imagem da capa (impressa nos tons da cor da edição)', { tint: true })}</div>` : '<div class="cv-sp"></div>'}
    <div class="cv-num"><span class="cv-no">Nº</span>${T('meta.numero', { tag: 'span', cls: 'cv-big', single: true, ph: '00' })}</div>
    <div class="cv-txt">
      ${LIST(k + '.tags', p.tags, kk => T(kk, { tag: 'span', cls: 'tag', single: true, ph: 'Tema' }), { cls: 'tags', tpl: 'tag', add: 'Tema' })}
      ${T(k + '.title', { tag: 'h1', cls: 'cv-title', ph: 'Título da edição' })}
      ${T(k + '.subtitle', { tag: 'p', cls: 'cv-sub', ph: 'Subtítulo' })}
    </div>
    <div class="cv-foot">${T('meta.data', { tag: 'b', single: true, ph: 'Data' })}${state.meta.showIsbn ? `<span class="item cv-isbn">ISBN ${M('isbn')}<button class="x ui" data-act="hideisbn" title="Remover ISBN" aria-label="Remover ISBN">×</button></span>` : ''}<a class="cv-site" href="${E(siteHref())}" target="_blank" rel="noopener"><i class="fa-solid fa-globe" aria-hidden="true"></i>${M('site')}</a></div>
  </div>`,

  episodio: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main ep">
      <div class="ep-side">
        <div class="blk">${T(k + '.tocLabel', { cls: 'lbl', single: true })}<div class="toc" data-toc>${tocHTML()}</div></div>
        <div class="blk">${T(k + '.statsLabel', { cls: 'lbl', single: true })}${LIST(k + '.stats', p.stats, kk => T(kk + '.v', { cls: 'stat-v', single: true, ph: '0' }) + T(kk + '.l', { cls: 'stat-l', ph: 'Descrição' }), { cls: 'stats', tpl: 'stat', add: 'Dado' })}</div>
        <div class="blk">${T(k + '.tlLabel', { cls: 'lbl', single: true })}${LIST(k + '.tl', p.tl, kk => T(kk + '.d', { cls: 'tl-d', single: true, ph: 'Data' }) + T(kk + '.t', { cls: 'tl-t', ph: 'Acontecimento' }), { cls: 'tl', tpl: 'tl', add: 'Marco' })}</div>
      </div>
      <div class="ep-main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.lede', { tag: 'p', cls: 'lede', ph: 'Parágrafo de abertura' })}${T(k + '.body', { cls: 'body cols', ph: 'Texto' })}
        <figure class="fig">${S(k + '.fig.img', 'Imagem-chave do episódio (post, print ou meme de origem)')}${CAP(k + '.fig.cap')}</figure>
      </div>
    </div>${FOOT(i)}</div>`,

  figura: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <figure class="fig bleed">${S(k + '.fig.img', 'Metapicturing: mosaico do corpus ordenado (matiz, data ou cluster)')}${CAP(k + '.fig.cap')}</figure>
      ${LIST(k + '.reads', p.reads, kk => T(kk + '.l', { cls: 'read-l', single: true, ph: 'A' }) + T(kk + '.t', { ph: 'Leitura' }), { cls: 'reads', tpl: 'read', add: 'Leitura' })}
    </div>${FOOT(i)}</div>`,

  /* Figura + Legenda Externa: sem imagem, o slot ocupa o espaço livre (como antes); com imagem, a moldura segue a proporção dela */
  mapa: (p, i, k) => {
    const r = arOf(p, p.fig.img), ph = 'Figura em qualquer proporção (mapa de embeddings, UMAP / t-SNE etc.): o espaço se ajusta à imagem';
    const side = `<div class="map-side">
          <div class="blk">${T(k + '.legLabel', { cls: 'lbl', single: true })}${LIST(k + '.leg', p.leg, (kk, it) => dotBtn(kk + '.c', it.c) + T(kk + '.l', { tag: 'span', single: true, ph: 'Grupo' }) + T(kk + '.v', { tag: 'span', cls: 'mut', single: true, ph: '00%' }), { cls: 'legend', tpl: 'leg', add: 'Grupo' })}</div>
          ${T(k + '.body', { cls: 'small', ph: 'Análise' })}
        </div>`;
    const fig = r === '1/1' ? `<div class="map map-sq"><figure class="fig-ar"><div class="ar r11">${S(k + '.fig.img', ph)}</div>${CAP(k + '.fig.cap')}</figure>`
      : r ? `<div class="map map-fit">${FIT(k + '.fig', r, ph)}`
      : `<div class="map"><figure class="fig">${S(k + '.fig.img', ph)}${CAP(k + '.fig.cap')}</figure>`;
    return `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}
      ${fig}
        ${side}
      </div>
    </div>${FOOT(i)}</div>`;
  },

  clusters: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <figure class="fig">${S(k + '.fig.img', 'Dendrograma da clusterização hierárquica, com corte indicado')}${CAP(k + '.fig.cap')}</figure>
      ${LIST(k + '.cls', p.cls, (kk, it, j) => `<div class="cl-img">${S(kk + '.img', 'Exemplares C' + (j + 1))}</div><div class="cl-meta">${dotBtn(kk + '.c', it.c)}<b>C${j + 1}</b>${T(kk + '.name', { tag: 'span', single: true, ph: 'Nome' })}${T(kk + '.n', { tag: 'span', cls: 'mut ml', single: true, ph: 'n = 000' })}</div>`, { cls: 'cls', tpl: 'cl', add: 'Cluster' })}
    </div>${FOOT(i)}</div>`,

  clusters4: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <figure class="fig">${S(k + '.fig.img', 'Dendrograma da clusterização hierárquica, com corte indicado')}${CAP(k + '.fig.cap')}</figure>
      ${LIST(k + '.cls', p.cls, (kk, it, j) => `<div class="cl-img">${S(kk + '.img', 'Exemplares C' + (j + 1))}</div><div class="cl-meta">${dotBtn(kk + '.c', it.c)}<b>C${j + 1}</b>${T(kk + '.name', { tag: 'span', single: true, ph: 'Nome' })}${T(kk + '.n', { tag: 'span', cls: 'mut ml', single: true, ph: 'n = 000' })}</div>`, { cls: 'cls cls4', tpl: 'cl', add: 'Cluster' })}
    </div>${FOOT(i)}</div>`,

  clusters3: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <figure class="fig">${S(k + '.fig.img', 'Dendrograma da clusterização hierárquica, com corte indicado')}${CAP(k + '.fig.cap')}</figure>
      ${LIST(k + '.cls', p.cls, (kk, it, j) => `<div class="cl-img">${S(kk + '.img', 'Exemplares C' + (j + 1))}</div><div class="cl-meta">${dotBtn(kk + '.c', it.c)}<b>C${j + 1}</b>${T(kk + '.name', { tag: 'span', single: true, ph: 'Nome' })}${T(kk + '.n', { tag: 'span', cls: 'mut ml', single: true, ph: 'n = 000' })}</div>`, { cls: 'cls cls3', tpl: 'cl', add: 'Cluster' })}
    </div>${FOOT(i)}</div>`,

  clusters5: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <figure class="fig">${S(k + '.fig.img', 'Dendrograma da clusterização hierárquica, com corte indicado')}${CAP(k + '.fig.cap')}</figure>
      ${LIST(k + '.cls', p.cls, (kk, it, j) => `<div class="cl-img">${S(kk + '.img', 'Exemplares C' + (j + 1))}</div><div class="cl-meta">${dotBtn(kk + '.c', it.c)}<b>C${j + 1}</b>${T(kk + '.name', { tag: 'span', single: true, ph: 'Nome' })}${T(kk + '.n', { tag: 'span', cls: 'mut ml', single: true, ph: 'n = 000' })}</div>`, { cls: 'cls cls5', tpl: 'cl', add: 'Cluster' })}
    </div>${FOOT(i)}</div>`,

  compose: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}
      <div class="cmps-wrap">${LIST(k + '.cmps', p.cmps, kk => `<div class="cmp-img">${S(kk + '.img', 'Imagem composta (média) do grupo ou período')}</div><div class="cmp-cap">${T(kk + '.l', { tag: 'b', single: true, ph: 'A' })}<span>·</span>${T(kk + '.name', { tag: 'span', single: true, ph: 'Grupo' })}<span>·</span>${T(kk + '.n', { tag: 'span', single: true, ph: 'n = 000' })}</div>`,
        { cls: 'cmps', tpl: 'cmp', add: 'Imagem composta', style: `grid-template-columns:repeat(${Math.max(1, Math.min(p.cmps.length, 4))},minmax(0,1fr))` })}</div>
      ${CAP(k + '.cap', 'p', 'figcap')}
      <div class="blk">${T(k + '.synLabel', { cls: 'lbl', single: true })}${T(k + '.syn', { tag: 'p', cls: 'syn', ph: 'Síntese' })}</div>
      <div class="two b">
        <div class="blk">${T(k + '.methLabel', { cls: 'lbl', single: true })}${T(k + '.meth', { tag: 'p', cls: 'small2', ph: 'Nota metodológica' })}</div>
        <div class="tblw stbl"><table class="tbl"><thead><tr>${p.th.map((h, j) => `<th><span class="colh">${T(`${k}.th.${j}`, { tag: 'span', single: true, ph: 'Coluna' })}<button class="x colx ui" data-act="scol-del" data-k2="${k}" data-j="${j}" title="Remover coluna" aria-label="Remover coluna">×</button></span></th>`).join('')}<th class="rowx ui"></th></tr></thead>
          <tbody>${p.rows.map((r, j) => `<tr>${p.th.map((_, m) => `<td>${T(`${k}.rows.${j}.${m}`, { tag: 'span', single: true, ph: '—' })}</td>`).join('')}<td class="rowx ui"><button class="x" data-act="del" data-list="${k}.rows" data-j="${j}" title="Remover linha" aria-label="Remover linha">×</button></td></tr>`).join('')}</tbody></table>
          <div class="dtab-ctl ui"><button data-act="add" data-list="${k}.rows" data-tpl="row">+ Linha</button><button data-act="scol-add" data-k2="${k}">+ Coluna</button></div></div>
      </div>
    </div>${FOOT(i)}</div>`,

  imagem169: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}${T(k + '.lede', { tag: 'p', cls: 'lede', ph: 'Parágrafo de abertura' })}
      <figure class="fig-ar"><div class="ar r169">${S(k + '.fig.img', 'Imagem em formato paisagem (16:9)')}</div>${CAP(k + '.fig.cap')}</figure>
      ${T(k + '.body', { cls: 'body cols', ph: 'Texto' })}
    </div>${FOOT(i)}</div>`,

  imagem45: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}
      <div class="split">
        <figure class="fig-ar"><div class="ar r45">${S(k + '.fig.img', 'Imagem em formato retrato (4:5)')}</div>${CAP(k + '.fig.cap')}</figure>
        <div class="split-txt">${T(k + '.lede', { tag: 'p', cls: 'lede', ph: 'Parágrafo de abertura' })}${T(k + '.body', { cls: 'body', ph: 'Texto' })}</div>
      </div>
    </div>${FOOT(i)}</div>`,

  duas45: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <div class="pair">${p.figs.map((f, j) => `<figure class="fig-ar"><div class="ar r45">${S(`${k}.figs.${j}.img`, 'Imagem em formato retrato (4:5)')}</div>${CAP(`${k}.figs.${j}.cap`)}</figure>`).join('')}</div>
      ${T(k + '.body', { cls: 'body cols', ph: 'Texto' })}
    </div>${FOOT(i)}</div>`,

  tres: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}
      <div class="split">
        <div class="stack">${p.figs.map((f, j) => `<figure class="fig-ar"><div class="ar rwide">${S(`${k}.figs.${j}.img`, 'Imagem horizontal (5386 × 2370)')}</div>${CAP(`${k}.figs.${j}.cap`)}</figure>`).join('')}</div>
        <div class="split-txt">${T(k + '.lede', { tag: 'p', cls: 'lede', ph: 'Parágrafo de abertura' })}${T(k + '.body', { cls: 'body', ph: 'Texto' })}</div>
      </div>
    </div>${FOOT(i)}</div>`,

  tresL: (p, i, k) => `<div class="inner tight">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}
      <div class="trio-stack">${p.figs.map((f, j) => `<figure class="fig-ar"><div class="ar rwide">${S(`${k}.figs.${j}.img`, 'Imagem horizontal (5386 × 2370)')}</div>${CAP(`${k}.figs.${j}.cap`)}</figure>`).join('')}</div>
    </div>${FOOT(i)}</div>`,

  oito: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <div class="quad">${p.figs.map((f, j) => `<figure class="fig-ar"><div class="ar r11">${S(`${k}.figs.${j}.img`, 'Imagem quadrada (1:1)')}</div>${CAP(`${k}.figs.${j}.cap`)}</figure>`).join('')}</div>
      ${T(k + '.body', { cls: 'body cols', ph: 'Texto' })}
    </div>${FOOT(i)}</div>`,

  quatro: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}
      <div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>
      <div class="quad">${p.figs.map((f, j) => `<figure class="fig-ar"><div class="ar r11">${S(`${k}.figs.${j}.img`, 'Imagem quadrada (1:1)')}</div>${CAP(`${k}.figs.${j}.cap`)}</figure>`).join('')}</div>
      ${T(k + '.body', { cls: 'body cols', ph: 'Texto' })}
    </div>${FOOT(i)}</div>`,

  grafico: gPage, g076: gPage,
  g21x2: (p, i, k) => `<div class="inner">${RUN()}<div class="main">${KICK(i, k)}<div class="two">${T(k + '.title', { tag: 'h2', cls: 'h2', ph: 'Título' })}${T(k + '.intro', { tag: 'p', cls: 'small', ph: 'Introdução' })}</div>${p.figs.map((f, j) => FIT(`${k}.figs.${j}`, '3060/1530', 'Gráfico 2:1 (3060 × 1530)')).join('')}</div>${FOOT(i)}</div>`,

  tabelaH: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main fitmain">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}${T(k + '.lede', { tag: 'p', cls: 'lede fz', ph: 'Parágrafo de abertura' })}
      ${TABLE(k + '.tbl', p.tbl, 'h')}
      ${T(k + '.body', { cls: 'body cols fz', ph: 'Texto' })}
    </div>${FOOT(i)}</div>`,

  tabelaV: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main fitmain">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}
      <div class="tv">
        ${TABLE(k + '.tbl', p.tbl, 'v')}
        ${T(k + '.body', { cls: 'body fz', ph: 'Texto' })}
      </div>
    </div>${FOOT(i)}</div>`,

  texto: (p, i, k) => `<div class="inner">${RUN()}
    <div class="main">${KICK(i, k)}${T(k + '.title', { tag: 'h2', cls: 'h2 narrow', ph: 'Título' })}${T(k + '.lede', { tag: 'p', cls: 'lede', ph: 'Parágrafo de abertura' })}${T(k + '.body', { cls: 'body cols', ph: 'Texto' })}</div>
    ${FOOT(i)}</div>`,

  expediente: (p, i, k) => `<div class="inner exp">${RUN()}
    ${T(k + '.title', { tag: 'h2', cls: 'h2', single: true, ph: 'Expediente' })}
    <div class="exp-g">
      ${LIST(k + '.credits', p.credits, kk => T(kk + '.r', { cls: 'lbl', single: true, ph: 'Função' }) + T(kk + '.n', { ph: 'Nomes' }), { cls: 'exp-col', tpl: 'credit', add: 'Crédito' })}
      ${LIST(k + '.info', p.info, kk => T(kk + '.l', { cls: 'lbl', single: true, ph: 'Rótulo' }) + T(kk + '.t', { ph: 'Texto' }), { cls: 'exp-col', tpl: 'info', add: 'Informação' })}
    </div>
    <div class="blk exp-meth">${T(k + '.methLabel', { cls: 'lbl', single: true, ph: 'Nota metodológica' })}${T(k + '.meth', { tag: 'p', cls: 'small2', ph: 'Descreva procedimentos de coleta e análise (opcional)' })}</div>
    <div class="grow"></div>
    <div class="exp-foot">${T(k + '.about', { tag: 'p', cls: 'about', ph: 'Sobre a publicação' })}<div class="exp-logo"><img src="${LOGO.black}" alt="coLAB"><span>${M('inst')}</span></div></div>
  </div>`
};

/* ——— render ——— */
const doc = $('#doc');
const stage = $('#stage');
function computeSecs() { let n = 0; SEC = state.pages.map(p => (p.type === 'capa' || p.type === 'expediente') ? 0 : ++n); }
function pageLabel(p) { return p.type === 'capa' ? 'Capa' : p.type === 'expediente' ? (p.title || 'Expediente') : (p.sec || TYPES[p.type]); }

function render() {
  computeSecs(); figN = 0; tabN = 0; metaPrev = { ...state.meta };
  const c = edColors();
  doc.style.setProperty('--ed', c.ed); doc.style.setProperty('--ed-ink', c.ink); doc.style.setProperty('--ed-deep', c.deep);
  doc.innerHTML = state.pages.map((p, i) => `<section class="page pg-${p.type}" data-i="${i}" data-screen-label="${pad(i + 1)} ${E(pageLabel(p))}">${R[p.type](p, i, 'pages.' + i)}</section>`).join('');
  renderPageList(); syncPanel(); applyTints();
  requestAnimationFrame(checkOverflow);
  doc.querySelectorAll('img').forEach(im => im.complete || im.addEventListener('load', checkOverflow, { once: true }));
}
function renderPageList() {
  $('#pagelist').innerHTML = state.pages.map((p, i) => `<li draggable="true" data-i="${i}" tabindex="0">
    <span class="pl-n">${pad(i + 1)}</span><span class="pl-t">${E(pageLabel(p))}</span>
    <span class="pl-a"><button class="ib" data-pl="up" title="Mover para cima" aria-label="Mover para cima"><i class="ph-duotone ph-arrow-up"></i></button><button class="ib" data-pl="down" title="Mover para baixo" aria-label="Mover para baixo"><i class="ph-duotone ph-arrow-down"></i></button><button class="ib" data-pl="dup" title="Duplicar" aria-label="Duplicar"><i class="ph-duotone ph-copy"></i></button><button class="ib" data-pl="del" title="Excluir" aria-label="Excluir"><i class="ph-duotone ph-trash"></i></button></span></li>`).join('');
  markActive();
}
/* sugestões de cor para a capa: três tons novos a cada abertura do app (e a cada novo documento), longe das cores fixas */
let SUGG = [];
function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const f = n => { const k = (n + h / 30) % 12, c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
function hueOf(hex) {
  const [r, g, b] = hexRgb(hex).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return null;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
function suggestColors(n = 3) {
  const taken = [...ED_COLORS.map(([c]) => c), state.meta.cor || ''].map(c => /^#[0-9a-f]{6}$/i.test(c) ? hueOf(c) : null).filter(h => h !== null);
  const far = (h, list, d) => list.every(x => Math.min(Math.abs(h - x), 360 - Math.abs(h - x)) >= d);
  const out = [], hues = [], base = Math.random() * 360;
  for (let t = 0; out.length < n && t < 400; t++) {
    const h = (base + t * 137.508) % 360;
    if (!far(h, taken, 22) || !far(h, hues, 70)) continue;
    hues.push(h);
    out.push(hslHex(h, 55 + Math.random() * 30, 30 + Math.random() * 16));
  }
  return out;
}
function syncPanel() {
  document.querySelectorAll('[data-meta]').forEach(el => { if (el !== document.activeElement) { el.value = state.meta[el.dataset.meta] ?? ''; el.setAttribute('value', el.value); } });
  $('#m-capaImagem').checked = !!state.meta.capaImagem;
  $('#m-showIsbn').checked = !!state.meta.showIsbn;
  const cur = (state.meta.cor || '').toLowerCase();
  $('#swatches').innerHTML = ED_COLORS.map(([c, n]) => `<button class="sw" style="background:${c}" data-color="${c}" aria-pressed="${cur === c}" title="${n}" aria-label="${n}"></button>`).join('')
    + `<span class="sw-lbl">Sugestões para a capa</span>`
    + SUGG.map(c => `<button class="sw" style="background:${c}" data-color="${c}" aria-pressed="${cur === c}" title="Sugestão: ${c}" aria-label="Sugestão de cor ${c}"></button>`).join('')
    + `<button class="sw sw-new" data-act="suggest" title="Sugerir outras cores" aria-label="Sugerir outras cores"><i class="ph-duotone ph-arrows-clockwise"></i></button>`
    + `<label class="sw sw-custom" title="Outra cor" aria-pressed="${!ED_COLORS.some(([c]) => c === cur)}" ${!ED_COLORS.some(([c]) => c === cur) ? `style="background:${cur};color:${edColors().ink}"` : ''}><i class="ph-duotone ph-eyedropper"></i><input type="color" id="customColor" value="${cur || '#d6006c'}" aria-label="Outra cor"></label>`;
}
function refreshMeta(f, src) {
  const v = state.meta[f] ?? '';
  document.querySelectorAll(`[data-m="${f}"]`).forEach(el => { el.textContent = v; });
  document.querySelectorAll(`[data-k="meta.${f}"]`).forEach(el => { if (el !== src) el.textContent = v; });
  document.querySelectorAll(`[data-meta="${f}"]`).forEach(el => { if (el !== src) el.value = v; });
  if (f === 'site') document.querySelectorAll('.cv-site').forEach(a => { a.href = siteHref(); });
  if (f === 'numero' || f === 'doi' || f === 'data') syncCite(f);
  if (f === 'serie') { syncCiteText('serie', metaPrev.serie, state.meta.serie); if (cleanTxt(state.meta.serie)) metaPrev.serie = state.meta.serie; }
}
/* título da capa e nome da série no “Como citar”: troca o valor anterior pelo novo assim que ele muda.
   Se o valor anterior não estiver na citação (documento antigo, texto de exemplo), localiza o trecho pela estrutura
   “AUTORES. Título. Série coLAB, Cidade…”. A citação continua editável à mão. */
let metaPrev = {};
const SERIE_RE = /(An[aá]lise de Conjuntura[^.,]*?)(?=\s+coLAB\b)/i;
function citeReplace(t, kind, old, nv) {
  old = cleanTxt(old); nv = cleanTxt(nv);
  if (!nv || old === nv) return t;
  /* posição da série na citação: “<série> coLAB” (valor atual ou anterior) ou qualquer “Análise de Conjuntura… coLAB” */
  let sIdx = -1, sLen = 0;
  for (const cand of [kind === 'serie' ? old : cleanTxt(state.meta.serie)]) {
    if (cand && t.includes(cand + ' coLAB')) { sIdx = t.indexOf(cand + ' coLAB'); sLen = cand.length; }
  }
  if (sIdx < 0) { const ms = SERIE_RE.exec(t); if (ms) { sIdx = ms.index; sLen = ms[1].length; } }
  if (kind === 'serie') return sIdx < 0 ? t : t.slice(0, sIdx) + nv + t.slice(sIdx + sLen);
  /* título: o trecho entre o fim dos autores (“Nome. ”) e a série, mantendo um único sinal de pontuação antes da série */
  const splice = (head, tail) => /[.?!…]$/.test(nv) ? head + nv + tail.replace(/^\./, '') : head + nv + (/^[.?!…]/.test(tail) ? tail : '.' + tail);
  if (sIdx >= 0) {
    const before = t.slice(0, sIdx).replace(/[.\s]+$/, '');
    const cut = before.lastIndexOf('. ');
    if (cut >= 0) return splice(before.slice(0, cut + 2), t.slice(before.length));
  }
  if (old.length >= 8 && t.includes(old)) { const at = t.indexOf(old); return splice(t.slice(0, at), t.slice(at + old.length)); }
  return t;
}
function syncCiteText(kind, old, nv) {
  state.pages.forEach((p, i) => {
    if (p.type !== 'expediente' || !Array.isArray(p.info)) return;
    p.info.forEach((x, j) => {
      if (!/como citar/i.test(x.l || '')) return;
      const nt = citeReplace(String(x.t ?? ''), kind, old, nv);
      if (nt === x.t) return;
      x.t = nt;
      const el = doc.querySelector(`[data-k="pages.${i}.info.${j}.t"]`);
      if (el && el !== document.activeElement) el.textContent = nt;
    });
  });
}
/* expediente: ao mudar número, DOI ou mês/ano da edição, atualiza o “Como citar” (e o DOI onde ele aparecer no expediente) */
const MES_ABNT = { janeiro: 'jan.', fevereiro: 'fev.', 'março': 'mar.', marco: 'mar.', abril: 'abr.', maio: 'maio', junho: 'jun.', julho: 'jul.', agosto: 'ago.', setembro: 'set.', outubro: 'out.', novembro: 'nov.', dezembro: 'dez.' };
const DOI_RE = /10\.\d{4,9}\/[^\s,;]+?(?=[.,;]?(?:\s|$))/g;
function citeUpdate(t, f, cite) {
  const m = state.meta;
  if (f === 'doi') {
    const d = cleanDoi(m.doi);
    if (/^10\.\d{4,9}\/\S+$/.test(d)) t = t.replace(DOI_RE, d);
  }
  if (!cite) return t;
  if (f === 'numero') {
    const n = String(m.numero || '').trim();
    if (n) t = t.replace(/(\bn\.\s*)([^\s,;]+?)(?=[,;]|\s|$)/i, (_, a) => a + (/^\d+$/.test(n) ? String(+n) : n));
  }
  if (f === 'data') {
    const dm = /([a-zà-ú]+)\D*(\d{4})/i.exec(String(m.data || '')), ab = dm && MES_ABNT[dm[1].toLowerCase()];
    if (ab) t = t.replace(/\b(jan|fev|mar|abr|maio|jun|jul|ago|set|out|nov|dez)\.?\s+\d{4}\b/i, `${ab} ${dm[2]}`);
  }
  return t;
}
function syncCite(f) {
  state.pages.forEach((p, i) => {
    if (p.type !== 'expediente' || !Array.isArray(p.info)) return;
    p.info.forEach((x, j) => {
      const nt = citeUpdate(String(x.t ?? ''), f, /como citar/i.test(x.l || ''));
      if (nt === x.t) return;
      x.t = nt;
      const el = doc.querySelector(`[data-k="pages.${i}.info.${j}.t"]`);
      if (el && el !== document.activeElement) el.textContent = nt;
    });
  });
}
function refreshToc() { computeSecs(); document.querySelectorAll('[data-toc]').forEach(el => { el.innerHTML = tocHTML(); }); }

/* capa: imagem impressa nos tons da cor da edição */
const tintCache = new Map();
async function tint(src, color) {
  const key = color + '|' + src.length + '|' + src.slice(-48);
  if (tintCache.has(key)) return tintCache.get(key);
  const im = await loadImg(urlFor(src));
  const w = Math.min(im.naturalWidth, 4500), h = Math.round(im.naturalHeight * w / im.naturalWidth);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), a = d.data, [cr, cg, cb] = hexRgb(color);
  for (let i = 0; i < a.length; i += 4) {
    let g = (0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]) / 255;
    g = Math.min(1, Math.max(0, (g - 0.5) * 1.15 + 0.5));
    a[i] = cr * g; a[i + 1] = cg * g; a[i + 2] = cb * g; a[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  const out = await new Promise(r => cv.toBlob(b => r(URL.createObjectURL(b)), 'image/jpeg', 0.9));
  tintCache.set(key, out);
  return out;
}
function applyTints() {
  doc.querySelectorAll('.slot[data-tint]').forEach(async el => {
    const im = get(el.dataset.img); if (!im || !im.src) return;
    try { const u = await tint(im.src, edColors().ed); el.style.backgroundImage = `url('${u}')`; el.style.backgroundSize = 'cover'; } catch { /* imagem inválida */ }
  });
}

/* aviso de conteúdo que excede a página */
let ovT;
/* páginas com tabela: reduz texto e tabela até caberem na página */
function fitTables() {
  doc.querySelectorAll('.fitmain').forEach(m => {
    const pg = m.closest('.page');
    const wraps = [...m.querySelectorAll('.dtab-w')];
    const over = () => m.scrollHeight > m.clientHeight + 1 || wraps.some(w => w.scrollWidth > w.clientWidth + 1);
    let k = 1; pg.style.setProperty('--k', k);
    while (over() && k > 0.56) { k = +(k - 0.04).toFixed(2); pg.style.setProperty('--k', k); }
  });
}
function checkOverflow() {
  fitTables();
  doc.querySelectorAll('.page').forEach(pg => {
    let over = false;
    pg.querySelectorAll('.inner, .main').forEach(el => { if (el.scrollHeight > el.clientHeight + 2) over = true; });
    pg.classList.toggle('over', over);
  });
}
const scheduleOverflow = () => { clearTimeout(ovT); ovT = setTimeout(checkOverflow, 150); };

/* ——— persistência criptografada (IndexedDB, com localStorage como alternativa) ——— */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('reportlab', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { this.db = r.result; res(r.result); };
      r.onerror = () => rej(r.error);
    });
  },
  async get(k) { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  async setMany(obj) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); const s = t.objectStore('kv'); Object.entries(obj).forEach(([k, v]) => v === undefined ? s.delete(k) : s.put(v, k)); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
};
async function kvGet(k) {
  try { const v = await DB.get(k); if (v !== undefined) return v; } catch { /* sem IndexedDB */ }
  try { const s = localStorage.getItem('reportlab-' + k); return s == null ? undefined : JSON.parse(s); } catch { return undefined; }
}
async function kvSet(obj) {
  try { await DB.setMany(obj); return; } catch { /* tenta localStorage */ }
  Object.entries(obj).forEach(([k, v]) => v === undefined ? localStorage.removeItem('reportlab-' + k) : localStorage.setItem('reportlab-' + k, JSON.stringify(v)));
}
async function kvWipe() {
  try { await DB.setMany({ auth: undefined, doc: undefined }); } catch { /* */ }
  try { ['auth', 'doc'].forEach(k => localStorage.removeItem('reportlab-' + k)); } catch { /* */ }
}

const ITER = 250000;
const toB64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = b => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
async function deriveKey(pw, salt, iter = ITER) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
async function encrypt(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  return { iv: toB64(iv), data: toB64(ct) };
}
async function decrypt(key, o) { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(o.iv) }, key, fromB64(o.data))); }
async function newAuth(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(pw, salt);
  return { key, auth: { v: 1, salt: toB64(salt), iter: ITER, check: await encrypt(key, 'reportlab-ok') } };
}
async function unlock(pw, auth) {
  const key = await deriveKey(pw, fromB64(auth.salt), auth.iter || ITER);
  try { await decrypt(key, auth.check); return key; } catch { return null; }
}
const SESSION = 'reportlab-session';
async function keepSession(key) { try { sessionStorage.setItem(SESSION, toB64(await crypto.subtle.exportKey('raw', key))); } catch { /* */ } }
async function restoreSession(auth) {
  try {
    const raw = sessionStorage.getItem(SESSION); if (!raw) return null;
    const key = await crypto.subtle.importKey('raw', fromB64(raw), 'AES-GCM', true, ['encrypt', 'decrypt']);
    await decrypt(key, auth.check); return key;
  } catch { return null; }
}

let KEY = null;
const setStatus = t => { $('#status').textContent = t; };
const hhmm = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
let saveT;
function save() { if (!KEY) return; setStatus('Salvando…'); clearTimeout(saveT); saveT = setTimeout(persist, 500); }
async function persist() {
  clearTimeout(saveT); saveT = null;
  if (!KEY) return;
  try { await kvSet({ doc: await encrypt(KEY, JSON.stringify(state)) }); setStatus('Salvo neste navegador às ' + hhmm() + '.'); }
  catch { setStatus('Não foi possível salvar: o armazenamento do navegador está cheio.'); }
}
function upgrade(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.pages)) return null;
  if (o.meta.isbn === undefined) o.meta.isbn = '000-00-00000-00-0';
  if (o.meta.showIsbn === undefined) o.meta.showIsbn = true;
  delete o.meta.issn;
  o.pages.forEach(p => {
    if (p.type === 'expediente' && p.meth === undefined) { p.methLabel = 'Nota metodológica'; p.meth = ''; }
    /* templates unificados: a página guarda a proporção do template antigo e mantém o mesmo layout */
    if (LEGACY[p.type]) { if (p.ar === undefined) p.ar = p.type === 'mapaQ' ? '1/1' : GR[p.type][0]; p.type = LEGACY[p.type]; }
  });
  return o;
}
async function load() {
  const s = await kvGet('doc');
  if (s && s.iv) { try { return upgrade(JSON.parse(await decrypt(KEY, s))) || defaultDoc(); } catch { setStatus('Não foi possível abrir o documento salvo.'); return defaultDoc(); } }
  let legacy = typeof s === 'string' ? s : null;
  if (!legacy) { try { legacy = localStorage.getItem('reportlab-doc'); } catch { /* */ } }
  if (legacy) { try { const o = upgrade(JSON.parse(legacy)); try { localStorage.removeItem('reportlab-doc'); } catch { /* */ } if (o) return o; } catch { /* */ } }
  return defaultDoc();
}
const commit = () => { render(); save(); };

/* ——— imagens ——— */
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const ratioOf = (w, h) => { const g = gcd(w, h) || 1; return `${w / g}/${h / g}`; };
const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function importFile(file) {
  const url = await readAsDataURL(file);
  const im = await loadImg(url);
  const max = 5000, w = im.naturalWidth, h = im.naturalHeight;
  if (w <= max && h <= max && file.size < 8e6) return url;
  const s = Math.min(1, max / Math.max(w, h));
  const cv = document.createElement('canvas'); cv.width = Math.round(w * s); cv.height = Math.round(h * s);
  cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
  return file.type === 'image/png' ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.9);
}
async function setImage(k, file) {
  if (!file || !file.type.startsWith('image/')) { setStatus('Arquivo não reconhecido como imagem.'); return; }
  setStatus('Importando imagem…');
  try {
    const d = await importFile(file); const im = get(k); im.src = d; im.bg = false;
    try { const el = await loadImg(d); im.ar = ratioOf(el.naturalWidth, el.naturalHeight); } catch { delete im.ar; }
    try { im.alpha = await hasAlpha(d); } catch { im.alpha = false; }
    commit();
    if (im.alpha) setStatus('Imagem com fundo transparente. Passe o mouse sobre ela e use “Fundo branco” para aplicar um fundo branco.');
  }
  catch { setStatus('Não foi possível abrir esta imagem.'); }
}
const fileInput = $('#file');
function pickImage(k) { fileInput.dataset.k = k; fileInput.value = ''; fileInput.click(); }
fileInput.addEventListener('change', () => { const f = fileInput.files[0]; if (f) setImage(fileInput.dataset.k, f); });

/* ——— eventos no documento ——— */
doc.addEventListener('input', e => {
  const el = e.target.closest('[data-k]'); if (!el) return;
  let v = el.innerText.replace(/\n+$/, '');
  if (el.hasAttribute('data-single')) v = v.replace(/\n/g, ' ');
  if (v === '' && el.innerHTML !== '') el.innerHTML = '';
  const k = el.dataset.k;
  const old = get(k);
  set(k, v);
  if (k.startsWith('meta.')) refreshMeta(k.slice(5), el);
  if (/^pages\.\d+\.title$/.test(k) && get(k.replace(/\.title$/, '.type')) === 'capa') syncCiteText('title', old, v);
  if (k.endsWith('.sec') || /^pages\.\d+\.title$/.test(k) && get(k.replace(/\.title$/, '.type')) === 'expediente') { refreshToc(); renderPageList(); }
  save(); if (el.closest('.fitmain')) { clearTimeout(ovT); ovT = setTimeout(checkOverflow, 250); } else scheduleOverflow();
});
doc.addEventListener('keydown', e => {
  const el = e.target.closest('[data-k]');
  if (el && e.key === 'Enter' && el.hasAttribute('data-single')) { e.preventDefault(); el.blur(); }
});
doc.addEventListener('paste', e => {
  const el = e.target.closest('[data-k]'); if (!el) return;
  e.preventDefault();
  let t = (e.clipboardData || window.clipboardData).getData('text/plain');
  if (el.hasAttribute('data-single')) t = t.replace(/\s*\n\s*/g, ' ');
  document.execCommand('insertText', false, t);
});
doc.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) {
    e.preventDefault();
    const act = b.dataset.act;
    if (act === 'addrow') { const t = get(b.dataset.t); t[b.dataset.list].push({ h: b.dataset.list === 'foot' ? 'Estatística' : 'Nova linha', c: Array(t.cols.length).fill('') }); commit(); return; }
    if (act === 'delrow') { get(b.dataset.t)[b.dataset.list].splice(+b.dataset.j, 1); commit(); return; }
    if (act === 'addcol') {
      const t = get(b.dataset.t);
      const at = /^\s*total\s*$/i.test(t.cols[t.cols.length - 1] || '') ? t.cols.length - 1 : t.cols.length;
      t.cols.splice(at, 0, 'Nova coluna'); [...t.rows, ...t.foot].forEach(r => r.c.splice(at, 0, '')); commit(); return;
    }
    if (act === 'delcol') {
      const t = get(b.dataset.t);
      if (t.cols.length <= 1) { setStatus('A tabela precisa de ao menos uma coluna.'); return; }
      const j = +b.dataset.j; t.cols.splice(j, 1); [...t.rows, ...t.foot].forEach(r => r.c.splice(j, 1)); commit(); return;
    }
    if (act === 'scol-add') { const p = get(b.dataset.k2); p.th.push('Coluna'); p.rows.forEach(r => { while (r.length < p.th.length - 1) r.push(''); r.push('—'); }); commit(); return; }
    if (act === 'scol-del') { const p = get(b.dataset.k2); if (p.th.length <= 1) { setStatus('A tabela precisa de ao menos uma coluna.'); return; } const j = +b.dataset.j; p.th.splice(j, 1); p.rows.forEach(r => r.splice(j, 1)); commit(); return; }
    if (act === 'add' && b.dataset.tpl === 'row') { const th = get(b.dataset.list.replace(/\.rows$/, '.th')); if (Array.isArray(th)) { get(b.dataset.list).push(Array(th.length).fill('—')); commit(); return; } }
    if (act === 'add') { const arr = get(b.dataset.list); arr.push(ITEM[b.dataset.tpl](arr)); commit(); return; }
    if (act === 'del') { get(b.dataset.list).splice(+b.dataset.j, 1); commit(); return; }
    if (act === 'hideisbn') { state.meta.showIsbn = false; commit(); return; }
    if (act === 'cycle') { openColorPop(b); return; }
    const slot = b.closest('.slot'); if (!slot) return;
    const k = slot.dataset.img, im = get(k);
    if (act === 'pick') pickImage(k);
    if (act === 'fit') { im.fit = im.fit === 'contain' ? 'cover' : 'contain'; commit(); }
    if (act === 'bg') { im.bg = !im.bg; commit(); }
    if (act === 'rmimg') { im.src = ''; im.alpha = undefined; im.bg = false; commit(); }
    return;
  }
  const s = e.target.closest('.slot:not(.has)');
  if (s) pickImage(s.dataset.img);
});
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
doc.addEventListener('dragover', e => { const s = e.target.closest('.slot'); if (s && hasFiles(e)) { e.preventDefault(); s.classList.add('drop'); } });
doc.addEventListener('dragleave', e => { const s = e.target.closest('.slot'); if (s && !s.contains(e.relatedTarget)) s.classList.remove('drop'); });
doc.addEventListener('drop', e => {
  const s = e.target.closest('.slot'); if (!s || !hasFiles(e)) return;
  e.preventDefault(); s.classList.remove('drop');
  setImage(s.dataset.img, e.dataTransfer.files[0]);
});
window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('drop', e => { if (hasFiles(e)) e.preventDefault(); });

/* ——— painel ——— */
document.querySelectorAll('[data-meta]').forEach(el => el.addEventListener('input', () => {
  state.meta[el.dataset.meta] = el.value; refreshMeta(el.dataset.meta, el); save(); scheduleOverflow();
}));
/* DOI colado de PDF ou site: tira espaços, caracteres invisíveis e “doi.org/” ao sair do campo */
$('#m-doi').addEventListener('change', e => { const d = cleanDoi(e.target.value); if (d !== state.meta.doi) { state.meta.doi = d; refreshMeta('doi', null); save(); } });
$('#m-capaImagem').addEventListener('change', e => { state.meta.capaImagem = e.target.checked; commit(); });
$('#m-showIsbn').addEventListener('change', e => { state.meta.showIsbn = e.target.checked; commit(); });
$('#swatches').addEventListener('click', e => {
  if (e.target.closest('[data-act="suggest"]')) { SUGG = suggestColors(); syncPanel(); return; }
  const b = e.target.closest('[data-color]'); if (b) { state.meta.cor = b.dataset.color; commit(); }
});
$('#swatches').addEventListener('change', e => { if (e.target.id === 'customColor') { state.meta.cor = e.target.value; commit(); } });

/* menu de templates: Capa e Episódio primeiro, Texto Simples e Expediente por último, o resto em ordem alfabética */
const TYPE_FIRST = ['capa', 'episodio'], TYPE_LAST = ['texto', 'expediente'];
const typeOrder = [...TYPE_FIRST,
  ...Object.keys(TYPES).filter(k => !TYPE_FIRST.includes(k) && !TYPE_LAST.includes(k)).sort((a, b) => TYPES[a].localeCompare(TYPES[b], 'pt-BR', { numeric: true, sensitivity: 'base' })),
  ...TYPE_LAST];
$('#newType').innerHTML = typeOrder.map(k => `<option value="${k}">${TYPES[k]}</option>`).join('');
$('#newType').value = 'texto';
$('#addPage').addEventListener('click', () => {
  const t = $('#newType').value;
  const last = state.pages.length - 1;
  const at = state.pages[last]?.type === 'expediente' && t !== 'expediente' ? last : state.pages.length;
  const p = NEW[t]();
  if ('sec' in p) p.sec = TYPES[t]; /* página nova recebe o nome do template como título da seção */
  state.pages.splice(at, 0, p);
  commit(); scrollToPage(at);
});
const list = $('#pagelist');
list.addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return;
  const i = +li.dataset.i, b = e.target.closest('[data-pl]');
  if (!b) { scrollToPage(i); return; }
  const a = b.dataset.pl, P = state.pages;
  if (a === 'up' && i > 0) { [P[i - 1], P[i]] = [P[i], P[i - 1]]; commit(); scrollToPage(i - 1); }
  if (a === 'down' && i < P.length - 1) { [P[i + 1], P[i]] = [P[i], P[i + 1]]; commit(); scrollToPage(i + 1); }
  if (a === 'dup') { P.splice(i + 1, 0, clone(P[i])); commit(); scrollToPage(i + 1); }
  if (a === 'del') {
    if (P.length === 1) { setStatus('O documento precisa de ao menos uma página.'); return; }
    if (confirm(`Excluir a página ${pad(i + 1)} (${pageLabel(P[i])})?`)) { P.splice(i, 1); commit(); }
  }
});
list.addEventListener('keydown', e => { const li = e.target.closest('li'); if (li && e.target === li && e.key === 'Enter') scrollToPage(+li.dataset.i); });
let dragI = null;
list.addEventListener('dragstart', e => { const li = e.target.closest('li'); if (!li) return; dragI = +li.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragI)); });
list.addEventListener('dragover', e => { const li = e.target.closest('li'); if (li && dragI !== null) { e.preventDefault(); list.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over')); li.classList.add('drag-over'); } });
list.addEventListener('dragleave', e => { const li = e.target.closest('li'); if (li && !li.contains(e.relatedTarget)) li.classList.remove('drag-over'); });
list.addEventListener('drop', e => {
  const li = e.target.closest('li'); if (!li || dragI === null) return;
  e.preventDefault();
  const to = +li.dataset.i; const [pg] = state.pages.splice(dragI, 1); state.pages.splice(to, 0, pg);
  dragI = null; commit(); scrollToPage(to);
});
list.addEventListener('dragend', () => { dragI = null; list.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over')); });

function scrollToPage(i) {
  requestAnimationFrame(() => {
    const pg = doc.querySelectorAll('.page')[i]; if (!pg) return;
    stage.scrollTo({ top: stage.scrollTop + pg.getBoundingClientRect().top - stage.getBoundingClientRect().top - 24, behavior: 'smooth' });
  });
}
function markActive() {
  const top = stage.getBoundingClientRect().top + stage.clientHeight / 3;
  let act = 0;
  doc.querySelectorAll('.page').forEach((pg, i) => { if (pg.getBoundingClientRect().top <= top) act = i; });
  list.querySelectorAll('li').forEach((li, i) => li.classList.toggle('active', i === act));
}
let scT; stage.addEventListener('scroll', () => { clearTimeout(scT); scT = setTimeout(markActive, 60); });

/* zoom */
const zoomEl = $('#zoom');
function setZoom(z) { z = Math.max(30, Math.min(150, Math.round(z))); doc.style.zoom = z / 100; zoomEl.value = z; $('#zoomVal').textContent = z + '%'; try { localStorage.setItem('reportlab-zoom', z); } catch { /* */ } }
const fitZoom = () => setZoom(((stage.clientWidth - 80) / (210 * 96 / 25.4)) * 100);
zoomEl.addEventListener('input', () => setZoom(+zoomEl.value));
$('#zoomFit').addEventListener('click', fitZoom);

/* restaurar */
$('#reset').addEventListener('click', () => {
  if (confirm('Restaurar o modelo original? Todo o conteúdo e as imagens deste documento serão apagados.')) { state = defaultDoc(); SUGG = suggestColors(); commit(); stage.scrollTo({ top: 0 }); }
});

/* ——— exportação ——— */
const fname = () => 'colab-conjuntura-' + (String(state.meta.numero || 'relatorio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').toLowerCase());
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
const exportBtns = ['#pdfPrint', '#pdfApp', '#mdExport', '#mdImport', '#mockup'].map(s => $(s));
const busy = on => exportBtns.forEach(b => { b.disabled = on; });

$('#pdfPrint').addEventListener('click', async () => {
  document.activeElement?.blur?.();
  await persist(); await document.fonts.ready;
  closeColorPop();
  window.print();
});

$('#pdfApp').addEventListener('click', async () => {
  document.activeElement?.blur?.();
  busy(true); setStatus('Preparando PDF…');
  try {
    await Promise.all([loadScript(LIBS.h2c), loadScript(LIBS.jspdf)]);
    await document.fonts.ready;
    document.body.classList.add('exporting');
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await bakeSlots(3);
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const pages = [...doc.querySelectorAll('.page')];
    for (let i = 0; i < pages.length; i++) {
      setStatus(`Gerando PDF… página ${i + 1} de ${pages.length}`);
      const cv = await window.html2canvas(pages[i], { scale: 3, useCORS: true, backgroundColor: null, logging: false });
      if (i) pdf.addPage();
      pdf.addImage(cv.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      await hiresLayer(pages[i], pdf, cv);
      const pr = pages[i].getBoundingClientRect(), f = 210 / pr.width;
      pages[i].querySelectorAll('a[href^="http"]').forEach(a => {
        const r = a.getBoundingClientRect();
        pdf.link((r.left - pr.left) * f, (r.top - pr.top) * f, r.width * f, r.height * f, { url: a.href });
      });
    }
    pdf.setProperties({ title: `${state.meta.serie} nº ${state.meta.numero}`, author: 'coLAB/UFF', subject: state.pages.find(p => p.type === 'capa')?.title || '' });
    pdf.save(fname() + '.pdf');
    setStatus('PDF gerado.');
  } catch (err) {
    console.error(err); setStatus('Não foi possível gerar o PDF. Verifique a conexão ou use “Exportar PDF Texto”.');
  } finally { document.body.classList.remove('exporting'); render(); busy(false); }
});

/* ——— mockup da capa para divulgação ———
   quadro quadrado de 2000 px (medidas da skill, feitas para 2200 px, em proporção), capa centralizada com 10% de margem (subindo 1%), sombra suave (desfoque 40, deslocamento 0/28, opacidade 110/255)
   e fundo neutro dessaturado que contrasta com a cor da edição; os tons alternam (quentes e frios) e não se repetem em seguida */
const MOCK_BG = [
  ['Cinza-azulado', '#86949f', 'f'], ['Areia', '#c7baa0', 'q'], ['Sálvia', '#a3b098', 'f'], ['Taupe', '#96877a', 'q'],
  ['Cinza quente', '#a8a096', 'q'], ['Cinza frio', '#969ca2', 'f'], ['Pedra', '#b4afa5', 'q'], ['Rosa antigo', '#c4a0a0', 'q'],
  ['Malva', '#a0879a', 'f'], ['Argila', '#b08a74', 'q'], ['Linho', '#ded6c8', 'q'], ['Ardósia', '#667280', 'f'],
  ['Musgo', '#788062', 'f'], ['Cáqui', '#b8ac84', 'q'], ['Azul névoa', '#b0c0cc', 'f'], ['Lavanda acinzentada', '#aaa6b8', 'f'],
  ['Terracota suave', '#a87864', 'q'], ['Verde-oliva acinzentado', '#8a8a70', 'f']
];
let mockSugg = [], mockSel = '', mockUsed = [];
const rgbDist = (a, b) => { const x = hexRgb(a), y = hexRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
function suggestMockBg(n = 4) {
  const cor = edColors().ed, recent = [...mockUsed.slice(-3), ...mockSugg];
  let pool = MOCK_BG.filter(([, c]) => rgbDist(c, cor) > 70 && !recent.includes(c));
  if (pool.length < n) pool = MOCK_BG.filter(([, c]) => rgbDist(c, cor) > 70);
  pool = pool.sort(() => Math.random() - 0.5);
  const out = [], first = Math.random() < 0.5 ? 'q' : 'f';
  for (let j = 0; j < n && pool.length; j++) {
    const want = j % 2 ? (first === 'q' ? 'f' : 'q') : first;
    const k = Math.max(0, pool.findIndex(t => t[2] === want));
    out.push(pool.splice(k, 1)[0][1]);
  }
  mockSugg = out; mockSel = out[0] || MOCK_BG[0][1];
  renderMockBg();
}
function renderMockBg() {
  const name = c => (MOCK_BG.find(t => t[1] === c) || ['Fundo'])[0];
  $('#mockBg').innerHTML = mockSugg.map(c => `<button class="sw" style="background:${c}" data-mbg="${c}" aria-pressed="${c === mockSel}" title="${name(c)}" aria-label="Fundo ${name(c)}"></button>`).join('')
    + `<button class="sw sw-new" data-act="mbg-new" title="Sugerir outros fundos" aria-label="Sugerir outros fundos"><i class="ph-duotone ph-arrows-clockwise"></i></button>`;
}
suggestMockBg(); /* sugestões já visíveis antes de abrir o documento; renovadas em start() */
$('#mockBg').addEventListener('click', e => {
  if (e.target.closest('[data-act="mbg-new"]')) { suggestMockBg(); return; }
  const b = e.target.closest('[data-mbg]'); if (b) { mockSel = b.dataset.mbg; renderMockBg(); }
});
async function coverMockup(bg) {
  const page = doc.querySelector('.page.pg-capa') || doc.querySelector('.page');
  const shot = await window.html2canvas(page, { scale: 2.5, useCORS: true, backgroundColor: null, logging: false });
  const size = 2000, k = size / 2200, margin = Math.round(size * 0.10), box = size - 2 * margin;
  const s = Math.min(box / shot.width, box / shot.height), w = Math.round(shot.width * s), h = Math.round(shot.height * s);
  const x = Math.round((size - w) / 2), y = Math.round((size - h) / 2 - size * 0.01);
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  /* sombra: o mesmo retângulo da capa, preto a 110/255, desfoque gaussiano de raio 40 (shadowBlur = 2 × raio), 28 px abaixo.
     O retângulo é desenhado fora do quadro e só a sombra cai dentro dele (funciona em qualquer navegador). */
  g.save();
  g.shadowColor = `rgba(0,0,0,${110 / 255})`; g.shadowBlur = Math.round(80 * k); g.shadowOffsetX = size * 2; g.shadowOffsetY = Math.round(28 * k);
  g.fillStyle = '#000'; g.fillRect(x - size * 2, y, w, h);
  g.restore();
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(shot, x, y, w, h);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
$('#mockup').addEventListener('click', async () => {
  document.activeElement?.blur?.();
  if (!state.pages.some(p => p.type === 'capa')) { setStatus('O documento não tem capa.'); return; }
  busy(true); setStatus('Gerando mockup…');
  const bg = mockSel || MOCK_BG[0][1];
  try {
    await loadScript(LIBS.h2c);
    await document.fonts.ready;
    document.body.classList.add('exporting');
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await bakeSlots(2.5);
    download(await coverMockup(bg), fname() + '-mockup.png');
    mockUsed.push(bg);
    setStatus(`Mockup gerado com fundo ${(MOCK_BG.find(t => t[1] === bg) || ['personalizado'])[0].toLowerCase()}.`);
  } catch (err) {
    console.error(err); setStatus('Não foi possível gerar o mockup. Verifique a conexão.');
  } finally {
    document.body.classList.remove('exporting'); render(); busy(false);
    if (mockUsed.length && mockUsed[mockUsed.length - 1] === bg) suggestMockBg();
  }
});

/* ——— texto de divulgação (post de WhatsApp) ———
   segue a skill “Post de WhatsApp para relatórios do coLAB”: abertura com o título, contexto com o episódio e o corpus,
   3 ou 4 achados (“▪️ *Rótulo*: síntese”) tirados das seções do próprio relatório, e o link do DOI.
   Usa só o texto e os números que estão no documento; nada é inventado nem recalculado. */
/* divide em frases sem cortar em abreviações (“n. 4”, “p. 12”, “fig. 3”, iniciais) nem antes de números e parênteses */
const ABBR = /(?:^|[\s(])(?:n|nº|n°|no|p|pp|fig|figs|tab|ex|cf|sr|sra|dr|dra|prof|profa|etc|vs|aprox|art|vol|ed|org|orgs|jan|fev|mar|abr|jun|jul|ago|set|out|nov|dez|[A-ZÁÉÍÓÚ])$/i;
function sentences(s) {
  const t = String(s || '').replace(/\s+/g, ' ').trim(); if (!t) return [];
  const out = []; let start = 0; const re = /[.!?…]+["”)]?\s+(?=["“]?[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]|\d{1,2}\)[\s,;:])/g; let m;
  while ((m = re.exec(t))) {
    const before = t.slice(start, m.index);
    if (/[.]$/.test(m[0].trim()) && ABBR.test(before)) continue;
    out.push(t.slice(start, m.index + m[0].length).trim()); start = m.index + m[0].length;
  }
  if (start < t.length) out.push(t.slice(start).trim());
  return out.filter(Boolean);
}
const hasNum = s => /\d/.test(s);
const noStars = s => String(s || '').replace(/\*/g, '').trim();
const cleanTxt = s => String(s ?? '').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
const cleanDoi = s => cleanTxt(s).replace(/^doi:?\s*/i, '').replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, '').replace(/[.,;]+$/, '');
const isLorem = s => /lorem ipsum|dolor sit amet/i.test(s || '');
/* frase “inteira”: começa com maiúscula, não começa por item de lista (“4)”, “b)”), parênteses equilibrados, termina com pontuação */
function cleanSentence(s) {
  s = noStars(s);
  if (s.length < 30 || isLorem(s)) return false;
  if (!/^["“]?[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(s) || /^\(?\w{1,3}\)/.test(s)) return false;
  if ((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length) return false;
  return /[.!?…]["”)]?$/.test(s);
}
/* até duas frases inteiras e seguidas: a primeira que traz números, com a frase anterior como contexto (ou a seguinte);
   sem números, as duas primeiras. Mantém a ordem do texto. */
function pickSentences(text, max = 2, limit = 420) {
  const all = sentences(text), ok = all.map(cleanSentence);
  const k = all.findIndex((x, j) => ok[j] && hasNum(x));
  let pick;
  if (k < 0) pick = all.filter((_, j) => ok[j]).slice(0, max);
  else if (max > 1 && k > 0 && ok[k - 1]) pick = [all[k - 1], all[k]];
  else pick = max > 1 && ok[k + 1] ? [all[k], all[k + 1]] : [all[k]];
  if (!pick.length) return '';
  const two = pick.join(' ');
  return two.length <= limit ? two : (k >= 0 ? all[k] : pick[0]);
}
const endDot = s => /[.!?…]["”)]?$/.test(s) ? s : s + '.';
function postText() {
  computeSecs();
  const m = state.meta, capa = state.pages.find(p => p.type === 'capa'), ep = state.pages.find(p => p.type === 'episodio');
  const ex = state.pages.find(p => p.type === 'expediente');
  const title = noStars(capa?.title) || `${m.serie} nº ${m.numero}`;
  const out = [`📊 *${title}*, novo boletim de ${noStars(m.serie) || 'Análise de Conjuntura Memética'} do coLAB/UFF`];
  /* contexto: abertura do episódio (ou subtítulo da capa); os números do corpus vêm num parágrafo próprio, em destaque */
  const ctx = pickSentences(ep?.lede, 2, 360) || pickSentences(capa?.subtitle, 2, 360) || (cleanSentence(endDot(noStars(capa?.subtitle))) ? endDot(noStars(capa.subtitle)) : '');
  if (ctx) out.push(noStars(ctx));
  const stats = (ep?.stats || []).filter(s => noStars(s.v)).map(s => `${noStars(s.v)} ${noStars(s.l)}`.trim());
  if (stats.length) out.push(`Corpus: ${stats.join('; ')}.`);
  /* achados: uma página por tópico, no máximo 4. Em negrito, o título da página (“O que os memes… falam da disputa?”);
     sem título, a retranca da seção. Depois dos dois-pontos, frases inteiras do texto da página, como estão escritas. */
  const cand = state.pages.map((p, i) => ({ p, i })).filter(({ p, i }) => SEC[i] && p.type !== 'episodio').map(({ p, i }) => {
    const text = [p.lede, p.intro, p.syn, p.body].filter(Boolean).join(' ');
    const head = noStars(p.title || '').replace(/\s+/g, ' ').replace(/[.:;]+$/, '').trim();
    const hasHead = head.length >= 8 && !isLorem(head);
    const syn = noStars(pickSentences(text));
    const label = hasHead ? head : noStars(tocCase(p.sec || TYPES[p.type]));
    return { i, label, syn, score: (syn ? 3 : 0) + (hasHead ? 2 : 0) + (hasNum(syn) ? 2 : 0) + (/%/.test(syn) ? 1 : 0) };
  }).filter(c => c.label && (c.syn || c.score >= 2));
  const seen = new Set();
  const top = cand.filter(c => !seen.has(c.label.toLowerCase()) && seen.add(c.label.toLowerCase()))
    .map((c, j) => ({ ...c, j })).sort((a, b) => b.score - a.score || a.j - b.j).slice(0, 4).sort((a, b) => a.i - b.i);
  if (top.length) out.push('Alguns achados:', top.map(c => c.syn ? `▪️ *${c.label}*: ${c.syn}` : `▪️ *${c.label}*`).join('\n'));
  const doi = cleanDoi(m.doi);
  if (doi) out.push(`🔗 Leia o relatório completo: http://doi.org/${doi}`);
  /* verificação: “Como citar” e DOI do expediente coerentes com a capa; textos de exemplo ainda presentes.
     Compara o DOI em si (sem espaços, caracteres invisíveis nem “doi.org/”), e diz exatamente o que difere. */
  const warn = [];
  const cite = cleanTxt(ex?.info?.find(x => /como citar/i.test(x.l))?.t || '');
  const doiInfo = cleanTxt(ex?.info?.find(x => /^doi$/i.test(cleanTxt(x.l)))?.t || '');
  const doisIn = t => (t.match(DOI_RE) || []).map(d => cleanDoi(d).toLowerCase());
  if (cite) {
    const probs = [];
    const cd = doisIn(cite);
    if (doi && cd.length && !cd.includes(doi.toLowerCase())) probs.push(`DOI ${cd[0]} (na capa: ${doi})`);
    const ct = cleanTxt(noStars(capa?.title)).toLowerCase();
    if (ct && !cite.toLowerCase().includes(ct)) probs.push(isLorem(cite) ? 'título ainda é o texto de exemplo (Lorem ipsum)' : `título diferente de “${cleanTxt(noStars(capa.title))}”`);
    const n = /\bn\.\s*0*(\d+)/i.exec(cite); if (n && /^\d+$/.test(String(m.numero).trim()) && +n[1] !== +m.numero) probs.push(`n. ${n[1]} (na capa: nº ${String(m.numero).trim()})`);
    const dm = /\b(jan|fev|mar|abr|maio|jun|jul|ago|set|out|nov|dez)\.?\s+(\d{4})\b/i.exec(cite), md = /([a-zà-ú]+)\D*(\d{4})/i.exec(String(m.data || ''));
    const ab = md && MES_ABNT[md[1].toLowerCase()];
    if (dm && ab && `${dm[1].toLowerCase()} ${dm[2]}` !== `${ab.replace('.', '')} ${md[2]}`) probs.push(`data ${dm[0]} (na capa: ${cleanTxt(m.data)})`);
    if (probs.length) warn.push(`O “Como citar” do expediente não confere com a capa: ${probs.join('; ')}. Corrija no expediente; número, DOI e data passam a ser atualizados sozinhos quando você os altera no painel.`);
  }
  const di = doisIn(doiInfo);
  if (doi && di.length && !di.includes(doi.toLowerCase())) warn.push(`O DOI do expediente (${di[0]}) é diferente do DOI da capa (${doi}).`);
  if (/lorem ipsum/i.test(out.join(' '))) warn.push('O texto ainda contém trechos de exemplo (Lorem ipsum); preencha as páginas do relatório antes de divulgar.');
  if (top.length < 3) warn.push('O relatório tem menos de três seções com texto; o post ficou com menos achados que o recomendado (3 ou 4).');
  return { text: out.join('\n\n'), warn, n: top.length };
}
$('#postGen').addEventListener('click', () => {
  document.activeElement?.blur?.();
  const { text, warn } = postText();
  $('#postText').value = text;
  const w = $('#postWarn'); w.textContent = warn.join(' '); w.hidden = !warn.length;
  const box = $('#postBox'); box.hidden = false; box.open = true;
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  setStatus('Texto de divulgação gerado. Revise e copie.');
});
$('#postCopy').addEventListener('click', async () => {
  const ta = $('#postText');
  try { await navigator.clipboard.writeText(ta.value); }
  catch { ta.select(); try { document.execCommand('copy'); } catch { setStatus('Não foi possível copiar; selecione o texto e copie manualmente.'); return; } }
  setStatus('Texto copiado para a área de transferência.');
  const b = $('#postCopy'), html = b.innerHTML; b.innerHTML = '<i class="ph-duotone ph-check"></i>Copiado'; setTimeout(() => { b.innerHTML = html; }, 1800);
});

/* ——— resumo / abstract (modelo IMRAD) ———
   Resumo extrativo: só usa frases inteiras do próprio relatório, sem reescrever nem inventar. As frases são separadas em
   Introdução (contexto do episódio), Métodos (coleta, corpus, técnicas), Resultados (achados com números, um por seção)
   e Discussão (síntese, interpretações), e entram nessa ordem até o limite de palavras, sem cortar frase nenhuma.
   Frases que dependem da anterior (“Isso…”, “Além disso…”) só entram junto com ela; remissões a figuras e tabelas saem. */
const wordCount = s => (String(s || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’.,%/-]*/gu) || []).length;
const ANAPH = /^(Isso|Isto|Esse|Essa|Esses|Essas|Este|Esta|Estes|Estas|Ele|Ela|Eles|Elas|Além disso|Ademais|Por outro lado|No entanto|Entretanto|Contudo|Todavia|Já|Também|Por isso|Assim|Dessa forma|Desse modo|Nesse|Nessa|Neste|Nesta|Daí|Aqui|Ainda|Mesmo assim|Em seguida|Depois|Por fim|Por sua vez)\b/;
const RE_METH = /\b(colet[ao]|coletad|amostr|corpus|raspag|API\b|embedding|UMAP|t-SNE|clusteriza|agrupamento hier|algoritm|modelo (de|CLIP|visual)|classifica[çd]|codifica|metodolog|procediment|análise de (conteúdo|sentimentos|redes|imagens)|detecção de|foram (analisad|examinad|coletad|identificad|selecionad|classificad))/i;
const RE_DISC = /\b(sugere|sugerem|indica|indicam|evidencia|evidenciam|aponta|apontam|revela|revelam|reforça|reforçam|conclu|em síntese|em suma|de modo geral|portanto|parece|parecem)\b/i;
const absClean = s => cleanTxt(noStars(s))
  .replace(/\s*\((?:fig|figs|figura|figuras|tab|tabela|tabelas|ver|cf|gráfico|quadro)\.?\s[^)]*\)/gi, '')
  .replace(/\s+([,.;:])/g, '$1');
const refStart = s => /^(A|Na|Nas|O|No|Nos)?\s*(Fig\.|Figura|Tabela|Gráfico|Quadro)\s*\d/i.test(s);
/* unidades de texto: frase inteira, ou frase anafórica junto com a anterior */
function absUnits(text) {
  const all = sentences(text).map(absClean), ok = all.map(x => cleanSentence(x) && !refStart(x));
  /* uma frase que depende da anterior é anexada ao mesmo bloco; sem a anterior (inválida), é descartada */
  const units = []; let last = -2;
  all.forEach((x, j) => {
    if (!ok[j]) return;
    if (ANAPH.test(x)) { if (last === j - 1 && units.length) { units[units.length - 1].t += ' ' + x; last = j; } return; }
    units.push({ t: x, pos: j }); last = j;
  });
  return units;
}
function abstractText(limit = 250, labels = false) {
  computeSecs();
  const m = state.meta, P = state.pages;
  const capa = P.find(p => p.type === 'capa'), ep = P.find(p => p.type === 'episodio'), ex = P.find(p => p.type === 'expediente');
  const used = new Set(), key = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const pool = { I: [], M: [], R: [], D: [] };
  const add = (b, t, pri, order) => { if (t && !isLorem(t)) pool[b].push({ t, pri, order }); };
  /* introdução: subtítulo da capa e abertura do episódio */
  const sub = absClean(endDot(cleanTxt(capa?.subtitle || '')));
  if (cleanSentence(sub)) add('I', sub, 0, 0);
  absUnits(ep?.lede).forEach((u, j) => add(RE_METH.test(u.t) && !j ? 'M' : 'I', u.t, 1 + j, 1 + j));
  absUnits(ep?.body).forEach((u, j) => add(RE_DISC.test(u.t) ? 'D' : 'I', u.t, 5 + j, 10 + j));
  /* métodos: corpus (bloco do episódio), notas metodológicas e frases que descrevem procedimentos */
  const stats = (ep?.stats || []).filter(s => cleanTxt(s.v) && !isLorem(s.l)).map(s => `${cleanTxt(noStars(s.v))} ${cleanTxt(noStars(s.l))}`.trim());
  if (stats.length) add('M', `O corpus analisado reúne ${stats.join('; ')}.`, 0, 0);
  [ex?.meth, ...P.filter(p => p.type === 'compose').map(p => p.meth)].forEach((t, k) => absUnits(t).forEach((u, j) => add('M', u.t, 1 + k + j, 1 + j)));
  /* resultados e discussão: cada página de seção, na ordem do relatório */
  P.forEach((p, i) => {
    if (!SEC[i] || p.type === 'episodio') return;
    const discSec = /discuss|conclus|considera|síntese|sintese/i.test(p.sec || '') || p.type === 'texto' && i >= P.length - 3;
    const units = absUnits([p.lede, p.intro, p.body].filter(Boolean).join(' '));
    let firstRes = true;
    units.forEach((u, j) => {
      /* procedimento descrito na própria seção (sem percentuais de resultado): vai para métodos */
      if (RE_METH.test(u.t) && /\b(colet|amostr|metodolog|procediment|foram (analisad|examinad|coletad|selecionad|classificad))/i.test(u.t) && !/%/.test(u.t)) { add('M', u.t, 20 + j, 100 * i + j); return; }
      if (discSec || (RE_DISC.test(u.t) && !hasNum(u.t))) { add('D', u.t, (discSec ? 5 : 30) + j, 100 * i + j); return; }
      if (hasNum(u.t) || firstRes) { add('R', u.t, (hasNum(u.t) ? 0 : 50) + (firstRes ? 0 : 10) + j, 100 * i + j); firstRes = false; }
    });
    if (p.type === 'compose') absUnits(p.syn).forEach((u, j) => add('D', u.t, j, 100 * i + j));
  });
  /* escolha: cotas por parte (20% / 20% / 40% / 20%), frases inteiras, sem repetir; o que sobrar vai para resultados e discussão */
  const quota = { I: 0.2, M: 0.2, R: 0.4, D: 0.2 }, pick = { I: [], M: [], R: [], D: [] };
  const lab = { I: 'Introdução: ', M: 'Métodos: ', R: 'Resultados: ', D: 'Discussão: ' };
  let total = 0;
  const cost = (b, t) => wordCount(t) + (labels && !pick[b].length ? wordCount(lab[b]) : 0);
  const tryAdd = (b, c, cap) => {
    if (used.has(key(c.t))) return false;
    const w = cost(b, c.t);
    if (total + w > limit || (cap != null && pick[b].reduce((a, x) => a + wordCount(x.t), 0) + w > cap && pick[b].length)) return false;
    pick[b].push(c); used.add(key(c.t)); total += w; return true;
  };
  /* resultados: uma frase por seção primeiro (variedade), depois as demais */
  const byPri = arr => [...arr].sort((a, b) => a.pri - b.pri || a.order - b.order);
  const rRound = (() => { const bySec = new Map(); byPri(pool.R).forEach(c => { const s = Math.floor(c.order / 100); if (!bySec.has(s)) bySec.set(s, []); bySec.get(s).push(c); });
    const out = []; let added = true; for (let r = 0; added; r++) { added = false; for (const list of bySec.values()) if (list[r]) { out.push(list[r]); added = true; } } return out; })();
  const order = { I: byPri(pool.I), M: byPri(pool.M), R: rRound, D: byPri(pool.D) };
  for (const b of ['I', 'M', 'R', 'D']) for (const c of order[b]) tryAdd(b, c, Math.round(limit * quota[b]));
  for (const b of ['R', 'D', 'I', 'M']) for (const c of order[b]) tryAdd(b, c, null);
  const parts = ['I', 'M', 'R', 'D'].filter(b => pick[b].length).map(b => {
    const txt = (b === 'R' || b === 'D' ? [...pick[b]].sort((x, y) => x.order - y.order) : pick[b]).map(c => c.t).join(' ');
    return labels ? lab[b] + txt : txt;
  });
  const text = parts.join(labels ? '\n\n' : ' ');
  const warn = [];
  const nomes = { I: 'introdução (abertura da página Episódio ou subtítulo da capa)', M: 'métodos (bloco Corpus do Episódio ou Nota metodológica do expediente)', R: 'resultados (frases com números nas seções)', D: 'discussão (frases de síntese ou interpretação)' };
  const falta = ['I', 'M', 'R', 'D'].filter(b => !pick[b].length).map(b => nomes[b]);
  if (falta.length) warn.push(`Não encontrei frases inteiras para: ${falta.join('; ')}. Complete o relatório ou edite o resumo.`);
  if (P.some(p => isLorem(JSON.stringify(p))) ) warn.push('O relatório ainda tem textos de exemplo (Lorem ipsum); eles foram ignorados.');
  return { text, warn, words: wordCount(text) };
}
const absLimit = () => Math.max(80, Math.min(600, Math.round(+$('#absMax').value || 250)));
function absCountUpdate() { const n = wordCount($('#absText').value), lim = absLimit(); $('#absCount').textContent = `${n} palavra${n === 1 ? '' : 's'} (limite: ${lim})` + (n > lim ? ' — acima do limite' : ''); }
function absRun() {
  const { text, warn } = abstractText(absLimit(), $('#absLabels').checked);
  $('#absText').value = text; absCountUpdate();
  const w = $('#absWarn'); w.textContent = warn.join(' '); w.hidden = !warn.length;
  try { localStorage.setItem('reportlab-absmax', String(absLimit())); } catch { /* */ }
}
try { const v = +localStorage.getItem('reportlab-absmax'); if (v) $('#absMax').value = v; } catch { /* */ }
$('#absGen').addEventListener('click', () => {
  document.activeElement?.blur?.();
  absRun();
  const box = $('#absBox'); box.hidden = false; box.open = true;
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  setStatus('Resumo gerado. Revise e copie.');
});
$('#absRegen').addEventListener('click', () => { absRun(); setStatus('Resumo gerado novamente.'); });
$('#absLabels').addEventListener('change', absRun);
$('#absMax').addEventListener('change', absRun);
$('#absText').addEventListener('input', absCountUpdate);
$('#absCopy').addEventListener('click', async () => {
  const ta = $('#absText');
  try { await navigator.clipboard.writeText(ta.value); }
  catch { ta.select(); try { document.execCommand('copy'); } catch { setStatus('Não foi possível copiar; selecione o texto e copie manualmente.'); return; } }
  setStatus('Resumo copiado para a área de transferência.');
  const b = $('#absCopy'), html = b.innerHTML; b.innerHTML = '<i class="ph-duotone ph-check"></i>Copiado'; setTimeout(() => { b.innerHTML = html; }, 1800);
});

/* sobrepõe cada imagem na resolução original (até 4500 px no lado maior), recortada como na página;
   elementos posicionados sobre as imagens (ex.: legendas sobrepostas) são reaplicados por cima */
async function hiresLayer(page, pdf, cv) {
  const pr = page.getBoundingClientRect(), f = 210 / pr.width, px = cv.width / pr.width;
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const absEls = [...page.querySelectorAll('*')].filter(e => !e.closest('.ui') && getComputedStyle(e).position === 'absolute' && e.offsetWidth);
  const over = new Set();
  for (const el of page.querySelectorAll('.slot.has')) {
    const src = el.dataset.src; if (!src) continue;
    let im; try { im = await loadImg(src); } catch { continue; }
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (el.dataset.bg) {
      const a = Math.max(r.left, pr.left), b = Math.max(r.top, pr.top), c2 = Math.min(r.right, pr.right), d2 = Math.min(r.bottom, pr.bottom);
      if (c2 > a && d2 > b) { pdf.setFillColor(255, 255, 255); pdf.rect((a - pr.left) * f, (b - pr.top) * f, (c2 - a) * f, (d2 - b) * f, 'F'); }
    }
    const iw = im.naturalWidth, ih = im.naturalHeight, contain = el.dataset.fit === 'contain';
    let x = r.left, y = r.top, w = r.width, h = r.height, sx = 0, sy = 0, sw = iw, sh = ih;
    if (contain) { const s = Math.min(w / iw, h / ih); x += (w - iw * s) / 2; y += (h - ih * s) / 2; w = iw * s; h = ih * s; }
    else { const s = Math.max(w / iw, h / ih); sw = w / s; sh = h / s; sx = (iw - sw) / 2; sy = (ih - sh) / 2; }
    const L = Math.max(x, pr.left), T = Math.max(y, pr.top), R = Math.min(x + w, pr.right), B = Math.min(y + h, pr.bottom);
    if (R <= L || B <= T) continue;
    const kx = sw / w, ky = sh / h;
    sx += (L - x) * kx; sy += (T - y) * ky; sw = (R - L) * kx; sh = (B - T) * ky;
    const k = Math.min(1, 4500 / Math.max(sw, sh));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    const g = c.getContext('2d');
    let type = ''; try { type = /^data:([^;,]+)/.exec(src)?.[1] || (await (await fetch(src)).blob()).type; } catch { /* assume JPEG */ }
    const png = /png|gif|webp|svg/.test(type);
    if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
    pdf.addImage(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.95), png ? 'PNG' : 'JPEG', (L - pr.left) * f, (T - pr.top) * f, (R - L) * f, (B - T) * f, undefined, 'MEDIUM');
    absEls.forEach(e => { if (e !== el && !e.contains(el) && hit(e.getBoundingClientRect(), { left: L, top: T, right: R, bottom: B })) over.add(e); });
  }
  for (const e of over) {
    const r = e.getBoundingClientRect(), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(r.width * px)); c.height = Math.max(1, Math.round(r.height * px));
    c.getContext('2d').drawImage(cv, (r.left - pr.left) * px, (r.top - pr.top) * px, c.width, c.height, 0, 0, c.width, c.height);
    pdf.addImage(c.toDataURL('image/png'), 'PNG', (r.left - pr.left) * f, (r.top - pr.top) * f, r.width * f, r.height * f, undefined, 'FAST');
  }
}

/* recorta cada imagem no tamanho exato da área, para que a captura não dependa de background-size */
async function bakeSlots(scale) {
  await Promise.all([...doc.querySelectorAll('.slot.has')].map(async el => {
    const m = /url\(["']?(.*?)["']?\)/.exec(el.style.backgroundImage); if (!m) return;
    el.dataset.src = m[1]; el.dataset.fit = el.style.backgroundSize === 'contain' ? 'contain' : 'cover';
    try {
      const im = await loadImg(m[1]);
      const w = Math.max(1, Math.round(el.clientWidth * scale)), h = Math.max(1, Math.round(el.clientHeight * scale));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const contain = el.style.backgroundSize === 'contain';
      const s = contain ? Math.min(w / im.naturalWidth, h / im.naturalHeight) : Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
      const g2 = c.getContext('2d');
      if (el.dataset.bg) { g2.fillStyle = '#fff'; g2.fillRect(0, 0, w, h); }
      g2.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      el.style.backgroundImage = `url('${c.toDataURL(contain ? 'image/png' : 'image/jpeg', 0.92)}')`;
      el.style.backgroundSize = '100% 100%';
    } catch { /* mantém a imagem original */ }
  }));
}

function toMarkdown() {
  computeSecs();
  const m = state.meta, out = [], files = [];
  let fig = 0;
  const ext = s => /^data:image\/png/.test(s) ? 'png' : /^data:image\/gif/.test(s) ? 'gif' : /^data:image\/webp/.test(s) ? 'webp' : 'jpg';
  const imgRef = (im, name, alt) => {
    if (!im || !im.src) return `*[imagem pendente: ${alt}]*`;
    const f = `imagens/${name}.${ext(im.src)}`; files.push([f, im.src]); return `![${alt}](${f})`;
  };
  const figMd = (im, cap) => { fig++; return `${imgRef(im, 'fig-' + pad(fig), 'Fig. ' + fig)}\n\n*Fig. ${fig}. ${cap}*`; };
  const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, '<br>');
  let tab = 0;
  const tabMd = t => {
    tab++;
    const line = r => `| ${[r.h, ...r.c].map(cell).join(' | ')} |`;
    return [`**Tabela ${tab}.** ${t.title}`,
      [`| ${[t.corner, ...t.cols].map(cell).join(' | ')} |`, `| --- | ${t.cols.map(() => '---:').join(' | ')} |`, ...t.rows.map(line), ...t.foot.map(line)].join('\n'),
      `*${t.note}*`].join('\n\n');
  };
  const br = s => String(s).split('\n').join('  \n');
  state.pages.forEach((p, i) => {
    const h = SEC[i] ? `## ${pad(SEC[i])} · ${p.sec}` : '';
    switch (p.type) {
      case 'capa':
        out.push(`# ${p.title}`, p.subtitle,
          `**${m.serie} · coLAB** — Nº ${m.numero} · ${m.data}  \nDOI: [${m.doi}](https://doi.org/${m.doi})${m.showIsbn && m.isbn ? ' · ISBN ' + m.isbn : ''} · [${m.site}](${siteHref()})`,
          p.tags.length ? `Temas: ${p.tags.join(' · ')}` : '');
        if (m.capaImagem && p.img.src) out.push(imgRef(p.img, 'capa', 'Imagem da capa'));
        break;
      case 'episodio':
        out.push(h, `### ${p.title}`, p.lede, p.body,
          `**${p.statsLabel}**\n\n` + p.stats.map(s => `- **${s.v}** ${s.l}`).join('\n'),
          `**${p.tlLabel}**\n\n` + p.tl.map(t => `- **${t.d}** — ${t.t}`).join('\n'),
          figMd(p.fig.img, p.fig.cap));
        break;
      case 'figura':
        out.push(h, `### ${p.title}`, p.intro, figMd(p.fig.img, p.fig.cap), p.reads.map(r => `- **${r.l}** ${r.t}`).join('\n'));
        break;
      case 'mapa':
      case 'mapaQ':
        out.push(h, `### ${p.title}`, figMd(p.fig.img, p.fig.cap), `**${p.legLabel}**\n\n` + p.leg.map(l => `- ${l.l}: ${l.v}`).join('\n'), p.body);
        break;
      case 'clusters':
      case 'clusters3':
      case 'clusters4':
      case 'clusters5':
        out.push(h, `### ${p.title}`, p.intro, figMd(p.fig.img, p.fig.cap),
          p.cls.map((c, j) => `**C${j + 1} · ${c.name}** (${c.n})\n\n${imgRef(c.img, `pg${pad(i + 1)}-cluster-c${j + 1}`, 'Exemplares C' + (j + 1))}`).join('\n\n'));
        break;
      case 'compose':
        fig++;
        out.push(h, `### ${p.title}`,
          p.cmps.map((c, j) => `**${c.l}** · ${c.name} · ${c.n}\n\n${imgRef(c.img, `fig-${pad(fig)}-${j + 1}`, `Fig. ${fig} ${c.l}`)}`).join('\n\n'),
          `*Fig. ${fig}. ${p.cap}*`, `**${p.synLabel}**\n\n${p.syn}`, `**${p.methLabel}**\n\n${p.meth}`,
          `| ${p.th.map(cell).join(' | ')} |\n| ${p.th.map(() => '---').join(' | ')} |\n` + p.rows.map(r => `| ${r.map(cell).join(' | ')} |`).join('\n'));
        break;
      case 'grafico': case 'g21': case 'g156': case 'g145': case 'g130': case 'g114': case 'g107': case 'g091': case 'g076':
        out.push(h, `### ${p.title}`, p.lede, figMd(p.fig.img, p.fig.cap), p.body);
        break;
      case 'g21x2':
        out.push(h, `### ${p.title}`, p.intro, ...p.figs.map(f => figMd(f.img, f.cap)));
        break;
      case 'imagem169':
        out.push(h, `### ${p.title}`, p.lede, figMd(p.fig.img, p.fig.cap), p.body);
        break;
      case 'imagem45':
        out.push(h, `### ${p.title}`, figMd(p.fig.img, p.fig.cap), p.lede, p.body);
        break;
      case 'tresL':
        out.push(h, `### ${p.title}`, ...p.figs.map(f => figMd(f.img, f.cap)));
        break;
      case 'tres':
        out.push(h, `### ${p.title}`, p.lede, ...p.figs.map(f => figMd(f.img, f.cap)), p.body);
        break;
      case 'duas45':
      case 'quatro':
      case 'oito':
        out.push(h, `### ${p.title}`, p.intro, ...p.figs.map(f => figMd(f.img, f.cap)), p.body);
        break;
      case 'tabelaH':
        out.push(h, `### ${p.title}`, p.lede, tabMd(p.tbl), p.body);
        break;
      case 'tabelaV':
        out.push(h, `### ${p.title}`, tabMd(p.tbl), p.body);
        break;
      case 'texto':
        out.push(h, `### ${p.title}`, p.lede, p.body);
        break;
      case 'expediente':
        out.push(`## ${p.title}`, p.credits.map(c => `**${c.r}**  \n${br(c.n)}`).join('\n\n'), p.info.map(x => `**${x.l}**  \n${br(x.t)}`).join('\n\n'), ...(p.meth ? [`**${p.methLabel}**  \n${p.meth}`] : []), `*${p.about}*`);
        break;
    }
    if (i < state.pages.length - 1) out.push('---');
  });
  /* cópia completa do documento, para o app reimportar com fidelidade (imagens apontam para imagens/) */
  const known = new Map(files.map(([f, s]) => [s, f])); let extra = 0;
  const data = JSON.stringify(state, (key, v) => {
    if (key !== 'src' || typeof v !== 'string' || !v.startsWith('data:')) return v;
    let f = known.get(v);
    if (!f) { f = `imagens/extra-${pad(++extra)}.${ext(v)}`; files.push([f, v]); known.set(v, f); }
    return f;
  });
  const b64 = btoa(unescape(encodeURIComponent(data)));
  return { md: out.filter(s => s && String(s).trim()).join('\n\n') + `\n\n<!-- reportlab:${b64} -->\n`, files };
}

/* ——— importação de Markdown ——— */
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

/* lê o Markdown visível: cada página (separada por ---) vira uma lista de blocos tipados */
function mdTokens(chunk) {
  const unbr = s => s.replace(/ {2,}\n/g, '\n');
  const unb = s => s.replace(/\*\*(.+?)\*\*/g, '$1');
  const T = [];
  for (const b of chunk.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)) {
    let m; const lines = b.split('\n');
    if ((m = /^#\s+(.+)$/.exec(b))) T.push({ k: 'h1', t: m[1].trim() });
    else if ((m = /^##\s+(.+)$/.exec(b))) T.push({ k: 'h2', t: m[1].trim() });
    else if ((m = /^#{3,6}\s+(.+)$/.exec(b))) T.push({ k: 'h3', t: m[1].trim() });
    else if ((m = /^!\[[^\]]*\]\(<?([^)\s>]+)>?[^)]*\)$/.exec(b))) T.push({ k: 'img', src: m[1] });
    else if (/^\*\[imagem pendente[^\]]*\]\*$/.test(b)) T.push({ k: 'img', src: '' });
    else if (lines.every(l => /^\s*\|/.test(l))) T.push({ k: 'table', rows: lines.filter(l => !/^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(l)).map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n'))) });
    else if (lines.every(l => /^- /.test(l))) T.push({ k: 'list', items: lines.map(l => l.slice(2).trim()) });
    else if ((m = /^\*\*([^*\n]+)\*\*$/.exec(b))) T.push({ k: 'label', t: m[1].trim() });
    else if ((m = /^\*\*Tabela \d+\.\*\*\s*([\s\S]*)$/.exec(b))) T.push({ k: 'tabcap', t: m[1].trim() });
    else if ((m = /^\*\*([^*\n]+)\*\*[ \t]*\n([\s\S]+)$/.exec(b))) T.push({ k: 'lblock', l: m[1].trim(), t: unbr(m[2]).trim() });
    else if ((m = /^\*([^*][\s\S]*?)\*$/.exec(b))) T.push({ k: 'it', t: m[1].trim() });
    else T.push({ k: 'p', t: unbr(b) });
  }
  const out = [];
  for (let i = 0; i < T.length; i++) {
    const t = T[i];
    if (t.k === 'img') {
      const prev = out[out.length - 1];
      if (prev && prev.k === 'p' && /^\*\*[^*]+\*\*/.test(prev.t)) { t.lab = unb(prev.t); out.pop(); }
      const nx = T[i + 1];
      if (nx && nx.k === 'it') { t.cap = nx.t.replace(/^Fig\.\s*\d+\.\s*/, ''); i++; }
    }
    out.push(t);
  }
  return out;
}
/* deduz o template de uma página a partir dos blocos (para Markdown sem os dados do app) */
function inferType(toks) {
  const has = k => toks.some(t => t.k === k), n = k => toks.filter(t => t.k === k).length;
  const I = toks.filter(t => t.k === 'img');
  if (has('h1')) return 'capa';
  if (has('h2') && !has('h3') && has('lblock')) return 'expediente';
  if (has('tabcap')) { const i = toks.findIndex(t => t.k === 'tabcap'); return toks.slice(0, i).some(t => t.k === 'p') ? 'tabelaH' : 'tabelaV'; }
  if (has('table') && I.length) return 'compose';
  if (n('list') >= 2) return 'episodio';
  if (n('list') === 1) return has('label') ? 'mapa' : 'figura';
  if (I.some(t => /^C\d+\s*·/.test(t.lab || ''))) return I.length - 1 <= 4 ? 'clusters4' : 'clusters';
  if (!I.length) return 'texto';
  const first = toks.find(t => t.k !== 'h2' && t.k !== 'h3');
  if (I.length === 1) return first && first.k === 'img' ? 'imagem45' : 'imagem169';
  if (I.length === 2) return 'duas45';
  if (I.length === 3) return has('p') ? 'tres' : 'tresL';
  return I.length === 4 ? 'quatro' : 'oito';
}
/* aplica o conteúdo do Markdown sobre uma página (texto, imagens, listas, tabelas), na ordem em que o app exporta */
function applyMd(p, toks, meta) {
  const of = k => toks.filter(t => t.k === k);
  const P = of('p').map(t => t.t), I = of('img'), L = of('list'), LB = of('label'), IT = of('it'), TB = of('table');
  const h2 = of('h2')[0], h3 = of('h3')[0];
  if (h2 && 'sec' in p) p.sec = h2.t.replace(/^\d+\s*·\s*/, '');
  if (h3) p.title = h3.t;
  const fig = (o, t) => ({ ...o, img: { ...(o.img || img()), src: t.src }, cap: t.cap !== undefined ? t.cap : o.cap });
  const lede = () => { if ('lede' in p) p.lede = P.length ? P.shift() : ''; };
  const intro = all => { if ('intro' in p) p.intro = all ? P.splice(0).join('\n\n') : (P.length ? P.shift() : ''); };
  const body = () => { if ('body' in p) p.body = P.join('\n\n'); };
  const figs = () => { if (p.figs) p.figs = p.figs.map((f, j) => I[j] ? fig(f, I[j]) : f); else if (p.fig && I[0]) p.fig = fig(p.fig, I[0]); };
  const pair = (s, re, a, b) => { const m = re.exec(s); return m ? { [a]: m[1], [b]: m[2] } : { [a]: '', [b]: s }; };
  switch (p.type) {
    case 'capa': {
      const h1 = of('h1')[0]; if (h1) p.title = h1.t;
      let sub = null;
      P.forEach(t => {
        let m;
        if ((m = /^\*\*(.+?) · coLAB\*\* — Nº (\S+) · ([^\n]+)/.exec(t))) {
          meta.serie = m[1]; meta.numero = m[2]; meta.data = m[3].trim();
          const d = /DOI: \[([^\]]+)\]/.exec(t); if (d) meta.doi = d[1];
          const s = /ISBN ([^\s·]+)/.exec(t); if (s) meta.isbn = s[1];
        } else if (/^Temas:/.test(t)) p.tags = t.replace(/^Temas:\s*/, '').split(/\s*·\s*/).filter(Boolean);
        else if (sub === null) sub = t;
      });
      if (sub !== null) p.subtitle = sub;
      if (I[0]) { p.img = { ...(p.img || img()), src: I[0].src }; meta.capaImagem = true; }
      break;
    }
    case 'episodio':
      lede(); body();
      if (LB[0]) p.statsLabel = LB[0].t;
      if (LB[1]) p.tlLabel = LB[1].t;
      if (L[0]) p.stats = L[0].items.map(s => pair(s, /^\*\*(.*?)\*\*\s*(.*)$/, 'v', 'l'));
      if (L[1]) p.tl = L[1].items.map(s => pair(s, /^\*\*(.*?)\*\*\s*—\s*(.*)$/, 'd', 't'));
      figs(); break;
    case 'figura':
      intro(true); figs();
      if (L[0]) p.reads = L[0].items.map(s => pair(s, /^\*\*(.*?)\*\*\s*(.*)$/, 'l', 't'));
      break;
    case 'mapa': case 'mapaQ':
      figs();
      if (LB[0]) p.legLabel = LB[0].t;
      if (L[0]) p.leg = L[0].items.map((s, j) => { const m = /^(.*?):\s*(.*)$/.exec(s); return { c: PALETTE[j % PALETTE.length], ...(p.leg[j] || {}), l: m ? m[1] : s, v: m ? m[2] : '' }; });
      body(); break;
    case 'clusters': case 'clusters3': case 'clusters4': case 'clusters5':
      intro(true);
      if (I[0]) p.fig = fig(p.fig, I[0]);
      if (I.length > 1) p.cls = I.slice(1).map((t, j) => {
        const o = p.cls[j] || { c: PALETTE[j % PALETTE.length], name: '', n: '', img: img() };
        const m = /^C\d+\s*·\s*(.*?)\s*\((.*)\)\s*$/.exec(t.lab || '');
        return { ...o, name: m ? m[1] : o.name, n: m ? m[2] : o.n, img: { ...(o.img || img()), src: t.src } };
      });
      break;
    case 'compose':
      if (I.length) {
        p.cmps = I.map((t, j) => {
          const o = p.cmps[j] || { l: letter(j), name: '', n: '', img: img() };
          const parts = (t.lab || '').split(/\s*·\s*/);
          return { ...o, l: t.lab ? parts[0] : o.l, name: t.lab ? (parts[1] || '') : o.name, n: t.lab ? parts.slice(2).join(' · ') : o.n, img: { ...(o.img || img()), src: t.src } };
        });
        const last = I[I.length - 1]; if (last.cap !== undefined) p.cap = last.cap;
      }
      if (LB[0]) p.synLabel = LB[0].t;
      if (LB[1]) p.methLabel = LB[1].t;
      if (P[0] !== undefined) p.syn = P[0];
      if (P[1] !== undefined) p.meth = P[1];
      if (TB[0] && TB[0].rows.length) { p.th = TB[0].rows[0]; p.rows = TB[0].rows.slice(1); }
      break;
    case 'imagem169': case 'imagem45': case 'tres':
    case 'grafico': case 'g21': case 'g156': case 'g145': case 'g130': case 'g114': case 'g107': case 'g091': case 'g076':
      lede(); body(); figs(); break;
    case 'duas45': case 'quatro': case 'oito': case 'g21x2':
      intro(); body(); figs(); break;
    case 'tresL':
      figs(); break;
    case 'texto':
      lede(); body(); break;
    case 'tabelaH': case 'tabelaV': {
      if (p.type === 'tabelaH') lede();
      body();
      const tc = of('tabcap')[0]; if (tc) p.tbl.title = tc.t;
      if (IT[0]) p.tbl.note = IT[0].t;
      if (TB[0] && TB[0].rows.length) {
        const [hd, ...rs] = TB[0].rows, nf = Math.min(p.tbl.foot.length, rs.length);
        p.tbl.corner = hd[0] || ''; p.tbl.cols = hd.slice(1);
        const row = r => ({ h: r[0] || '', c: p.tbl.cols.map((_, j) => r[j + 1] || '') });
        p.tbl.rows = rs.slice(0, rs.length - nf).map(row); p.tbl.foot = rs.slice(rs.length - nf).map(row);
      }
      break;
    }
    case 'expediente': {
      if (h2) p.title = h2.t;
      const lb = of('lblock'); let j = 0;
      if (lb.length) {
        p.credits = p.credits.map(c => lb[j] ? (({ l, t }) => ({ ...c, r: l, n: t }))(lb[j++]) : c);
        p.info = p.info.map(x => lb[j] ? (({ l, t }) => ({ ...x, l, t }))(lb[j++]) : x);
        if (lb[j]) { p.methLabel = lb[j].l; p.meth = lb[j].t; } else p.meth = '';
      }
      if (IT.length) p.about = IT[IT.length - 1].t;
      break;
    }
  }
  return p;
}

async function importMarkdown(file) {
  let md = '', getImg = async () => '';
  if (/\.zip$/i.test(file.name) || /zip/.test(file.type)) {
    await loadScript(LIBS.jszip);
    const zip = await window.JSZip.loadAsync(file);
    const ent = Object.values(zip.files).filter(f => !f.dir && /\.(md|markdown)$/i.test(f.name) && !/(^|\/)(__MACOSX|\.)/.test(f.name))
      .sort((a, b) => a.name.split('/').length - b.name.split('/').length)[0];
    if (!ent) throw new Error('nomd');
    md = await ent.async('string');
    const base = ent.name.includes('/') ? ent.name.slice(0, ent.name.lastIndexOf('/') + 1) : '';
    getImg = async p => {
      let q = p; try { q = decodeURI(p); } catch { /* */ }
      q = q.replace(/^\.\//, '');
      const f = zip.file(base + q) || zip.file(q); if (!f) return '';
      return blobToDataURL(new Blob([await f.async('uint8array')], { type: MIME[q.split('.').pop().toLowerCase()] || 'image/jpeg' }));
    };
  } else md = await file.text();
  md = md.replace(/\r\n?/g, '\n');
  const tag = /<!--\s*reportlab:([A-Za-z0-9+/=\s]+?)\s*-->/.exec(md);
  let skel = null;
  if (tag) { try { skel = JSON.parse(decodeURIComponent(escape(atob(tag[1].replace(/\s/g, ''))))); } catch { skel = null; } }
  const chunks = md.replace(/<!--[\s\S]*?-->/g, '').split(/\n-{3,}[ \t]*\n/).map(mdTokens).filter(t => t.length);
  if (!chunks.length) throw new Error('vazio');
  let o, exact = false;
  if (skel && Array.isArray(skel.pages) && skel.pages.length === chunks.length) {
    /* layout, cores e estrutura vêm dos dados do app; textos e imagens vêm do Markdown visível (inclusive se editado) */
    o = skel; exact = true;
    o.pages.forEach((p, i) => applyMd(p, chunks[i], o.meta));
  } else {
    o = defaultDoc();
    if (skel && skel.meta) o.meta = skel.meta;
    o.pages = chunks.map(c => { const t = inferType(c), p = NEW[t](); if (t === 'capa') p.tags = []; return applyMd(p, c, o.meta); });
    if (o.pages[0].type !== 'capa') o.pages.unshift(NEW.capa());
    if (!o.pages.some(p => p.type === 'expediente')) o.pages.push(NEW.expediente());
  }
  let miss = 0;
  const walk = async x => {
    if (Array.isArray(x)) { for (const y of x) await walk(y); return; }
    if (!x || typeof x !== 'object') return;
    for (const k of Object.keys(x)) {
      if (k === 'src' && typeof x[k] === 'string' && x[k] && !x[k].startsWith('data:')) { x[k] = await getImg(x[k]); if (!x[k]) miss++; }
      else await walk(x[k]);
    }
  };
  await walk(o);
  o = upgrade(o); if (!o) throw new Error('formato');
  return { o, miss, exact };
}
$('#mdImport').addEventListener('click', () => $('#mdFile').click());
$('#mdFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!confirm(`Importar “${f.name}”? O documento atual será substituído.`)) return;
  busy(true); setStatus('Importando Markdown…');
  try {
    const { o, miss, exact } = await importMarkdown(f);
    await persist(); state = o; commit(); stage.scrollTo({ top: 0 }); scanAlpha();
    setStatus((exact ? 'Documento importado.' : 'Markdown importado; confira os layouts escolhidos para cada página.') + (miss ? ` ${miss} imagem(ns) não encontrada(s)${/\.zip$/i.test(f.name) ? '' : ': importe o .zip com a pasta imagens/'}.` : ''));
  } catch (err) {
    console.error(err);
    setStatus(err.message === 'nomd' ? 'O .zip não contém um arquivo .md.' : err.message === 'vazio' ? 'O arquivo não tem conteúdo reconhecível.' : 'Não foi possível importar o arquivo.');
  } finally { busy(false); }
});
$('#mdExport').addEventListener('click', async () => {
  busy(true);
  try {
    const { md, files } = toMarkdown();
    const bgSrc = new Set();
    (function w(x) { if (Array.isArray(x)) return x.forEach(w); if (!x || typeof x !== 'object') return; if (x.bg && x.src) bgSrc.add(x.src); Object.values(x).forEach(w); })(state.pages);
    for (const fl of files) if (bgSrc.has(fl[1])) { try { fl[1] = await flattenWhite(fl[1]); } catch { /* mantém original */ } }
    if (!files.length) { download(new Blob([md], { type: 'text/markdown;charset=utf-8' }), fname() + '.md'); setStatus('Markdown exportado.'); return; }
    setStatus('Compactando Markdown e imagens…');
    await loadScript(LIBS.jszip);
    const zip = new window.JSZip();
    zip.file(fname() + '.md', md);
    files.forEach(([f, d]) => zip.file(f, dataToBlob(d)));
    download(await zip.generateAsync({ type: 'blob' }), fname() + '-markdown.zip');
    setStatus('Markdown exportado com imagens (.zip).');
  } catch (err) { console.error(err); setStatus('Não foi possível exportar o Markdown.'); }
  finally { busy(false); }
});

window.addEventListener('beforeunload', () => { if (saveT) persist(); });
window.addEventListener('pagehide', () => { if (saveT) persist(); });
window.addEventListener('resize', () => { markActive(); });

/* ——— acesso por senha ——— */
const gate = $('#gate'), gateForm = $('#gateForm'), gErr = $('#gateErr');
let AUTH = null;
function showGate(mode) {
  document.body.classList.add('locked');
  gate.hidden = false; gErr.textContent = '';
  gateForm.dataset.mode = mode;
  const setup = mode === 'setup';
  $('#gateTitle').textContent = setup ? 'Crie a senha de acesso' : 'Entrar';
  $('#gateText').textContent = setup
    ? 'Primeiro acesso neste navegador. Defina a senha que será pedida para abrir o ReportLAB. O documento fica salvo criptografado com ela.'
    : 'Digite a senha de acesso ao ReportLAB.';
  $('#pw1Label').textContent = setup ? 'Nova senha (mínimo de 6 caracteres)' : 'Senha';
  $('#pw1').autocomplete = setup ? 'new-password' : 'current-password';
  $('#pw2Field').hidden = !setup; $('#pw2').required = setup;
  $('#gateBtn').textContent = setup ? 'Criar senha e entrar' : 'Entrar';
  $('#forgot').hidden = setup;
  $('#pw1').value = ''; $('#pw2').value = '';
  setTimeout(() => $('#pw1').focus(), 50);
}
async function start(key) {
  KEY = key; await keepSession(key);
  state = await load();
  SUGG = suggestColors(); suggestMockBg();
  let z = null; try { z = +localStorage.getItem('reportlab-zoom'); } catch { /* */ }
  gate.hidden = true; document.body.classList.remove('locked');
  render();
  setTimeout(scanAlpha, 400);
  if (z) setZoom(z); else fitZoom();
  document.fonts?.ready.then(checkOverflow);
  await persist();
  setStatus('Salvo automaticamente neste navegador.');
}
gateForm.addEventListener('submit', async e => {
  e.preventDefault();
  const pw = $('#pw1').value, btn = $('#gateBtn');
  gErr.textContent = ''; btn.disabled = true;
  try {
    if (gateForm.dataset.mode === 'setup') {
      if (pw.length < 6) { gErr.textContent = 'A senha precisa ter ao menos 6 caracteres.'; return; }
      if (pw !== $('#pw2').value) { gErr.textContent = 'As senhas não coincidem.'; return; }
      const { key, auth } = await newAuth(pw);
      await kvSet({ auth }); AUTH = auth;
      await start(key);
    } else {
      const key = await unlock(pw, AUTH);
      if (!key) { gErr.textContent = 'Senha incorreta.'; $('#pw1').select(); return; }
      await start(key);
    }
  } catch (err) { console.error(err); gErr.textContent = 'Não foi possível concluir. Abra o app por um endereço https.'; }
  finally { btn.disabled = false; }
});
$('#forgot').addEventListener('click', async () => {
  if (!confirm('Sem a senha não é possível abrir o documento salvo. Apagar o documento deste navegador e criar uma nova senha?')) return;
  await kvWipe(); AUTH = null;
  try { sessionStorage.removeItem(SESSION); } catch { /* */ }
  showGate('setup');
});

/* configurações */
const dlg = $('#settings'), pwErr = $('#pwErr');
$('#openSettings').addEventListener('click', () => { $('#pwForm').reset(); pwErr.textContent = ''; pwErr.classList.remove('ok'); dlg.showModal(); });
$('#closeSettings').addEventListener('click', () => dlg.close());
$('#pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  pwErr.classList.remove('ok'); pwErr.textContent = '';
  const cur = $('#pwCur').value, nw = $('#pwNew').value, nw2 = $('#pwNew2').value;
  if (nw.length < 6) { pwErr.textContent = 'A nova senha precisa ter ao menos 6 caracteres.'; return; }
  if (nw !== nw2) { pwErr.textContent = 'As novas senhas não coincidem.'; return; }
  try {
    if (!(await unlock(cur, AUTH))) { pwErr.textContent = 'A senha atual está incorreta.'; return; }
    const { key, auth } = await newAuth(nw);
    await kvSet({ auth, doc: await encrypt(key, JSON.stringify(state)) });
    AUTH = auth; KEY = key; await keepSession(key);
    $('#pwForm').reset();
    pwErr.classList.add('ok'); pwErr.textContent = 'Senha alterada.';
    setStatus('Senha alterada às ' + hhmm() + '.');
  } catch (err) { console.error(err); pwErr.textContent = 'Não foi possível alterar a senha.'; }
});
$('#logout').addEventListener('click', async () => {
  await persist();
  try { sessionStorage.removeItem(SESSION); } catch { /* */ }
  KEY = null; dlg.close(); doc.innerHTML = ''; state = defaultDoc();
  showGate('login');
});

(async function init() {
  if (!window.crypto?.subtle) { showGate('setup'); gErr.textContent = 'Este navegador não permite criptografia neste endereço. Abra o app por https.'; $('#gateBtn').disabled = true; return; }
  await rasterLogos();
  AUTH = await kvGet('auth');
  if (AUTH) { const key = await restoreSession(AUTH); if (key) return start(key); showGate('login'); }
  else showGate('setup');
})();
