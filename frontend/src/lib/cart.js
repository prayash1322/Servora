import { createContext, useContext } from 'react'
export const CartContext = createContext(null)
export const useCart = () => useContext(CartContext)
export const cost = s => Math.round((s.basePrice + s.inspectionFee) * 100) / 100
