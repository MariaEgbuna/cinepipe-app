import { createContext, useContext } from 'react'

// True only when the signed-in person is the owner. Visitors get false, and
// use it to hide the controls that change or share things. This is for the
// screen only: the database is what actually stops visitors.
export const OwnerContext = createContext(false)
export const useOwner = () => useContext(OwnerContext)
