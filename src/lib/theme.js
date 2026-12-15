const KEY = 'tema'

// 'claro' | 'oscuro' | 'sistema'
export function getTheme() {
  return localStorage.getItem(KEY) || 'sistema'
}

export function setTheme(value) {
  localStorage.setItem(KEY, value)
  applyStoredTheme()
}

export function applyStoredTheme() {
  const value = getTheme()
  const root = document.documentElement
  if (value === 'sistema') root.removeAttribute('data-tema')
  else root.setAttribute('data-tema', value)
}
