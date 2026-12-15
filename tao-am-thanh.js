// Tạo file đọc sẵn cho tieng-anh.html (chạy trên máy Mac): node tao-am-thanh.js
// Tiếng Anh: giọng Samantha (Mỹ) · Tiếng Việt (câu hướng dẫn): giọng Linh
// Lấy dữ liệu thẳng từ trang nên thêm Unit mới chỉ cần chạy lại script này.
// Cuối cùng tự kiểm: mọi câu trang có thể đọc ở cả 4 kỹ năng đều phải có file.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const DIR = __dirname;
const html = fs.readFileSync(path.join(DIR, 'tieng-anh.html'), 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];

// DOM giả tối thiểu để chạy phần dữ liệu của trang
const el = () => new Proxy({ classList:{ add(){}, remove(){}, toggle(){} }, style:{}, children:[], setAttribute(){}, querySelector(){ return el(); }, appendChild(){}, closest(){ return null; } },
  { get:(t, k) => k in t ? t[k] : (k === 'checked' ? true : undefined), set:(t, k, v) => { t[k] = v; return true; } });
global.document = { getElementById:el, querySelectorAll:() => [], addEventListener(){} };
global.window = { scrollTo(){} }; global.navigator = {}; global.localStorage = { getItem:() => null, setItem(){} };
global.Audio = function () { return el(); };

const api = new Function(js + `;return { WORDS, SENTS, UNITS, INS, LETTERS_USED, slug, CLIPS, build, MAKE };`)();
const { WORDS, SENTS, UNITS, INS, LETTERS_USED, slug, CLIPS, build } = api;

const jobs = [
  ...WORDS.map(x => ['en', x.w, 'Samantha', 140]),
  ...SENTS.map(x => ['en', x.s, 'Samantha', 145]),
  ...INS.map(s => ['vi', s, 'Linh', 170]),
  // tên chữ cái để đánh vần: phải là CHỮ HOA đứng một mình. Samantha đọc "a" / "A." thành mạo từ "ờ",
  // còn "A" mới ra tên chữ "ây"; lệnh [[char LTRL]] và [[inpt PHON]] thì giọng này bỏ qua / đọc thành chữ.
  ...LETTERS_USED.map(c => ['en', c.toUpperCase(), 'Samantha', 120, 'letter-' + c]),
];
let made = 0;
for (const [lang, text, voice, rate, name] of jobs) {
  const out = path.join(DIR, 'audio', lang, (name || slug(text)) + '.m4a');
  if (fs.existsSync(out) && !process.argv.includes('--lai')) continue;
  fs.mkdirSync(path.dirname(out), { recursive:true });
  const tmp = out.replace(/\.m4a$/, '.aiff');
  execFileSync('say', ['-v', voice, '-r', String(rate), '-o', tmp, text]);
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', tmp, out]);
  fs.unlinkSync(tmp); made++;
}

// Tự kiểm: giống hệt cách hàm say() của trang chọn file
const resolve = (text, lang = 'en') => {
  const dir = lang + '/', whole = dir + slug(text), parts = text.split(/,\s*/).map(p => dir + slug(p));
  return CLIPS.has(whole) ? [whole] : parts.every(k => CLIPS.has(k)) ? parts : null;
};
const texts = new Map();   // text -> nơi dùng
const add = (t, lang, where) => texts.set(lang + '|' + t, where);
UNITS.forEach(U => add(U.words.map(w => w[0]).join(', '), 'en', 'Học từ – Cả bài'));
WORDS.forEach(x => add(x.w, 'en', 'Học từ / Kết quả'));
SENTS.forEach(x => add(x.s, 'en', 'Học từ – câu / Kết quả'));
LETTERS_USED.forEach(c => { if (!fs.existsSync(path.join(DIR, 'audio/en/letter-' + c + '.m4a'))) texts.set('x|' + c, 'Luyện viết – đánh vần'); });
for (const sk of ['listen', 'speak', 'read', 'write']) for (const U of UNITS) for (let r = 0; r < 30; r++)
  build([sk], [U.u], 50).forEach(it => { add(it.say, 'en', `${sk} ${it.t}`); add(it.ins, 'vi', `${sk} ${it.t} (hướng dẫn)`); });
const missing = [];
for (const [k, where] of texts) {
  const [lang, t] = k.split('|');
  if (lang === 'x') { missing.push(`${where}: thiếu audio/en/letter-${t}.m4a`); continue; }
  const keys = resolve(t, lang);
  if (!keys) { missing.push(`${where}: "${t}" (không có file, sẽ dùng giọng máy)`); continue; }
  keys.forEach(c => { if (!fs.existsSync(path.join(DIR, 'audio', c + '.m4a'))) missing.push(`${where}: thiếu audio/${c}.m4a`); });
}
console.log(`Tạo mới ${made} file · kiểm ${texts.size} câu đọc ở 4 kỹ năng · lỗi ${missing.length}`);
missing.forEach(m => console.log('  ✗ ' + m));
process.exit(missing.length ? 1 : 0);
