import { type ReactNode, Suspense, useEffect, useRef, useState } from 'react'

export default function LazyOnView({
  children,
  height = 240,
}: {
  children: ReactNode
  height?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOn(true)
      return
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setOn(true)
          io.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} style={{ minHeight: height }}>
      {on ? <Suspense fallback={null}>{children}</Suspense> : null}
    </div>
  )
}
