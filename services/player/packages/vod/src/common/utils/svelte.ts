import { get, type Writable } from "svelte/store";

export function looseGet<T>(target: Writable<T> | undefined): T | undefined {
  if (target) {
    return get(target);
  }
}