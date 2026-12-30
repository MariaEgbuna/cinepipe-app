import { useEffect, useState } from 'react'
import Icon from './Icon'

export default function Toast() {
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let timer
    function show(e) {
      setMessage(e.detail)
      clearTimeout(timer)
      // longer when there is something to tap
      timer = setTimeout(() => setMessage(null), e.detail.action ? 6000 : 4000)
    }
    window.addEventListener('toast', show)
    return () => {
      window.removeEventListener('toast', show)
      clearTimeout(timer)
    }
  }, [])

  if (!message) return null
  const { text, action, failed } = message
  return (
    <p className="toast" role="status" onClick={() => setMessage(null)}>
      {/* a tick when it worked, a red ! when it did not */}
      <span className={failed ? 'toast-mark toast-failed' : 'toast-mark'} aria-hidden="true">
        {failed ? '!' : <Icon name="check" size={16} />}
      </span>
      <span className="toast-text">{text}</span>
      {action && (
        <button type="button" className="toast-action" onClick={action.run}>
          {action.label}
        </button>
      )}
    </p>
  )
}
