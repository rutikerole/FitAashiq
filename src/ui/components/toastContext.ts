import { createContext, useContext } from 'react'

export type ToastTone = 'love' | 'gold' | 'plain'
/**
 * Shows a toast. `spoken` is how a screen reader should read it when that differs from the text
 * ("kg/haath" is read "kg per hand").
 */
export type Show = (text: string, tone?: ToastTone, spoken?: string) => void

export const ToastContext = createContext<Show>(() => undefined)

export function useToast(): Show {
  return useContext(ToastContext)
}
