/* 静学刷题 · 核心数据、题库解析、记忆算法与导出（纯本地，无网络请求） */
(function () {
  'use strict';
  const DB_NAME = 'jingxue_quiz_v3';
  const DB_VERSION = 1;
  const STORES = ['banks', 'questions', 'sessions', 'attempts', 'stats', 'meta'];
  let db = null;
  const state = {
    banks: [], questions: [], questionMap: new Map(), sessions: [], attempts: [],
    stats: {}, meta: {}, ready: false
  };

  /* ---------------- 基础工具 ---------------- */
  const pad = n => String(n).padStart(2, '0');
  function uid(prefix) {
    return (prefix || 'id_') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function clean(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
  }
  function norm(v) {
    return clean(v).toLowerCase().replace(/[\s_\-—·:：()（）\[\]【】]/g, '');
  }
  function fmtTime(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  function dateKey(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function fmtDuration(ms) {
    const s = Math.max(0, Math.round((ms || 0) / 1000));
    if (s < 60) return s + ' 秒';
    const m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return m + ' 分 ' + r + ' 秒';
    return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分';
  }
  function pct(n) { return Math.round((n || 0) * 100) + '%'; }
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  function base64ToUtf8(base64) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
  }
  function baseName(filename) {
    return String(filename || '导入题库').replace(/^.*[\\\/]/, '').replace(/\.[^.]+$/, '') || '导入题库';
  }
  function extOf(filename) {
    const m = String(filename || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }
  function escapeCsvCell(v, sep) {
    const s = v === null || v === undefined ? '' : String(v);
    return /["\r\n]/.test(s) || s.includes(sep) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /* ---------------- 题型 / 答案标准化 ---------------- */
  function typeLabelKey(t) {
    return t === 'multiple' ? '多选题' : t === 'judge' ? '判断题' : '单选题';
  }
  function modeLabelKey(m) {
    return ({ seq: '顺序练习', random: '乱序练习', wrong: '错题重练', weak: '易错题重练', starred: '重点记忆', point: '考点练习', review: '本次错题重练', mock: '模拟练习' })[m] || '练习';
  }
  function typeLabel(q) { return typeLabelKey(q.type); }
  function modeLabel(m) { return modeLabelKey(m); }
  function answerDisplay(t, ans) {
    const a = String(ans || '');
    if (!a) return '未作答';
    if (t === 'judge') return a.split('').map(k => k === 'A' ? '正确' : k === 'B' ? '错误' : k).join('、');
    return a.split('').join('、');
  }
  function chosenDisplay(q, chosen) { return answerDisplay(q.type, chosen); }

  function normalizeOptions(rawOptions) {
    let arr = [];
    if (Array.isArray(rawOptions)) arr = rawOptions;
    else if (rawOptions && typeof rawOptions === 'object') {
      arr = Object.keys(rawOptions).sort().map(k => rawOptions[k]);
    } else if (typeof rawOptions === 'string') {
      arr = parseOptionLines(rawOptions);
    }
    const out = [];
    arr.forEach(item => {
      let text = item;
      if (item && typeof item === 'object') text = item.text ?? item.label ?? item.value ?? item.content ?? item.name ?? '';
      text = clean(text).replace(/^[A-H]\s*[\.、．\)：:]\s*/, '');
      if (text !== '') out.push(text);
    });
    return out;
  }
  function parseOptionLines(text) {
    const s = String(text || '').replace(/\r\n?/g, '\n');
    const out = [];
    const re = /(?:^|\n|\s)([A-H])\s*[\.、．\)：:]\s*([\s\S]*?)(?=\s*(?:[A-H]\s*[\.、．\)：:])|$)/g;
    let m;
    while ((m = re.exec(s))) {
      const val = clean(m[2]);
      if (val) out.push(val);
    }
    if (!out.length) {
      s.split('\n').forEach(line => { line = clean(line); if (line) out.push(line); });
    }
    return out;
  }
  function normalizeAnswer(rawAnswer, rawType, rawOptions) {
    const rawTypeNorm = norm(rawType);
    let type = /多选|多项|不定项|multi/.test(rawTypeNorm) ? 'multiple'
      : /判断|对错|是非|true|false|judge|boolean/.test(rawTypeNorm) ? 'judge'
      : /单选|单项|single|choice/.test(rawTypeNorm) ? 'single' : '';
    let options = normalizeOptions(rawOptions).map((text, i) => ({ key: String.fromCharCode(65 + i), text }));
    const ansText = clean(rawAnswer);
    let letters = ansText.toUpperCase().replace(/[^A-H]/g, '');
    const isJudgeValue = /^(正确|错误|对|错|√|×|✓|✗|true|false|t|f|a|b|是|否|y|n|yes|no)$/i.test(ansText);
    if (!type) type = (letters.length > 1) ? 'multiple' : 'single';
    if (type === 'judge') {
      options = [{ key: 'A', text: '正确' }, { key: 'B', text: '错误' }];
      const a = norm(ansText);
      if (/^(正确|对|√|✓|true|t|a|是|y|yes)$/.test(a)) letters = 'A';
      else if (/^(错误|错|×|✗|false|f|b|否|n|no)$/.test(a)) letters = 'B';
      else letters = letters.replace(/[^AB]/g, '');
    } else if (!options.length) {
      if (isJudgeValue || !letters) {
        type = 'judge';
        options = [{ key: 'A', text: '正确' }, { key: 'B', text: '错误' }];
        const a = norm(ansText);
        letters = /^(正确|对|√|✓|true|t|a|是|y|yes)$/.test(a) ? 'A' : /^(错误|错|×|✗|false|f|b|否|n|no)$/.test(a) ? 'B' : '';
      } else return null;
    } else if (!letters) {
      const idx = options.findIndex(o => norm(o.text) === norm(ansText));
      if (idx >= 0) letters = String.fromCharCode(65 + idx);
    }
    const valid = new Set(options.map(o => o.key));
    let keys = [...new Set(letters.split(''))].filter(k => valid.has(k)).sort();
    if (!keys.length) return null;
    if (type === 'single' && keys.length > 1) type = 'multiple';
    if (type === 'single' || type === 'judge') keys = [keys[0]];
    return { type, options, answer: keys.join('') };
  }

  /* ---------------- 考点自动归类（建筑/工程常用词；可被导入文件的“考点”列覆盖） ---------------- */
  const POINT_RULES = [
    ['施工测量与监测', ['测量','控制网','坐标','高程','水准','沉降','位移','观测','全站仪','经纬仪','测设','轴线','平面控制','高程控制','垂直度观测']],
    ['安全与现场管理', ['安全','高处作业','安全带','安全帽','临边','洞口','脚手架','起重','吊装','临时用电','动火','应急','事故','防护','文明施工','扬尘','噪声','危险源','触电','坍塌','机械伤害','劳动保护','三宝','四口','五临边']],
    ['材料与设备检验', ['材料','设备','进场','见证取样','取样','复验','复试','合格证','性能','规格','品种','质保书','抽样','抽检','数量验收','外观质量','检验批']],
    ['施工质量验收', ['验收','检验批','分项工程','分部工程','单位工程','隐蔽工程','竣工验收','质量验收','质量检查','实测实量','评定','合格','不合格','返工','质量缺陷','观感质量','资料核查']],
    ['地基与基础', ['地基','基础','桩','基坑','土方','回填','降水','支护','验槽','承载力','换填','强夯','灌注桩','预制桩','地下连续墙']],
    ['主体结构', ['钢筋','混凝土','模板','砌体','梁','板','柱','墙','施工缝','后浇带','预应力','钢结构','焊缝','螺栓','浇筑','养护','砂浆','保护层','绑扎','连接','砖砌','砌筑']],
    ['防水与屋面', ['防水','卷材','涂膜','屋面','泛水','淋水','蓄水','渗漏','卫生间','天沟','檐口','水落口','隔热层']],
    ['装饰装修', ['抹灰','涂料','饰面','瓷砖','地砖','吊顶','门窗','幕墙','栏杆','楼梯','地面','墙面','装修','装饰','玻璃','门窗框','密封胶','护栏']],
    ['给排水与暖通', ['给水','排水','管道','通风','空调','采暖','散热器','排烟','喷淋','洁具','水泵','风机','阀门','试压','通球','冲洗','消毒','风管','冷凝水','卫生器具','通风机']],
    ['电气与智能建筑', ['电气','电缆','配电','开关','插座','接地','防雷','照明','线路','变压器','电机','配电箱','导线','桥架','弱电','智能','火灾自动报警','等电位','绝缘电阻','灯具']],
    ['节能与绿色施工', ['节能','保温','隔热','门窗节能','绿色施工','环保','建筑垃圾','节能验收','节能工程','可再生能源','能耗','节水','节材','节地']],
    ['质量管理与法规', ['质量管理','职责','项目经理','监理','建设单位','施工单位','设计单位','规范','标准','图纸','会审','变更','记录','档案','资料','保修','质量事故','程序','方案','技术交底','施工组织设计','合同','索赔','工期','进度','造价','结算','招标','投标','分包','总包','教育培训','持证上岗']]
  ];
  function inferPoint(stem, explanation) {
    const text = clean(stem) + '\n' + clean(explanation);
    let best = '综合知识', bestScore = 0;
    for (const [name, words] of POINT_RULES) {
      let score = 0;
      for (const w of words) {
        let from = 0, idx;
        while ((idx = text.indexOf(w, from)) !== -1) { score += 1; from = idx + w.length; }
      }
      if (score > bestScore) { bestScore = score; best = name; }
    }
    return best;
  }

  /* ---------------- 题库解析 ---------------- */
  const HEAD_ALIASES = {
    num: ['原题号','题号','序号','编号','no','number','num','index'],
    type: ['题型','类型','题目类型','试题类型','type','questiontype'],
    stem: ['题干','题目','问题','试题','题目内容','question','stem','content','title','questiontext'],
    answer: ['正确答案','答案','参考答案','标准答案','answer','correctanswer','correct','key'],
    explanation: ['解析','答案解析','试题解析','说明','解释','explanation','analysis','analyse','analyze','solution'],
    point: ['考点','知识点','章节','分类','科目','category','point','topic','tag','knowledgepoint','subject'],
    source: ['来源','出处','source']
  };
  function findField(normHeader) {
    for (const field of Object.keys(HEAD_ALIASES)) {
      if (HEAD_ALIASES[field].includes(normHeader)) return field;
    }
    return '';
  }
  function buildColumnMap(headerRow) {
    const map = { options: {} };
    if (!Array.isArray(headerRow)) return map;
    headerRow.forEach((cell, i) => {
      const h = norm(cell);
      if (!h) return;
      const f = findField(h);
      if (f) { if (map[f] === undefined) map[f] = i; return; }
      const om = h.match(/^(?:选项|option|答案)?([a-h])(?:选项|内容)?$/);
      if (om) {
        const letter = om[1].toUpperCase();
        if (map.options[letter] === undefined) map.options[letter] = i;
        return;
      }
      if (['选项','options','option','选项内容','选择项'].includes(h)) map.optionsText = i;
    });
    return map;
  }
  function cellText(row, i) { return i === undefined || i < 0 ? '' : clean(row[i]); }
  function parseTableRows(rows) {
    const out = [];
    if (!Array.isArray(rows) || !rows.length) return out;
    let map = null, headerIndex = -1;
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const m = buildColumnMap(rows[i]);
      if (m.stem !== undefined && m.answer !== undefined) { map = m; headerIndex = i; break; }
    }
    if (!map) return out;
    for (let r = headerIndex + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      if (!row.some(c => clean(c) !== '')) continue;
      const stem = cellText(row, map.stem);
      if (!stem) continue;
      const opts = [];
      'ABCDEFGH'.split('').forEach(L => {
        if (map.options[L] !== undefined) {
          const val = cellText(row, map.options[L]);
          if (val !== '') opts.push(val);
        }
      });
      if (!opts.length && map.optionsText !== undefined) {
        parseOptionLines(cellText(row, map.optionsText)).forEach(v => opts.push(v));
      }
      out.push({
        num: cellText(row, map.num), type: cellText(row, map.type), stem,
        options: opts, answer: cellText(row, map.answer),
        explanation: cellText(row, map.explanation), point: cellText(row, map.point),
        source: cellText(row, map.source)
      });
    }
    return out;
  }
  function valueByField(obj, field) {
    const keys = Object.keys(obj || {});
    for (const k of keys) {
      const nk = norm(k);
      if (HEAD_ALIASES[field].includes(nk)) return obj[k];
    }
    return undefined;
  }
  function jsonObjectToRaw(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    const stem = clean(valueByField(obj, 'stem'));
    if (!stem) return null;
    const opts = [];
    let rawOpts = obj.options ?? obj.Options ?? obj.choices ?? obj.选项;
    if (rawOpts === undefined) {
      for (const k of Object.keys(obj)) {
        const om = norm(k).match(/^(?:选项|option|答案)?([a-h])(?:选项|内容)?$/);
        if (om) opts[om[1].toUpperCase()] = clean(obj[k]);
      }
      if (obj.选项A !== undefined || obj.选项B !== undefined) {
        for (const L of 'ABCDEFGH') if (obj['选项' + L] !== undefined) opts[L] = clean(obj['选项' + L]);
      }
    } else if (rawOpts && typeof rawOpts === 'object' && !Array.isArray(rawOpts)) {
      const keys = Object.keys(rawOpts).sort();
      keys.forEach(k => {
        const v = rawOpts[k];
        opts.push(v && typeof v === 'object' ? (v.text ?? v.label ?? v.value ?? v.content ?? '') : v);
      });
    } else opts.push(...normalizeOptions(rawOpts));
    return {
      num: clean(valueByField(obj, 'num')), type: clean(valueByField(obj, 'type')), stem,
      options: opts.filter(v => clean(v) !== ''),
      answer: clean(valueByField(obj, 'answer')), explanation: clean(valueByField(obj, 'explanation')),
      point: clean(valueByField(obj, 'point')), source: clean(valueByField(obj, 'source'))
    };
  }
  function parseTxt(text) {
    let s = String(text || '').replace(/\r\n?/g, '\n');
    s = s.replace(/([^\n])\s+(?=(?:正确)?答案[：:]|答案解析[：:]|试题解析[：:]|解析[：:]|考点[：:]|知识点[：:])/g, '$1\n');
    const lines = s.split('\n');
    const blocks = [];
    let cur = [];
    const startRe = /^\s*(\d{1,5})\s*[、．\.\)]\s*/;
    const isOption = l => /^\s*[A-H]\s*[\.、．\)：:]\s*/.test(l);
    for (const line of lines) {
      if (startRe.test(line) && !isOption(line)) {
        if (cur.length) blocks.push(cur);
        cur = [line];
      } else {
        if (!cur.length) { if (clean(line) !== '') cur = [line]; }
        else cur.push(line);
      }
    }
    if (cur.length) blocks.push(cur);
    if (!blocks.length) blocks.push(lines);
    const out = [];
    for (const block of blocks) {
      const q = { num: '', type: '', stem: '', options: [], answer: '', explanation: '', point: '', source: '' };
      let field = 'stem', opt = {}, curOpt = '';
      let first = true;
      for (let raw of block) {
        let line = raw;
        if (first) {
          first = false;
          const m = line.match(startRe);
          if (m) { q.num = m[1]; line = line.replace(startRe, ''); }
        }
        if (!clean(line)) continue;
        let m;
        if ((m = line.match(/^\s*([A-H])\s*[\.、．\)：:]\s*(.*)$/))) { curOpt = m[1]; opt[curOpt] = clean(m[2]); field = 'option'; continue; }
        if ((m = line.match(/^\s*(?:正确)?答案[：:]\s*(.*)$/))) { q.answer = clean(m[1]); field = 'answer'; continue; }
        if ((m = line.match(/^\s*(?:答案解析|试题解析|解析|说明)[：:]\s*(.*)$/))) { q.explanation = clean(m[1]); field = 'explanation'; continue; }
        if ((m = line.match(/^\s*(?:考点|知识点|章节)[：:]\s*(.*)$/))) { q.point = clean(m[1]); field = 'point'; continue; }
        if ((m = line.match(/^\s*(?:题型|类型)[：:]\s*(.*)$/))) { q.type = clean(m[1]); field = 'type'; continue; }
        if (field === 'option' && curOpt) { opt[curOpt] = (opt[curOpt] ? opt[curOpt] + '\n' : '') + clean(line); }
        else if (field === 'stem') q.stem = (q.stem ? q.stem + '\n' : '') + clean(line);
        else q[field] = (q[field] ? q[field] + '\n' : '') + clean(line);
      }
      q.options = Object.keys(opt).sort().map(k => opt[k]).filter(v => v !== '');
      if (q.stem) out.push(q);
    }
    return out;
  }
  function parseBase64File(file) {
    const name = file.name || '导入题库';
    const ext = extOf(name);
    let bankName = baseName(name), raw = [];
    if (!file.base64) throw new Error('文件内容为空');
    if (ext === 'json') {
      const parsed = JSON.parse(base64ToUtf8(file.base64));
      let arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data || parsed.items || parsed.list || []);
      if (!Array.isArray(arr)) throw new Error('JSON 中未找到题目数组');
      if (parsed && !Array.isArray(parsed) && parsed.bankName) bankName = clean(parsed.bankName) || bankName;
      raw = arr.map(jsonObjectToRaw).filter(Boolean);
    } else if (ext === 'txt') {
      raw = parseTxt(base64ToUtf8(file.base64));
    } else if (ext === 'csv' || ext === 'tsv') {
      const text = base64ToUtf8(file.base64);
      const wb = XLSX.read(text, { type: 'string', raw: false });
      const ws = wb.Sheets[wb.SheetNames[0]];
      raw = parseTableRows(XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false }));
    } else if (ext === 'xlsx' || ext === 'xls') {
      const wb = XLSX.read(file.base64, { type: 'base64', cellDates: false });
      wb.SheetNames.forEach(sn => {
        const ws = wb.Sheets[sn];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
        raw.push(...parseTableRows(rows));
      });
    } else {
      let head = '';
      try { head = base64ToUtf8(file.base64.slice(0, 16)); } catch (e) {}
      if (/^\s*[\{\[]/.test(head)) {
        const parsed = JSON.parse(base64ToUtf8(file.base64));
        const arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data || []);
        raw = arr.map(jsonObjectToRaw).filter(Boolean);
        if (parsed && parsed.bankName) bankName = clean(parsed.bankName) || bankName;
      } else {
        const wb = XLSX.read(file.base64, { type: 'base64', cellDates: false });
        wb.SheetNames.forEach(sn => {
          raw.push(...parseTableRows(XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: false })));
        });
      }
    }
    return { bankName, rawQuestions: raw };
  }
  function normalizeRawQuestion(raw, bankId, ordinal, source) {
    if (!raw) return null;
    let stem = clean(raw.stem);
    if (!stem) return null;
    let num = clean(raw.num);
    const m = stem.match(/^\s*(\d{1,5})\s*[、．\.\)]\s*/);
    if (m) { if (!num) num = m[1]; stem = stem.replace(m[0], ''); }
    const normalized = normalizeAnswer(raw.answer, raw.type, raw.options);
    if (!normalized) return null;
    const explanation = clean(raw.explanation);
    const point = clean(raw.point) || inferPoint(stem, explanation);
    return {
      id: uid('q_'), bankId, ordinal, num: num || String(ordinal + 1),
      type: normalized.type, stem: stem.trim(), options: normalized.options,
      answer: normalized.answer, explanation, point, source: clean(source || raw.source || '')
    };
  }

  /* ---------------- AI 智能导入的文本提取、分段与结果解析 ---------------- */
  function workbookToText(wb) {
    const out = [];
    wb.SheetNames.forEach(sn => {
      const ws = wb.Sheets[sn];
      if (!ws) return;
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
      const lines = [];
      rows.forEach(row => {
        if (!row || !row.some(c => clean(c) !== '')) return;
        lines.push(row.map(c => clean(c).replace(/\s*\n\s*/g, ' / ')).join(' | '));
      });
      if (lines.length) out.push('【工作表：' + sn + '】\n' + lines.join('\n'));
    });
    return out.join('\n\n');
  }
  function extractFileText(name, base64) {
    const ext = extOf(name);
    if (['txt', 'csv', 'tsv', 'json', 'md', 'text'].includes(ext)) return base64ToUtf8(base64);
    if (ext === 'xlsx' || ext === 'xls') {
      const wb = XLSX.read(base64, { type: 'base64', cellDates: false });
      return workbookToText(wb);
    }
    let text = null;
    try {
      const t = base64ToUtf8(base64);
      if (!/[\u0000-\u0008\u000e-\u001f]/.test(t.slice(0, 400))) text = t;
    } catch (e) {}
    if (text !== null) return text;
    try {
      const wb = XLSX.read(base64, { type: 'base64', cellDates: false });
      return workbookToText(wb);
    } catch (e) {}
    throw new Error('暂不支持该文件类型，请转为 xlsx、csv、json 或 txt 后再试');
  }
  function chunkAiText(text, limit) {
    const maxLen = limit || 4500;
    const s = String(text || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!s) return [];
    const lines = s.split('\n');
    const qStart = /^\s*(?:第\s*[0-9一二三四五六七八九十百]+\s*题|[（(]\s*\d+\s*[)）]|[一二三四五六七八九十]+\s*[、.．]|\d+\s*[、.．)）]|【\s*\d+\s*】)\s*/;
    const blocks = [];
    let cur = [];
    for (const line of lines) {
      if (clean(line) === '') { if (cur.length) { blocks.push(cur); cur = []; } continue; }
      if (cur.length && qStart.test(line)) { blocks.push(cur); cur = []; }
      cur.push(line);
    }
    if (cur.length) blocks.push(cur);
    const pieces = [];
    for (const block of blocks) {
      let part = [], len = 0;
      for (const line of block) {
        if (line.length > maxLen) {
          if (part.length) { pieces.push(part.join('\n')); part = []; len = 0; }
          for (let i = 0; i < line.length; i += maxLen) pieces.push(line.slice(i, i + maxLen));
          continue;
        }
        if (part.length && len + line.length + 1 > maxLen) { pieces.push(part.join('\n')); part = []; len = 0; }
        part.push(line); len += line.length + 1;
      }
      if (part.length) pieces.push(part.join('\n'));
    }
    const chunks = [];
    let buf = '';
    for (const piece of pieces) {
      if (!buf) buf = piece;
      else if (buf.length + piece.length + 2 <= maxLen) buf += '\n\n' + piece;
      else { chunks.push(buf); buf = piece; }
    }
    if (buf) chunks.push(buf);
    return chunks.length ? chunks : [s.slice(0, maxLen)];
  }
  function aiQuestionsFromContent(content) {
    let s = String(content === null || content === undefined ? '' : content).trim();
    s = s.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    s = s.replace(/^```(?:json|JSON)?\s*/, '').replace(/\s*```$/, '').trim();
    let parsed = null;
    const candidates = [s];
    const starts = [s.indexOf('{'), s.indexOf('[')].filter(i => i >= 0);
    if (starts.length) {
      const start = Math.min(...starts);
      const end = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
      if (end > start) candidates.push(s.slice(start, end + 1));
    }
    for (const c of candidates) {
      try { parsed = JSON.parse(c); break; } catch (e) {}
    }
    if (!parsed) throw new Error('AI 返回内容无法解析为 JSON');
    let arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.questions) ? parsed.questions : Array.isArray(parsed.data) ? parsed.data : null;
    if (!arr && parsed && typeof parsed === 'object' && (parsed.stem || parsed.question || parsed.题干 || parsed.题目)) arr = [parsed];
    if (!Array.isArray(arr)) throw new Error('AI 返回的 JSON 中没有题目数组');
    return arr.map(jsonObjectToRaw).filter(Boolean);
  }

  /* ---------------- IndexedDB ---------------- */
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('当前浏览器不支持本地存储')); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('banks')) d.createObjectStore('banks', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('questions')) {
          const s = d.createObjectStore('questions', { keyPath: 'id' });
          s.createIndex('bankId', 'bankId', { unique: false });
        }
        if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('attempts')) {
          const s = d.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true });
          s.createIndex('sessionId', 'sessionId', { unique: false });
          s.createIndex('questionId', 'questionId', { unique: false });
        }
        if (!d.objectStoreNames.contains('stats')) d.createObjectStore('stats', { keyPath: 'questionId' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = () => { db = req.result; resolve(db); };
      req.onerror = () => reject(req.error || new Error('无法打开本地数据库'));
    });
  }
  function getAll(store) {
    return new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }
  function putOne(store, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('保存失败'));
    });
  }
  function deleteOne(store, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  function commit(stores, fn) {
    return new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction(stores, 'readwrite'); } catch (e) { reject(e); return; }
      let result;
      try { result = fn(tx); } catch (e) { try { tx.abort(); } catch (_) {} reject(e); return; }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('数据保存失败'));
      tx.onabort = () => reject(tx.error || new Error('数据保存被中止'));
    });
  }
  async function loadAll() {
    const [banks, questions, sessions, attempts, stats, meta] = await Promise.all(STORES.map(getAll));
    state.banks = banks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    state.questions = questions.sort((a, b) => (a.bankId + '').localeCompare(b.bankId + '') || a.ordinal - b.ordinal);
    state.questionMap = new Map(questions.map(q => [q.id, q]));
    state.sessions = sessions.sort((a, b) => (b.lastActiveAt || b.startedAt || 0) - (a.lastActiveAt || a.startedAt || 0));
    state.attempts = attempts.sort((a, b) => a.createdAt - b.createdAt);
    state.stats = {};
    stats.forEach(s => { state.stats[s.questionId] = s; });
    state.meta = {};
    meta.forEach(m => { state.meta[m.key] = m.value; });
  }

  /* ---------------- 题库写入 / 删除 ---------------- */
  function uniqueBankName(base) {
    const stems = state.banks.map(b => b.name);
    if (!stems.includes(base)) return base;
    let n = 2;
    while (stems.includes(base + '（' + n + '）')) n++;
    return base + '（' + n + '）';
  }
  async function addBankQuestions(rawName, rawQuestions, opts) {
    opts = opts || {};
    if (!Array.isArray(rawQuestions) || !rawQuestions.length) return { bank: null, imported: 0, skipped: 0 };
    const bankId = uid('b_');
    const name = uniqueBankName(clean(rawName) || '未命名题库');
    const now = opts.createdAt || Date.now();
    const qs = [];
    let skipped = 0;
    rawQuestions.forEach((raw, i) => {
      const q = normalizeRawQuestion(raw, bankId, i + 1, opts.source || '');
      if (q) qs.push(q); else skipped++;
    });
    if (!qs.length) return { bank: null, imported: 0, skipped };
    const bank = {
      id: bankId, name, count: qs.length, source: opts.source || '本地导入',
      builtIn: !!opts.builtIn, createdAt: now
    };
    await commit(['banks', 'questions'], tx => {
      tx.objectStore('banks').put(bank);
      const qsStore = tx.objectStore('questions');
      qs.forEach(q => qsStore.put(q));
    });
    state.banks.unshift(bank);
    qs.forEach(q => { state.questions.push(q); state.questionMap.set(q.id, q); });
    return { bank, imported: qs.length, skipped };
  }
  async function seedBuiltin() {
    if (state.meta.seeded === '1') return;
    const builtins = Array.isArray(window.BUILTIN_BANKS) ? window.BUILTIN_BANKS : [];
    if (builtins.length && !state.banks.some(b => b.builtIn)) {
      const baseTime = Date.now();
      for (let i = 0; i < builtins.length; i++) {
        const b = builtins[i];
        if (b && Array.isArray(b.questions) && b.questions.length) {
          await addBankQuestions(b.name, b.questions, { source: b.source || '内置题库', builtIn: true, createdAt: baseTime + (builtins.length - i) });
        }
      }
      state.banks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    await putOne('meta', { key: 'seeded', value: '1' });
    state.meta.seeded = '1';
  }
  async function init() {
    await openDb();
    await loadAll();
    if (state.meta.seeded !== '1') {
      try { await seedBuiltin(); } catch (e) { console.warn('内置题库初始化失败', e); }
    }
    state.ready = true;
    return state;
  }
  async function importFiles(files) {
    const results = [];
    let total = 0;
    for (const file of (files || [])) {
      const result = { file: file.name || '导入文件', ok: false, bankName: '', imported: 0, skipped: 0, error: '' };
      if (file.error) { result.error = file.error; results.push(result); continue; }
      try {
        const parsed = parseBase64File(file);
        result.bankName = parsed.bankName;
        if (!parsed.rawQuestions.length) {
          result.error = '没有识别到题目，请检查是否包含“题干”和“正确答案”两列';
        } else {
          const added = await addBankQuestions(parsed.bankName, parsed.rawQuestions, { source: '导入 · ' + extOf(file.name).toUpperCase() });
          result.imported = added.imported;
          result.skipped = added.skipped;
          result.bankName = added.bank ? added.bank.name : parsed.bankName;
          result.ok = added.imported > 0;
          if (!result.ok) result.error = '题目缺少有效选项或答案，未能导入';
          else total += added.imported;
        }
      } catch (e) {
        result.error = (e && e.message ? e.message : '文件解析失败').slice(0, 160);
      }
      results.push(result);
    }
    return { results, total, okCount: results.filter(r => r.ok).length };
  }
  async function deleteBank(bankId) {
    const qids = state.questions.filter(q => q.bankId === bankId).map(q => q.id);
    const qset = new Set(qids);
    const now = Date.now();
    const changedSessions = [];
    state.sessions.forEach(s => {
      if (s.bankId === bankId && !s.finishedAt) {
        s.finishedAt = now;
        changedSessions.push(s);
      }
    });
    await commit(['banks', 'questions', 'stats', 'sessions'], tx => {
      tx.objectStore('banks').delete(bankId);
      const qs = tx.objectStore('questions');
      const st = tx.objectStore('stats');
      qids.forEach(id => { qs.delete(id); st.delete(id); });
      changedSessions.forEach(s => tx.objectStore('sessions').put(s));
    });
    state.banks = state.banks.filter(b => b.id !== bankId);
    state.questions = state.questions.filter(q => q.bankId !== bankId);
    qids.forEach(id => { state.questionMap.delete(id); delete state.stats[id]; });
  }

  /* ---------------- 统计与记忆 ---------------- */
  function statsOf(qid) {
    return state.stats[qid] || { questionId: qid, seen: 0, correct: 0, wrong: 0, streak: 0, mastered: false, starred: false, starredAt: 0, lastAt: 0, lastCorrect: 0, lastChoice: '' };
  }
  function accuracyOf(seen, correct) { return seen > 0 ? correct / seen : 0; }
  function isWeak(st) { return st && st.seen >= 2 && (st.wrong >= 2 || st.correct / st.seen < 0.7); }
  function wrongList(bankId) {
    return state.questions.filter(q => {
      const st = state.stats[q.id];
      return (!bankId || q.bankId === bankId) && st && st.wrong > 0 && !st.mastered;
    }).sort((a, b) => {
      const sa = statsOf(a.id), sb = statsOf(b.id);
      return (sb.wrong - sa.wrong) || (sb.lastAt - sa.lastAt);
    });
  }
  function weakList(bankId) {
    return state.questions.filter(q => {
      const st = state.stats[q.id];
      return (!bankId || q.bankId === bankId) && isWeak(st) && !st.mastered;
    }).sort((a, b) => {
      const sa = statsOf(a.id), sb = statsOf(b.id);
      return (accuracyOf(sa.seen, sa.correct) - accuracyOf(sb.seen, sb.correct)) || (sb.wrong - sa.wrong);
    });
  }
  function masteredList(bankId) {
    return state.questions.filter(q => {
      const st = state.stats[q.id];
      return (!bankId || q.bankId === bankId) && st && st.mastered;
    }).sort((a, b) => statsOf(b.id).lastAt - statsOf(a.id).lastAt);
  }
  function starredList(bankId) {
    return state.questions.filter(q => {
      const st = state.stats[q.id];
      return (!bankId || q.bankId === bankId) && st && st.starred && !st.mastered;
    }).sort((a, b) => (statsOf(b.id).starredAt || 0) - (statsOf(a.id).starredAt || 0));
  }
  function bankStats(bankId) {
    const qs = state.questions.filter(q => q.bankId === bankId);
    let seenQuestions = 0, attempts = 0, correct = 0;
    qs.forEach(q => {
      const st = state.stats[q.id];
      if (st && st.seen > 0) {
        seenQuestions++; attempts += st.seen; correct += st.correct;
      }
    });
    return {
      total: qs.length, seenQuestions, attempts, correct, accuracy: accuracyOf(attempts, correct),
      progress: qs.length ? seenQuestions / qs.length : 0,
      wrong: qs.filter(q => { const st = state.stats[q.id]; return st && st.wrong > 0 && !st.mastered; }).length
    };
  }
  function pointsStats(bankId) {
    const groups = new Map();
    const bankOrder = new Map(state.banks.map((b, i) => [b.id, i]));
    state.questions.forEach(q => {
      if (bankId && q.bankId !== bankId) return;
      const p = q.point || '综合知识';
      const key = q.bankId + '\u0001' + p;
      if (!groups.has(key)) {
        const bank = state.banks.find(b => b.id === q.bankId);
        groups.set(key, {
          key: key, bankId: q.bankId, bankName: bank ? bank.name : '（题库已删除）',
          bankOrder: bankOrder.has(q.bankId) ? bankOrder.get(q.bankId) : 9999,
          point: p, total: 0, seenQuestions: 0, attempts: 0, correct: 0, wrong: 0
        });
      }
      const g = groups.get(key);
      g.total++;
      const st = state.stats[q.id];
      if (st && st.seen > 0) {
        g.seenQuestions++; g.attempts += st.seen; g.correct += st.correct; g.wrong += st.wrong;
      }
    });
    return [...groups.values()].map(g => {
      g.accuracy = accuracyOf(g.attempts, g.correct);
      g.status = g.attempts === 0 ? '未练习' : (g.accuracy < 0.7 ? '待加强' : (g.seenQuestions >= g.total ? '已掌握' : '练习中'));
      g.sortScore = g.attempts === 0 ? 2 : (g.accuracy < 0.7 ? 0 : 1);
      return g;
    }).sort((a, b) => (a.bankOrder - b.bankOrder) || (a.sortScore - b.sortScore) || (a.accuracy - b.accuracy) || (b.total - a.total));
  }
  function pointQuestions(point, bankId) {
    return state.questions.filter(q => (q.point || '综合知识') === point && (!bankId || q.bankId === bankId)).sort((a, b) => a.ordinal - b.ordinal);
  }
  function globalStats() {
    const days = new Set(state.attempts.map(a => dateKey(a.createdAt)));
    const totalAttempts = state.attempts.length;
    const correctAttempts = state.attempts.filter(a => a.isCorrect).length;
    const today = dateKey(Date.now());
    const todayAttempts = state.attempts.filter(a => dateKey(a.createdAt) === today).length;
    let streak = 0;
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (!days.has(dateKey(d.getTime()))) d.setDate(d.getDate() - 1);
    while (days.has(dateKey(d.getTime()))) { streak++; d.setDate(d.getDate() - 1); }
    return {
      banks: state.banks.length, questions: state.questions.length, attempts: totalAttempts,
      correct: correctAttempts, accuracy: accuracyOf(totalAttempts, correctAttempts),
      todayAttempts, studyDays: days.size, streak, wrong: wrongList().length, weak: weakList().length,
      starred: starredList().length, mastered: masteredList().length, points: pointsStats().length
    };
  }
  async function markMastered(qid, mastered) {
    let st = state.stats[qid];
    if (!st) {
      const q = state.questionMap.get(qid);
      if (!q) return;
      st = { ...statsOf(qid), bankId: q.bankId };
    }
    st = { ...st, mastered: !!mastered, starred: mastered ? false : !!st.starred, starredAt: mastered ? 0 : (st.starredAt || 0) };
    await putOne('stats', st);
    state.stats[qid] = st;
  }
  async function setStarred(qid, starred) {
    let st = state.stats[qid];
    if (!st) {
      const q = state.questionMap.get(qid);
      if (!q) return;
      st = { ...statsOf(qid), bankId: q.bankId };
    }
    st = {
      ...st, starred: !!starred, starredAt: starred ? Date.now() : 0,
      mastered: starred ? false : !!st.mastered
    };
    await putOne('stats', st);
    state.stats[qid] = st;
  }

  /* ---------------- 练习会话 ---------------- */
  function activeSessionById(id) { return state.sessions.find(s => s.id === id); }
  function latestActive() {
    return state.sessions.filter(s => !s.finishedAt && s.qids && s.qids.length && s.qids.every(id => state.questionMap.has(id)))
      .sort((a, b) => (b.lastActiveAt || b.startedAt) - (a.lastActiveAt || a.startedAt))[0] || null;
  }
  function findActiveSession(bankId, mode) {
    return state.sessions.filter(s => !s.finishedAt && s.bankId === bankId && s.mode === mode && s.qids && s.qids.every(id => state.questionMap.has(id)))
      .sort((a, b) => (b.lastActiveAt || b.startedAt) - (a.lastActiveAt || a.startedAt))[0] || null;
  }
  async function touchSession(session) {
    session.lastActiveAt = Date.now();
    await putOne('sessions', session);
  }
  async function closeActiveSessions(bankId, mode) {
    const now = Date.now();
    const targets = state.sessions.filter(s => !s.finishedAt && s.bankId === bankId && s.mode === mode);
    for (const s of targets) {
      s.finishedAt = now;
      s.lastActiveAt = now;
      await putOne('sessions', s);
    }
  }
  async function createSession(bankId, mode, opts) {
    opts = opts || {};
    let bankName = '全部题库', qids = [], point = '';
    const scopedBank = bankId && bankId !== 'ALL' ? state.banks.find(b => b.id === bankId) : null;
    if ((mode === 'wrong' || mode === 'weak' || mode === 'starred' || mode === 'point') && bankId && bankId !== 'ALL' && !scopedBank) return null;
    if (mode === 'seq' || mode === 'random') {
      const bank = state.banks.find(b => b.id === bankId);
      if (!bank) return null;
      bankName = bank.name;
      qids = state.questions.filter(q => q.bankId === bankId).sort((a, b) => a.ordinal - b.ordinal).map(q => q.id);
      if (mode === 'random') qids = shuffle(qids.slice());
    } else if (mode === 'wrong') {
      qids = wrongList(scopedBank ? bankId : null).map(q => q.id);
      if (scopedBank) bankName = scopedBank.name;
    } else if (mode === 'weak') {
      qids = weakList(scopedBank ? bankId : null).map(q => q.id);
      if (scopedBank) bankName = scopedBank.name;
    } else if (mode === 'starred') {
      qids = starredList(scopedBank ? bankId : null).map(q => q.id);
      if (scopedBank) bankName = scopedBank.name;
    } else if (mode === 'point') {
      point = opts.point || '';
      qids = pointQuestions(point, scopedBank ? bankId : null).map(q => q.id);
      bankName = opts.bankName || (scopedBank ? scopedBank.name : '全部题库');
    } else if (mode === 'review') {
      qids = (opts.qids || []).filter(id => state.questionMap.has(id));
      bankName = opts.bankName || '本次练习';
    } else if (mode === 'mock') {
      qids = [...new Set((opts.qids || []).filter(id => state.questionMap.has(id)))];
      bankName = opts.bankName || '全部题库';
    }
    if (!qids.length) return null;
    const now = Date.now();
    const session = {
      id: uid('s_'), bankId: bankId || 'ALL', bankName, mode, point,
      title: opts.title || (mode === 'point' ? (scopedBank ? bankName + ' · ' : '') + point : (mode === 'seq' || mode === 'random') ? bankName : mode === 'mock' ? '模拟卷 · ' + qids.length + ' 题' : ((mode === 'wrong' || mode === 'weak' || mode === 'starred') && scopedBank ? bankName + ' · ' : '') + modeLabel(mode)),
      qids, currentIndex: 0, correctCount: 0, wrongCount: 0,
      startedAt: now, lastActiveAt: now, finishedAt: null
    };
    await putOne('sessions', session);
    state.sessions.unshift(session);
    return session;
  }
  async function submitAnswer(session, index, chosen, durationMs) {
    if (!session || !Number.isInteger(index) || index < 0 || index >= session.qids.length) throw new Error('题目序号无效，请重新打开练习');
    if ((session.currentIndex || 0) >= session.qids.length) throw new Error('本次练习已经结束');
    const question = state.questionMap.get(session.qids[index]);
    if (!question) throw new Error('题目数据缺失，请重新开始练习');
    if (state.attempts.some(a => a.sessionId === session.id && a.questionId === question.id)) throw new Error('本题已经作答');
    const now = Date.now();
    const isCorrect = chosen === question.answer;
    const prev = statsOf(question.id);
    const st = {
      questionId: question.id, bankId: question.bankId,
      seen: prev.seen + 1, correct: prev.correct + (isCorrect ? 1 : 0),
      wrong: prev.wrong + (isCorrect ? 0 : 1),
      streak: isCorrect ? prev.streak + 1 : 0,
      mastered: isCorrect ? (prev.mastered || (prev.wrong > 0 && !prev.starred && prev.streak + 1 >= 2)) : false,
      starred: !!prev.starred, starredAt: prev.starred ? (prev.starredAt || 0) : 0,
      lastAt: now, lastCorrect: isCorrect ? 1 : 0, lastChoice: chosen
    };
    const attempt = {
      sessionId: session.id, bankId: question.bankId || session.bankId,
      bankName: session.bankName, questionId: question.id, questionNum: question.num,
      type: question.type, stem: question.stem, options: question.options,
      chosen, answer: question.answer, isCorrect, durationMs: Math.max(0, Math.round(durationMs || 0)),
      point: question.point, explanation: question.explanation, mode: session.mode, createdAt: now
    };
    const prevIndex = session.currentIndex, prevCorrect = session.correctCount, prevWrong = session.wrongCount;
    const prevFinished = session.finishedAt, prevLastActive = session.lastActiveAt;
    session.currentIndex = (session.currentIndex || 0) + 1;
    session.lastActiveAt = now;
    if (isCorrect) session.correctCount += 1; else session.wrongCount += 1;
    if (session.currentIndex >= session.qids.length) session.finishedAt = now;
    try {
      await commit(['attempts', 'stats', 'sessions'], tx => {
        const req = tx.objectStore('attempts').add(attempt);
        req.onsuccess = () => { attempt.id = req.result; };
        tx.objectStore('stats').put(st);
        tx.objectStore('sessions').put(session);
      });
    } catch (e) {
      session.currentIndex = prevIndex; session.correctCount = prevCorrect; session.wrongCount = prevWrong;
      session.finishedAt = prevFinished; session.lastActiveAt = prevLastActive;
      throw e;
    }
    state.stats[question.id] = st;
    state.attempts.push(attempt);
    return { isCorrect, attempt };
  }
  async function clearRecords() {
    await commit(['attempts', 'sessions', 'stats'], tx => {
      tx.objectStore('attempts').clear();
      tx.objectStore('sessions').clear();
      tx.objectStore('stats').clear();
    });
    state.attempts = [];
    state.sessions = [];
    state.stats = {};
  }

  /* ---------------- 格式化导出 ---------------- */
  function setCols(ws, widths) {
    ws['!cols'] = widths.map(w => ({ wch: w }));
  }
  function attemptRows() {
    return state.attempts.map((a, i) => [
      i + 1, fmtTime(a.createdAt), a.sessionId, a.bankName || '',
      modeLabelKey(a.mode), a.questionNum || '', typeLabelKey(a.type), a.stem || '',
      answerDisplay(a.type, a.chosen), answerDisplay(a.type, a.answer),
      a.isCorrect ? '正确' : '错误', (Math.round((a.durationMs || 0) / 100) / 10).toFixed(1),
      a.point || '', a.explanation || ''
    ]);
  }
  function sessionRows() {
    return state.sessions.slice().sort((a, b) => a.startedAt - b.startedAt).map(s => {
      const answered = Math.min(s.currentIndex || 0, s.qids.length);
      const total = s.qids.length;
      const end = s.finishedAt || s.lastActiveAt || s.startedAt;
      const acc = answered ? (s.correctCount || 0) / answered : 0;
      return [
        s.id, fmtTime(s.startedAt), s.finishedAt ? fmtTime(s.finishedAt) : '', s.bankName || '',
        modeLabelKey(s.mode) + (s.mode === 'point' && s.point ? ' · ' + s.point : ''), total, answered,
        s.correctCount || 0, s.wrongCount || 0, answered ? pct(acc) : '—',
        (Math.max(0, end - s.startedAt) / 60000).toFixed(1), s.finishedAt ? '已完成' : '进行中'
      ];
    });
  }
  function memoryRows() {
    const rows = [];
    state.questions.forEach(q => {
      const st = state.stats[q.id];
      if (!st || st.wrong <= 0) return;
      const weak = isWeak(st);
      const category = st.mastered ? '已掌握' : weak ? '易错题' : '错题';
      const bank = state.banks.find(b => b.id === q.bankId);
      rows.push({
        category, weak, q,
        row: [
          bank ? bank.name : '（题库已删除）', q.num || '', typeLabelKey(q.type), q.stem || '',
          answerDisplay(q.type, q.answer), q.point || '', st.seen, st.wrong,
          pct(accuracyOf(st.seen, st.correct)), st.lastCorrect ? '正确' : '错误', category,
          fmtTime(st.lastAt), q.explanation || ''
        ]
      });
    });
    rows.sort((a, b) => (a.category === '已掌握' ? 1 : 0) - (b.category === '已掌握' ? 1 : 0) || (b.q.id ? 0 : 0));
    return rows.map(r => r.row);
  }
  function pointRows() {
    return pointsStats().map(g => [
      g.bankName, g.point, g.total, g.seenQuestions, g.attempts, g.correct, g.wrong,
      g.attempts ? pct(g.accuracy) : '—', g.status
    ]);
  }
  function bankRows() {
    return state.banks.map(b => {
      const s = bankStats(b.id);
      return [b.name, s.total, s.seenQuestions, s.attempts, s.attempts ? pct(s.accuracy) : '—', fmtTime(b.createdAt), b.source || ''];
    });
  }
  function starredRows() {
    return starredList().map(q => {
      const st = statsOf(q.id);
      const bank = state.banks.find(b => b.id === q.bankId);
      return [
        bank ? bank.name : '（题库已删除）', q.num || '', typeLabelKey(q.type), q.stem || '',
        answerDisplay(q.type, q.answer), q.point || '', st.seen, st.wrong,
        st.seen ? pct(accuracyOf(st.seen, st.correct)) : '—',
        st.seen ? (st.lastCorrect ? '正确' : '错误') : '未作答',
        fmtTime(st.starredAt), q.explanation || ''
      ];
    });
  }
  function buildRecordWorkbook() {
    const wb = XLSX.utils.book_new();
    const add = (name, header, rows, widths) => {
      const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
      setCols(ws, widths);
      XLSX.utils.book_append_sheet(wb, ws, name);
    };
    add('做题记录', ['序号','答题时间','练习编号','题库','练习方式','原题号','题型','题干','你的答案','正确答案','是否正确','用时(秒)','考点','解析'], attemptRows(), [6,20,18,22,13,8,9,52,11,11,9,9,18,52]);
    add('练习汇总', ['练习编号','开始时间','结束时间','题库','练习方式','题目数','已答','答对','答错','正确率','用时(分钟)','状态'], sessionRows(), [18,20,20,22,20,8,8,8,8,9,11,9]);
    add('错题与易错题', ['题库','原题号','题型','题干','正确答案','考点','作答次数','答错次数','正确率','最近结果','分类','最近作答时间','解析'], memoryRows(), [22,8,9,52,11,18,9,9,9,9,10,20,52]);
    add('重点记忆', ['题库','原题号','题型','题干','正确答案','考点','作答次数','答错次数','正确率','最近结果','标记时间','解析'], starredRows(), [22,8,9,52,11,18,9,9,9,9,20,52]);
    add('考点统计', ['题库','考点','题目数','已练题数','作答次数','答对次数','答错次数','正确率','掌握状态'], pointRows(), [22,24,9,11,11,11,11,10,10]);
    add('题库概览', ['题库名称','题目数','已练题数','作答次数','正确率','导入时间','来源'], bankRows(), [28,9,11,11,10,20,20]);
    return wb;
  }
  function exportXlsxBase64() {
    const wb = buildRecordWorkbook();
    return XLSX.write(wb, { type: 'base64', bookType: 'xlsx', compression: true });
  }
  function exportCsvText() {
    const header = ['序号','答题时间','练习编号','题库','练习方式','原题号','题型','题干','你的答案','正确答案','是否正确','用时(秒)','考点','解析'];
    const rows = [header, ...attemptRows()];
    return '\uFEFF' + rows.map(r => r.map(v => escapeCsvCell(v, ',')).join(',')).join('\r\n') + '\r\n';
  }
  function exportCsvBase64() { return utf8ToBase64(exportCsvText()); }
  function buildJsonExport() {
    return {
      app: '静学刷题', version: '1.5.0', exportedAt: fmtTime(Date.now()), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      summary: globalStats(),
      sheets: {
        '做题记录': [['序号','答题时间','练习编号','题库','练习方式','原题号','题型','题干','你的答案','正确答案','是否正确','用时(秒)','考点','解析'], ...attemptRows()],
        '练习汇总': [['练习编号','开始时间','结束时间','题库','练习方式','题目数','已答','答对','答错','正确率','用时(分钟)','状态'], ...sessionRows()],
        '错题与易错题': [['题库','原题号','题型','题干','正确答案','考点','作答次数','答错次数','正确率','最近结果','分类','最近作答时间','解析'], ...memoryRows()],
        '重点记忆': [['题库','原题号','题型','题干','正确答案','考点','作答次数','答错次数','正确率','最近结果','标记时间','解析'], ...starredRows()],
        '考点统计': [['题库','考点','题目数','已练题数','作答次数','答对次数','答错次数','正确率','掌握状态'], ...pointRows()]
      }
    };
  }
  function exportJsonBase64() { return utf8ToBase64(JSON.stringify(buildJsonExport(), null, 2)); }
  function buildTemplateBase64() {
    const wb = XLSX.utils.book_new();
    const head = ['原题号','题型','题干','正确答案','解析','考点','选项A','选项B','选项C','选项D','选项E'];
    const rows = [
      [1,'单选','刷题时，遇到反复做错的题，最合适的做法是（ ）。','B','错题往往对应知识盲区，整理错题并隔一段时间重新作答，才能把“看懂了”变成“会做了”。','学习方法','直接跳过，以后不再看','整理到错题本，过一段时间重新作答直到弄懂','只把答案抄下来，不思考原因','把相关的题全部删掉',''],
      [2,'多选','以下哪些做法有助于提高做题正确率？','A,B,D,E','认真审题、做完检查、把错题按原因整理、遇到模糊概念及时查证，都有助于减少失误。','学习方法','认真审题，圈出“正确/错误”等关键词','做完后检查单位、范围和限制条件','只追求速度，不看题干','把错题按原因分类整理','遇到模糊概念及时查证'],
      [3,'判断','错题只需要看一遍答案解析，不需要重新作答。','错','重新作答能检验是否真正掌握，仅看解析容易产生“已经会了”的错觉。','学习方法','','','','',''],
      [4,'判断','复习时把同一知识点的题目打乱顺序练习，有助于避免只会按固定顺序回忆。','对','打乱顺序能减少对题目排列位置的依赖，促进更灵活地提取知识。','学习方法','','','','','']
    ];
    const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
    setCols(ws, [8,8,48,12,48,18,20,20,20,20,20]);
    XLSX.utils.book_append_sheet(wb, ws, '导入模板');
    const note = XLSX.utils.aoa_to_sheet([
      ['填写说明'],
      ['1. 题型可填写：单选 / 多选 / 判断；不填写时将根据答案自动判断。'],
      ['2. 正确答案：单选填 A/B/C/D；多选填 A,C 或 ACD；判断填 对 / 错（或 正确 / 错误）。'],
      ['3. 选项数量可扩展到 H 列（选项A—选项H）。'],
      ['4. 解析与考点可留空；考点留空时会按关键词自动归类为“综合知识”或常见建筑考点。'],
      ['5. 支持导入 .xlsx、.xls、.csv、.json、.txt；保留原文件不变，本模板只读示例。']
    ]);
    setCols(note, [96]);
    XLSX.utils.book_append_sheet(wb, note, '填写说明');
    return XLSX.write(wb, { type: 'base64', bookType: 'xlsx', compression: true });
  }

  window.JX = {
    state, init, importFiles, addBankQuestions, deleteBank, createSession, findActiveSession, latestActive, touchSession,
    closeActiveSessions, clearRecords, activeSessionById, submitAnswer, markMastered, setStarred, statsOf,
    wrongList, weakList, masteredList, starredList, bankStats, pointsStats, pointQuestions, globalStats, isWeak,
    typeLabel, typeLabelKey, modeLabel, modeLabelKey, answerDisplay, chosenDisplay,
    fmtTime, fmtDuration, pct, inferPoint, uid, base64ToUtf8, utf8ToBase64,
    parseBase64File, parseTableRows, parseTxt, normalizeRawQuestion, jsonObjectToRaw,
    extractFileText, chunkAiText, aiQuestionsFromContent,
    buildRecordWorkbook, exportXlsxBase64, exportCsvBase64, exportJsonBase64, buildTemplateBase64,
    buildJsonExport
  };
})();
