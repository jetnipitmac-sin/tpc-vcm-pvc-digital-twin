import { useEffect, useState } from 'react'

export const MOBILE_Q = '(max-width: 760px)'
export const isMobileNow = () => typeof window !== 'undefined' && window.matchMedia(MOBILE_Q).matches

export function useIsMobile() {
  const [m, setM] = useState(isMobileNow)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_Q)
    const f = () => setM(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  return m
}
