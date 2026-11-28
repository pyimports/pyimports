"use client";

import { create } from "zustand";

interface CartDrawerState {
  open: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}

// Estado (só em memória) do carrinho lateral (CartDrawer.tsx). Abre pelo
// ícone do carrinho na navbar e sempre que um produto é adicionado — abrir
// o painel já serve de confirmação, substituindo o antigo toast.
export const useCartDrawerStore = create<CartDrawerState>((set) => ({
  open: false,
  openDrawer: () => set({ open: true }),
  closeDrawer: () => set({ open: false }),
}));
