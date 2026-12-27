export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
/** The button a click inside a list belongs to. */
export const hit = (e: Event) => (e.target as Element).closest('button');
export const unfocus = () => (document.activeElement as HTMLElement | null)?.blur();

// Progress stays in this browser. A blocked or full storage only means it is not kept.
export function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(`captain-drift-${key}`) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
export function store(key: string, value: unknown) {
  try {
    localStorage.setItem(`captain-drift-${key}`, JSON.stringify(value));
  } catch {
    /* not kept */
  }
}
