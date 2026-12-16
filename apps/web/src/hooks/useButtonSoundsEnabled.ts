import * as Schema from "effect/Schema";

import { useLocalStorage } from "./useLocalStorage";

export function useButtonSoundsEnabled() {
  return useLocalStorage("t3code.buttonSoundsEnabled", false, Schema.Boolean);
}

const volumeSchema = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 }));

export function useButtonSoundVolume() {
  return useLocalStorage("t3code.buttonSoundVolume", 30, volumeSchema);
}
