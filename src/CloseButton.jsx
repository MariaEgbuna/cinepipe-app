// The round close button at the top of a window. It stays in view as you scroll.
export default function CloseButton({ onClick }) {
  return (
    <button type="button" className="close" aria-label="Close" onClick={onClick}>
      <span aria-hidden="true">{'\u00d7'}</span>
    </button>
  )
}
