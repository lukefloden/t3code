import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
} from "@t3tools/client-runtime/state/thread-status";
import type { EnvironmentId } from "@t3tools/contracts";
import { parseThreadLinkHref, threadLinkCandidates } from "@t3tools/shared/threadLinks";
import { Atom } from "effect/reactivity";

import { environmentThreadShells } from "~/state/threads";

const THREAD_HREF = /href="(t3-thread:\/\/[^"]+)"/g;

function threadStatus(thread: EnvironmentThreadShell) {
  const status = resolveThreadListRowStatus(thread);
  switch (status) {
    case "ready":
    case "waiting":
    case "connecting":
    case "reconnecting":
    case "offline":
      if (thread.settledOverride === "settled") return "settled";
      if (status === "waiting") return status;
      return hasUnseenCompletion(thread) ? "done" : "ready";
    default:
      return status;
  }
}

/** The board's message with each linked thread's status, as JSON so unrelated changes compare equal. */
export function commandCenterThreadsAtom(environmentId: EnvironmentId, html: string) {
  const links = [...new Set(Array.from(html.matchAll(THREAD_HREF), (match) => match[1]!))].flatMap(
    (href) => {
      const link = parseThreadLinkHref(href);
      return link === null ? [] : [{ href, refs: threadLinkCandidates(link, environmentId) }];
    },
  );
  return Atom.make((get) => {
    const loaded = get(environmentThreadShells.environmentThreadRefsAtom(environmentId)).length > 0;
    const statuses: Record<string, string> = {};
    for (const { href, refs } of links) {
      const thread = refs
        .map((ref) => get(environmentThreadShells.threadShellAtom(ref)))
        .find((shell) => shell !== null);
      if (thread) statuses[href] = threadStatus(thread);
      // The server leaves older settled threads out of the list it sends.
      else if (loaded) statuses[href] = "settled";
    }
    return JSON.stringify({ commandCenterThreads: statuses });
  }).pipe(Atom.withLabel("web-command-center-threads"));
}
