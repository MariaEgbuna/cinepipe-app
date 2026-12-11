import Icon from './Icon'

// "+ Log" opens the search page: pick a title there, then tap Log on it
export function LogButton({ onSearch }) {
  return (
    <button type="button" className="log-button" onClick={onSearch}>
      <Icon name="plus" size={18} />
      Log
    </button>
  )
}

// Looks like a search box, and opens the search page
export function SearchField({ onSearch }) {
  return (
    <button type="button" className="search-field" onClick={onSearch}>
      <Icon name="search" size={18} />
      Search titles
    </button>
  )
}

// The bar at the top of a page on wider screens: its name, search and Log
export default function PageBar({ title, onSearch }) {
  return (
    <div className="page-bar">
      <p className="page-bar-title">{title}</p>
      <SearchField onSearch={onSearch} />
      <LogButton onSearch={onSearch} />
    </div>
  )
}
