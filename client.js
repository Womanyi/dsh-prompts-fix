/**
 * dsh-prompt-editor — Client 半。
 *
 * 手写 CJS bundle，按 DSH 客户端 module-loader 约定包装：
 *   window.__ModuleLoader__.load({ id, factory })
 * 不依赖 React 之外的任何模块，也不需要 JSX / 构建。
 *
 * 做的事：在「设置」里注册一页「系统提示词」，
 * 通过宿主半自己的 fenced 路由 /prompt-editor/* 读写状态与预览。
 */
window.__ModuleLoader__.load({
  id: 'dsh-prompt-editor',
  factory: (require) => {
    /** 与 package.json 的 name 一致。 */
    const PACKAGE_ID = 'dsh-prompt-editor'
    /** 插件版本（与 package.json 同步维护）。 */
    const VERSION = '1.0.1'
    /** 宿主半路由前缀（相对页面根）。 */
    const API_PATH = 'prompt-editor'
    /** 正文上限，与宿主半保持一致。 */
    const MAX_TEXT = 200000
    /** 作者信息。 */
    const AUTHOR = 'ManYi（LuLu）· womanyi2023@outlook.com'

    const h = require('react').createElement
    const React = require('react')

    /** 调一次宿主半路由，成功返回 value，失败抛带原因的 Error。 */
    async function api(path, init) {
      let url
      try {
        url = new URL(`${API_PATH}${path}`, document.baseURI).href
      } catch {
        url = `${API_PATH}${path}`
      }
      let response
      try {
        response = await fetch(url, {
          credentials: 'same-origin',
          cache: 'no-store',
          ...init,
        })
      } catch (error) {
        throw new Error(`连不上宿主半：${error?.message ?? error}`)
      }
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!response.ok || payload === null || payload.ok !== true) {
        const message =
          payload && payload.error && typeof payload.error.message === 'string'
            ? payload.error.message
            : `请求失败（HTTP ${response.status}）`
        const error = new Error(message)
        if (payload && payload.value) error.value = payload.value
        throw error
      }
      return payload.value
    }

    const STYLE = `
.pe-page { display:flex; flex-direction:column; gap:14px; padding:4px 2px 28px; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.5; }
.pe-head { display:flex; align-items:baseline; gap:10px; }
.pe-title { margin:0; font-size:16px; font-weight:600; }
.pe-ver { font-size:11px; color:var(--dsw-alias-label-secondary); }
.pe-lead { margin:0; color:var(--dsw-alias-label-secondary); line-height:1.65; }
.pe-card { display:flex; gap:12px; align-items:flex-start; padding:12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); }
.pe-card-main { display:flex; flex-direction:column; gap:2px; }
.pe-card-title { font-weight:600; }
.pe-card-desc { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pe-switch { position:relative; flex:none; width:38px; height:22px; margin-top:1px; padding:0; border:none; border-radius:999px; background:var(--dsw-alias-state-idle-primary); cursor:pointer; transition:background .16s ease; }
.pe-switch[aria-checked="true"] { background:var(--dsw-alias-brand-primary); }
.pe-switch:disabled { opacity:.5; cursor:default; }
.pe-switch-knob { position:absolute; top:3px; left:3px; width:16px; height:16px; border-radius:50%; background:#fff; box-shadow:0 1px 2px rgba(0,0,0,.25); transition:transform .16s ease; }
.pe-switch[aria-checked="true"] .pe-switch-knob { transform:translateX(16px); }
.pe-modes { display:flex; flex-direction:column; gap:8px; margin:0; padding:12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; }
.pe-modes legend { padding:0 6px; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pe-mode { display:flex; gap:10px; align-items:flex-start; padding:9px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; cursor:pointer; }
.pe-mode:hover { background:var(--dsw-alias-bg-layer-2); }
.pe-mode[data-active="true"] { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-bg-layer-2); }
.pe-mode input { margin:3px 0 0; accent-color:var(--dsw-alias-brand-primary); }
.pe-mode-body { display:flex; flex-direction:column; gap:2px; }
.pe-mode-name { font-weight:600; }
.pe-mode-desc { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pe-warn { padding:9px 12px; border:1px solid var(--dsw-alias-state-warn-primary); border-radius:8px; color:var(--dsw-alias-state-warn-primary); font-size:12px; line-height:1.6; }
.pe-textarea { box-sizing:border-box; width:100%; min-height:220px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-family:ui-monospace,SFMono-Regular,Consolas,"Cascadia Mono",monospace; font-size:12.5px; line-height:1.6; resize:vertical; outline:none; }
.pe-textarea:focus { border-color:var(--dsw-alias-brand-primary); }
.pe-meta { display:flex; flex-wrap:wrap; gap:10px; align-items:center; font-size:12px; color:var(--dsw-alias-label-secondary); }
.pe-notice[data-kind="ok"] { color:var(--dsw-alias-state-success-primary); }
.pe-notice[data-kind="error"] { color:var(--dsw-alias-state-error-primary); }
.pe-actions { display:flex; flex-wrap:wrap; gap:8px; }
.pe-btn { padding:6px 12px; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:12.5px; cursor:pointer; }
.pe-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.pe-btn:disabled { opacity:.5; cursor:default; }
.pe-btn-primary { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-brand-primary); color:#fff; }
.pe-preview { display:flex; flex-direction:column; gap:10px; max-height:420px; overflow:auto; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); }
.pe-sec { display:flex; flex-direction:column; gap:4px; }
.pe-sec-name { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:11px; color:var(--dsw-alias-label-secondary); }
.pe-sec-text { white-space:pre-wrap; word-break:break-word; font-size:12px; line-height:1.55; }
.pe-sec-cut { color:var(--dsw-alias-state-warn-primary); font-size:11px; }
.pe-about { padding-top:10px; border-top:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:1.7; }
.pe-about summary { cursor:pointer; color:var(--dsw-alias-label-primary); }
.pe-about h4 { margin:12px 0 4px; color:var(--dsw-alias-label-primary); font-size:12.5px; }
.pe-about p { margin:0 0 6px; }
.pe-about ul { margin:0 0 6px; padding-left:18px; }
`

    /** 关于区：作者、协议、免责声明、更新日志。 */
    function About() {
      return h(
        'details',
        { className: 'pe-about' },
        h('summary', null, '关于 · 作者 · 用户协议与免责声明'),
        h('h4', null, '作者'),
        h('p', null, AUTHOR),
        h('p', null, `版本 v${VERSION} · 更新日志见插件目录 CHANGELOG.md`),
        h('h4', null, '用户协议'),
        h(
          'ul',
          null,
          h('li', null, '本插件按「现状」提供，仅用于在你自己的 DeepSeek Harness 实例中编辑本机系统提示词。'),
          h('li', null, '你对自己写入的提示词内容负责，不得用于生成违法违规内容。'),
          h('li', null, '插件只把文本保存在本机 $DSH_HOME/prompt-editor.json，不上传任何数据。'),
          h('li', null, '作者保留更新、调整或停止维护的权利。'),
        ),
        h('h4', null, '免责声明'),
        h(
          'ul',
          null,
          h('li', null, '修改系统提示词会改变模型行为，可能出现工具说明丢失、回答质量下降等情况，风险由使用者自行承担。'),
          h('li', null, '「完全替换」模式会覆盖内置提示词，可能导致模型无法正确使用工具，请自行评估后再开启。'),
          h('li', null, '因使用本插件产生的任何直接或间接损失，作者不承担责任。'),
          h('li', null, '本插件与 DeepSeek 官方无关。'),
        ),
      )
    }

    /** 只读预览面板。 */
    function PreviewPanel(props) {
      const { value, error } = props
      if (error !== null) {
        return h('div', { className: 'pe-warn' }, error)
      }
      if (value === null) {
        return h('div', { className: 'pe-preview' }, '正在读取当前系统提示词…')
      }
      const rows = []
      for (const section of value.sections ?? []) {
        rows.push(
          h(
            'div',
            { className: 'pe-sec', key: `s:${section.name}` },
            h('span', { className: 'pe-sec-name' }, `section · ${section.name || '(未命名)'}`),
            h('span', { className: 'pe-sec-text' }, section.text || '(空)'),
            section.truncated ? h('span', { className: 'pe-sec-cut' }, '（内容过长，已截断显示）') : null,
          ),
        )
      }
      for (const context of value.contexts ?? []) {
        rows.push(
          h(
            'div',
            { className: 'pe-sec', key: `c:${context.name}` },
            h('span', { className: 'pe-sec-name' }, `context · ${context.name || '(未命名)'}`),
            h('span', { className: 'pe-sec-text' }, context.text || '(空)'),
            context.truncated ? h('span', { className: 'pe-sec-cut' }, '（内容过长，已截断显示）') : null,
          ),
        )
      }
      if (rows.length === 0) rows.push(h('div', { key: 'empty' }, '当前没有可显示的提示词段。'))
      return h('div', { className: 'pe-preview' }, rows)
    }

    /** 设置页主体。 */
    function SettingsPage() {
      const [state, setState] = React.useState(null)
      const [draft, setDraft] = React.useState('')
      const [mode, setMode] = React.useState('append')
      const [enabled, setEnabled] = React.useState(false)
      const [order, setOrder] = React.useState(900)
      const [busy, setBusy] = React.useState(false)
      const [notice, setNotice] = React.useState(null)
      const [preview, setPreview] = React.useState(null)
      const [previewOpen, setPreviewOpen] = React.useState(false)
      const [previewError, setPreviewError] = React.useState(null)

      /** 从宿主半拉一次状态，覆盖本地草稿。 */
      const reload = React.useCallback(async () => {
        setBusy(true)
        setNotice(null)
        try {
          const value = await api('/state')
          setState(value)
          setDraft(value.text ?? '')
          setMode(value.mode === 'replace' ? 'replace' : 'append')
          setEnabled(value.enabled === true)
          setOrder(typeof value.order === 'number' ? value.order : 900)
        } catch (error) {
          setNotice({ kind: 'error', text: error?.message ?? String(error) })
        } finally {
          setBusy(false)
        }
      }, [])

      React.useEffect(() => {
        void reload()
      }, [reload])

      /** 保存当前草稿。 */
      async function save() {
        if (state === null) return
        setBusy(true)
        setNotice(null)
        try {
          const value = await api('/state', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              rev: state.rev,
              enabled,
              mode,
              text: draft,
              order,
            }),
          })
          setState(value)
          setDraft(value.text ?? '')
          setNotice({
            kind: 'ok',
            text: value.enabled === true && (value.text ?? '').trim() !== ''
              ? '已保存，从下一轮对话起生效。'
              : '已保存（当前未启用或正文为空，不会挂载）。',
          })
        } catch (error) {
          setNotice({ kind: 'error', text: error?.message ?? String(error) })
          // rev 冲突时把最新快照接过来，避免用户继续在旧版本上编辑。
          if (error && error.value) {
            setState(error.value)
            setDraft(error.value.text ?? '')
            setMode(error.value.mode === 'replace' ? 'replace' : 'append')
            setEnabled(error.value.enabled === true)
            setOrder(typeof error.value.order === 'number' ? error.value.order : 900)
          }
        } finally {
          setBusy(false)
        }
      }

      /** 打开 / 刷新预览。 */
      async function togglePreview() {
        if (previewOpen) {
          setPreviewOpen(false)
          return
        }
        setPreviewOpen(true)
        setPreview(null)
        setPreviewError(null)
        try {
          const value = await api('/preview')
          setPreview(value)
        } catch (error) {
          setPreviewError(error?.message ?? String(error))
        }
      }

      const maxText = state !== null && typeof state.maxText === 'number' ? state.maxText : MAX_TEXT
      const active = enabled && draft.trim() !== ''
      const dirty = state !== null && (draft !== (state.text ?? '') || mode !== state.mode || enabled !== state.enabled)

      return h(
        'div',
        { className: 'pe-page' },
        h('style', null, STYLE),
        h(
          'div',
          { className: 'pe-head' },
          h('h2', { className: 'pe-title' }, '系统提示词'),
          h('span', { className: 'pe-ver' }, `v${VERSION}`),
        ),
        h(
          'p',
          { className: 'pe-lead' },
          '在这里直接编辑系统提示词。保存后不需要重启，下一轮对话就会带上新内容；追加模式最安全，完全替换会覆盖内置说明。',
        ),
        h(
          'div',
          { className: 'pe-card' },
          h('button', {
            type: 'button',
            role: 'switch',
            className: 'pe-switch',
            'aria-checked': enabled ? 'true' : 'false',
            'aria-label': '启用系统提示词修改',
            disabled: busy,
            onClick: () => setEnabled((value) => !value),
          }, h('span', { className: 'pe-switch-knob' })),
          h(
            'div',
            { className: 'pe-card-main' },
            h('span', { className: 'pe-card-title' }, '启用系统提示词修改'),
            h(
              'span',
              { className: 'pe-card-desc' },
              active ? '状态：已生效（下一轮对话带上你写的内容）' : '状态：未生效（关闭或正文为空时不挂载任何东西）',
            ),
          ),
        ),
        h(
          'fieldset',
          { className: 'pe-modes' },
          h('legend', null, '模式'),
          h(
            'label',
            { className: 'pe-mode', 'data-active': mode === 'append' ? 'true' : 'false' },
            h('input', {
              type: 'radio',
              name: 'pe-mode',
              checked: mode === 'append',
              disabled: busy,
              onChange: () => setMode('append'),
            }),
            h(
              'span',
              { className: 'pe-mode-body' },
              h('span', { className: 'pe-mode-name' }, '追加到末尾（推荐）'),
              h('span', { className: 'pe-mode-desc' }, '保留内置提示词，把你写的内容接在后面。'),
            ),
          ),
          h(
            'label',
            { className: 'pe-mode', 'data-active': mode === 'replace' ? 'true' : 'false' },
            h('input', {
              type: 'radio',
              name: 'pe-mode',
              checked: mode === 'replace',
              disabled: busy,
              onChange: () => setMode('replace'),
            }),
            h(
              'span',
              { className: 'pe-mode-body' },
              h('span', { className: 'pe-mode-name' }, '完全替换（高级）'),
              h('span', { className: 'pe-mode-desc' }, '用你写的内容作为整份系统提示词，内置说明会被盖掉。'),
            ),
          ),
        ),
        mode === 'replace'
          ? h(
            'div',
            { className: 'pe-warn' },
            '⚠ 完全替换会移除内置的工具使用说明、人格与环境上下文，模型可能无法正确调用工具。确认需要时再保存。',
          )
          : null,
        h('textarea', {
          className: 'pe-textarea',
          value: draft,
          spellCheck: false,
          placeholder: '在这里写你要追加或替换的系统提示词……',
          disabled: busy,
          onChange: (event) => setDraft(event.target.value),
        }),
        h(
          'div',
          { className: 'pe-meta' },
          h('span', null, `${draft.length} / ${maxText} 字符`),
          dirty ? h('span', { className: 'pe-notice' }, '有未保存的修改') : null,
          notice !== null
            ? h('span', { className: 'pe-notice', 'data-kind': notice.kind }, notice.text)
            : null,
        ),
        h(
          'div',
          { className: 'pe-actions' },
          h('button', { type: 'button', className: 'pe-btn pe-btn-primary', disabled: busy || state === null, onClick: save }, '保存'),
          h('button', { type: 'button', className: 'pe-btn', disabled: busy, onClick: reload }, '还原'),
          h('button', { type: 'button', className: 'pe-btn', disabled: busy, onClick: () => setDraft('') }, '清空'),
          h('button', { type: 'button', className: 'pe-btn', disabled: busy, onClick: togglePreview }, previewOpen ? '收起当前提示词' : '查看当前提示词'),
        ),
        previewOpen ? h(PreviewPanel, { value: preview, error: previewError }) : null,
        h(About),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        try {
          ctx.slots.inject('settings.section', () =>
            ctx.slots.register(
              {
                name: 'settings.section',
                id: 'prompt-editor',
                order: 25,
                label: () => '系统提示词',
              },
              SettingsPage,
            ),
          )
        } catch (error) {
          // 设置页挂不上时不拖垮整个客户端。
          console.warn(`[${PACKAGE_ID}] 注册设置页失败：`, error)
        }
      },
    }
  },
})
