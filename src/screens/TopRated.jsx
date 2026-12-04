import { useState } from 'react'
import RankedList from '../RankedList'
import Toggle from '../Toggle'
import { topRated } from '../topRated'

export default function TopRated({ watches, titles, onOpen }) {
  const [type, setType] = useState('movie')
  const top = topRated(watches, type)

  return (
    <>
      <Toggle
        view={type}
        onChange={setType}
        options={[
          { id: 'movie', label: 'Movies' },
          { id: 'series', label: 'Seasons' },
        ]}
      />
      {top.length === 0 ? (
        <p className="note">Nothing rated yet.</p>
      ) : (
        <RankedList watches={top} titles={titles} onOpen={onOpen} />
      )}
    </>
  )
}