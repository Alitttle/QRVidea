import { ref, computed } from 'vue'

export const useAuth = () => {
  const isLoggedIn = ref(false)

  const checkAuth = () => {
    if (import.meta.client) {
      isLoggedIn.value = !!localStorage.getItem('user_token')
    }
    return isLoggedIn.value
  }

  const login = (token: string) => {
    if (import.meta.client) {
      localStorage.setItem('user_token', token)
      isLoggedIn.value = true
    }
  }

  const logout = () => {
    if (import.meta.client) {
      localStorage.removeItem('user_token')
      isLoggedIn.value = false
    }
  }

  const requireAuth = () => {
    return checkAuth()
  }

  return {
    isLoggedIn: computed(() => isLoggedIn.value),
    checkAuth,
    login,
    logout,
    requireAuth
  }
}
