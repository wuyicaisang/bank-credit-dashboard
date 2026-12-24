# Bank Credit Dashboard (`bank-credit-dashboard`) — Agent Guide

## 1. Project Overview & Stack
A zero-cost, mobile-friendly Corporate Bank Credit Progress Dashboard (PWA) synced two-way with an Enterprise Feishu Bitable.

- `index.html`: Single-file frontend (dark/light theme, SVG charts, responsive desktop + mobile 7-tab bottom navigation).
- `api/sync.js`: Vercel Serverless Function bridging the PWA and Feishu OpenAPI (with `cloud_kv` fallback).
- `sw.js`: Service Worker (network-first shell cache; bump `CACHE_NAME` whenever `index.html` changes).
- `manifest.json` / `icon-192.png` / `icon-512.png`: PWA install metadata and icons.
- `vercel.json`: Deployment config.
- **Deployment**: Pushing to `main` on GitHub automatically triggers a Vercel Hobby production build & deploy.

---

## 2. Strict Security & Privacy Redlines
**ALWAYS follow these rules without exception:**
- **NEVER** commit real customer names, staff/manager real names, loan amounts, Feishu `app_id`, `app_secret`, `app_token`, `wiki_token`, table IDs, or `TEAM_ACCESS_PIN` values into this repository or `AGENTS.md`.
- **NEVER** print, echo, or log `FEISHU_APP_SECRET` in any chat reply, script output, or commit message.
- All real customer data lives exclusively inside Enterprise Feishu Bitable.
- Scripts that interact with Feishu OpenAPI must read credentials strictly from environment variables (`process.env` / `os.environ`) and stay outside git.

---

## 3. Required Environment Variables
Configure these in **Vercel Project Settings** and (for remote agent scripting) in **Antigravity Remote Project → Settings → Environment** (store `FEISHU_APP_SECRET` and `TEAM_ACCESS_PIN` as encrypted **Network secrets**):

| Variable | Purpose |
| :--- | :--- |
| `STORAGE_MODE` | Set to `feishu` to use Enterprise Feishu Bitable |
| `FEISHU_APP_ID` | Enterprise self-built app ID |
| `FEISHU_APP_SECRET` | **Secret** — Enterprise self-built app secret |
| `FEISHU_APP_TOKEN` | Bitable `app_token` |
| `FEISHU_CUST_TABLE_ID` | Table ID for `客户基础台账（一户一档）` |
| `FEISHU_TASK_TABLE_ID` | Table ID for `对公信贷业务进度总表` |
| `FEISHU_SOP_TABLE_ID` | Table ID for `12类对公信贷SOP标准模板表` |
| `TEAM_ACCESS_PIN` | **Secret** — Team access PIN for `/api/sync` |

---

## 4. Enterprise Feishu Bitable Schema
Three tables connected via linked record fields:

### A. `客户基础台账（一户一档）` (`FEISHU_CUST_TABLE_ID`)
Writable fields:
- `客户简称/代号` (Text — customer name)
- `所属业务条线` (SingleSelect: `大客户中心挂钩`, `自有信贷客户`, `票据客户`, `新客户进展`)
- `主办客户经理` (Text/Select)
- `客户状态` (SingleSelect: `存量授信`, `票据活跃`, `储备新客`, `无业务`, `已退出`)
- `授信总额度(万元)` / `当前用信余额(万元)` (Number — omit or `0` if not supplied)
- `常规必办事项` (MultiSelect)
- `备注说明` (Text)
- `一键派发常规任务` (Checkbox)

### B. `对公信贷业务进度总表` (`FEISHU_TASK_TABLE_ID`)
Writable fields:
- `所属客户` (Link array: `[cust_record_id]`)
- `关联SOP模板` (Link array: `[sop_record_id]`)
- `所属业务条线` (SingleSelect)
- `负责客户经理` (Text/Select)
- `具体信贷事项` (SingleSelect — includes `年度评级`, `授信续期`, `押品重评`, `还款付息`, `十二级分类`, `新客申报投放`, etc.)
- `客户简称/代号` (Text)
- `具体事项说明` (Text)
- `启动日期` / `到期时间` / `预计办结时间` (Timestamp in ms, UTC+8 `00:00:00`)
- `当前推进阶段` (SingleSelect: `资料收集`, `尽调核查`, `审查审批`, `放款/出账准备`, `待资料归档`, `已办结`)
- `SOP步骤1` .. `SOP步骤4` (Checkboxes)
- `涉及/贴现金额(万元)` (Number — leave blank/`null` when not provided)
- `循环周期` (SingleSelect: `无（一次性）`, `每月(+1月)`, `每季(+3月)`, `每半年(+6月)`, `每年(+12月)`)
- `备注` (Text)

*(Formula columns such as `到期星期`, `实际应提前办结日`, `距截止剩余天数`, `风险预警等级` are read-only — verify zero `#` / `Error` after writes.)*

### C. `12类对公信贷SOP标准模板表` (`FEISHU_SOP_TABLE_ID`)
- `具体信贷事项` (Text — primary key used to look up `sop_record_id`)
- `默认循环周期` (SingleSelect)
- `SOP步骤1` .. `SOP步骤4` (Text)

---

## 5. Core Business & UI Rules
1. **Quota-Saving Sync Mode**
   - No background 30-second polling (`autoPollTimer` removed).
   - Frontend auto-resyncs on `visibilitychange` only when `>= 10 min` (`VISIBILITY_RESYNC_MS`) has elapsed since last sync.
   - Manual `🔄 立即同步` button appends `&force=1` to bypass server snapshot cache.
   - `api/sync.js` caches the Feishu snapshot for `60s` (`SNAPSHOT_TTL_MS`, invalidated immediately on any POST write) and SOP templates for `1h` (`SOP_CACHE_TTL_MS`).
   - All Bitable queries use `page_size=500` so routine reads fit in one API call per table.
2. **Quarterly Task Scope (Auto-Switching)**
   - Default `periodScope = 'current_q'` automatically detects the calendar quarter (`Q1: 1-3`, `Q2: 4-6`, `Q3: 7-9`, `Q4: 10-12`) and carries over any unfinished prior-quarter overdue tasks so nothing is hidden.
   - Toolbar provides quick toggles: `本季 (YYYY Q#)`, `下季 (YYYY Q#)`, and `全年全量`.
   - `客户全景` (Customer Panorama), `工作量统计` (Workload), and `到期日历` (Calendar) remain full-portfolio across quarters.
3. **Per-Type Alert Windows (`analyzeTask`)**
   - `还款付息` / `贷款到期还本`: **15 days** (`半月临期提醒`).
   - `押品重评` / `年度评级` / `授信续期`: **60 days** (`两月临期提醒`).
   - `十二级分类`: **7 days** before month-end (`月末最后一周`).
   - Only tasks inside their active alert window (or overdue / delayed) appear in the top alert strip and right-hand 督办 panel — no far-future weekend noise.
4. **Workload Scoring Formula (`computeWorkloadData`)**
   - Valid booked customer (`有效管户`): **`+1`**
   - Inactive / exited / settled (`无业务` / `已退出` / `已结清`): **`0`**
   - Routine business types (`年度评级`, `还款付息`/`贷款到期还本`, `授信续期`, `押品重评`): **`+1`** each
   - Active ongoing new project (`储备新客` / `新客户进展` with unfinished `新客申报投放` or `开户与尽调`): **`+2`** per active project **without** also adding `+1` booked-customer `有效管户` (no `1 + 2 = 3` double-counting).
   - `十二级分类`: **`0`** (excluded from workload).
   - Both `按户去重` and `按任务条数` modes ignore archived `已办结` routine duplicates so historical records never inflate workload.
5. **Monthly `十二级分类` Recurrence**
   - When rolling forward (`排下期` / `recur_task`), `十二级分类` always advances to the **last calendar day of the next month** (`nextMonthEndStr` / `nextMonthEndLocal`), with `startDate = dueDate - 7 days`.
6. **Data Integrity**
   - Never fabricate amounts, credit limits, balances, or completion percentages. Leave unprovided numbers blank/`0` and new active tasks at `资料收集` (`0%`).

---

## 6. Verification Checklist Before Pushing
1. Bump `CACHE_NAME` in `sw.js` (e.g. `credit-cmd-v10` → `credit-cmd-v11`) whenever editing `index.html`.
2. Run syntax checks:
   - `node --check api/sync.js`
   - Inline `<script>` syntax check in `index.html` via `new Function(...)` in Node.
3. Scan all tracked files (`git ls-files`) to confirm **zero** real customer names, personal names, tokens, secrets, or PINs are present.
4. Push to `origin main` (if HTTPS resets on Windows, use `git -c http.version=HTTP/1.1 push origin main`).
5. Ensure desktop and `390x844` mobile layouts have zero horizontal overflow.
