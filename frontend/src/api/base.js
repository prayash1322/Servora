const configured = import.meta.env.VITE_API_URL
// Keep local requests on Vite's /api proxy when previewing on another port.
const useProxy = import.meta.env.DEV && /^http:\/\/(localhost|127\.0\.0\.1):3000\/api\/?$/.test(configured)
export const apiBaseUrl = useProxy ? '/api' : configured || '/api'
