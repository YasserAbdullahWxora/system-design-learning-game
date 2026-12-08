/*
 * The component catalog the board and the Playground panels share: built-in components plus the student's custom
 * ones ('sd:custom' in localStorage).
 */
import { createCustomRegistry } from '@/core'

export const registry = createCustomRegistry(typeof localStorage === 'undefined' ? null : localStorage)
