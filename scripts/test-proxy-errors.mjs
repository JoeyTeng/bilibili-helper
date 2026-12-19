#!/usr/bin/env node
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outFile = path.join(rootDir, '.codex-tmp/tests/proxy-errors.mjs')
await mkdir(path.dirname(outFile), { recursive: true })
await build({
    entryPoints: [path.join(rootDir, 'packages/unblock-area-limit/src/feature/bili/proxy_errors.ts')],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2020',
})
const { classifyProxyError, describeProxyError, getProxyAuthState, getProxyErrorFeedback, getProxyErrorPriority, isEntitlementProxyError } = await import(pathToFileURL(outFile).href)
Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => null },
    writable: true,
    configurable: true,
})

const cases = [
    [{ code: 401, message: 'access_key required' }, 'auth-required'],
    [{ code: 401, message: 'missing access_token' }, 'auth-required'],
    [{ code: 401, message: 'access_key is invalid' }, 'auth-invalid'],
    [{ code: 401, msg: 'token expired' }, 'auth-invalid'],
    [{ code: -101, message: '授权已过期' }, 'auth-invalid'],
    [{ code: 401 }, 'access-denied'],
    [{ status: 401 }, 'access-denied'],
    [{ status: 403 }, 'access-denied'],
    [{ code: -10403, message: '抱歉您所在地区不可观看！' }, 'region'],
    [{ code: -10403, message: '僅限台灣地區' }, 'region'],
    [{ code: -10403, message: '大会员专享限制：当前账号没有该集播放权限' }, 'entitlement'],
    [{ code: -10403, message: '账号授权有效，但需要大会员观看权限' }, 'entitlement'],
    [{ code: -10403, message: '本大会员专享视频在您所在地区不可观看' }, 'region'],
    [{ code: -10403, message: '不需要账号授权，但您所在地区不可观看' }, 'region'],
    [{ code: -10403, message: '权限不足' }, 'other'],
    [{ code: -10403 }, 'other'],
    [{ code: -500, message: '查询大会员状态失败' }, 'other'],
    [{ status: 0 }, 'transport'],
    [new TypeError('Failed to fetch'), 'transport'],
    [new Error('proxy playurl timeout'), 'timeout'],
    [new SyntaxError('Invalid JSON response'), 'other'],
]
for (const [error, expected] of cases) {
    assert.equal(classifyProxyError(error), expected, describeProxyError(error))
    assert.equal(isEntitlementProxyError(error), expected === 'entitlement')
}

const networkError = { status: 0, statusText: 'error', readyState: 0 }
for (const state of ['missing', 'expired', 'present', 'unknown']) {
    const feedback = getProxyErrorFeedback(networkError, state)
    assert.equal(feedback.kind, 'transport')
    assert.equal(feedback.title, '无法读取解析服务器响应')
    assert.match(feedback.detail, /HTTP 0/)
}
assert.match(getProxyErrorFeedback(networkError, 'missing').detail, /未检测到脚本账号授权；部分解析服务器需要授权/)
assert.match(getProxyErrorFeedback(networkError, 'present').detail, /无法确认是否有效/)
assert.match(getProxyErrorFeedback(networkError, 'expired').detail, /本次请求的具体失败原因尚无法确认/)
assert.match(getProxyErrorFeedback(networkError, 'unknown').detail, /无法读取本地授权状态/)
assert.doesNotMatch(getProxyErrorFeedback(networkError, 'unknown').detail, /未检测到脚本账号授权/)

const regionError = { code: -10403, message: '抱歉您所在地区不可观看！' }
const entitlementError = { code: -10403, message: '大会员专享限制' }
assert.equal(getProxyErrorFeedback(regionError, 'missing').kind, 'region')
assert.match(getProxyErrorFeedback(regionError).detail, /对应地区设置/)
assert.doesNotMatch(getProxyErrorFeedback(regionError).detail, /大会员|付费/)
assert.equal(getProxyErrorPriority(regionError), 200)
assert.equal(getProxyErrorPriority(entitlementError), 300)
assert.equal(getProxyErrorFeedback({ status: 401 }).kind, 'access-denied')
assert.match(getProxyErrorFeedback({ status: 401 }).detail, /不足以判断账号授权是否失效/)
assert.equal(getProxyErrorFeedback(new Error('proxy playurl timeout'), 'missing').kind, 'timeout')

const now = 1_800_000_000_000
function storageState(hasKey, expiry) {
    // Only key presence is relevant; no credential-shaped fixture is needed.
    globalThis.localStorage = {
        getItem(name) {
            return name === 'access_key' ? (hasKey ? 'present' : null) : expiry
        },
    }
    return getProxyAuthState(now)
}
assert.equal(storageState(false, null), 'missing')
assert.equal(storageState(true, null), 'present')
assert.equal(storageState(true, 'invalid'), 'present')
assert.equal(storageState(true, String(now + 1000)), 'present')
assert.equal(storageState(true, String(now)), 'expired')
assert.equal(storageState(true, String(now / 1000 - 1)), 'expired')
assert.equal(storageState(true, String(now / 1000 + 1)), 'present')
globalThis.localStorage = { getItem() { throw new Error('Storage unavailable') } }
assert.equal(getProxyAuthState(now), 'unknown')
delete globalThis.localStorage
assert.equal(getProxyAuthState(now), 'unknown')

console.log('proxy-error feedback tests passed')
