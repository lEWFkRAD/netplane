/**
 * NetPlane — self-hosted Tailscale control plane (Headscale) dashboard.
 * Talks to the netplane plugin backend via ctx.rest (/api/plugins/netplane).
 */

import {
  Badge,
  Button,
  Codicon,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PALETTE_AREA,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusDot,
  haptic,
  host,
  useMutation,
  usePluginI18n,
  useQuery,
  useQueryClient
} from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'
import { useState } from 'react'

const ID = 'netplane'
const STYLE_ID = 'netplane-plugin-style'

const SCOPED_CSS = `
.np-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
  padding: 20px 24px;
  box-sizing: border-box;
  background: var(--portal-page-background, var(--ui-editor-surface-background, transparent));
  color: var(--ui-text-primary);
}
.np-page *, .np-page *::before, .np-page *::after {
  box-sizing: border-box;
}
.np-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.np-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ui-text-primary);
}
.np-card {
  background: var(--portal-surface-card, var(--ui-bg-card, transparent));
  border: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary, var(--ui-stroke-secondary)));
  border-radius: var(--portal-radius-card, 6px);
  overflow: hidden;
}
.np-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  font-size: 13px;
}
.np-status-label {
  font-weight: 500;
  color: var(--ui-text-primary);
}
.np-section-head {
  padding: 9px 14px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ui-text-secondary);
  border-bottom: 1px solid var(--portal-stroke-divider, var(--portal-stroke-hairline, var(--ui-stroke-tertiary)));
}
.np-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  font-size: 13px;
  border-bottom: 1px solid var(--portal-stroke-divider, var(--portal-stroke-hairline, var(--ui-stroke-tertiary)));
}
.np-row:last-child {
  border-bottom: 0;
}
.np-row:hover {
  background: var(--portal-surface-row-hover, transparent);
}
.np-name {
  width: 160px;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  color: var(--ui-text-primary);
}
.np-ip {
  width: 128px;
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: var(--ui-text-tertiary);
}
.np-user {
  width: 96px;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ui-text-quaternary);
}
.np-key-user {
  width: 176px;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ui-text-tertiary);
}
.np-meta {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--ui-text-quaternary);
}
.np-muted {
  font-size: 12px;
  color: var(--ui-text-tertiary);
}
.np-hint {
  font-size: 12px;
  color: var(--ui-text-quaternary);
}
.np-setup {
  padding: 12px 14px;
}
.np-setup > summary {
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: var(--ui-text-primary);
}
.np-setup-body {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.np-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--ui-text-secondary);
}
.np-select-trigger {
  width: 100%;
}
.np-plan {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--portal-stroke-divider, var(--portal-stroke-hairline, var(--ui-stroke-tertiary)));
  font-size: 12px;
  color: var(--ui-text-secondary);
}
.np-plan summary {
  cursor: pointer;
  color: var(--ui-text-primary);
}
.np-code {
  margin-top: 8px;
  overflow-x: auto;
  white-space: pre-wrap;
  padding: 10px 12px;
  border-radius: var(--portal-radius-control, 4px);
  border: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
  background: var(--portal-surface-field, var(--ui-bg-secondary, transparent));
  color: var(--ui-text-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}
.np-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.np-installed {
  font-size: 13px;
  color: var(--portal-status-online, var(--ui-success, var(--ui-text-primary)));
}
`

const LOCALES = {
  en: {
    pageTitle: 'NetPlane — self-hosted tailnet',
    newKey: 'New join key',
    nodes: 'Nodes',
    preauth: 'Preauth keys',
    noNodes: 'No nodes registered yet',
    noKeys: 'No preauth keys',
    joinHint: 'Join a device: tailscale up --login-server=<your control URL> --auth-key=<key>',
    expireAction: 'expire',
    expireNodeDescription: 'It will need to authenticate again.',
    expireConfirm: 'Expire node',
    expiring: 'Expiring…',
    setupHeading: 'Install and configure Headscale',
    setupIntro:
      'Fresh installation on the Linux host running Hermes: Debian 12+ or Ubuntu 22.04+, systemd, amd64 or arm64. Requires root or passwordless privilege elevation. Existing installations are preserved and must be configured separately.',
    serverUrlLabel: 'Public control-plane URL',
    httpsSetupLabel: 'HTTPS setup',
    tlsLetsEncrypt: "Automatic certificate with Let's Encrypt",
    tlsReverseProxy: 'I already have an HTTPS reverse proxy',
    acmeEmailLabel: "Let's Encrypt contact email",
    magicDnsLabel: 'MagicDNS domain',
    headscaleUserLabel: 'First Headscale user',
    previewSetup: 'Preview setup',
    preparingPlan: 'Preparing plan…',
    planSummary:
      'The installer downloads the verified Headscale package, writes its configuration, starts its service, creates the first user and saves the API key in your active Hermes profile.',
    planLetsEncryptHint:
      "Point this domain's DNS at the host and allow inbound TCP 80/443 and UDP 3478. Let's Encrypt receives the domain and contact email.",
    planReverseProxyHint:
      'Your existing proxy must forward HTTPS and WebSocket/Upgrade traffic to 127.0.0.1:8080. Allow inbound UDP 3478 for the embedded relay.',
    reviewConfig: 'Review generated configuration',
    installAndConfigure: 'Install and configure',
    installing: 'Installing…',
    installConfirmTitle: 'Install Headscale?',
    installConfirmDescription: (url) =>
      `Install Headscale for ${url} on the host running Hermes? This uses root privileges, creates its system service and saves a new API key in your active profile.`,
    installSuccessNotice: 'Headscale installed and configured. Its API key is saved in your active Hermes profile.',
    installedNotice:
      'Headscale is installed and configured. Verify that the public HTTPS URL is reachable from a device before joining it.'
  }
}

const REDESIGN_LOCALES = {
  en: {
    planSummary:
      'The installer downloads the verified Headscale package, writes its configuration, starts its service, creates the first user and saves the API key in your active Hermes agent.',
    installConfirmDescription: (url) =>
      `Install Headscale for ${url} on the host running Hermes? This uses root privileges, creates its system service and saves a new API key in your active agent.`,
    installSuccessNotice: 'Headscale installed and configured. Its API key is saved in your active Hermes agent.'
  }
}

function ensureStyle() {
  if (typeof document === 'undefined') return
  let styleEl = document.getElementById(STYLE_ID)
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = STYLE_ID
    styleEl.dataset.hermesPlugin = ID
    document.head.appendChild(styleEl)
  }
  if (styleEl.textContent !== SCOPED_CSS) {
    styleEl.textContent = SCOPED_CSS
  }
}

function fmtAgo(iso) {
  if (!iso) return '—'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 90) return 'just now'
  if (s < 5400) return `${Math.round(s / 60)}m ago`
  if (s < 86400 * 7) return `${Math.round(s / 3600)}h ago`
  return new Date(iso).toLocaleDateString()
}

function fmtExpiry(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  const seconds = (date.getTime() - Date.now()) / 1000
  if (!Number.isFinite(seconds)) return 'invalid date'
  if (seconds <= 0) return `expired ${fmtAgo(iso)}`
  if (seconds < 5400) return `in ${Math.max(1, Math.round(seconds / 60))}m`
  if (seconds < 86400 * 7) return `in ${Math.round(seconds / 3600)}h`
  return `on ${date.toLocaleDateString()}`
}

function StatusCard({ status }) {
  const svc = status?.checks?.headscale_service
  const svcUp = svc === 'active'
  return jsxs('div', {
    className: 'np-card np-status',
    children: [
      jsx(StatusDot, { status: svcUp ? 'ok' : 'error' }),
      jsxs('span', { className: 'np-status-label', children: ['Headscale ', svcUp ? 'running' : svc] }),
      jsx('span', { className: 'np-muted', children: `nodes: ${status?.nodes_online ?? '?'} online / ${status?.nodes_total ?? '?'} total` }),
      jsx('span', { className: 'np-hint', children: status?.control_url || '' })
    ]
  })
}

function NodeRow({ n }) {
  const t = usePluginI18n(ID)
  const qc = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const name = n.given_name || n.hostname
  const expire = useMutation({
    mutationFn: () => ctxRest(`/nodes/${n.id}/expire`, { method: 'POST' }),
    onSuccess: () => {
      haptic('tap')
      qc.invalidateQueries({ queryKey: ['netplane', 'nodes'] })
    },
    onError: (e) => host.notify({ kind: 'error', message: `expire failed: ${e?.message || e}` })
  })
  return jsxs('div', {
    className: 'np-row',
    children: [
      jsx(StatusDot, { status: n.online ? 'ok' : 'offline' }),
      jsx('span', { className: 'np-name', children: name }),
      jsx('span', { className: 'np-ip', children: n.ips[0] || '' }),
      jsx('span', { className: 'np-user', children: n.user }),
      jsx('span', { className: 'np-meta', children: fmtAgo(n.last_seen) }),
      jsx(Button, {
        variant: 'ghost',
        size: 'sm',
        disabled: expire.isPending,
        onClick: () => setConfirmOpen(true),
        children: t('expireAction')
      }),
      jsx(ConfirmDialog, {
        open: confirmOpen,
        onClose: () => setConfirmOpen(false),
        onConfirm: () => expire.mutateAsync(),
        title: `Expire node ${name}?`,
        description: t('expireNodeDescription'),
        confirmLabel: t('expireConfirm'),
        busyLabel: t('expiring'),
        destructive: true
      })
    ]
  })
}

function PreauthRow({ k }) {
  return jsxs('div', {
    className: 'np-row',
    children: [
      jsx('span', { className: 'np-key-user', children: k.user || `key #${k.id}` }),
      jsx(Badge, { tone: k.used ? 'neutral' : 'success', children: k.used ? 'used' : 'fresh' }),
      k.reusable ? jsx(Badge, { tone: 'neutral', children: 'reusable' }) : null,
      jsx('span', { className: 'np-meta', children: `expires ${fmtExpiry(k.expiration)} · created ${fmtAgo(k.created)}` })
    ]
  })
}

let ctxRef = null
function ctxRest(path, opts) {
  return ctxRef.rest(path, opts)
}

function SetupPanel() {
  const t = usePluginI18n(ID)
  const qc = useQueryClient()
  const [options, setOptions] = useState({ server_url: '', tls_mode: 'letsencrypt', acme_email: '', base_domain: 'tailnet.internal', headscale_user: 'hermes' })
  const [plan, setPlan] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [confirmInstallOpen, setConfirmInstallOpen] = useState(false)
  const preview = useMutation({
    mutationFn: (values) => ctxRest('/setup/plan', { method: 'POST', body: values }),
    onSuccess: (result) => setPlan(result),
    onError: () => setPlan(null)
  })
  const install = useMutation({
    mutationFn: (values) => ctxRest('/setup/install', { method: 'POST', body: { ...values, confirmed: true } }),
    onSuccess: () => {
      setInstalled(true)
      setPlan(null)
      qc.invalidateQueries({ queryKey: ['netplane'] })
      host.notify({ kind: 'success', message: t('installSuccessNotice') })
    }
  })
  const busy = preview.isPending || install.isPending
  const change = (name, value) => {
    setOptions({ ...options, [name]: value })
    setPlan(null)
    setConfirmInstallOpen(false)
    preview.reset()
    install.reset()
  }
  const field = (label, name, type = 'text', placeholder = '') => jsxs('label', {
    className: 'np-field',
    children: [
      label,
      jsx(Input, {
        type,
        value: options[name],
        placeholder,
        disabled: busy || installed,
        onChange: (event) => change(name, event.target.value)
      })
    ]
  })
  const error = install.error || preview.error
  return jsxs('details', {
    className: 'np-card np-setup',
    children: [
      jsx('summary', { children: t('setupHeading') }),
      jsxs('div', { className: 'np-setup-body', children: [
        jsx('p', { className: 'np-muted', children: t('setupIntro') }),
        field(t('serverUrlLabel'), 'server_url', 'url', 'https://headscale.example.com'),
        jsxs('div', { className: 'np-field', children: [
          jsx('span', { children: t('httpsSetupLabel') }),
          jsxs(Select, {
            value: options.tls_mode,
            disabled: busy || installed,
            onValueChange: (value) => change('tls_mode', value),
            children: [
              jsx(SelectTrigger, {
                className: 'np-select-trigger',
                'aria-label': t('httpsSetupLabel'),
                children: jsx(SelectValue, {})
              }),
              jsxs(SelectContent, {
                children: [
                  jsx(SelectItem, { value: 'letsencrypt', children: t('tlsLetsEncrypt') }),
                  jsx(SelectItem, { value: 'reverse_proxy', children: t('tlsReverseProxy') })
                ]
              })
            ]
          })
        ] }),
        options.tls_mode === 'letsencrypt' ? field(t('acmeEmailLabel'), 'acme_email', 'email') : null,
        field(t('magicDnsLabel'), 'base_domain'),
        field(t('headscaleUserLabel'), 'headscale_user'),
        jsx('div', {
          className: 'np-actions',
          children: jsx(Button, {
            size: 'sm',
            disabled: busy || installed || !options.server_url,
            onClick: () => preview.mutate({ ...options }),
            children: preview.isPending ? t('preparingPlan') : t('previewSetup')
          })
        }),
        error ? jsx(ErrorState, { message: String(error?.message || error) }) : null,
        plan ? jsxs('div', { className: 'np-plan', children: [
          jsx('p', { children: t('planSummary') }),
          jsx('p', { children: options.tls_mode === 'letsencrypt' ? t('planLetsEncryptHint') : t('planReverseProxyHint') }),
          jsxs('details', { children: [
            jsx('summary', { children: t('reviewConfig') }),
            jsx('pre', { className: 'np-code', children: typeof plan.config === 'string' ? plan.config : JSON.stringify(plan.config, null, 2) })
          ] }),
          jsx('div', {
            className: 'np-actions',
            children: jsx(Button, {
              size: 'sm',
              disabled: busy,
              onClick: () => setConfirmInstallOpen(true),
              children: install.isPending ? t('installing') : t('installAndConfigure')
            })
          }),
          jsx(ConfirmDialog, {
            open: confirmInstallOpen,
            onClose: () => setConfirmInstallOpen(false),
            onConfirm: async () => {
              await install.mutateAsync(plan.options)
            },
            title: t('installConfirmTitle'),
            description: t('installConfirmDescription', plan.options.server_url),
            confirmLabel: t('installAndConfigure'),
            busyLabel: t('installing'),
            dismissOnConfirm: true
          })
        ] }) : null,
        installed ? jsx('p', { className: 'np-installed', children: t('installedNotice') }) : null
      ] })
    ]
  })
}

function NetPlanePage() {
  const t = usePluginI18n(ID)
  const status = useQuery({ queryKey: ['netplane', 'status'], queryFn: () => ctxRest('/status'), refetchInterval: 15000 })
  const nodes = useQuery({ queryKey: ['netplane', 'nodes'], queryFn: () => ctxRest('/nodes'), refetchInterval: 10000 })
  const preauth = useQuery({ queryKey: ['netplane', 'preauth'], queryFn: () => ctxRest('/preauth'), refetchInterval: 60000 })
  const qc = useQueryClient()
  const mkKey = useMutation({
    mutationFn: () => ctxRest('/preauth', { method: 'POST', body: { expiry_hours: 24, reusable: false } }),
    onSuccess: (r) => {
      haptic('tap')
      host.notify({ kind: 'success', message: `Join key ready: ${r.key.key}` })
      qc.invalidateQueries({ queryKey: ['netplane', 'preauth'] })
    },
    onError: (e) => host.notify({ kind: 'error', message: `preauth failed: ${e?.message || e}` })
  })

  return jsxs('div', {
    className: 'np-page h-full',
    children: [
      jsxs('div', { className: 'np-header', children: [
        jsxs('div', { className: 'np-title', children: [
          jsx(Codicon, { name: 'globe' }),
          t('pageTitle')
        ] }),
        jsx(Button, { size: 'sm', disabled: mkKey.isPending, onClick: () => mkKey.mutate(), children: t('newKey') })
      ] }),
      status.isError
        ? jsx(ErrorState, { message: String(status.error?.message || status.error) })
        : status.data ? jsx(StatusCard, { status: status.data }) : null,
      jsx(SetupPanel, {}),
      jsxs('div', { className: 'np-card', children: [
        jsx('div', { className: 'np-section-head', children: t('nodes') }),
        ...(nodes.data?.nodes?.length ? nodes.data.nodes.map((n) => jsx(NodeRow, { node: n, n }, n.id)) : [jsx(EmptyState, { key: 'e', message: t('noNodes') })])
      ] }),
      jsxs('div', { className: 'np-card', children: [
        jsx('div', { className: 'np-section-head', children: t('preauth') }),
        ...(preauth.data?.keys?.length ? preauth.data.keys.map((k) => jsx(PreauthRow, { k }, k.id)) : [jsx(EmptyState, { key: 'e', message: t('noKeys') })])
      ] }),
      jsx('div', { className: 'np-hint', children: t('joinHint') })
    ]
  })
}

export default {
  id: ID,
  name: 'NetPlane',
  defaultEnabled: false,
  register(ctx) {
    ctxRef = ctx
    ensureStyle()
    ctx.onDispose?.(() => {
      if (typeof document !== 'undefined') {
        document.getElementById(STYLE_ID)?.remove()
      }
      ctxRef = null
    })
    ctx.i18n.register(LOCALES, { redesign: REDESIGN_LOCALES })
    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        data: { path: '/netplane' },
        render: () => jsx(NetPlanePage, {})
      },
      {
        id: 'nav',
        area: SIDEBAR_NAV_AREA,
        data: { path: '/netplane', label: 'NetPlane', codicon: 'globe' }
      },
      {
        id: 'open',
        area: PALETTE_AREA,
        data: {
          id: 'netplane.open',
          label: 'NetPlane: open tailnet dashboard',
          keywords: ['tailscale', 'headscale', 'netplane', 'tailnet'],
          run: () => host.navigate('/netplane')
        }
      }
    ])
  }
}
