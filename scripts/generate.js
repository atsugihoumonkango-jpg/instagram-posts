// 使い方: node scripts/generate.js content/week1.json [日番号...]
// output/dayNN/ に feed.png（1080x1350）、story.png（1080x1920）、caption.txt を作る
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ACCOUNT = '@atsugihoumon';
// デザインはテーマで切り替える（templates/themes/<名前>.css）
// 原稿の各日に "theme" があればそれを使い、なければ THEME=名前 か templates/theme.txt
const THEME = process.env.THEME || fs.readFileSync(path.join(ROOT, 'templates/theme.txt'), 'utf8').trim();
const BASE_CSS = fs.readFileSync(path.join(ROOT, 'templates/style.css'), 'utf8');
const cssFor = (name) => BASE_CSS + fs.readFileSync(path.join(ROOT, `templates/themes/${name}.css`), 'utf8');
let CSS = cssFor(THEME);
const OUT = process.env.OUT_DIR || path.join(ROOT, 'output');

const CAPTION_FOOTER = `

⚠️ この投稿は一般的な情報提供であり、診断や治療の代わりではありません。
つらさが続く場合は、医療機関や専門家にご相談ください。
今すぐ話を聞いてほしい時は👇
・よりそいホットライン 0120-279-338（24時間・無料）
・いのちの電話 0570-783-556`;
const BASE_TAGS = '#メンタルヘルス #心理学 #こころの健康 #精神科 #精神科訪問看護';

const esc = (s) => s; // 原稿は自分たちで書くので <br> を許可する

function row(n, t, s) {
  return `<div class="row"><div class="num">${n}</div><div><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div></div>`;
}

function feedHtml(d) {
  const f = d.feed;
  const few = f.items.length <= 3; // 項目が少ない日は1項目を大きく見せる
  return `<html><head><style>${CSS}
${few ? '.row{padding:40px 36px}.row b{font-size:44px}.row span{font-size:30px}.list{gap:28px;margin-top:60px}' : ''}
</style></head><body>
<div class="wrap" style="height:1350px">
<div class="blob" style="width:520px;height:520px;right:-180px;top:-200px"></div>
${f.emoji ? `<div class="emoji" style="right:64px;top:34px;font-size:150px">${f.emoji}</div>` : ''}
<span class="tag">${d.tag}</span><span class="byline">精神科訪問看護師が発信</span>
<h1>${esc(f.title)}</h1>
<p class="lead">${esc(f.lead)}</p>
<div class="list">${f.items.map(([n, t, s]) => row(n, t, s)).join('')}</div>
<div class="foot"><span>${ACCOUNT}</span><span>※医療的な診断・治療の代わりではありません</span></div>
</div></body></html>`;
}

function storyHtml(d) {
  const s = d.story;
  const labels = 'ABCDEFG';
  // 選択肢は "文字" か ["ラベル", "文字"]。○/× は自動で「まる」「ばつ」
  const opts = s.options.map((o, i) => {
    if (Array.isArray(o)) return row(o[0], o[1], '');
    if (o === '○' || o === '×') return row(o, o === '○' ? 'まる' : 'ばつ', '');
    return row(labels[i], o, '');
  }).join('');
  return `<html><head><style>${CSS}</style></head><body>
<div class="wrap" style="height:1920px;padding-top:260px">
<div class="blob" style="width:700px;height:700px;left:-260px;top:-260px"></div>
<div class="blob blob2" style="width:500px;height:500px;right:-200px;bottom:120px"></div>
${s.emoji ? `<div class="emoji" style="right:90px;top:110px;font-size:210px">${s.emoji}</div>` : ''}
<span class="tag">${s.tag}</span>
<h1 style="font-size:84px;margin-top:60px">${esc(s.question)}</h1>
<div class="list" style="margin-top:80px">${opts}</div>
<p class="lead" style="margin-top:80px;text-align:center">${s.hint}</p>
<div class="foot" style="bottom:240px;flex-direction:column;align-items:center;gap:10px;text-align:center">
<span>${ACCOUNT}</span>
<span>つらい時はひとりで抱えずに相談を</span>
<span>よりそいホットライン 0120-279-338（24時間・無料）</span>
</div>
</div></body></html>`;
}

(async () => {
  const [file, ...days] = process.argv.slice(2);
  const all = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const targets = days.length ? all.filter((d) => days.includes(String(d.day))) : all;
  const browser = await chromium.launch();
  for (const d of targets) {
    const dir = path.join(OUT, `day${String(d.day).padStart(2, '0')}`);
    fs.mkdirSync(dir, { recursive: true });
    CSS = cssFor(process.env.THEME || d.theme || THEME);
    for (const [name, html, h] of [['feed', feedHtml(d), 1350], ['story', storyHtml(d), 1920]]) {
      const page = await browser.newPage({ viewport: { width: 1080, height: h } });
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      // はみ出しチェック：最後の項目がフッターに重なっていないか
      const overflow = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.row')];
        const foot = document.querySelector('.foot');
        if (!rows.length || !foot) return false;
        return rows[rows.length - 1].getBoundingClientRect().bottom > foot.getBoundingClientRect().top - 8;
      });
      if (overflow) console.warn(`⚠ day${d.day} ${name}: 文字が多くはみ出しています`);
      await page.screenshot({ path: path.join(dir, `${name}.png`) });
      await page.close();
    }
    const caption = `${d.caption}${CAPTION_FOOTER}\n\n${d.hashtags} ${BASE_TAGS}\n`;
    fs.writeFileSync(path.join(dir, 'caption.txt'), caption);
    console.log(`✓ day${d.day}: ${dir}`);
  }
  await browser.close();
})();
