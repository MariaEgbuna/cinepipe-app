import Icon from './Icon'
import AccountMenu from './AccountMenu'

// The bar across the top of Home on phones. Wider screens use the Sidebar.
export default function Header({ email, onAbout, onSignOut, onSearch }) {
  return (
    <header className="header">
      <div className="header-brand">
        <img src="/favicon.svg" alt="" width="34" height="34" />
        <span>CinePipe</span>
      </div>
      <div className="header-actions">
        <button
          type="button"
          className="icon-button"
          aria-label="Search"
          onClick={onSearch}
        >
          <Icon name="search" size={18} />
        </button>
        <AccountMenu email={email} onAbout={onAbout} onSignOut={onSignOut} />
      </div>
    </header>
  )
}
