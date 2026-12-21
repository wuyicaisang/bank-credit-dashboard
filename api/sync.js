const crypto = require('crypto');

const WIKI_TOKEN = process.env.FEISHU_WIKI_TOKEN || 'RK4OwEMAFi9doRk1CKrcF3oqnqg';
const CUST_TABLE_ID = process.env.FEISHU_CUST_TABLE_ID || 'tbl1xeOHVMKZWtsZ';
const TASK_TABLE_ID = process.env.FEISHU_TASK_TABLE_ID || 'tbl4ikfT5LksXLOy';
const SOP_TABLE_ID = process.env.FEISHU_SOP_TABLE_ID || 'tbl3z8jRRIixZST6';

const KV_STATE_KEY = 'bank_credit_dashboard_state_v1';

const DEFAULT_MEMBERS = ['王子民', '吴春琼', '张中阳', '王思威', '罗俊青', '刘鹏'];

const SOP_STEPS_SEED = {
  '年度评级': ['收集最新财报与审计报告', '核验财务指标与授信模型', '提交大客户中心复核', '完成系统评级生效归档'],
  '授信续期': ['启动续期尽调与额度测算', '撰写授信调查报告', '报送审查审批会议', '落实批复条件并生效'],
  '押品重评': ['委托评估机构现场查勘', '核对重评价值与抵押率', '系统录入重评报告', '完成押品价值重估审批'],
  '还款付息': ['提前通知客户备足资金', '核对结算账户余额', '跟踪扣款或还旧借新', '确认本息结清零逾期'],
  '贷后检查': ['核查资金流向与回单', '实地走访核验经营情况', '撰写贷后检查报告', '系统提交贷后归档'],
  '五级分类/风控': ['排查涉诉与工商舆情', '评估现金流与偿债能力', '提交五级分类认定', '完成风控措施落实'],
  '抵押/保险/年检': ['核查押品保险与他项权证', '督促客户续保或年检', '反洗钱受益所有人核验', '影像资料归档入库'],
  '票据准入': ['核验企业资质与贸易背景', '收集准入基础证照', '提交票据业务准入审批', '开通票据贴现权限'],
  '贴现出账': ['查验票面要素与背书连续', '核对增值税发票与合同', '完成利率定价与审批', '贴现资金出账'],
  '资料归档': ['回收贸易合同与发票原件', '核对发票真伪与查重', '扫描上传影像系统', '纸质档案移交入库'],
  '开户与尽调': ['预约核实经营场地', '协助开立对公结算户', '收集基础尽调资料', '完成初筛与方案拟定'],
  '新客申报投放': ['撰写授信申报材料', '落实担保与审批条件', '签署借款与担保合同', '完成首笔信贷投放'],
  '十二级分类': ['核查本月贷款余额与还本付息情况', '核对企业经营动态与风险信号', '系统填报并提交十二级分类初分', '完成十二级分类认定与归档']
};

function seedChecks(type, doneCount) {
  const list = SOP_STEPS_SEED[type] || SOP_STEPS_SEED['贷后检查'];
  return list.map((text, idx) => ({ text, done: idx < doneCount }));
}

function getSeedState() {
  return {
    members: [...DEFAULT_MEMBERS],
    customers: [
      { id: 'c1', code: 'KH-0001', name: '昆明某省属建工集团（示例）', category: '大客户中心挂钩', leadOwner: '王子民', status: '存量授信', creditLimit: 15000, usedBalance: 11200, standardTypes: ['年度评级', '授信续期', '押品重评', '还款付息', '贷后检查'], note: '核心省属大客户，年均含评级、押品重评、多笔提款及按季结息' },
      { id: 'c2', code: 'KH-0002', name: '某有色金属加工企业（示例）', category: '自有信贷客户', leadOwner: '王思威', status: '存量授信', creditLimit: 6000, usedBalance: 4800, standardTypes: ['授信续期', '还款付息', '贷后检查', '五级分类/风控'], note: '自有存量制造类客户，按季结息并跟踪年底还旧借新' },
      { id: 'c3', code: 'KH-0003', name: '某省属文旅控股集团（示例）', category: '大客户中心挂钩', leadOwner: '罗俊青', status: '存量授信', creditLimit: 12000, usedBalance: 8600, standardTypes: ['年度评级', '押品重评', '还款付息', '贷后检查'], note: '大客户中心挂钩固定资产贷款客户，按季结息' },
      { id: 'c4', code: 'KH-0004', name: '某建材贸易有限公司（示例）', category: '票据客户', leadOwner: '王子民', status: '票据活跃', creditLimit: 5000, usedBalance: 3500, standardTypes: ['票据准入', '贴现出账', '资料归档'], note: '高频银票贴现贸易客户，重点关注贸易背景发票归档' },
      { id: 'c5', code: 'KH-0005', name: '某生物医药科技公司（示例）', category: '自有信贷客户', leadOwner: '吴春琼', status: '存量授信', creditLimit: 5000, usedBalance: 3800, standardTypes: ['年度评级', '授信续期', '还款付息', '贷后检查'], note: '高新技术成长型客户，同步推进授信年审及季度贷后检查' },
      { id: 'c6', code: 'KH-0006', name: '某交通投资集团（示例）', category: '大客户中心挂钩', leadOwner: '张中阳', status: '存量授信', creditLimit: 20000, usedBalance: 14500, standardTypes: ['年度评级', '授信续期', '还款付息', '五级分类/风控'], note: '省属基建平台客户，大客户中心统筹年度评级复核' },
      { id: 'c7', code: 'KH-0007', name: '某现代物流园区公司（示例）', category: '自有信贷客户', leadOwner: '刘鹏', status: '存量授信', creditLimit: 8000, usedBalance: 6200, standardTypes: ['押品重评', '抵押/保险/年检', '还款付息', '贷后检查'], note: '商业地产抵押类客户，重点跟踪年度押品重估与续保' },
      { id: 'c8', code: 'KH-0008', name: '某机电设备制造厂（示例）', category: '票据客户', leadOwner: '吴春琼', status: '票据活跃', creditLimit: 8000, usedBalance: 6800, standardTypes: ['票据准入', '贴现出账', '资料归档'], note: '年末商票保贴与银票批量贴现重点客户' },
      { id: 'c9', code: 'KH-0009', name: '某新能源光伏配套企业（示例）', category: '新客户进展', leadOwner: '张中阳', status: '储备新客', creditLimit: 10000, usedBalance: 0, standardTypes: ['开户与尽调', '新客申报投放'], note: '年末冲刺重点新拓项目贷客户，尚处于申报审批阶段' },
      { id: 'c10', code: 'KH-0010', name: '某食品加工龙头企业（示例）', category: '新客户进展', leadOwner: '刘鹏', status: '储备新客', creditLimit: 5000, usedBalance: 0, standardTypes: ['开户与尽调', '新客申报投放'], note: '首贷重点储备客户，正在推进对公基本户开立及现场尽调' }
    ],
    tasks: [
      { id: 'BG-0001', customerId: 'c1', category: '大客户中心挂钩', owner: '王子民', type: '还款付息', company: '昆明某省属建工集团（示例）', project: '四季度流动资金贷款结息及本金归还', startDate: '2026-12-01', dueDate: '2026-12-20', expectedDate: '2026-12-18', stage: '放款/出账准备', progress: 75, amount: 4200, cycle: '每季(+3月)', checks: seedChecks('还款付息', 3), note: '到期日为周日，务必12月18日周五前核实备付资金' },
      { id: 'BG-0002', customerId: 'c2', category: '自有信贷客户', owner: '王思威', type: '还款付息', company: '某有色金属加工企业（示例）', project: '年末贷款本息到期续作及结息核对', startDate: '2026-12-01', dueDate: '2026-12-18', expectedDate: '2026-12-18', stage: '放款/出账准备', progress: 75, amount: 2800, cycle: '每季(+3月)', checks: seedChecks('还款付息', 3), note: '已确认资金17日到位，周五上午盯紧扣款' },
      { id: 'BG-0003', customerId: 'c3', category: '大客户中心挂钩', owner: '罗俊青', type: '还款付息', company: '某省属文旅控股集团（示例）', project: '固定资产贷款按季结息提醒', startDate: '2026-12-05', dueDate: '2026-12-20', expectedDate: '2026-12-18', stage: '放款/出账准备', progress: 75, amount: 1420, cycle: '每季(+3月)', checks: seedChecks('还款付息', 3), note: '撞周日，需提前至周五前完成资金划转确认' },
      { id: 'BG-0004', customerId: 'c4', category: '票据客户', owner: '王子民', type: '资料归档', company: '某建材贸易有限公司（示例）', project: '银票贴现贸易背景增值税发票补齐归档', startDate: '2026-12-08', dueDate: '2026-12-20', expectedDate: '2026-12-19', stage: '待资料归档', progress: 75, amount: 3500, cycle: '无（一次性）', checks: seedChecks('资料归档', 3), note: '已贴现出账，剩余2张发票待客户周五前送达' },
      { id: 'BG-0005', customerId: 'c5', category: '自有信贷客户', owner: '吴春琼', type: '授信续期', company: '某生物医药科技公司（示例）', project: '综合授信额度年审及续期申报', startDate: '2026-11-25', dueDate: '2026-12-24', expectedDate: '2026-12-23', stage: '审查审批', progress: 50, amount: 5000, cycle: '每年(+12月)', checks: seedChecks('授信续期', 2), note: '已上会待批复，重点跟踪审批进度' },
      { id: 'BG-0006', customerId: 'c6', category: '大客户中心挂钩', owner: '张中阳', type: '年度评级', company: '某交通投资集团（示例）', project: '2026年度客户信用等级复评', startDate: '2026-12-01', dueDate: '2026-12-28', expectedDate: '2026-12-26', stage: '资料收集', progress: 25, amount: 8000, cycle: '每年(+12月)', checks: seedChecks('年度评级', 1), note: '最新审计报告已收齐，待大客户中心复核' },
      { id: 'BG-0007', customerId: 'c7', category: '自有信贷客户', owner: '刘鹏', type: '押品重评', company: '某现代物流园区公司（示例）', project: '抵押商业地产年度价值重估', startDate: '2026-12-02', dueDate: '2026-12-29', expectedDate: '2026-12-28', stage: '尽调核查', progress: 50, amount: 6200, cycle: '每年(+12月)', checks: seedChecks('押品重评', 2), note: '评估公司已完成现场查勘，待出正式重评报告' },
      { id: 'BG-0008', customerId: 'c8', category: '票据客户', owner: '吴春琼', type: '贴现出账', company: '某机电设备制造厂（示例）', project: '年末商票保贴及银票批量贴现', startDate: '2026-12-12', dueDate: '2026-12-22', expectedDate: '2026-12-21', stage: '审查审批', progress: 75, amount: 6800, cycle: '无（一次性）', checks: seedChecks('贴现出账', 3), note: '利率已审批通过，预计下周一出账' },
      { id: 'BG-0009', customerId: 'c9', category: '新客户进展', owner: '张中阳', type: '新客申报投放', company: '某新能源光伏配套企业（示例）', project: '新拓重点客户首笔项目贷款申报', startDate: '2026-11-20', dueDate: '2026-12-30', expectedDate: '2026-12-29', stage: '审查审批', progress: 50, amount: 10000, cycle: '无（一次性）', checks: seedChecks('新客申报投放', 2), note: '年末冲刺重点新客，担保条件落实中' },
      { id: 'BG-0010', customerId: 'c10', category: '新客户进展', owner: '刘鹏', type: '开户与尽调', company: '某食品加工龙头企业（示例）', project: '对公基本户开立及首贷现场尽调', startDate: '2026-12-10', dueDate: '2026-12-26', expectedDate: '2026-12-25', stage: '尽调核查', progress: 25, amount: 5000, cycle: '无（一次性）', checks: seedChecks('开户与尽调', 1), note: '已完成场地核实，下周提交初筛方案' },
      { id: 'BG-0011', customerId: 'c1', category: '大客户中心挂钩', owner: '王子民', type: '年度评级', company: '昆明某省属建工集团（示例）', project: '2026年度大客户中心信用等级年审复评', startDate: '2026-12-01', dueDate: '2026-12-25', expectedDate: '2026-12-24', stage: '尽调核查', progress: 50, amount: 0, cycle: '每年(+12月)', checks: seedChecks('年度评级', 2), note: '同户多事示范：客户总授信在主档去重统计，本任务仅跟踪年度评级' },
      { id: 'BG-0012', customerId: 'c1', category: '大客户中心挂钩', owner: '刘鹏', type: '押品重评', company: '昆明某省属建工集团（示例）', project: '总部办公楼抵押物年度重估（协办跟进评估机构）', startDate: '2026-12-03', dueDate: '2026-12-27', expectedDate: '2026-12-25', stage: '尽调核查', progress: 50, amount: 0, cycle: '每年(+12月)', checks: seedChecks('押品重评', 2), note: '主办王子民/经办刘鹏协同示例；到期日周日已自动提前至12/25周五' },
      { id: 'BG-0013', customerId: 'c1', category: '大客户中心挂钩', owner: '王子民', type: '授信续期', company: '昆明某省属建工集团（示例）', project: '四季度流贷3000万提款放款及授信额度续用', startDate: '2026-12-10', dueDate: '2026-12-22', expectedDate: '2026-12-21', stage: '放款/出账准备', progress: 75, amount: 3000, cycle: '无（一次性）', checks: seedChecks('授信续期', 3), note: '单笔拟放款出账发生额3000万元，7日临期重点盯办' },
      { id: 'BG-0014', customerId: 'c5', category: '自有信贷客户', owner: '吴春琼', type: '贷后检查', company: '某生物医药科技公司（示例）', project: '四季度现场贷后检查及资金回单核验', startDate: '2026-12-05', dueDate: '2026-12-19', expectedDate: '2026-12-18', stage: '尽调核查', progress: 50, amount: 0, cycle: '每季(+3月)', checks: seedChecks('贷后检查', 2), note: '同户多事示范；到期日周六已自动提前至12/18周五' }
    ],
    updatedAt: new Date().toISOString()
  };
}

function getRedisCreds() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || process.env.REDIS_REST_API_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.REDIS_REST_API_TOKEN || '';
  return { url: url.replace(/\/$/, ''), token };
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function checkPin(req) {
  const requiredPin = process.env.TEAM_ACCESS_PIN;
  if (!requiredPin) return true;
  const provided = req.headers['x-team-pin'] || '';
  return timingSafeEqualStr(provided, requiredPin);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function nextCodeNum(list, prefix, field) {
  let maxN = list.length;
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  for (const item of list) {
    const m = re.exec(String((item && item[field]) || ''));
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  return `${prefix}-${String(maxN + 1).padStart(4, '0')}`;
}

function addMonthsStr(dateStr, months) {
  const norm = String(dateStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(norm)) return '2027-01-17';
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const origD = dt.getUTCDate();
  dt.setUTCMonth(dt.getUTCMonth() + months);
  if (dt.getUTCDate() !== origD) dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}

function addDaysStr(dateStr, days) {
  const norm = String(dateStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(norm)) return '2027-01-01';
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function nextMonthEndStr(dateStr) {
  const norm = String(dateStr || '').slice(0, 10);
  const [y, m] = /^\d{4}-\d{2}-\d{2}$/.test(norm) ? norm.split('-').map(Number) : [2026, 12];
  // Last day of (month + 1): day 0 of (m + 1) in 0-indexed UTC month
  const dt = new Date(Date.UTC(y, m + 1, 0));
  return dt.toISOString().slice(0, 10);
}

function suggestWorkdayStr(dateStr) {
  const norm = String(dateStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(norm)) return norm;
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.getUTCDay();
  if (wd === 0) dt.setUTCDate(dt.getUTCDate() - 2);
  else if (wd === 6) dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/* ==================== Cloud KV Mode ==================== */
async function redisCmd(args) {
  const { url, token } = getRedisCreds();
  if (!url || !token) throw new Error('Upstash Redis REST env vars not configured');
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) {
    throw new Error(data.error || `Redis REST error (${resp.status})`);
  }
  return data.result;
}

async function loadKvState() {
  const raw = await redisCmd(['GET', KV_STATE_KEY]);
  if (!raw) {
    const seed = getSeedState();
    await redisCmd(['SET', KV_STATE_KEY, JSON.stringify(seed)]);
    return seed;
  }
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.tasks)) {
      const seed = getSeedState();
      await redisCmd(['SET', KV_STATE_KEY, JSON.stringify(seed)]);
      return seed;
    }
    if (!Array.isArray(parsed.members) || !parsed.members.length) {
      parsed.members = [...DEFAULT_MEMBERS];
    }
    return parsed;
  } catch (e) {
    const seed = getSeedState();
    await redisCmd(['SET', KV_STATE_KEY, JSON.stringify(seed)]);
    return seed;
  }
}

async function saveKvState(state) {
  state.updatedAt = new Date().toISOString();
  await redisCmd(['SET', KV_STATE_KEY, JSON.stringify(state)]);
  return state;
}

async function handleKvGet(action, res) {
  if (action === 'load') {
    const st = await loadKvState();
    return sendJson(res, 200, {
      ok: true,
      mode: 'cloud_kv',
      customers: st.customers,
      tasks: st.tasks,
      members: st.members,
      sopTemplates: SOP_STEPS_SEED,
      syncedAt: st.updatedAt || new Date().toISOString()
    });
  }
  return sendJson(res, 400, { ok: false, error: `Unknown action: ${action}` });
}

async function handleKvPost(action, data, res) {
  const state = await loadKvState();

  if (action === 'upsert_customer') {
    const c = data || {};
    const name = String(c.name || '').trim();
    if (!name) return sendJson(res, 400, { ok: false, error: '客户名称不能为空' });
    const idx = c.id ? state.customers.findIndex((x) => x.id === c.id) : -1;
    if (idx >= 0) {
      const updated = {
        ...state.customers[idx],
        code: c.code || state.customers[idx].code,
        name,
        category: c.category || state.customers[idx].category,
        leadOwner: c.leadOwner || state.customers[idx].leadOwner,
        status: c.status || state.customers[idx].status,
        creditLimit: Number(c.creditLimit) || 0,
        usedBalance: Number(c.usedBalance) || 0,
        standardTypes: Array.isArray(c.standardTypes) ? c.standardTypes : [],
        note: String(c.note || '')
      };
      state.customers[idx] = updated;
      state.tasks.forEach((t) => {
        if (t.customerId === updated.id) {
          t.company = updated.name;
          t.category = updated.category;
        }
      });
    } else {
      state.customers.unshift({
        id: 'c_' + Date.now(),
        code: c.code || nextCodeNum(state.customers, 'KH', 'code'),
        name,
        category: c.category || '自有信贷客户',
        leadOwner: c.leadOwner || '王子民',
        status: c.status || '存量授信',
        creditLimit: Number(c.creditLimit) || 0,
        usedBalance: Number(c.usedBalance) || 0,
        standardTypes: Array.isArray(c.standardTypes) ? c.standardTypes : [],
        note: String(c.note || '')
      });
    }
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'delete_customer') {
    const cid = data && data.id;
    state.customers = state.customers.filter((x) => x.id !== cid);
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'upsert_task') {
    const t = data || {};
    const targetId = t.id || t.recordId;
    const idx = targetId ? state.tasks.findIndex((x) => x.id === targetId || (x.recordId && x.recordId === targetId)) : -1;
    const cust = state.customers.find((c) => c.id === t.customerId || c.name === t.company);
    const checks = Array.isArray(t.checks) && t.checks.length ? t.checks : seedChecks(t.type, Math.round(((Number(t.progress) || 0) / 100) * 4));
    let stage = t.stage === '已完成' ? '已办结' : (t.stage || '资料收集');
    let progress = Number(t.progress);
    if (Number.isNaN(progress)) progress = Math.round((checks.filter((x) => x.done).length / Math.max(1, checks.length)) * 100);
    if (stage === '已办结') progress = 100;
    if (progress >= 100) { progress = 100; stage = '已办结'; }

    if (idx >= 0) {
      state.tasks[idx] = {
        ...state.tasks[idx],
        customerId: cust ? cust.id : (t.customerId || state.tasks[idx].customerId),
        category: t.category || (cust && cust.category) || state.tasks[idx].category,
        owner: t.owner || state.tasks[idx].owner,
        type: t.type || state.tasks[idx].type,
        company: cust ? cust.name : (t.company || state.tasks[idx].company),
        project: String(t.project || state.tasks[idx].project),
        startDate: t.startDate || state.tasks[idx].startDate,
        dueDate: t.dueDate || state.tasks[idx].dueDate,
        expectedDate: t.expectedDate || t.dueDate || state.tasks[idx].expectedDate,
        stage,
        progress,
        amount: Number(t.amount) || 0,
        cycle: t.cycle || '无（一次性）',
        checks,
        note: String(t.note != null ? t.note : (state.tasks[idx].note || ''))
      };
    } else {
      const todayCn = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
      state.tasks.push({
        id: nextCodeNum(state.tasks, 'BG', 'id'),
        customerId: cust ? cust.id : (t.customerId || ''),
        category: t.category || (cust && cust.category) || '自有信贷客户',
        owner: t.owner || (cust && cust.leadOwner) || '王子民',
        type: t.type || '贷后检查',
        company: cust ? cust.name : (t.company || '未指定客户'),
        project: String(t.project || '常规推进事项'),
        startDate: t.startDate || todayCn,
        dueDate: t.dueDate || addDaysStr(todayCn, 7),
        expectedDate: t.expectedDate || t.dueDate || addDaysStr(todayCn, 6),
        stage,
        progress,
        amount: Number(t.amount) || 0,
        cycle: t.cycle || '无（一次性）',
        checks,
        note: String(t.note || '')
      });
    }
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'delete_task') {
    const targetId = data && (data.id || data.recordId);
    state.tasks = state.tasks.filter((x) => x.id !== targetId && x.recordId !== targetId);
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'batch_create_tasks') {
    const list = Array.isArray(data && data.tasks) ? data.tasks : [];
    for (const item of list) {
      const cust = state.customers.find((c) => c.id === item.customerId || c.name === item.company);
      state.tasks.push({
        id: nextCodeNum(state.tasks, 'BG', 'id'),
        customerId: cust ? cust.id : (item.customerId || ''),
        category: item.category || (cust && cust.category) || '自有信贷客户',
        owner: item.owner || (cust && cust.leadOwner) || '王子民',
        type: item.type || '年度评级',
        company: cust ? cust.name : (item.company || '未指定客户'),
        project: String(item.project || '例行维护任务'),
        startDate: item.startDate,
        dueDate: item.dueDate,
        expectedDate: item.expectedDate || item.dueDate,
        stage: item.stage || '资料收集',
        progress: Number(item.progress) || 0,
        amount: Number(item.amount) || 0,
        cycle: item.cycle || '无（一次性）',
        checks: Array.isArray(item.checks) ? item.checks : seedChecks(item.type, 0),
        note: String(item.note || '')
      });
    }
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'recur_task') {
    const targetId = data && (data.id || data.recordId);
    const cyc = (data && data.cycle) || '每季(+3月)';
    const t = state.tasks.find((x) => x.id === targetId || (x.recordId && x.recordId === targetId));
    if (!t) return sendJson(res, 404, { ok: false, error: 'Task not found' });
    t.progress = 100;
    t.stage = '已办结';
    t.cycle = cyc;
    if (Array.isArray(t.checks)) t.checks.forEach((c) => { c.done = true; });

    const months = cyc.includes('1月') ? 1 : (cyc.includes('3月') ? 3 : (cyc.includes('6月') ? 6 : 12));
    const is12Class = t.type === '十二级分类';
    const nextDue = is12Class ? nextMonthEndStr(t.dueDate) : addMonthsStr(t.dueDate, months);
    const suggest = is12Class ? nextDue : suggestWorkdayStr(nextDue);
    state.tasks.push({
      id: nextCodeNum(state.tasks, 'BG', 'id'),
      customerId: t.customerId,
      category: t.category,
      owner: t.owner,
      type: t.type,
      company: t.company,
      project: String(t.project || '').replace('（下期）', '') + '（下期）',
      startDate: addDaysStr(nextDue, is12Class ? -7 : -30),
      dueDate: nextDue,
      expectedDate: suggest,
      stage: '资料收集',
      progress: 0,
      amount: Number(t.amount) || 0,
      cycle: cyc,
      checks: seedChecks(t.type, 0),
      note: is12Class
        ? '由上期顺延至下月底前完成（月末最后一周提醒，不计入工作量）'
        : (suggest !== nextDue ? `由上期顺延生成；下期撞周末，自动提前至${suggest}` : '由上期顺延生成')
    });
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'save_members') {
    const list = Array.isArray(data && data.members) ? data.members.filter(Boolean) : [];
    if (!list.length) return sendJson(res, 400, { ok: false, error: '至少保留一位成员' });
    state.members = Array.from(new Set(list));
    const saved = await saveKvState(state);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  if (action === 'replace_state') {
    if (data && data.restoreDemo) {
      const saved = await saveKvState(getSeedState());
      return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
    }
    const nextState = {
      customers: Array.isArray(data && data.customers) ? data.customers : state.customers,
      tasks: Array.isArray(data && data.tasks) ? data.tasks : state.tasks,
      members: Array.isArray(data && data.members) && data.members.length ? data.members : state.members
    };
    const saved = await saveKvState(nextState);
    return sendJson(res, 200, { ok: true, mode: 'cloud_kv', customers: saved.customers, tasks: saved.tasks, members: saved.members, syncedAt: saved.updatedAt });
  }

  return sendJson(res, 400, { ok: false, error: `Unknown POST action: ${action}` });
}

/* ==================== Feishu Enterprise Bitable Mode ==================== */
const SOP_CACHE_TTL_MS = 60 * 60 * 1000;
const SNAPSHOT_TTL_MS = 60 * 1000;
let cachedToken = null;
let tokenExpiresAt = 0;
let cachedAppToken = process.env.FEISHU_APP_TOKEN || null;
let cachedSop = null;
let cachedSnapshot = null;

async function feishuFetch(url, options = {}) {
  const resp = await fetch(url, options);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || (data.code !== undefined && data.code !== 0)) {
    const err = new Error(data.msg || `Feishu API error (${resp.status})`);
    err.code = data.code || resp.status;
    throw err;
  }
  return data;
}

async function getTenantToken() {
  const appId = process.env.FEISHU_APP_ID;
  const appSecret = process.env.FEISHU_APP_SECRET;
  if (!appId || !appSecret) throw new Error('FEISHU_APP_ID / FEISHU_APP_SECRET not configured');
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt) return cachedToken;
  const data = await feishuFetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret })
  });
  cachedToken = data.tenant_access_token;
  tokenExpiresAt = now + Math.max(60, (data.expire || 7200) - 180) * 1000;
  return cachedToken;
}

async function getAppToken(token) {
  if (process.env.FEISHU_APP_TOKEN) return process.env.FEISHU_APP_TOKEN;
  if (cachedAppToken) return cachedAppToken;
  const data = await feishuFetch(`https://open.feishu.cn/open-apis/wiki/v2/spaces/get_node?token=${encodeURIComponent(WIKI_TOKEN)}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const objToken = data.data && data.data.node && data.data.node.obj_token;
  if (!objToken) throw new Error('Unable to resolve Bitable app_token');
  cachedAppToken = objToken;
  return cachedAppToken;
}

async function listAllRecords(token, appToken, tableId) {
  let items = [];
  let pageToken = '';
  let hasMore = true;
  while (hasMore) {
    const qs = new URLSearchParams({ page_size: '500' });
    if (pageToken) qs.set('page_token', pageToken);
    const data = await feishuFetch(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(appToken)}/tables/${encodeURIComponent(tableId)}/records?${qs.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    items = items.concat((data.data && data.data.items) || []);
    hasMore = Boolean(data.data && data.data.has_more);
    pageToken = (data.data && data.data.page_token) || '';
  }
  return items;
}

function extractText(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) return val.map(extractText).filter(Boolean).join('').trim();
  if (typeof val === 'object') {
    if (typeof val.text === 'string') return val.text.trim();
    if (typeof val.name === 'string') return val.name.trim();
    if (Array.isArray(val.value)) return extractText(val.value);
    if (val.value != null) return extractText(val.value);
  }
  return '';
}

function extractArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(extractText).filter(Boolean);
  const s = extractText(val);
  return s ? s.split(/[,，]/).map((x) => x.trim()).filter(Boolean) : [];
}

function extractLinkIds(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    const ids = [];
    for (const item of val) {
      if (typeof item === 'string' && item.startsWith('rec')) ids.push(item);
      else if (item && Array.isArray(item.record_ids)) ids.push(...item.record_ids);
      else if (item && typeof item.record_id === 'string') ids.push(item.record_id);
    }
    return ids;
  }
  if (typeof val === 'object') {
    if (Array.isArray(val.link_record_ids)) return val.link_record_ids;
    if (Array.isArray(val.record_ids)) return val.record_ids;
  }
  return [];
}

function msToDateStr(val) {
  if (val == null || val === '') return '';
  if (typeof val === 'string') {
    const norm = val.replace(/\//g, '-').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(norm)) return norm.slice(0, 10);
    const n = Number(val);
    if (!Number.isNaN(n) && n > 1000000000) val = n;
    else return '';
  }
  if (typeof val === 'number') {
    return new Date(val + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }
  if (typeof val === 'object' && val.value != null) return msToDateStr(val.value);
  return '';
}

function dateStrToMs(str) {
  if (!str) return null;
  const norm = String(str).replace(/\//g, '-').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(norm)) return null;
  return new Date(`${norm}T00:00:00+08:00`).getTime();
}

function mapSopTemplates(records) {
  const map = {};
  const idByType = {};
  for (const r of records) {
    const f = r.fields || {};
    const type = extractText(f['具体信贷事项']);
    if (!type) continue;
    idByType[type] = r.record_id;
    map[type] = {
      recordId: r.record_id,
      category: extractText(f['所属业务条线']),
      steps: [
        extractText(f['SOP步骤1']),
        extractText(f['SOP步骤2']),
        extractText(f['SOP步骤3']),
        extractText(f['SOP步骤4'])
      ].filter(Boolean),
      cycle: extractText(f['默认循环周期']) || '无（一次性）'
    };
  }
  return { map, idByType };
}

function mapCustomers(records) {
  return records
    .map((r) => {
      const f = r.fields || {};
      const name = extractText(f['客户简称/代号']);
      if (!name) return null;
      return {
        id: r.record_id,
        code: extractText(f['客户编号']) || r.record_id.slice(-6),
        name,
        category: extractText(f['所属业务条线']) || '自有信贷客户',
        leadOwner: extractText(f['主办客户经理']) || '王子民',
        status: extractText(f['客户状态']) || '存量授信',
        creditLimit: Number(f['授信总额度(万元)']) || 0,
        usedBalance: Number(f['当前用信余额(万元)']) || 0,
        standardTypes: extractArray(f['常规必办事项']),
        note: extractText(f['备注说明'])
      };
    })
    .filter(Boolean);
}

function mapTasks(records, customers, sopMap) {
  const custById = new Map(customers.map((c) => [c.id, c]));
  const custByName = new Map(customers.map((c) => [c.name, c]));
  return records
    .map((r) => {
      const f = r.fields || {};
      const linkCustIds = extractLinkIds(f['所属客户']);
      const linkedCust = linkCustIds.length ? custById.get(linkCustIds[0]) : null;
      const rawCompany = extractText(f['客户简称/代号']);
      const matchedCust = linkedCust || custByName.get(rawCompany) || null;
      const company = (matchedCust && matchedCust.name) || rawCompany;
      const type = extractText(f['具体信贷事项']) || '贷后检查';
      const project = extractText(f['具体事项说明']);
      if (!company && !project) return null;

      const s1 = Boolean(f['SOP步骤1']);
      const s2 = Boolean(f['SOP步骤2']);
      const s3 = Boolean(f['SOP步骤3']);
      const s4 = Boolean(f['SOP步骤4']);
      const tplSteps = (sopMap[type] && sopMap[type].steps) || SOP_STEPS_SEED[type] || ['步骤1', '步骤2', '步骤3', '步骤4'];
      const doneFlags = [s1, s2, s3, s4];
      const checks = tplSteps.map((text, idx) => ({ text, done: Boolean(doneFlags[idx]) }));
      const progress = Math.round((doneFlags.filter(Boolean).length / 4) * 100);

      return {
        recordId: r.record_id,
        id: extractText(f['任务编号']) || r.record_id,
        customerId: matchedCust ? matchedCust.id : (linkCustIds[0] || ''),
        category: extractText(f['所属业务条线']) || (matchedCust && matchedCust.category) || '自有信贷客户',
        owner: extractText(f['负责客户经理']) || (matchedCust && matchedCust.leadOwner) || '王子民',
        type,
        company: company || '未指定客户',
        project: project || `${type}推进`,
        startDate: msToDateStr(f['启动日期']),
        dueDate: msToDateStr(f['到期时间']),
        expectedDate: msToDateStr(f['预计办结时间']) || msToDateStr(f['到期时间']),
        stage: extractText(f['当前推进阶段']) || '资料收集',
        progress,
        amount: Number(f['涉及/贴现金额(万元)']) || 0,
        cycle: extractText(f['循环周期']) || '无（一次性）',
        checks,
        note: extractText(f['备注'])
      };
    })
    .filter(Boolean);
}

function buildCustomerFields(c) {
  return {
    '客户简称/代号': String(c.name || '').trim(),
    '所属业务条线': c.category || '自有信贷客户',
    '主办客户经理': c.leadOwner || '王子民',
    '客户状态': c.status || '存量授信',
    '授信总额度(万元)': Number(c.creditLimit) || 0,
    '当前用信余额(万元)': Number(c.usedBalance) || 0,
    '常规必办事项': Array.isArray(c.standardTypes) ? c.standardTypes : [],
    '备注说明': String(c.note || '')
  };
}

function buildTaskFields(t, sopIdByType) {
  const checks = Array.isArray(t.checks) ? t.checks : [];
  const fields = {
    '所属业务条线': t.category || '自有信贷客户',
    '负责客户经理': t.owner || '王子民',
    '具体信贷事项': t.type || '贷后检查',
    '客户简称/代号': String(t.company || ''),
    '具体事项说明': String(t.project || ''),
    '当前推进阶段': t.stage === '已完成' ? '已办结' : (t.stage || '资料收集'),
    'SOP步骤1': Boolean(checks[0] && checks[0].done),
    'SOP步骤2': Boolean(checks[1] && checks[1].done),
    'SOP步骤3': Boolean(checks[2] && checks[2].done),
    'SOP步骤4': Boolean(checks[3] && checks[3].done),
    '循环周期': t.cycle || '无（一次性）',
    '备注': String(t.note != null ? t.note : '')
  };
  if (t.customerId && String(t.customerId).startsWith('rec')) {
    fields['所属客户'] = [t.customerId];
  }
  const sopRecId = sopIdByType && sopIdByType[t.type];
  if (sopRecId) {
    fields['关联SOP模板'] = [sopRecId];
  }
  const sMs = dateStrToMs(t.startDate);
  const dMs = dateStrToMs(t.dueDate);
  const eMs = dateStrToMs(t.expectedDate);
  if (sMs !== null) fields['启动日期'] = sMs;
  if (dMs !== null) fields['到期时间'] = dMs;
  if (eMs !== null) fields['预计办结时间'] = eMs;
  const amt = Number(t.amount);
  fields['涉及/贴现金额(万元)'] = amt > 0 ? amt : null;
  return fields;
}

async function getCachedSopTemplates(token, appToken, force = false) {
  const now = Date.now();
  if (!force && cachedSop && (now - cachedSop.fetchedAt < SOP_CACHE_TTL_MS)) {
    return cachedSop;
  }
  const sopRecs = await listAllRecords(token, appToken, SOP_TABLE_ID);
  const { map: sopTemplates, idByType } = mapSopTemplates(sopRecs);
  cachedSop = { fetchedAt: now, sopTemplates, idByType };
  return cachedSop;
}

async function loadFeishuSnapshot(token, appToken, forceSop = false) {
  const [custRecs, taskRecs, sop] = await Promise.all([
    listAllRecords(token, appToken, CUST_TABLE_ID),
    listAllRecords(token, appToken, TASK_TABLE_ID),
    getCachedSopTemplates(token, appToken, forceSop)
  ]);
  const customers = mapCustomers(custRecs);
  const tasks = mapTasks(taskRecs, customers, sop.sopTemplates);
  cachedSnapshot = {
    fetchedAt: Date.now(),
    syncedAt: new Date().toISOString(),
    customers,
    tasks,
    sopTemplates: sop.sopTemplates,
    idByType: sop.idByType
  };
  return { ...cachedSnapshot, taskRecs };
}

async function handleFeishuGet(action, res, opts = {}) {
  if (action !== 'load') return sendJson(res, 400, { ok: false, error: `Unknown action: ${action}` });
  const { force = false } = opts;
  if (!force && cachedSnapshot && (Date.now() - cachedSnapshot.fetchedAt < SNAPSHOT_TTL_MS)) {
    return sendJson(res, 200, {
      ok: true,
      mode: 'feishu',
      customers: cachedSnapshot.customers,
      tasks: cachedSnapshot.tasks,
      sopTemplates: cachedSnapshot.sopTemplates,
      syncedAt: cachedSnapshot.syncedAt,
      fromCache: true
    });
  }
  const token = await getTenantToken();
  const appToken = await getAppToken(token);
  const snap = await loadFeishuSnapshot(token, appToken, false);
  return sendJson(res, 200, {
    ok: true,
    mode: 'feishu',
    customers: snap.customers,
    tasks: snap.tasks,
    sopTemplates: snap.sopTemplates,
    syncedAt: snap.syncedAt,
    fromCache: false
  });
}

async function handleFeishuPost(action, data, res) {
  const token = await getTenantToken();
  const appToken = await getAppToken(token);
  const base = `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(appToken)}/tables`;

  if (action === 'upsert_customer') {
    const c = data || {};
    const fields = buildCustomerFields(c);
    const isUpdate = typeof c.id === 'string' && c.id.startsWith('rec');
    const endpoint = isUpdate
      ? `${base}/${encodeURIComponent(CUST_TABLE_ID)}/records/${encodeURIComponent(c.id)}`
      : `${base}/${encodeURIComponent(CUST_TABLE_ID)}/records`;
    await feishuFetch(endpoint, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });
  } else if (action === 'delete_customer') {
    if (!data || !String(data.id || '').startsWith('rec')) {
      return sendJson(res, 400, { ok: false, error: 'Missing customer record_id' });
    }
    await feishuFetch(`${base}/${encodeURIComponent(CUST_TABLE_ID)}/records/${encodeURIComponent(data.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  } else if (action === 'upsert_task') {
    const { idByType } = await getCachedSopTemplates(token, appToken, false);
    const t = data || {};
    const fields = buildTaskFields(t, idByType);
    const isUpdate = typeof t.recordId === 'string' && t.recordId.startsWith('rec');
    const endpoint = isUpdate
      ? `${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/${encodeURIComponent(t.recordId)}`
      : `${base}/${encodeURIComponent(TASK_TABLE_ID)}/records`;
    await feishuFetch(endpoint, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });
  } else if (action === 'delete_task') {
    const recId = data && (data.recordId || data.id);
    if (!recId || !String(recId).startsWith('rec')) {
      return sendJson(res, 400, { ok: false, error: 'Missing task record_id' });
    }
    await feishuFetch(`${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/${encodeURIComponent(recId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  } else if (action === 'batch_create_tasks') {
    const list = Array.isArray(data && data.tasks) ? data.tasks : [];
    if (!list.length) return sendJson(res, 400, { ok: false, error: 'Empty tasks list' });
    const { idByType } = await getCachedSopTemplates(token, appToken, false);
    const records = list.map((item) => ({ fields: buildTaskFields(item, idByType) }));
    await feishuFetch(`${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/batch_create`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ records })
    });
  } else if (action === 'recur_task') {
    const recId = data && (data.recordId || data.id);
    const cyc = (data && data.cycle) || '每季(+3月)';
    const snapBefore = await loadFeishuSnapshot(token, appToken);
    const t = snapBefore.tasks.find((x) => x.recordId === recId || x.id === recId);
    if (!t) return sendJson(res, 404, { ok: false, error: 'Task not found in Feishu' });

    const doneTask = {
      ...t,
      stage: '已办结',
      cycle: cyc,
      checks: [0, 1, 2, 3].map((i) => ({ text: (t.checks[i] && t.checks[i].text) || '', done: true }))
    };
    await feishuFetch(`${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/${encodeURIComponent(t.recordId)}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: buildTaskFields(doneTask, snapBefore.idByType) })
    });

    const months = cyc.includes('1月') ? 1 : (cyc.includes('3月') ? 3 : (cyc.includes('6月') ? 6 : 12));
    const is12Class = t.type === '十二级分类';
    const nextDue = is12Class ? nextMonthEndStr(t.dueDate) : addMonthsStr(t.dueDate, months);
    const suggest = is12Class ? nextDue : suggestWorkdayStr(nextDue);
    const nextTask = {
      customerId: t.customerId,
      category: t.category,
      owner: t.owner,
      type: t.type,
      company: t.company,
      project: String(t.project || '').replace('（下期）', '') + '（下期）',
      startDate: addDaysStr(nextDue, is12Class ? -7 : -30),
      dueDate: nextDue,
      expectedDate: suggest,
      stage: '资料收集',
      amount: t.amount,
      cycle: cyc,
      checks: seedChecks(t.type, 0),
      note: is12Class
        ? '由上期顺延至下月底前完成（月末最后一周提醒，不计入工作量）'
        : (suggest !== nextDue ? `由上期顺延生成；下期撞周末，自动提前至${suggest}` : '由上期顺延生成')
    };
    await feishuFetch(`${base}/${encodeURIComponent(TASK_TABLE_ID)}/records`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: buildTaskFields(nextTask, snapBefore.idByType) })
    });
  } else {
    return sendJson(res, 400, { ok: false, error: `Unknown POST action: ${action}` });
  }

  cachedSnapshot = null;
  const snap = await loadFeishuSnapshot(token, appToken, false);
  return sendJson(res, 200, {
    ok: true,
    mode: 'feishu',
    customers: snap.customers,
    tasks: snap.tasks,
    sopTemplates: snap.sopTemplates,
    syncedAt: snap.syncedAt,
    fromCache: false
  });
}

module.exports = async (req, res) => {
  try {
    const redis = getRedisCreds();
    const hasFeishu = Boolean(process.env.FEISHU_APP_ID && process.env.FEISHU_APP_SECRET);
    const mode = (process.env.STORAGE_MODE === 'feishu' && hasFeishu)
      ? 'feishu'
      : ((redis.url && redis.token) ? 'cloud_kv' : (hasFeishu ? 'feishu' : 'none'));

    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://localhost');
      const action = url.searchParams.get('action') || 'status';

      if (action === 'status') {
        return sendJson(res, 200, {
          ok: true,
          configured: mode !== 'none',
          mode,
          pinRequired: Boolean(process.env.TEAM_ACCESS_PIN),
          wikiToken: WIKI_TOKEN
        });
      }

      if (!checkPin(req)) {
        return sendJson(res, 401, { ok: false, error: '团队访问口令无效或未提供' });
      }

      const force = url.searchParams.get('force') === '1';
      if (mode === 'feishu') return await handleFeishuGet(action, res, { force });
      if (mode === 'cloud_kv') return await handleKvGet(action, res);
      return sendJson(res, 500, { ok: false, error: 'No cloud storage backend configured' });
    }

    if (req.method === 'POST') {
      if (!checkPin(req)) {
        return sendJson(res, 401, { ok: false, error: '团队访问口令无效或未提供' });
      }
      const body = await readJsonBody(req);
      const { action, data } = body || {};
      if (mode === 'feishu') return await handleFeishuPost(action, data, res);
      if (mode === 'cloud_kv') return await handleKvPost(action, data, res);
      return sendJson(res, 501, { ok: false, error: 'No cloud storage backend configured' });
    }

    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err.message || 'Server error',
      code: err.code || 500
    });
  }
};
