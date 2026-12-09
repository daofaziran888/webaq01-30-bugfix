import { reactive } from 'vue'

// 极简路径路由：只支持「概览 /」与「模块 /:moduleKey」两跳，
// 直接访问 /handover 也能命中，避免为这点跳转引入整套路由运行时。
export const routeState = reactive({ path: normalize(location.pathname) })

function normalize(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

export function navigate(path: string): void {
  const next = normalize(path)
  if (next === routeState.path) return
  history.pushState(null, '', next)
  routeState.path = next
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    routeState.path = normalize(location.pathname)
  })
}

export function moduleKeyForPath(path: string): string {
  return path === '/' ? '' : path.replace(/^\/+/, '')
}
