import { useSyncExternalStore } from 'react'
import { getBlocked, subscribeBlocked } from './blockedSellers.js'

const NONE = []
export const useBlockedSellers = () => useSyncExternalStore(subscribeBlocked, getBlocked, () => NONE)
