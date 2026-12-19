import { Objects } from "../../util/objects"

export type ProxyAuthState = 'missing' | 'expired' | 'present' | 'unknown'
export type ProxyErrorKind = 'auth-required' | 'auth-invalid' | 'region' | 'entitlement' | 'access-denied' | 'transport' | 'timeout' | 'other'

const missingTokenPattern = /(?:access[_ -]?(?:key|token)|\btoken\b)[\s:：_-]*(?:is[\s_-]+)?(?:required|missing|not[\s_-]+provided|empty)|(?:missing|required)[\s:：_-]+(?:access[_ -]?(?:key|token)|token)/i
const invalidTokenPattern = /(?:access[_ -]?(?:key|token)|\btoken\b)[\s:：_-]*(?:is[\s_-]+)?(?:invalid|expired|revoked)|(?:invalid|expired|revoked)[\s:：_-]+(?:access[_ -]?(?:key|token)|token)/i
const missingAuthorizationPattern = /(?:缺少|未提供).{0,8}(?:access[_ -]?(?:key|token)|令牌|授权|授權)|(?:access[_ -]?(?:key|token)|令牌)(?:不能为空|不能為空)|^(?:未授权|未授權|需要(?:账号|帳號)?(?:授权|授權))/i
const invalidAuthorizationPattern = /(?:access[_ -]?(?:key|token)|令牌|授权|授權)(?:已|已经|已經)?(?:无效|無效|失效|过期|過期|撤销|撤銷)/i
const regionRestrictionPattern = /(?:地区|地區|区域|區域).*(?:限制|不可|不能|不允许|不允許|不支持|不支援|受限)|(?:仅限|僅限|限制|受限).*(?:地区|地區|区域|區域)|(?:area|region)[ _-]*(?:limit|restrict|block|unavailable)|not available.*(?:region|area)/i
const entitlementRequirementPattern = /(?:大会员|大會員).*(?:专享|專享|权限|權限|开通|開通)|(?:需要|需开通|需開通).*(?:大会员|大會員)|会员专享|會員專享|付费观看|付費觀看|请先购买|請先購買|(?:vip|payment)[ _-]*required/i

export function getProxyAuthState(now = Date.now()): ProxyAuthState {
    try {
        if (!localStorage.getItem('access_key')?.trim()) return 'missing'
        const expiresAt = Number(localStorage.getItem('oauth_expires_at'))
        if (Number.isFinite(expiresAt) && expiresAt > 0) {
            const expiresAtMs = expiresAt < 1e12 ? expiresAt * 1000 : expiresAt
            if (now >= expiresAtMs) return 'expired'
        }
        return 'present'
    } catch (_) {
        return 'unknown'
    }
}

export function describeProxyError(error: any): string {
    if (error instanceof Error) return error.message
    if (error?.message || error?.msg) return String(error.message || error.msg)
    if (error?.code != null) return String(error.code)
    if (error?.status === 0) return '无法读取解析服务器响应（HTTP 0）'
    if (error?.status != null) return `HTTP ${error.status}`
    return String(Objects.stringify(error))
}

export function classifyProxyError(error: any): ProxyErrorKind {
    const message = describeProxyError(error)
    if (missingTokenPattern.test(message) || missingAuthorizationPattern.test(message)) return 'auth-required'
    if (invalidTokenPattern.test(message) || invalidAuthorizationPattern.test(message)) return 'auth-invalid'
    if (regionRestrictionPattern.test(message)) return 'region'
    if (entitlementRequirementPattern.test(message)) return 'entitlement'
    if (error?.status === 401 || error?.status === 403 || error?.code === 401 || error?.code === 403) return 'access-denied'
    if (/(timeout|timed out|超时|逾時|逾时)/i.test(message)) return 'timeout'
    if (error?.status === 0 || /(failed to fetch|network error|networkerror|load failed)/i.test(message)) return 'transport'
    return 'other'
}

export function isEntitlementProxyError(error: any) {
    return classifyProxyError(error) === 'entitlement'
}

export function getProxyErrorPriority(error: any) {
    switch (classifyProxyError(error)) {
        case 'auth-required':
        case 'auth-invalid': return 400
        case 'entitlement': return 300
        case 'region': return 200
    }
    if (error instanceof Error) return 100
    if (error?.status != null) return 80
    if (error?.code != null) return 60
    return 0
}

export function getProxyErrorFeedback(error: any, authState = getProxyAuthState()) {
    const kind = classifyProxyError(error)
    const message = describeProxyError(error)
    switch (kind) {
        case 'auth-required':
            return { kind, title: '解析服务器要求账号授权', detail: '解析服务器明确要求账号授权。请在脚本设置中完成账号授权后重试。' }
        case 'auth-invalid':
            return { kind, title: '解析服务器拒绝了账号授权', detail: '解析服务器提示授权无效或已过期。请在脚本设置中重新授权后重试。' }
        case 'region':
            return { kind, title: '解析服务器返回地区限制', detail: `${message}。请检查所选解析服务器及对应地区设置。` }
        case 'entitlement':
            return { kind, title: '该集需要相应观看权限', detail: `${message}。请确认授权账号具有该集所需的大会员或付费观看权限。` }
        case 'access-denied':
            return { kind, title: '解析服务器拒绝访问', detail: `${message}。请检查该服务器的认证配置和账号授权；此响应不足以判断账号授权是否失效。` }
        case 'transport': {
            const hints: Record<ProxyAuthState, string> = {
                missing: '未检测到脚本账号授权；部分解析服务器需要授权。请在脚本设置中完成账号授权后重试，也请检查网络和服务器状态。',
                expired: '保存的账号授权已到期，请在脚本设置中重新授权后重试；本次请求的具体失败原因尚无法确认。',
                present: '已检测到本地授权，但无法确认是否有效。请检查网络和服务器的跨域配置，必要时重新授权。',
                unknown: '无法读取本地授权状态。请检查网络、解析服务器及脚本设置中的账号授权状态。',
            }
            return { kind, title: '无法读取解析服务器响应', detail: `${message}。${hints[authState]}` }
        }
        case 'timeout':
            return { kind, title: '解析服务器请求超时', detail: '请求解析服务器超时，请检查网络或更换解析服务器后重试。' }
        default:
            return { kind, title: '解析播放地址失败', detail: message }
    }
}
