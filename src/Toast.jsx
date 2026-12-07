import { useEffect, useState } from 'react'

export default function Toast() {
  const [text, setText] = useState('')

  useEffect(() => {
    let timer
    function show(e) {
      setText(e.detail)
      clearTimeout(timer)
      timer = setTimeout(() => setText(''), 4000)
    }
    window.addEventListener('toast', show)
    return () => {
      window.removeEventListener('toast', show)
      clearTimeout(timer)
    }
  }, [])

  if (!text) return null
  return (
    <p className="toast" role="status" onClick={() => setText('')}>
      {text}
    </p>
  )
}
