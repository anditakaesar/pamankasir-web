"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import {
  calculateLineTotal,
  calculateLineUnitPrice,
  calculateOrderBreakdown,
} from "@/lib/pos/pricing";
import type {
  CartLine,
  CartState,
  OrderDetailDto,
  PosCharge,
  PosMenuItem,
  PosOrderType,
  PosPricingMode,
  PosWeightUnit,
  PriceBreakdown,
  SelectedVariantOption,
} from "@/lib/pos/types";
import {
  buildCartLineKey,
  buildVariantSummary,
  normalizeItemNote,
} from "@/lib/pos/variant-rules";

export interface UpsertConfiguredLinePayload {
  existingLineKey?: string;
  item: PosMenuItem;
  selectedOptions: SelectedVariantOption[];
  itemNote: string;
  qty: number;
  weightGrams?: number | null;
}

type CartAction =
  | { type: "HYDRATE"; state: CartState }
  | { type: "ADD_OR_INCREMENT_SIMPLE_ITEM"; item: PosMenuItem }
  | { type: "UPSERT_CONFIGURED_LINE"; payload: UpsertConfiguredLinePayload }
  | { type: "INCREMENT_LINE"; lineKey: string }
  | { type: "DECREMENT_LINE"; lineKey: string }
  | { type: "REMOVE_LINE"; lineKey: string }
  | { type: "DECREMENT_LATEST_BY_MENU_ITEM"; menuItemId: string }
  | { type: "SET_ORDER_TYPE"; orderType: PosOrderType }
  | { type: "SET_CUSTOMER_NAME"; value: string }
  | { type: "SET_ORDER_NOTE"; value: string }
  | { type: "SET_DISCOUNT"; amountIdr: number }
  | { type: "TOGGLE_CHARGE"; charge: PosCharge }
  | { type: "SET_OPEN_CHARGE_AMOUNT"; chargeId: string; amountIdr: number }
  | {
      type: "LOAD_OPEN_ORDER";
      order: OrderDetailDto;
      menuItems: PosMenuItem[];
      charges: PosCharge[];
    }
  | { type: "CLEAR_CART"; defaultChargeIds: string[] };

function getDefaultAppliedChargeIds(charges: PosCharge[]): string[] {
  return charges
    .filter((c) => c.isActive && c.autoApply && c.pricingType !== "OPEN")
    .map((c) => c.id);
}

function createInitialCartState(charges: PosCharge[]): CartState {
  return {
    items: [],
    orderType: "DINE_IN",
    customerName: "",
    orderNote: "",
    discountIdr: 0,
    appliedChargeIds: getDefaultAppliedChargeIds(charges),
    openChargeAmounts: {},
    editingOrderId: null,
    editingOrderNumber: null,
  };
}

function sanitizeHydratedState(
  raw: unknown,
  charges: PosCharge[],
): CartState | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<CartState>;
  if (!Array.isArray(candidate.items)) return null;

  const activeChargeMap = new Map(
    charges.filter((c) => c.isActive).map((c) => [c.id, c]),
  );

  const rawOpenAmounts =
    candidate.openChargeAmounts &&
    typeof candidate.openChargeAmounts === "object"
      ? candidate.openChargeAmounts
      : {};

  const openChargeAmounts: Record<string, number> = {};
  for (const [id, val] of Object.entries(rawOpenAmounts)) {
    const chg = activeChargeMap.get(id);
    if (
      chg &&
      chg.pricingType === "OPEN" &&
      typeof val === "number" &&
      Number.isFinite(val) &&
      val > 0
    ) {
      openChargeAmounts[id] = Math.round(val);
    }
  }

  const appliedChargeIds = Array.isArray(candidate.appliedChargeIds)
    ? candidate.appliedChargeIds.filter((id): id is string => {
        if (typeof id !== "string") return false;
        const chg = activeChargeMap.get(id);
        if (!chg) return false;
        if (chg.pricingType === "OPEN") {
          return (openChargeAmounts[id] ?? 0) > 0;
        }
        return true;
      })
    : getDefaultAppliedChargeIds(charges);

  return {
    items: candidate.items
      .filter(
        (line): line is CartLine =>
          Boolean(line) &&
          typeof line.lineKey === "string" &&
          typeof line.menuItemId === "string" &&
          typeof line.qty === "number" &&
          line.qty > 0 &&
          typeof line.unitPriceIdr === "number",
      )
      .map((line) => {
        const pricingMode: PosPricingMode =
          line.pricingMode === "WEIGHT" ? "WEIGHT" : "UNIT";
        const weightUnit: PosWeightUnit | null =
          pricingMode === "WEIGHT" &&
          (line.weightUnit === "KG" ||
            line.weightUnit === "ONS_100G" ||
            line.weightUnit === "GRAM")
            ? line.weightUnit
            : pricingMode === "WEIGHT"
              ? "KG"
              : null;
        const weightGrams =
          pricingMode === "WEIGHT" &&
          typeof line.weightGrams === "number" &&
          Number.isFinite(line.weightGrams) &&
          line.weightGrams > 0
            ? Math.round(line.weightGrams)
            : null;
        const qty = pricingMode === "WEIGHT" ? 1 : Math.max(1, Math.round(line.qty));
        const selectedOptions = Array.isArray(line.selectedOptions)
          ? line.selectedOptions
          : [];
        const basePriceIdr =
          typeof line.basePriceIdr === "number"
            ? line.basePriceIdr
            : line.unitPriceIdr;
        const lineTotalIdr =
          typeof line.lineTotalIdr === "number" &&
          Number.isFinite(line.lineTotalIdr) &&
          line.lineTotalIdr >= 0
            ? Math.round(line.lineTotalIdr)
            : calculateLineTotal({
                pricingMode,
                basePriceIdr,
                selectedOptions,
                qty,
                weightUnit,
                weightGrams,
              });
        return {
          ...line,
          basePriceIdr,
          pricingMode,
          weightUnit,
          weightGrams,
          qty,
          selectedOptions,
          lineTotalIdr,
        };
      })
      .filter(
        (line) =>
          line.pricingMode !== "WEIGHT" ||
          (typeof line.weightGrams === "number" && line.weightGrams > 0),
      ),
    orderType: candidate.orderType === "TAKEAWAY" ? "TAKEAWAY" : "DINE_IN",
    customerName:
      typeof candidate.customerName === "string" ? candidate.customerName : "",
    orderNote:
      typeof candidate.orderNote === "string" ? candidate.orderNote : "",
    discountIdr:
      typeof candidate.discountIdr === "number" &&
      Number.isFinite(candidate.discountIdr) &&
      candidate.discountIdr > 0
        ? Math.round(candidate.discountIdr)
        : 0,
    appliedChargeIds,
    openChargeAmounts,
    editingOrderId:
      typeof candidate.editingOrderId === "string" && candidate.editingOrderId
        ? candidate.editingOrderId
        : null,
    editingOrderNumber:
      typeof candidate.editingOrderNumber === "string" &&
      candidate.editingOrderNumber
        ? candidate.editingOrderNumber
        : null,
  };
}

function generateWeightLineKey(menuItemId: string): string {
  const unique =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `weight:${menuItemId}:${unique}`;
}

function buildLine(
  item: PosMenuItem,
  selectedOptions: SelectedVariantOption[],
  itemNote: string,
  qty: number,
  weightGrams?: number | null,
  existingLineKey?: string,
): CartLine {
  const normalizedNote = normalizeItemNote(itemNote);
  const isWeight = item.pricingMode === "WEIGHT";
  const resolvedWeightUnit = isWeight ? (item.weightUnit ?? "KG") : null;
  const resolvedWeightGrams =
    isWeight && typeof weightGrams === "number" && weightGrams > 0
      ? Math.round(weightGrams)
      : null;
  const resolvedQty = isWeight ? 1 : Math.max(1, Math.round(qty));

  const lineKey = isWeight
    ? existingLineKey || generateWeightLineKey(item.id)
    : buildCartLineKey(
        item.id,
        selectedOptions.map((o) => o.optionId),
        normalizedNote,
      );

  const unitPriceIdr = isWeight
    ? Math.max(0, Math.round(item.priceIdr))
    : calculateLineUnitPrice(item.priceIdr, selectedOptions);

  const lineTotalIdr = calculateLineTotal({
    pricingMode: item.pricingMode,
    basePriceIdr: item.priceIdr,
    selectedOptions,
    qty: resolvedQty,
    weightUnit: resolvedWeightUnit,
    weightGrams: resolvedWeightGrams,
  });

  return {
    lineKey,
    menuItemId: item.id,
    name: item.name,
    basePriceIdr: item.priceIdr,
    unitPriceIdr,
    pricingMode: item.pricingMode,
    weightUnit: resolvedWeightUnit,
    weightGrams: resolvedWeightGrams,
    lineTotalIdr,
    categoryName: item.categoryName,
    categoryIconKey: item.categoryIconKey,
    categoryColorTone: item.categoryColorTone,
    imageUrl: item.imageUrl,
    selectedOptions,
    variantSummary: buildVariantSummary(selectedOptions),
    itemNote: normalizedNote,
    qty: resolvedQty,
  };
}

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "HYDRATE":
      return action.state;

    case "ADD_OR_INCREMENT_SIMPLE_ITEM": {
      if (action.item.pricingMode === "WEIGHT") {
        return state;
      }
      const lineKey = buildCartLineKey(action.item.id, [], "");
      const existingIndex = state.items.findIndex((l) => l.lineKey === lineKey);
      if (existingIndex >= 0) {
        const items = [...state.items];
        const nextQty = items[existingIndex].qty + 1;
        items[existingIndex] = {
          ...items[existingIndex],
          qty: nextQty,
          lineTotalIdr: items[existingIndex].unitPriceIdr * nextQty,
        };
        return { ...state, items };
      }

      return {
        ...state,
        items: [...state.items, buildLine(action.item, [], "", 1)],
      };
    }

    case "UPSERT_CONFIGURED_LINE": {
      const {
        existingLineKey,
        item,
        selectedOptions,
        itemNote,
        qty,
        weightGrams,
      } = action.payload;
      const nextLine = buildLine(
        item,
        selectedOptions,
        itemNote,
        qty,
        weightGrams,
        existingLineKey,
      );

      if (existingLineKey) {
        const existingIndex = state.items.findIndex(
          (l) => l.lineKey === existingLineKey,
        );
        if (existingIndex === -1) {
          return { ...state, items: [...state.items, nextLine] };
        }

        if (nextLine.pricingMode === "WEIGHT" || nextLine.lineKey === existingLineKey) {
          const items = [...state.items];
          items[existingIndex] = nextLine;
          return { ...state, items };
        }

        const mergeTargetIndex = state.items.findIndex(
          (l) => l.lineKey === nextLine.lineKey,
        );
        if (mergeTargetIndex >= 0) {
          const items = state.items
            .map((line, idx) => {
              if (idx !== mergeTargetIndex) return line;
              const mergedQty = line.qty + nextLine.qty;
              return {
                ...nextLine,
                qty: mergedQty,
                lineTotalIdr: nextLine.unitPriceIdr * mergedQty,
              };
            })
            .filter((line) => line.lineKey !== existingLineKey);
          return { ...state, items };
        }

        const items = [...state.items];
        items[existingIndex] = nextLine;
        return { ...state, items };
      }

      if (nextLine.pricingMode === "WEIGHT") {
        return { ...state, items: [...state.items, nextLine] };
      }

      const mergeIndex = state.items.findIndex(
        (l) => l.lineKey === nextLine.lineKey,
      );
      if (mergeIndex >= 0) {
        const items = [...state.items];
        const mergedQty = items[mergeIndex].qty + nextLine.qty;
        items[mergeIndex] = {
          ...nextLine,
          qty: mergedQty,
          lineTotalIdr: nextLine.unitPriceIdr * mergedQty,
        };
        return { ...state, items };
      }

      return { ...state, items: [...state.items, nextLine] };
    }

    case "INCREMENT_LINE": {
      return {
        ...state,
        items: state.items.map((line) => {
          if (line.lineKey !== action.lineKey || line.pricingMode === "WEIGHT") {
            return line;
          }
          const nextQty = line.qty + 1;
          return {
            ...line,
            qty: nextQty,
            lineTotalIdr: line.unitPriceIdr * nextQty,
          };
        }),
      };
    }

    case "DECREMENT_LINE": {
      return {
        ...state,
        items: state.items
          .map((line) => {
            if (line.lineKey !== action.lineKey) return line;
            if (line.pricingMode === "WEIGHT") {
              return { ...line, qty: 0 };
            }
            const nextQty = line.qty - 1;
            return {
              ...line,
              qty: nextQty,
              lineTotalIdr: line.unitPriceIdr * nextQty,
            };
          })
          .filter((line) => line.qty > 0),
      };
    }

    case "REMOVE_LINE": {
      return {
        ...state,
        items: state.items.filter((line) => line.lineKey !== action.lineKey),
      };
    }

    case "DECREMENT_LATEST_BY_MENU_ITEM": {
      let targetIndex = -1;
      for (let i = state.items.length - 1; i >= 0; i -= 1) {
        if (state.items[i].menuItemId === action.menuItemId) {
          targetIndex = i;
          break;
        }
      }
      if (targetIndex === -1) return state;

      const items = [...state.items];
      if (items[targetIndex].pricingMode === "WEIGHT" || items[targetIndex].qty <= 1) {
        items.splice(targetIndex, 1);
      } else {
        const nextQty = items[targetIndex].qty - 1;
        items[targetIndex] = {
          ...items[targetIndex],
          qty: nextQty,
          lineTotalIdr: items[targetIndex].unitPriceIdr * nextQty,
        };
      }
      return { ...state, items };
    }

    case "SET_ORDER_TYPE":
      return { ...state, orderType: action.orderType };

    case "SET_CUSTOMER_NAME":
      return { ...state, customerName: action.value };

    case "SET_ORDER_NOTE":
      return { ...state, orderNote: action.value };

    case "SET_DISCOUNT": {
      const safe = Number.isFinite(action.amountIdr)
        ? Math.max(0, Math.round(action.amountIdr))
        : 0;
      return { ...state, discountIdr: safe };
    }

    case "TOGGLE_CHARGE": {
      const { charge } = action;
      const isApplied = state.appliedChargeIds.includes(charge.id);

      if (charge.pricingType === "OPEN") {
        if (isApplied) {
          const nextOpen = { ...state.openChargeAmounts };
          delete nextOpen[charge.id];
          return {
            ...state,
            appliedChargeIds: state.appliedChargeIds.filter(
              (id) => id !== charge.id,
            ),
            openChargeAmounts: nextOpen,
          };
        }
        return state;
      }

      return {
        ...state,
        appliedChargeIds: isApplied
          ? state.appliedChargeIds.filter((id) => id !== charge.id)
          : [...state.appliedChargeIds, charge.id],
      };
    }

    case "SET_OPEN_CHARGE_AMOUNT": {
      const safe = Number.isFinite(action.amountIdr)
        ? Math.max(0, Math.round(action.amountIdr))
        : 0;
      const nextOpen = { ...state.openChargeAmounts };

      if (safe <= 0) {
        delete nextOpen[action.chargeId];
        return {
          ...state,
          appliedChargeIds: state.appliedChargeIds.filter(
            (id) => id !== action.chargeId,
          ),
          openChargeAmounts: nextOpen,
        };
      }

      nextOpen[action.chargeId] = safe;
      const appliedChargeIds = state.appliedChargeIds.includes(action.chargeId)
        ? state.appliedChargeIds
        : [...state.appliedChargeIds, action.chargeId];

      return {
        ...state,
        appliedChargeIds,
        openChargeAmounts: nextOpen,
      };
    }

    case "LOAD_OPEN_ORDER": {
      const menuMap = new Map(action.menuItems.map((m) => [m.id, m]));
      const activeChargeMap = new Map(
        action.charges.filter((c) => c.isActive).map((c) => [c.id, c]),
      );

      const reconstructedItems: CartLine[] = [];
      for (const orderItem of action.order.items) {
        if (!orderItem.menuItemId) continue;
        const menuItem = menuMap.get(orderItem.menuItemId);
        if (!menuItem) continue;

        const optionMap = new Map<string, SelectedVariantOption>();
        for (const group of menuItem.variantGroups) {
          for (const opt of group.options) {
            optionMap.set(opt.id, {
              groupId: group.id,
              groupName: group.name,
              optionId: opt.id,
              name: opt.name,
              priceDeltaIdr: opt.priceDeltaIdr,
            });
          }
        }

        const selectedOptions: SelectedVariantOption[] = [];
        for (const optId of orderItem.selectedOptionIds ?? []) {
          const found = optionMap.get(optId);
          if (found) selectedOptions.push(found);
        }

        reconstructedItems.push(
          buildLine(
            menuItem,
            selectedOptions,
            orderItem.itemNote,
            orderItem.qty,
            orderItem.weightGrams,
          ),
        );
      }

      const appliedChargeIds: string[] = [];
      const openChargeAmounts: Record<string, number> = {};
      for (const chg of action.order.charges) {
        if (!chg.chargeId) continue;
        const active = activeChargeMap.get(chg.chargeId);
        if (!active) continue;
        if (!appliedChargeIds.includes(active.id)) {
          appliedChargeIds.push(active.id);
        }
        if (active.pricingType === "OPEN" && chg.amountIdr > 0) {
          openChargeAmounts[active.id] = chg.amountIdr;
        }
      }

      return {
        items: reconstructedItems,
        orderType: action.order.orderType,
        customerName: action.order.customerName,
        orderNote: action.order.note,
        discountIdr: action.order.discountIdr,
        appliedChargeIds,
        openChargeAmounts,
        editingOrderId: action.order.id,
        editingOrderNumber: action.order.orderNumber,
      };
    }

    case "CLEAR_CART":
      return {
        items: [],
        orderType: "DINE_IN",
        customerName: "",
        orderNote: "",
        discountIdr: 0,
        appliedChargeIds: action.defaultChargeIds,
        openChargeAmounts: {},
        editingOrderId: null,
        editingOrderNumber: null,
      };
  }
}

export interface CartContextValue {
  state: CartState;
  charges: PosCharge[];
  breakdown: PriceBreakdown;
  totalQty: number;
  qtyByMenuItemId: Record<string, number>;
  addOrIncrementSimpleItem: (item: PosMenuItem) => void;
  upsertConfiguredLine: (payload: UpsertConfiguredLinePayload) => void;
  incrementLine: (lineKey: string) => void;
  decrementLine: (lineKey: string) => void;
  removeLine: (lineKey: string) => void;
  decrementLatestByMenuItem: (menuItemId: string) => void;
  setOrderType: (orderType: PosOrderType) => void;
  setCustomerName: (value: string) => void;
  setOrderNote: (value: string) => void;
  setDiscountIdr: (amountIdr: number) => void;
  toggleCharge: (charge: PosCharge) => void;
  setOpenChargeAmount: (chargeId: string, amountIdr: number) => void;
  loadOpenOrder: (order: OrderDetailDto, menuItems: PosMenuItem[]) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export interface CartProviderProps {
  storeId: string;
  charges: PosCharge[];
  children: ReactNode;
}

export function CartProvider({
  storeId,
  charges,
  children,
}: CartProviderProps) {
  const storageKey = `paman-kasir-cart:${storeId}`;
  const [state, dispatch] = useReducer(
    cartReducer,
    charges,
    createInitialCartState,
  );
  const hydratedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const sanitized = sanitizeHydratedState(parsed, charges);
        if (sanitized) {
          dispatch({ type: "HYDRATE", state: sanitized });
        }
      }
    } catch {
      // Ignore corrupt sessionStorage entries
    } finally {
      hydratedKeyRef.current = storageKey;
    }
  }, [storageKey, charges]);

  useEffect(() => {
    if (hydratedKeyRef.current !== storageKey) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy mode failures
    }
  }, [storageKey, state]);

  const defaultChargeIds = useMemo(
    () => getDefaultAppliedChargeIds(charges),
    [charges],
  );

  const breakdown = useMemo(
    () =>
      calculateOrderBreakdown({
        items: state.items,
        discountIdr: state.discountIdr,
        charges,
        appliedChargeIds: state.appliedChargeIds,
        openChargeAmounts: state.openChargeAmounts,
      }),
    [
      state.items,
      state.discountIdr,
      charges,
      state.appliedChargeIds,
      state.openChargeAmounts,
    ],
  );

  const qtyByMenuItemId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of state.items) {
      map[line.menuItemId] = (map[line.menuItemId] ?? 0) + line.qty;
    }
    return map;
  }, [state.items]);

  const addOrIncrementSimpleItem = useCallback((item: PosMenuItem) => {
    dispatch({ type: "ADD_OR_INCREMENT_SIMPLE_ITEM", item });
  }, []);

  const upsertConfiguredLine = useCallback(
    (payload: UpsertConfiguredLinePayload) => {
      dispatch({ type: "UPSERT_CONFIGURED_LINE", payload });
    },
    [],
  );

  const incrementLine = useCallback((lineKey: string) => {
    dispatch({ type: "INCREMENT_LINE", lineKey });
  }, []);

  const decrementLine = useCallback((lineKey: string) => {
    dispatch({ type: "DECREMENT_LINE", lineKey });
  }, []);

  const removeLine = useCallback((lineKey: string) => {
    dispatch({ type: "REMOVE_LINE", lineKey });
  }, []);

  const decrementLatestByMenuItem = useCallback((menuItemId: string) => {
    dispatch({ type: "DECREMENT_LATEST_BY_MENU_ITEM", menuItemId });
  }, []);

  const setOrderType = useCallback((orderType: PosOrderType) => {
    dispatch({ type: "SET_ORDER_TYPE", orderType });
  }, []);

  const setCustomerName = useCallback((value: string) => {
    dispatch({ type: "SET_CUSTOMER_NAME", value });
  }, []);

  const setOrderNote = useCallback((value: string) => {
    dispatch({ type: "SET_ORDER_NOTE", value });
  }, []);

  const setDiscountIdr = useCallback((amountIdr: number) => {
    dispatch({ type: "SET_DISCOUNT", amountIdr });
  }, []);

  const toggleCharge = useCallback((charge: PosCharge) => {
    dispatch({ type: "TOGGLE_CHARGE", charge });
  }, []);

  const setOpenChargeAmount = useCallback(
    (chargeId: string, amountIdr: number) => {
      dispatch({ type: "SET_OPEN_CHARGE_AMOUNT", chargeId, amountIdr });
    },
    [],
  );

  const loadOpenOrder = useCallback(
    (order: OrderDetailDto, menuItems: PosMenuItem[]) => {
      dispatch({ type: "LOAD_OPEN_ORDER", order, menuItems, charges });
    },
    [charges],
  );

  const clearCart = useCallback(() => {
    dispatch({ type: "CLEAR_CART", defaultChargeIds });
  }, [defaultChargeIds]);

  const value = useMemo<CartContextValue>(
    () => ({
      state,
      charges,
      breakdown,
      totalQty: breakdown.itemCount,
      qtyByMenuItemId,
      addOrIncrementSimpleItem,
      upsertConfiguredLine,
      incrementLine,
      decrementLine,
      removeLine,
      decrementLatestByMenuItem,
      setOrderType,
      setCustomerName,
      setOrderNote,
      setDiscountIdr,
      toggleCharge,
      setOpenChargeAmount,
      loadOpenOrder,
      clearCart,
    }),
    [
      state,
      charges,
      breakdown,
      qtyByMenuItemId,
      addOrIncrementSimpleItem,
      upsertConfiguredLine,
      incrementLine,
      decrementLine,
      removeLine,
      decrementLatestByMenuItem,
      setOrderType,
      setCustomerName,
      setOrderNote,
      setDiscountIdr,
      toggleCharge,
      setOpenChargeAmount,
      loadOpenOrder,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider.");
  }
  return ctx;
}
