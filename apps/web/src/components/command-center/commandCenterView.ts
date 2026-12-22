import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import {
  getLocalStorageItem,
  removeLocalStorageItem,
  setLocalStorageItem,
} from "~/hooks/useLocalStorage";
import { rightPanelWidthStorageKey } from "~/rightPanelLayout";
import { useRightPanelStore } from "~/rightPanelStore";

const CommandCenterView = Schema.Struct({
  board: Schema.String,
  x: Schema.Finite,
  y: Schema.Finite,
  scale: Schema.Finite,
  scrollY: Schema.Finite,
});
const isViewMessage = Schema.is(Schema.Struct({ commandCenterView: CommandCenterView }));

const views = new Map<string, typeof CommandCenterView.Type>();

export function rememberCommandCenterView(threadRef: ScopedThreadRef, message: unknown) {
  if (isViewMessage(message)) views.set(scopedThreadKey(threadRef), message.commandCenterView);
}

export function withCommandCenterView(html: string, threadRef: ScopedThreadRef): string {
  const view = views.get(scopedThreadKey(threadRef));
  if (view === undefined) return html;
  const json = JSON.stringify(view).replaceAll("<", "\\u003c");
  return html.replace(
    /<body[^>]*>/i,
    (body) => `${body}<script>commandCenterView=${json}</script>`,
  );
}

export function carryCommandCenter(from: ScopedThreadRef, to: ScopedThreadRef) {
  const fromKey = scopedThreadKey(from);
  const toKey = scopedThreadKey(to);
  if (fromKey === toKey) return;
  const view = views.get(fromKey);
  if (view !== undefined) views.set(toKey, view);
  try {
    const width = getLocalStorageItem(rightPanelWidthStorageKey(fromKey), Schema.Finite);
    if (width === null) removeLocalStorageItem(rightPanelWidthStorageKey(toKey));
    else setLocalStorageItem(rightPanelWidthStorageKey(toKey), width, Schema.Finite);
  } catch (error) {
    console.error("Could not carry the command center width.", error);
  }
  const panels = useRightPanelStore.getState();
  panels.open(to, "command-center");
  panels.setMaximized(to, false);
}
