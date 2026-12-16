import * as Schema from "effect/Schema";

import { useLocalStorage } from "./useLocalStorage";

export function useButtonSoundsEnabled() {
  return useLocalStorage("t3code.buttonSoundsEnabled", false, Schema.Boolean);
}
