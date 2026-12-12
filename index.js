/**
 * dsh-wallpaper-themes — host half.
 *
 * The visible feature lives in the browser half (`client.js`): wallpaper layers,
 * the glass token layer, the settings row and the sidebar popover. This half
 * only stores imported wallpaper images as files and serves them back, so an
 * imported wallpaper survives a restart even though `dsh web` picks a new port
 * every launch (browser storage is origin-scoped and would lose it).
 *
 * Storage lives outside the plugin package (`%APPDATA%\@deepseek-ai\dsh-desktop\
 * wallpaper-themes`, or `DSH_WALLPAPER_DIR`): a pnpm reinstall replaces the
 * package directory wholesale and must not delete user wallpapers.
 *
 * Routes (`webServer` prefix):
 *   GET    /api/wallpaper-themes              → { ok, items, maxFiles, maxBytes }
 *   POST   /api/wallpaper-themes?name=<file>  → store the raw image body
 *   GET    /api/wallpaper-themes/<file>       → serve one image
 *   GET    /api/wallpaper-themes/assets/<file>→ serve a bundled wallpaper asset
 *   DELETE /api/wallpaper-themes/<id>         → remove one image (by file stem)
 *
 * Every write route is restricted to loopback callers.
 */
import { createReadStream, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The web server is required: without it there is nowhere to serve wallpapers from. */
export const inject = ['webServer']

/** Prefix shared by every endpoint. */
export const ROUTE = '/api/wallpaper-themes'

/** Bytes allowed per imported wallpaper. */
export const MAX_BYTES = 20 * 1024 * 1024

/** Imports kept at once. */
export const MAX_FILES = 30

/** Accepted extensions mapped to the MIME type used when serving them back. */
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
}

/** Bundled wallpaper images shipped beside this file (read-only, replaced on reinstall). */
const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'assets')

/**
 * Extensions served from the bundled `assets/` directory. Videos are only served
 * from there (never accepted by the import upload route, which keeps MIME_BY_EXT).
 */
const ASSET_MIME = { ...MIME_BY_EXT, '.mp4': 'video/mp4', '.webm': 'video/webm' }

/**
 * Default storage directory.
 * @returns absolute directory path.
 */
export function defaultWallpaperDir() {
  const override = process.env.DSH_WALLPAPER_DIR
  if (typeof override === 'string' && override.trim() !== '') return override.trim()
  const appData = process.env.APPDATA
  const base = typeof appData === 'string' && appData.trim() !== ''
    ? join(appData, '@deepseek-ai', 'dsh-desktop')
    : join(homedir(), '.dsh-desktop')
  return join(base, 'wallpaper-themes')
}

/** Whether a request came from this machine (write routes only). */
function isLoopback(req) {
  try {
    const peer = req.socket?.remoteAddress ?? ''
    const host = String(req.headers?.host ?? '')
    const localPeer = peer === '127.0.0.1' || peer === '::1' || peer === '::ffff:127.0.0.1'
    const localHost = host.startsWith('127.0.0.1') || host.startsWith('localhost') || host.startsWith('[::1]')
    return localPeer && localHost
  } catch {
    return false
  }
}

/** Reduce a user file name to a safe slug (`[a-z0-9-]`). */
function slugOf(name) {
  const stem = basename(String(name ?? ''), extname(String(name ?? '')))
  const slug = stem.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug === '' ? 'wallpaper' : slug.slice(0, 40)
}

/** Short random suffix so two imports of one name stay distinct. */
function randomSuffix() {
  return Math.random().toString(36).slice(2, 8)
}

/** Read the request body as a Buffer, refusing anything over the cap. */
function readBinary(req, limit) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let total = 0
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > limit) {
        rejectBody(new Error('too-large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolveBody(Buffer.concat(chunks)))
    req.on('error', rejectBody)
  })
}

/** Create the storage directory on demand and return it. */
function ensureDir() {
  const dir = defaultWallpaperDir()
  mkdirSync(dir, { recursive: true })
  return dir
}

/** Display name from a sidecar `<stem>.json`, falling back to the stem. */
function displayName(dir, stem) {
  try {
    const parsed = JSON.parse(readFileSync(join(dir, stem + '.json'), 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && typeof parsed.name === 'string' && parsed.name.trim() !== '') {
      return parsed.name.trim().slice(0, 120)
    }
  } catch { /* no sidecar: use the stem */ }
  return stem
}

/** List stored wallpapers as `{ id, name, bytes, url }`, newest first. */
function listWallpapers(dir) {
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return []
  }
  const items = []
  for (const name of names) {
    if (name.startsWith('.')) continue
    const ext = extname(name).toLowerCase()
    if (MIME_BY_EXT[ext] === undefined) continue
    const stem = name.slice(0, -ext.length)
    let bytes = 0
    try {
      bytes = statSync(join(dir, name)).size
    } catch {
      continue
    }
    items.push({
      id: stem,
      name: displayName(dir, stem),
      bytes,
      url: `${ROUTE}/${encodeURIComponent(name)}`,
    })
  }
  // Random suffixes are not sequential, so sort by mtime instead of name.
  items.sort((left, right) => {
    const leftTime = statTime(dir, left.id)
    const rightTime = statTime(dir, right.id)
    return rightTime - leftTime
  })
  return items
}

/** Last-write time of one stored image (0 when unreadable). */
function statTime(dir, stem) {
  const found = resolveById(dir, stem)
  if (found === null) return 0
  try {
    return statSync(found).mtimeMs
  } catch {
    return 0
  }
}

/**
 * Resolve a request path segment to one stored file, refusing escapes.
 * @returns absolute path, or null when the segment is unsafe or missing.
 */
function resolveStored(dir, name) {
  let decoded
  try {
    decoded = decodeURIComponent(String(name ?? ''))
  } catch {
    return null
  }
  if (decoded === '' || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) return null
  if (MIME_BY_EXT[extname(decoded).toLowerCase()] === undefined) return null
  const abs = resolve(join(dir, decoded))
  const root = resolve(dir)
  const inside = abs.slice(0, root.length + 1).toLowerCase() === (root + sep).toLowerCase()
  if (!inside || basename(abs) !== basename(decoded)) return null
  try {
    if (!statSync(abs).isFile()) return null
  } catch {
    return null
  }
  return abs
}

/**
 * Resolve one bundled asset name, refusing escapes or unknown extensions.
 * @returns absolute path, or null when the name is unsafe or missing.
 */
function resolveAsset(name) {
  let decoded
  try {
    decoded = decodeURIComponent(String(name ?? ''))
  } catch {
    return null
  }
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(decoded)) return null
  if (decoded.includes('..')) return null
  if (ASSET_MIME[extname(decoded).toLowerCase()] === undefined) return null
  const abs = resolve(join(ASSETS_DIR, decoded))
  const root = resolve(ASSETS_DIR)
  const inside = abs.slice(0, root.length + 1).toLowerCase() === (root + sep).toLowerCase()
  if (!inside || basename(abs) !== decoded) return null
  try {
    if (!statSync(abs).isFile()) return null
  } catch {
    return null
  }
  return abs
}

/** Find a stored image by its stem id. */
function resolveById(dir, id) {  let wanted
  try {
    wanted = decodeURIComponent(String(id ?? ''))
  } catch {
    return null
  }
  if (wanted === '' || wanted.includes('/') || wanted.includes('\\') || wanted.includes('..') || wanted.includes('.')) return null
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return null
  }
  const lower = wanted.toLowerCase()
  for (const name of names) {
    const ext = extname(name).toLowerCase()
    if (MIME_BY_EXT[ext] === undefined) continue
    if (name.slice(0, -ext.length).toLowerCase() !== lower) continue
    const abs = resolve(join(dir, name))
    try {
      if (statSync(abs).isFile()) return abs
    } catch { /* skip unreadable entry */ }
  }
  return null
}

/** Write one JSON response. */
function json(res, body, status = 200) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}

/** List payload shared by every successful write. */
function listing() {
  const dir = ensureDir()
  return { ok: true, maxFiles: MAX_FILES, maxBytes: MAX_BYTES, items: listWallpapers(dir) }
}

/** One route handler for the whole prefix. */
async function handle(req, res) {
  const method = String(req.method ?? 'GET').toUpperCase()
  const pathname = String(req.url ?? '').split('?')[0]
  const rest = pathname.startsWith(ROUTE) ? pathname.slice(ROUTE.length).replace(/^\/+/, '') : ''
  try {
    // ── list ────────────────────────────────────────────────────────────────
    if (rest === '' && method === 'GET') {
      json(res, listing())
      return
    }
    // ── upload (raw image body; the browser posts a Blob) ───────────────────
    if (rest === '' && method === 'POST') {
      if (!isLoopback(req)) {
        json(res, { ok: false, error: 'forbidden' }, 403)
        return
      }
      const query = new URL(String(req.url ?? '/'), 'http://localhost').searchParams
      const original = basename(String(query.get('name') ?? 'wallpaper.png')).slice(0, 160)
      const ext = extname(original).toLowerCase()
      if (MIME_BY_EXT[ext] === undefined) {
        json(res, { ok: false, error: 'unsupported-type', message: '仅支持 png / jpg / webp / gif / avif' }, 400)
        return
      }
      const body = await readBinary(req, MAX_BYTES)
      if (body.length === 0) {
        json(res, { ok: false, error: 'empty-body' }, 400)
        return
      }
      const dir = ensureDir()
      if (listWallpapers(dir).length >= MAX_FILES) {
        json(res, { ok: false, error: 'full', message: `最多 ${String(MAX_FILES)} 张导入壁纸` }, 409)
        return
      }
      const stem = `${slugOf(original)}-${randomSuffix()}`
      const file = `${stem}${ext}`
      writeFileSync(join(dir, file), body)
      writeFileSync(join(dir, `${stem}.json`), JSON.stringify({ name: original.slice(0, 120) }), 'utf8')
      json(res, { ...listing(), added: file })
      return
    }
    // ── delete by stem id ───────────────────────────────────────────────────
    if (rest !== '' && method === 'DELETE') {
      if (!isLoopback(req)) {
        json(res, { ok: false, error: 'forbidden' }, 403)
        return
      }
      const dir = ensureDir()
      const target = resolveById(dir, rest)
      if (target === null) {
        json(res, { ok: false, error: 'not-found' }, 404)
        return
      }
      let removed = false
      let lastError = null
      for (let attempt = 0; attempt < 8 && !removed; attempt += 1) {
        try {
          unlinkSync(target)
          removed = true
        } catch (error) {
          lastError = error
          if (error.code !== 'EBUSY' && error.code !== 'EPERM') break
          await new Promise((resolveDelay) => { setTimeout(resolveDelay, 150) })
        }
      }
      if (!removed) {
        json(res, { ok: false, error: 'busy', message: `文件正在被占用，请稍后再试：${String(lastError?.message ?? '')}` }, 409)
        return
      }
      try {
        const stem = basename(target).slice(0, -extname(target).length)
        unlinkSync(join(dir, `${stem}.json`))
      } catch { /* no sidecar */ }
      json(res, listing())
      return
    }
    // ── serve one bundled asset (read-only images/videos shipped with the plugin) ──
    if (rest.startsWith('assets/') && (method === 'GET' || method === 'HEAD')) {
      const target = resolveAsset(rest.slice('assets/'.length))
      if (target === null) {
        json(res, { ok: false, error: 'not-found' }, 404)
        return
      }
      const mime = ASSET_MIME[extname(target).toLowerCase()]
      const size = statSync(target).size
      let start = 0
      let end = size - 1
      let partial = false
      const rangeHeader = String(req.headers?.range ?? '')
      const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader)
      if (rangeMatch !== null) {
        const first = rangeMatch[1] === '' ? null : Number(rangeMatch[1])
        const last = rangeMatch[2] === '' ? null : Number(rangeMatch[2])
        if (first === null && last === null) {
          res.writeHead(416, { 'content-range': `bytes */${String(size)}` })
          res.end()
          return
        }
        if (first === null) {
          start = Math.max(0, size - last)
          end = size - 1
        } else {
          start = first
          end = last === null ? size - 1 : Math.min(last, size - 1)
        }
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
          res.writeHead(416, { 'content-range': `bytes */${String(size)}` })
          res.end()
          return
        }
        partial = true
      }
      const headers = {
        'content-type': mime,
        'accept-ranges': 'bytes',
        'cache-control': 'public, max-age=31536000, immutable',
        'content-length': end - start + 1,
      }
      if (partial) headers['content-range'] = `bytes ${String(start)}-${String(end)}/${String(size)}`
      res.writeHead(partial ? 206 : 200, headers)
      if (method === 'HEAD') {
        res.end()
        return
      }
      createReadStream(target, { start, end }).pipe(res)
      return
    }
    // ── serve one image ─────────────────────────────────────────────────────
    if (rest !== '' && (method === 'GET' || method === 'HEAD')) {
      const dir = ensureDir()
      const target = resolveStored(dir, rest)
      if (target === null) {
        json(res, { ok: false, error: 'not-found' }, 404)
        return
      }
      const mime = MIME_BY_EXT[extname(target).toLowerCase()]
      const size = statSync(target).size
      res.writeHead(200, {
        'content-type': mime,
        'content-length': size,
        'cache-control': 'public, max-age=31536000, immutable',
      })
      if (method === 'HEAD') {
        res.end()
        return
      }
      createReadStream(target).pipe(res)
      return
    }
    json(res, { ok: false, error: 'method-not-allowed' }, 405)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message === 'too-large') {
      json(res, { ok: false, error: 'too-large', message: `单张图片上限 ${String(Math.round(MAX_BYTES / 1024 / 1024))} MB` }, 413)
      return
    }
    json(res, { ok: false, error: 'internal', message }, 500)
  }
}

/** Register the routes once per process, released with the plugin fiber. */
let routesMounted = false

/**
 * Mount the wallpaper routes on the host web server.
 * @param ctx - owning host context (the `webServer` service is required).
 */
export function apply(ctx) {
  let webServer = null
  try {
    webServer = ctx.get('webServer') ?? ctx.webServer ?? null
  } catch {
    webServer = null
  }
  if (webServer === null || webServer === undefined) return
  ctx.effect(() => {
    if (routesMounted) return () => {}
    const dispose = webServer.register({ kind: 'prefix', path: ROUTE, handler: handle })
    routesMounted = true
    return () => {
      routesMounted = false
      try {
        dispose()
      } catch { /* already gone */ }
    }
  }, 'wallpaper-themes: routes')
}
