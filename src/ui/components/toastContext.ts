import { createContext, useContext } from 'react'

export type ToastTone = 'love' | 'gold' | 'plain'
export type Show = (text: string, tone?: ToastTone) => void

export const ToastContext = createContext<Show>(() => undefined)

export function useToast(): Show {
  return useContext(ToastContext)
}
