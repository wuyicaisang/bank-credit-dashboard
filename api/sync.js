const crypto = require('crypto');

const WIKI_TOKEN = process.env.FEISHU_WIKI_TOKEN || 'RK4OwEMAFi9doRk1CKrcF3oqnqg';
const CUST_TABLE_ID = process.env.FEISHU_CUST_TABLE_ID || 'tbl1xeOHVMKZWtsZ';
const TASK_TABLE_ID = process.env.FEISHU_TASK_TABLE_ID || 'tbl4ikfT5LksXLOy';
const SOP_TABLE_ID = process.env.FEISHU_SOP_TABLE_ID || 'tbl3z8jRRIixZST6';

let cachedToken = null;
let tokenExpiresAt = 0;
let cachedAppToken = process.env.FEISHU_APP_TOKEN || null;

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

async function feishuFetch(url, options = {}) {
  const resp = await fetch(url, options);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || (data.code !== undefined && data.code !== 0)) {
    const err = new Error(data.msg || `Feishu API error (${resp.status})`);
    err.code = data.code || resp.status;
    err.feishu = data;
    throw err;
  }
  return data;
}

async function getTenantToken() {
  const appId = process.env.FEISHU_APP_ID;
  const appSecret = process.env.FEISHU_APP_SECRET;
  if (!appId || !appSecret) {
    throw new Error('FEISHU_APP_ID / FEISHU_APP_SECRET not configured');
  }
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
  if (cachedAppToken) return cachedAppToken;
  const data = await feishuFetch(
    `https://open.feishu.cn/open-apis/wiki/v2/spaces/get_node?token=${encodeURIComponent(WIKI_TOKEN)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const objToken = data.data && data.data.node && data.data.node.obj_token;
  if (!objToken) throw new Error('Unable to resolve Bitable obj_token from wiki node');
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
    const pageItems = (data.data && data.data.items) || [];
    items = items.concat(pageItems);
    hasMore = Boolean(data.data && data.data.has_more);
    pageToken = (data.data && data.data.page_token) || '';
  }
  return items;
}

function extractText(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val.map(extractText).filter(Boolean).join('').trim();
  }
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
    const dt = new Date(val + 8 * 3600 * 1000);
    return dt.toISOString().slice(0, 10);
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
      const tplSteps = (sopMap[type] && sopMap[type].steps) || ['步骤1', '步骤2', '步骤3', '步骤4'];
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
  const fields = {
    '客户简称/代号': String(c.name || '').trim(),
    '所属业务条线': c.category || '自有信贷客户',
    '主办客户经理': c.leadOwner || '王子民',
    '客户状态': c.status || '存量授信',
    '授信总额度(万元)': Number(c.creditLimit) || 0,
    '当前用信余额(万元)': Number(c.usedBalance) || 0,
    '常规必办事项': Array.isArray(c.standardTypes) ? c.standardTypes : [],
    '备注说明': String(c.note || '')
  };
  return fields;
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
    '备注': String(t.note || '')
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

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://localhost');
      const action = url.searchParams.get('action') || 'status';

      if (action === 'status') {
        return sendJson(res, 200, {
          ok: true,
          configured: Boolean(process.env.FEISHU_APP_ID && process.env.FEISHU_APP_SECRET),
          pinRequired: Boolean(process.env.TEAM_ACCESS_PIN),
          wikiToken: WIKI_TOKEN
        });
      }

      if (!checkPin(req)) {
        return sendJson(res, 401, { ok: false, error: '团队访问口令无效或未提供' });
      }

      if (action === 'load') {
        const token = await getTenantToken();
        const appToken = await getAppToken(token);
        const [custRecs, taskRecs, sopRecs] = await Promise.all([
          listAllRecords(token, appToken, CUST_TABLE_ID),
          listAllRecords(token, appToken, TASK_TABLE_ID),
          listAllRecords(token, appToken, SOP_TABLE_ID)
        ]);
        const { map: sopTemplates } = mapSopTemplates(sopRecs);
        const customers = mapCustomers(custRecs);
        const tasks = mapTasks(taskRecs, customers, sopTemplates);
        return sendJson(res, 200, {
          ok: true,
          customers,
          tasks,
          sopTemplates,
          syncedAt: new Date().toISOString()
        });
      }

      return sendJson(res, 400, { ok: false, error: `Unknown action: ${action}` });
    }

    if (req.method === 'POST') {
      if (!checkPin(req)) {
        return sendJson(res, 401, { ok: false, error: '团队访问口令无效或未提供' });
      }

      const body = await readJsonBody(req);
      const { action, data } = body || {};
      const token = await getTenantToken();
      const appToken = await getAppToken(token);
      const base = `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(appToken)}/tables`;

      if (action === 'upsert_customer') {
        const fields = buildCustomerFields(data || {});
        const isUpdate = data && typeof data.id === 'string' && data.id.startsWith('rec');
        const endpoint = isUpdate
          ? `${base}/${encodeURIComponent(CUST_TABLE_ID)}/records/${encodeURIComponent(data.id)}`
          : `${base}/${encodeURIComponent(CUST_TABLE_ID)}/records`;
        const resp = await feishuFetch(endpoint, {
          method: isUpdate ? 'PUT' : 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields })
        });
        return sendJson(res, 200, { ok: true, record: resp.data && resp.data.record });
      }

      if (action === 'delete_customer') {
        if (!data || !String(data.id || '').startsWith('rec')) {
          return sendJson(res, 400, { ok: false, error: 'Missing customer record_id' });
        }
        await feishuFetch(`${base}/${encodeURIComponent(CUST_TABLE_ID)}/records/${encodeURIComponent(data.id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        return sendJson(res, 200, { ok: true });
      }

      if (action === 'upsert_task') {
        const sopRecs = await listAllRecords(token, appToken, SOP_TABLE_ID);
        const { idByType } = mapSopTemplates(sopRecs);
        const fields = buildTaskFields(data || {}, idByType);
        const isUpdate = data && typeof data.recordId === 'string' && data.recordId.startsWith('rec');
        const endpoint = isUpdate
          ? `${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/${encodeURIComponent(data.recordId)}`
          : `${base}/${encodeURIComponent(TASK_TABLE_ID)}/records`;
        const resp = await feishuFetch(endpoint, {
          method: isUpdate ? 'PUT' : 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields })
        });
        return sendJson(res, 200, { ok: true, record: resp.data && resp.data.record });
      }

      if (action === 'delete_task') {
        if (!data || !String(data.recordId || '').startsWith('rec')) {
          return sendJson(res, 400, { ok: false, error: 'Missing task record_id' });
        }
        await feishuFetch(`${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/${encodeURIComponent(data.recordId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        return sendJson(res, 200, { ok: true });
      }

      if (action === 'batch_create_tasks') {
        const list = Array.isArray(data && data.tasks) ? data.tasks : [];
        if (!list.length) return sendJson(res, 400, { ok: false, error: 'Empty tasks list' });
        const sopRecs = await listAllRecords(token, appToken, SOP_TABLE_ID);
        const { idByType } = mapSopTemplates(sopRecs);
        const records = list.map((item) => ({ fields: buildTaskFields(item, idByType) }));
        const resp = await feishuFetch(`${base}/${encodeURIComponent(TASK_TABLE_ID)}/records/batch_create`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ records })
        });
        return sendJson(res, 200, { ok: true, records: (resp.data && resp.data.records) || [] });
      }

      return sendJson(res, 400, { ok: false, error: `Unknown POST action: ${action}` });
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
