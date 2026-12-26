// Issue pace report for haxtheweb/issues: how many issues were opened and
// closed, by window, year, month and label. Plain scripting, no AI.
//
//   node scripts/issue-pace.mjs             fetch issues, write the report
//   node scripts/issue-pace.mjs --cached    use the ./fetch_issues.sh cache
//   node scripts/issue-pace.mjs --last-month
//                                           report as of the end of last month
//   node scripts/issue-pace.mjs --as-of 2026-11-30T19:42:00Z
//                                           report as of a past moment
//   node scripts/issue-pace.mjs --dry-run   print the report, write nothing
//
// Writes reports/<date>-issue-pace.md and the Quick Stats block of
// README_ISSUES.md. It only reads from GitHub. The repo is public, so
// GITHUB_TOKEN is optional (it raises the API rate limit).
//
// Rules the numbers follow:
// - days and months are UTC; the report date is the US Eastern date
// - "last N days" starts at midnight UTC, N days before the report date
// - pull requests are not issues and are never counted
// - --as-of uses each issue's latest close date and current labels, so an
//   issue that was closed, reopened and closed again counts once, at the last
//   close
//
// Issue titles come from other people, so they are data: tags and links in
// them are neutralized. Node built-ins only.
import fs from 'node:fs'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const REPO = 'haxtheweb/issues'
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CACHE = `${ROOT}issues_data/latest_issues.json`
const README = `${ROOT}README_ISSUES.md`
const START = '<!-- issue-stats:start (written by scripts/issue-pace.mjs) -->'
const END = '<!-- issue-stats:end -->'
const DAY = 24 * 60 * 60 * 1000
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December']

const num = (value) => value.toLocaleString('en-US')
const iso = (time) => new Date(time).toISOString()
const day = (time) => iso(time).slice(0, 10)
const month = (time) => iso(time).slice(0, 7)
const year = (time) => iso(time).slice(0, 4)
const monthName = (key) => `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`
const eastern = (time) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(time)

export function safeTitle(title) {
  return String(title).replace(/\s+/g, ' ').trim()
    .replace(/</g, '&lt;').replace(/\]\(/g, ']\\(')
}

function countBy(items, key) {
  const counts = new Map()
  for (const item of items) {
    for (const k of [key(item)].flat()) counts.set(k, (counts.get(k) || 0) + 1)
  }
  return counts
}

async function fetchIssues() {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'hax-issue-pace' }
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const byNumber = new Map()
  for (let page = 1; ; page++) {
    const url = `https://api.github.com/repos/${REPO}/issues?state=all&sort=created&direction=asc&per_page=100&page=${page}`
    const response = await fetch(url, { headers })
    if (!response.ok) throw new Error(`GET ${url} -> ${response.status}: ${(await response.text()).slice(0, 300)}`)
    const items = await response.json()
    for (const item of items) {
      if (item.pull_request) continue
      byNumber.set(item.number, {
        number: item.number,
        title: item.title,
        createdAt: item.created_at,
        closedAt: item.closed_at,
        stateReason: item.state_reason,
        labels: item.labels,
      })
    }
    if (items.length < 100) break
  }
  return [...byNumber.values()]
}

// everything the report says, as numbers; asOf is exclusive
export function computeStats(source, asOf) {
  const issues = source
    .map((i) => ({
      number: i.number,
      title: i.title,
      labels: (i.labels || []).map((l) => l.name),
      reason: String(i.stateReason || '').toLowerCase(),
      opened: Date.parse(i.createdAt),
      closed: i.closedAt ? Date.parse(i.closedAt) : null,
    }))
    .filter((i) => i.opened < asOf)
    .map((i) => (i.closed !== null && i.closed >= asOf ? { ...i, closed: null } : i))
  if (!issues.length) throw new Error('no issues to report on')
  const closed = issues.filter((i) => i.closed !== null).sort((a, b) => b.closed - a.closed)
  const date = eastern(asOf)
  const thisYear = year(asOf - 1)
  const yearStart = Date.parse(`${thisYear}-01-01T00:00:00Z`)
  const since = (start) => ({
    closed: closed.filter((i) => i.closed >= start),
    opened: issues.filter((i) => i.opened >= start).length,
  })
  const windows = {}
  for (const days of [7, 30, 90]) windows[days] = since(Date.parse(`${date}T00:00:00Z`) - days * DAY)
  return {
    asOf, date, thisYear, yearStart, issues, closed, windows,
    ytd: since(yearStart),
    open: issues.length - closed.length,
    openAtYearStart: issues.filter((i) => i.opened < yearStart && (i.closed === null || i.closed >= yearStart)).length,
    currentMonth: month(asOf - 1),
    monthComplete: month(asOf - 1) !== month(asOf),
    openedByMonth: countBy(issues, (i) => month(i.opened)),
    closedByMonth: countBy(closed, (i) => month(i.closed)),
    openedByYear: countBy(issues, (i) => year(i.opened)),
    closedByYear: countBy(closed, (i) => year(i.closed)),
  }
}

const rate = (s) => `${((100 * s.closed.length) / s.issues.length).toFixed(1)}%`

function monthSentence(s) {
  const at = (key) => `${num(s.closedByMonth.get(key) || 0)} closed, ${num(s.openedByMonth.get(key) || 0)} opened`
  const ranked = [...s.closedByMonth].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([key]) => key)
  const now = s.currentMonth
  const label = `${monthName(now)}${s.monthComplete ? '' : ' (still in progress)'}`
  const ahead = [...s.closedByMonth.values()].filter((v) => v > (s.closedByMonth.get(now) || 0)).length
  if (ranked[0] === now) {
    return `${label} has the most closes of any month on record (${at(now)})${ranked[1] ? `; next is ${monthName(ranked[1])} (${at(ranked[1])})` : ''}.`
  }
  return `The month with the most closes on record is ${monthName(ranked[0])} (${at(ranked[0])}). ${label} ranks #${ahead + 1} (${at(now)}).`
}

const table = (header, rows) => [
  `| ${header.join(' | ')} |`,
  `| ${header.map(() => '---').join(' | ')} |`,
  ...rows.map((row) => `| ${row.join(' | ')} |`),
].join('\n')

function trend(first, keys, opened, closed, name = (key) => key) {
  return table([first, 'Opened', 'Closed', 'Net'], keys.map((key) => {
    const o = opened.get(key) || 0
    const c = closed.get(key) || 0
    return [name(key), num(o), num(c), num(c - o)]
  }))
}

function labels(items) {
  const counts = [...countBy(items, (i) => i.labels)].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  return table(['Count', 'Label'], counts.map(([label, count]) => [num(count), label.replace(/\|/g, '\\|')]))
}

export function renderReport(s, previous) {
  const row = (label, w) => [label, num(w.closed.length), num(w.opened), num(w.opened - w.closed.length)]
  const reasons = countBy(s.ytd.closed, (i) => i.reason)
  const months = [...new Set([...s.openedByMonth.keys(), ...s.closedByMonth.keys()])].sort()
  const years = [...new Set([...s.openedByYear.keys(), ...s.closedByYear.keys()])].sort()
  const yearDone = s.monthComplete && s.currentMonth.endsWith('-12')
  const last = Math.max(...s.issues.map((i) => i.number))
  const backlog = `The open backlog was ${num(s.openAtYearStart)} on ${s.thisYear}-01-01${previous ? `, ${num(previous.open)} on ${previous.date}` : ''} and is ${num(s.open)} now.`
  const older = s.ytd.closed.filter((i) => i.opened < s.yearStart).length
  const parts = [
    `# Issue pace report - ${s.date}`,
    `Closed-vs-opened pace for ${REPO} as of ${iso(s.asOf).slice(0, 16).replace('T', ' ')} UTC, written by \`scripts/issue-pace.mjs\`. All ${num(s.issues.length)} issues (#1-#${last}) are covered. Dates and month boundaries are UTC, and each "last N days" window starts at midnight N days before the report date.`,
    '## Headline pace',
    table(['Window', 'Closed', 'Opened', 'Net backlog change'], [
      ...[7, 30, 90].map((days) => row(`Last ${days} days`, s.windows[days])),
      row(`${s.thisYear} ${yearDone ? 'full year' : 'year to date'}`, s.ytd),
      ['All time', num(s.closed.length), num(s.issues.length), `${num(s.open)} still open`],
    ]),
    `All-time closure rate: ${rate(s)} (${num(s.closed.length)} of ${num(s.issues.length)} issues closed). ${backlog} ${monthSentence(s)}`,
    `Of the ${num(s.ytd.closed.length)} issues closed in ${s.thisYear}, ${num(reasons.get('completed') || 0)} were closed as completed, ${num(reasons.get('duplicate') || 0)} as duplicates and ${num(reasons.get('not_planned') || 0)} as not planned. ${num(older)} of them were opened before ${s.thisYear}.`,
    '## By year',
    trend('Year', years, s.openedByYear, s.closedByYear, (key) => (key === s.thisYear && !yearDone ? `${key} (to date)` : key)),
    'In the year and month tables, Net is closed minus opened, so a positive number means the backlog shrank.',
    `## ${s.thisYear} monthly trend`,
    trend('Month', months.filter((key) => key.startsWith(s.thisYear)), s.openedByMonth, s.closedByMonth),
    ...(s.monthComplete ? [] : [`Note: ${s.currentMonth} is a partial month.`]),
    '## All-time monthly trend',
    trend('Month', months, s.openedByMonth, s.closedByMonth),
    '## What closed, by label',
    'An issue can carry several labels or none, so counts do not add up to the total.',
    `### ${s.thisYear}${yearDone ? '' : ' year to date'} (${num(s.ytd.closed.length)} closed)`,
    labels(s.ytd.closed),
    ...[30, 7].flatMap((days) => [
      `### Last ${days} days (${num(s.windows[days].closed.length)} closed)`,
      labels(s.windows[days].closed),
    ]),
    '## Issue-level sourcing: closed in the last 30 days',
    'Sorted newest first. These are the citable references for weekly posts and PRAW reporting about platform improvements.',
    s.windows[30].closed.map((i) =>
      `- [#${i.number}](https://github.com/${REPO}/issues/${i.number}) - ${safeTitle(i.title)} - closed ${day(i.closed)}${i.labels.length ? ` - ${i.labels.join(', ')}` : ''}`,
    ).join('\n') || 'None.',
  ]
  return `${parts.join('\n\n')}\n`
}

export function renderQuickStats(s, previous) {
  const pace = (label, w) => `${label} ${num(w.closed.length)} closed / ${num(w.opened)} opened`
  const file = `reports/${s.date}-issue-pace.md`
  const last = Math.max(...s.issues.map((i) => i.number))
  return [
    `- **Total Issues**: ${num(s.issues.length)} (as of ${s.date})`,
    `- **Open Issues**: ${num(s.open)}`,
    `- **Closed Issues**: ${num(s.closed.length)}`,
    `- **Issue Range**: #1 to #${last}`,
    `- **Pace (closed vs opened)**: ${pace('last 7 days', s.windows[7])}; ${pace('last 30 days', s.windows[30])}; ${pace(`${s.thisYear} to date`, s.ytd)}. See [${file}](${file}) for yearly and monthly trends, label breakdowns, and issue-level sourcing. Earlier snapshots are in [reports/](reports/).`,
    `- **Trend**: ${monthSentence(s)} The open backlog is ${num(s.open)}${previous ? ` (${num(previous.open)} on ${previous.date})` : ''} and the all-time closure rate is ${rate(s)}.`,
  ].join('\n')
}

// date and open count of the newest report before this one
function previousReport(date) {
  const names = fs.readdirSync(`${ROOT}reports`)
    .filter((name) => /^\d{4}-\d{2}-\d{2}-issue-pace\.md$/.test(name) && name.slice(0, 10) < date)
    .sort()
  const name = names.pop()
  if (!name) return null
  const open = /\| ([\d,]+) still open \|/.exec(fs.readFileSync(`${ROOT}reports/${name}`, 'utf8'))
  return open ? { date: name.slice(0, 10), open: Number(open[1].replace(/,/g, '')) } : null
}

async function main() {
  const { values } = parseArgs({
    options: {
      cached: { type: 'boolean', default: false },
      'last-month': { type: 'boolean', default: false },
      'as-of': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  })
  const now = Date.now()
  let asOf = now
  if (values['last-month']) asOf = Date.parse(`${month(now)}-01T00:00:00Z`)
  if (values['as-of']) asOf = Date.parse(values['as-of'])
  if (Number.isNaN(asOf) || asOf > now) throw new Error('--as-of needs a date that is not in the future')
  const source = values.cached ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : await fetchIssues()
  const stats = computeStats(source, asOf)
  const previous = previousReport(stats.date)
  const report = renderReport(stats, previous)
  if (values['dry-run']) {
    process.stdout.write(report)
    return
  }
  const readme = fs.readFileSync(README, 'utf8')
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start < 0 || end < start) throw new Error('README_ISSUES.md is missing the issue-stats markers')
  const file = `reports/${stats.date}-issue-pace.md`
  fs.writeFileSync(`${ROOT}${file}`, report)
  fs.writeFileSync(README, `${readme.slice(0, start)}${START}\n${renderQuickStats(stats, previous)}\n${readme.slice(end)}`)
  process.stdout.write(`${file}\n`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`issue-pace failed: ${error.message}\n`)
    process.exitCode = 1
  })
}
