import Icon from './Icon'

// "+ Log", used in the Diary's bar. It opens the search page: pick a title there, then tap Log on it
export function LogButton({ onSearch }) {
  return (
    <button type="button" className="log-button" onClick={onSearch}>
      <Icon name="plus" size={18} />
      Log
    </button>
  )
}