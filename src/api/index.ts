import type { ConsoleApi } from './contract'
import { httpApi } from './httpApi'
import { mockApi } from './mock'

const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

/**
 * Single entry point for all data access.
 * Set VITE_USE_MOCK=false and VITE_API_BASE_URL=<backend origin> to switch
 * to the REST implementation without touching views or stores.
 */
export const api: ConsoleApi = useMock ? mockApi : httpApi

export const isMockApi = useMock

export type { ConsoleApi }
