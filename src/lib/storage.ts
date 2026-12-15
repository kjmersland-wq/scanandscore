// Everything the visitor saves stays in this browser: no account, no server copy.
import { useSyncExternalStore } from "react";
import { parseGoal, type Goal, type Grade, type Product } from "./scoring";

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return fallback;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

function write<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app still works, it just forgets.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function useStored<T>(key: string, fallback: T): T {
  return useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  );
}

// --- Goal ---
const GOAL_KEY = "ps:goal";
export const useGoal = (): Goal => parseGoal(useStored<string>(GOAL_KEY, "clean"));
export const setGoal = (goal: Goal) => write(GOAL_KEY, goal);

// --- Language last used (for the redirect from "/") ---
const LANG_KEY = "ps:lang";
export const getStoredLang = () => read<string | null>(LANG_KEY, null);
export const setStoredLang = (lang: string) => {
  if (getStoredLang() !== lang) write(LANG_KEY, lang);
};

// --- Shelf comparison: up to 3 barcodes ---
export const SHELF_MAX = 3;
const SHELF_KEY = "ps:shelf";
const EMPTY_SHELF: string[] = [];
export const useShelf = () => useStored<string[]>(SHELF_KEY, EMPTY_SHELF);

/** Adds or removes a product; returns false when the shelf is full. */
export function toggleShelf(ean: string): boolean {
  const shelf = read<string[]>(SHELF_KEY, EMPTY_SHELF);
  if (shelf.includes(ean)) {
    write(SHELF_KEY, shelf.filter((code) => code !== ean));
    return true;
  }
  if (shelf.length >= SHELF_MAX) return false;
  write(SHELF_KEY, [...shelf, ean]);
  return true;
}

// --- Recently scanned ---
export interface RecentItem {
  ean: string;
  name: string;
  brand: string;
  image: string | null;
  score: number;
  grade: Grade;
}
const RECENT_KEY = "ps:recent";
const EMPTY_RECENT: RecentItem[] = [];
export const useRecent = () => useStored<RecentItem[]>(RECENT_KEY, EMPTY_RECENT);
// Pro keeps a longer history and a bigger offline cache. The flag is written by the app wherever
// Pro status is known, so code outside React (the scan lookup) can read it.
export const RECENT_FREE = 12;
export const RECENT_PRO = 60;
export const PRODUCTS_FREE = 40;
export const PRODUCTS_PRO = 150;
const HISTORY_PRO_KEY = "ps:history-pro";
export const setHistoryPro = (pro: boolean) => {
  if (read<boolean>(HISTORY_PRO_KEY, false) !== pro) write(HISTORY_PRO_KEY, pro);
};
const historyPro = () => read<boolean>(HISTORY_PRO_KEY, false) === true;

/** What the list may show: the free length without Pro, even when more is still stored. */
export const recentLimit = (pro: boolean) => (pro ? RECENT_PRO : RECENT_FREE);

export function addRecent(item: RecentItem) {
  const rest = read<RecentItem[]>(RECENT_KEY, EMPTY_RECENT).filter((r) => r.ean !== item.ean);
  write(RECENT_KEY, [item, ...rest].slice(0, historyPro() ? RECENT_PRO : RECENT_FREE));
}

// --- Offline cache of looked-up products (most recent 40, Pro 150) ---
const PRODUCTS_KEY = "ps:products";
export function getCachedProduct(ean: string): Product | null {
  return read<Product[]>(PRODUCTS_KEY, []).find((p) => p.ean === ean) ?? null;
}
export function cacheProduct(product: Product) {
  if (typeof window === "undefined") return;
  const rest = read<Product[]>(PRODUCTS_KEY, []).filter((p) => p.ean !== product.ean);
  write(PRODUCTS_KEY, [product, ...rest].slice(0, historyPro() ? PRODUCTS_PRO : PRODUCTS_FREE));
}

// --- Pro unlocked on this device with the owner's code (stored as the string "true") ---
const PRO_KEY = "pro_unlocked";
export const useProUnlocked = () => useStored<boolean>(PRO_KEY, false) === true;
export const setProUnlocked = () => write(PRO_KEY, true);

// --- Proof of the family login on this device, sent along when adding a product (see family-token.server.ts) ---
const FAMILY_TOKEN_KEY = "ps:family-token";
export const getFamilyToken = () => read<string | null>(FAMILY_TOKEN_KEY, null);
export const setFamilyToken = (token: string) => write(FAMILY_TOKEN_KEY, token);

// --- Pro bought through Polar: the license key activated on this device ---
export interface License {
  key: string;
  /** When Polar last confirmed the key, in milliseconds. */
  checkedAt: number;
}
const LICENSE_KEY = "ps:license";
export const useLicense = () => useStored<License | null>(LICENSE_KEY, null);
export const setLicense = (license: License | null) => write(LICENSE_KEY, license);

// --- Pro earned by adding products: when the free Pro time ends (milliseconds), as the API confirmed ---
const CONTRIB_PRO_KEY = "ps:pro-contrib";
export const useContribProUntil = (): number => useStored<number>(CONTRIB_PRO_KEY, 0);
export const setContribProUntil = (until: number) => write(CONTRIB_PRO_KEY, until);

// --- A random id for this browser, so the API can count the products it added. Nothing else about the visitor. ---
const DEVICE_KEY = "ps:device-id";
export function getDeviceId(): string {
  const existing = read<string | null>(DEVICE_KEY, null);
  if (existing) return existing;
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10)).join("-");
  write(DEVICE_KEY, id);
  return id;
}

// --- Whether Pro was for sale when last asked ---
const SALES_KEY = "ps:sales";
export const useSalesFlag = () => useStored<boolean>(SALES_KEY, false) === true;
export const setSalesFlag = (enabled: boolean) => write(SALES_KEY, enabled);

// --- Personal filters (Pro): ingredients the visitor wants to avoid, by filter id (see filters.ts) ---
const FILTERS_KEY = "ps:filters";
const EMPTY_FILTERS: string[] = [];
export const useFilters = () => useStored<string[]>(FILTERS_KEY, EMPTY_FILTERS);
export function toggleFilter(id: string) {
  const active = read<string[]>(FILTERS_KEY, EMPTY_FILTERS);
  write(FILTERS_KEY, active.includes(id) ? active.filter((f) => f !== id) : [...active, id]);
}

// --- "Add to home screen" hint: appears after the first finished scan, once ---
// "" = no scan yet, "pending" = show it, "done" = closed or installed.
const INSTALL_KEY = "ps:install-hint";
export const useInstallHint = () => useStored<string>(INSTALL_KEY, "");
export function markFirstScan() {
  if (read<string>(INSTALL_KEY, "") === "") write(INSTALL_KEY, "pending");
}
export const closeInstallHint = () => write(INSTALL_KEY, "done");
