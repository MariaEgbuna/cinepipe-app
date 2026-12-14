import AccountMenu from './AccountMenu'

// The bar across the top of Home on phones. Wider screens use the Sidebar.
// Search lives in the Library, so the header only has the account.
export default function Header({ email, onAbout, onSignOut, onSignIn }) {
  return (
    <header className="header">
      <div className="header-brand">
        <img src="/favicon.svg" alt="" width="34" height="34" />
        <span>CinePipe</span>
      </div>
      <div className="header-actions">
        <AccountMenu email={email} onAbout={onAbout} onSignOut={onSignOut} onSignIn={onSignIn} />
      </div>
    </header>
  )
}