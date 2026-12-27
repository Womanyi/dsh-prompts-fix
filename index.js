/**
 * dsh-prompt-editor — Host 半。
 *
 * 职责：
 *  1. 读写插件自己的状态文件（$DSH_HOME/prompt-editor.json，UTF-8，临时文件 + rename 落盘）。
 *  2. 按状态把用户写的提示词挂到 `systemPrompt.section()`：
 *       - append  ：在系统提示词末尾追加一段（默认，安全）；
 *       - replace ：`complete: true` 的 section 成为唯一提示词段（高级，会盖掉内置说明）。
 *  3. 给 Client 半提供三条只走本插件的 HTTP 路由：
 *       GET  /prompt-editor/state    读状态
 *       POST /prompt-editor/state    写状态（rev 乐观锁）
 *       GET  /prompt-editor/preview  读当前装配好的各段提示词（只读）
 *
 * 设计约束（来自 DSH 插件实践）：
 *  - 不改用户 profile 的 cordis.patch.yml，不用 `system-prompt/assemble` 瀑布改文本；
 *  - 提示词正文一律 `interpolate: false`，避免用户文本里的 `{{name}}` 被当变量展开；
 *  - 保存后「先 dispose 再注册」实现热更新，不必重启 Harness。
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const PACKAGE_ID = 'dsh-prompt-editor'
/** section 名字带本包前缀，绝不占用宿主保留名。 */
const SECTION_NAME = 'plugin:prompt-editor'
/** HTTP 路由前缀（fenced）。 */
const ROUTE_PREFIX = '/prompt-editor'
/** 状态文件名。 */
const STATE_FILE = 'prompt-editor.json'
/** 状态格式版本。 */
const STATE_VERSION = 1
/** 提示词正文上限（字符）。 */
const MAX_TEXT = 200000
/** 请求体上限（字节）。 */
const MAX_BODY_BYTES = 2 * 1024 * 1024
/** 预览里单段文本的展示上限（字符）。 */
const PREVIEW_TEXT_LIMIT = 8000
/** 默认排序值：足够靠后，排在常见内置段之后。 */
const DEFAULT_ORDER = 900
/** 排序值允许范围。 */
const ORDER_MIN = -100000
const ORDER_MAX = 100000
/** 合法模式。 */
const MODES = new Set(['append', 'replace'])

/** DSH 主目录：优先 $DSH_HOME，否则 ~/.dsh。 */
function dshHome() {
  const fromEnv = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return fromEnv !== '' ? fromEnv : join(homedir(), '.dsh')
}

/** 状态文件绝对路径。 */
function statePath() {
  return join(dshHome(), STATE_FILE)
}

/** 初始状态。 */
function defaultState() {
  return {
    version: STATE_VERSION,
    rev: 0,
    enabled: false,
    mode: 'append',
    text: '',
    order: DEFAULT_ORDER,
  }
}

/** 把任意读到的对象收敛成合法状态；坏字段一律回退默认值。 */
function normalize(raw) {
  const base = defaultState()
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return base
  if (Number.isInteger(raw.rev) && raw.rev >= 0) base.rev = raw.rev
  if (typeof raw.enabled === 'boolean') base.enabled = raw.enabled
  if (typeof raw.mode === 'string' && MODES.has(raw.mode)) base.mode = raw.mode
  if (typeof raw.text === 'string') base.text = raw.text.slice(0, MAX_TEXT)
  if (typeof raw.order === 'number' && Number.isFinite(raw.order)) {
    base.order = Math.min(ORDER_MAX, Math.max(ORDER_MIN, Math.round(raw.order)))
  }
  return base
}

/** 读状态；文件不存在或读坏时返回默认状态，不影响插件启动。 */
async function loadState() {
  try {
    const text = await readFile(statePath(), 'utf8')
    return normalize(JSON.parse(text))
  } catch {
    return defaultState()
  }
}

/** 落盘：先写同目录临时文件，再原子 rename 覆盖。 */
async function persistState(state) {
  const file = statePath()
  await mkdir(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  await rename(tmp, file)
}

/** 返回给 Client 的公开快照。 */
function publicState(state) {
  return {
    version: state.version,
    rev: state.rev,
    enabled: state.enabled,
    mode: state.mode,
    text: state.text,
    order: state.order,
    maxText: MAX_TEXT,
  }
}

/** 统一 JSON 响应。 */
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(body)
}

/** 读请求体并解析 JSON；超限或解析失败抛错。 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({})
        return
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        const parsed = JSON.parse(text)
        resolve(parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {})
      } catch {
        reject(new Error('请求体不是合法 JSON'))
      }
    })
    req.on('error', reject)
  })
}

/** 截断预览文本，避免把整份提示词原样塞回浏览器。 */
function clipPreview(text) {
  const value = typeof text === 'string' ? text : ''
  if (value.length <= PREVIEW_TEXT_LIMIT) return { text: value, truncated: false }
  return { text: value.slice(0, PREVIEW_TEXT_LIMIT), truncated: true }
}

export const inject = ['webServer', 'systemPrompt']

export function apply(ctx) {
  /** 当前状态（apply 期间先给默认值，读到文件后替换）。 */
  let state = defaultState()
  /** 当前挂着的 section disposer。 */
  let disposeSection = null

  /** 摘掉当前 section；重复调用安全。 */
  function unmountSection() {
    if (disposeSection === null) return
    const dispose = disposeSection
    disposeSection = null
    try {
      dispose()
    } catch {
      // 旧的已随插件 fiber 回收，忽略
    }
  }

  /** 按当前状态挂 section；先摘旧的再挂新的，实现热更新。 */
  function mountSection() {
    unmountSection()
    if (state.enabled !== true) return
    if (typeof state.text !== 'string' || state.text.trim() === '') return
    const section = {
      name: SECTION_NAME,
      order: state.order,
      text: state.text,
      // 用户写的正文原样保留花括号，不做变量展开。
      interpolate: false,
    }
    if (state.mode === 'replace') section.complete = true
    try {
      disposeSection = ctx.systemPrompt.section(section)
    } catch (error) {
      ctx.logger?.warn?.(`${PACKAGE_ID}: 挂载提示词 section 失败：${error?.message ?? error}`)
    }
  }

  // 1) 状态 + section：读盘完成后挂载，卸载时摘掉。
  ctx.effect(() => {
    let disposed = false
    void loadState().then((loaded) => {
      if (disposed) return
      state = loaded
      mountSection()
    })
    return () => {
      disposed = true
      unmountSection()
    }
  }, `${PACKAGE_ID}: prompt section`)

  // 2) HTTP 路由：Client 半读写状态、看预览。
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: async (req, res) => {
          let route = '/'
          try {
            const url = new URL(req.url ?? '/', 'http://localhost')
            route = url.pathname.slice(ROUTE_PREFIX.length) || '/'
          } catch {
            route = '/'
          }

          try {
            // —— 读状态 ——
            if (route === '/state' && req.method === 'GET') {
              sendJson(res, 200, { ok: true, value: publicState(state) })
              return
            }

            // —— 写状态 ——
            if (route === '/state' && req.method === 'POST') {
              const body = await readJsonBody(req)
              // 乐观锁：必须带上读到的 rev，版本对不上就交回最新快照。
              if (!Number.isInteger(body.rev) || body.rev !== state.rev) {
                sendJson(res, 409, {
                  ok: false,
                  error: {
                    code: 'rev-mismatch',
                    message: '状态已被其他窗口改动，已交回最新内容，请重新编辑后保存。',
                  },
                  value: publicState(state),
                })
                return
              }
              if (typeof body.text === 'string' && body.text.length > MAX_TEXT) {
                sendJson(res, 400, {
                  ok: false,
                  error: {
                    code: 'text-too-long',
                    message: `提示词正文超过上限（${body.text.length} / ${MAX_TEXT} 字符）。`,
                  },
                })
                return
              }
              const next = { ...state, version: STATE_VERSION }
              if (typeof body.enabled === 'boolean') next.enabled = body.enabled
              if (typeof body.mode === 'string' && MODES.has(body.mode)) next.mode = body.mode
              if (typeof body.text === 'string') next.text = body.text
              if (typeof body.order === 'number' && Number.isFinite(body.order)) {
                next.order = Math.min(ORDER_MAX, Math.max(ORDER_MIN, Math.round(body.order)))
              }
              next.rev = state.rev + 1
              await persistState(next)
              state = next
              // 立刻按新内容重挂：从下一轮对话起生效。
              mountSection()
              sendJson(res, 200, { ok: true, value: publicState(state) })
              return
            }

            // —— 预览当前装配好的提示词 ——
            if (route === '/preview' && req.method === 'GET') {
              try {
                const assembly = await ctx.systemPrompt.assemble()
                const sections = (assembly?.sections ?? []).map((entry) => {
                  const clipped = clipPreview(entry?.text)
                  return { name: String(entry?.name ?? ''), text: clipped.text, truncated: clipped.truncated }
                })
                const contexts = (assembly?.contexts ?? []).map((entry) => {
                  const clipped = clipPreview(entry?.text)
                  return { name: String(entry?.name ?? ''), text: clipped.text, truncated: clipped.truncated }
                })
                sendJson(res, 200, { ok: true, value: { sections, contexts } })
              } catch (error) {
                sendJson(res, 500, {
                  ok: false,
                  error: { code: 'assemble-failed', message: `读当前提示词失败：${error?.message ?? error}` },
                })
              }
              return
            }

            sendJson(res, 404, {
              ok: false,
              error: { code: 'not-found', message: `没有这条路由：${route}` },
            })
          } catch (error) {
            if (!res.headersSent) {
              sendJson(res, 400, {
                ok: false,
                error: { code: 'bad-request', message: error?.message ?? String(error) },
              })
            } else {
              try {
                res.end()
              } catch {
                // 连接已经断了，忽略
              }
            }
          }
        },
      }),
    `${PACKAGE_ID}: routes`,
  )
}
