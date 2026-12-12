import { useState } from 'react'
import Toggle from './Toggle'
import { applyTheme, savedChoice } from './theme'

const CHOICES = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

// System, Light or Dark, inside the account menu
export default function ThemeSwitch() {
  // read when the menu opens, so both menus (sidebar and phone) agree
  const [theme, setTheme] = useState(savedChoice)

  function choose(next) {
    applyTheme(next)
    setTheme(next)
  }

  return (
    <div className="theme-switch" role="group" aria-label="Theme">
      <Toggle view={theme} onChange={choose} options={CHOICES} segmented />
    </div>
  )
}