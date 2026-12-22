import { RegistryContext, useAtomRefresh, useAtomValue } from "@effect/atom-react";
import {
  AuthTerminalOperateScope,
  AuthTerminalReadScope,
  type ProjectReadFileResult,
  type ScopedThreadRef,
} from "@t3tools/contracts";
import { injectHtmlRenderBootstrap } from "@t3tools/shared/htmlRender";
import { AsyncResult, Atom } from "effect/reactivity";
import { T, useGT } from "gt-react";
import { RefreshCwIcon } from "lucide-react";
import { useContext, useState } from "react";

import { randomUUID } from "~/lib/utils";
import { useEnvironmentScope } from "~/state/session";
import { terminalEnvironment } from "~/state/terminal";
import { useAtomCommand } from "~/state/use-atom-command";
import { waitForQuerySettled } from "~/state/waitForQuerySettled";
import { useFilesystemReadAccess } from "~/state/filesystem";
import { projectEnvironment } from "~/state/projects";
import { useRightPanelSheetLayout } from "~/hooks/useRightPanelSheetLayout";
import { HtmlRenderDocument } from "../files/BrowserDocumentFrame";
import { Button } from "../ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../ui/empty";
import { commandCenterThreadsAtom } from "./commandCenterThreads";
import {
  carryCommandCenter,
  rememberCommandCenterView,
  withCommandCenterView,
} from "./commandCenterView";

const EMPTY_QUERY = Atom.make(AsyncResult.initial<ProjectReadFileResult, never>());
const COMMAND_CENTERS = "/Users/bb/.local/state/project-command-center";

export function CommandCenterDocument(props: {
  readonly contents: string;
  readonly threadRef: ScopedThreadRef;
}) {
  const gt = useGT();
  const { contents, threadRef } = props;
  const sheet = useRightPanelSheetLayout();
  const [srcDoc] = useState(() =>
    injectHtmlRenderBootstrap(withCommandCenterView(contents, threadRef)),
  );
  const [threadsAtom] = useState(() => commandCenterThreadsAtom(threadRef.environmentId, contents));
  const threadStatuses = useAtomValue(threadsAtom);
  return (
    <HtmlRenderDocument
      src="about:blank"
      threadRef={threadRef}
      allowCommandCenterShortcut
      hostMessage={threadStatuses}
      onPageMessage={(data) => rememberCommandCenterView(threadRef, data)}
      onOpenThread={(target) => {
        if (!sheet) carryCommandCenter(threadRef, target);
      }}
      srcDoc={srcDoc}
      title={gt`Command Center`}
      className="min-h-0 w-full flex-1 border-0"
    />
  );
}

export function CommandCenterPanel({ threadRef }: { readonly threadRef: ScopedThreadRef }) {
  const gt = useGT();
  const { environmentId, threadId } = threadRef;
  const registry = useContext(RegistryContext);
  const canOperate = useEnvironmentScope(environmentId, AuthTerminalOperateScope);
  const canRead = useEnvironmentScope(environmentId, AuthTerminalReadScope);
  const open = useAtomCommand(terminalEnvironment.open);
  const write = useAtomCommand(terminalEnvironment.write);
  const close = useAtomCommand(terminalEnvironment.close);
  const [updating, setUpdating] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const access = useFilesystemReadAccess(threadRef.environmentId);
  const query = access.canReadFiles
    ? projectEnvironment.readFile({
        environmentId: threadRef.environmentId,
        input: {
          cwd: COMMAND_CENTERS,
          relativePath: `.threads/${encodeURIComponent(threadRef.threadId)}.html`,
          allowMissing: true,
        },
      })
    : EMPTY_QUERY;
  const result = useAtomValue(query);
  const refresh = useAtomRefresh(query);
  const file = AsyncResult.getOrElse(result, () => null);
  const failed = result._tag === "Failure" || (!access.isPending && !access.canReadFiles);

  const update = async () => {
    setRefreshFailed(false);
    if (!file || file.exists === false || !canOperate || !canRead) {
      setRefreshFailed(!canOperate || !canRead);
      refresh();
      return;
    }
    const target = { threadId, terminalId: `command-center-${randomUUID()}` };
    const signal = AbortSignal.timeout(60_000);
    setUpdating(true);
    const runUpdate = async () => {
      const opened = await open(
        { environmentId, input: { ...target, cwd: COMMAND_CENTERS } },
        { signal },
      );
      if (opened._tag !== "Success") return false;
      const id = encodeURIComponent(threadId).replaceAll("'", "'\\''");
      const data = `exec node "$HOME/.agents/skills/project-command-center/scripts/command-center.mjs" update-thread '${id}'\r`;
      const written = await write({ environmentId, input: { ...target, data } }, { signal });
      if (written._tag !== "Success") return false;
      return waitForQuerySettled({
        registry,
        signal,
        atom: terminalEnvironment.metadata({ environmentId, input: null }),
        settle: (sessions) => {
          const session = sessions?.find(
            (item) => item.threadId === threadId && item.terminalId === target.terminalId,
          );
          if (session?.status === "error") return false;
          if (session?.status === "exited") return session.exitCode === 0;
          return undefined;
        },
      });
    };
    const success = await runUpdate().catch(() => false);
    const closed = await close(
      { environmentId, input: { ...target, deleteHistory: true } },
      { signal: AbortSignal.timeout(10_000) },
    );
    setRefreshFailed(!success || closed._tag !== "Success");
    refresh();
    setUpdating(false);
  };

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2">
        <span className="text-xs text-muted-foreground">
          {refreshFailed ? gt`Refresh failed.` : <T>This thread’s command center</T>}
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={updating || result.waiting || access.isPending}
          onClick={() => void update()}
        >
          <RefreshCwIcon className={updating ? "size-3.5 animate-spin" : "size-3.5"} />
          <T>Refresh</T>
        </Button>
      </div>
      {failed ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>Could not load this command center</T>
            </EmptyTitle>
            <EmptyDescription>
              {access.error ?? gt`Reconnect to the environment and try again.`}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : file?.exists === false ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>No command center linked to this thread</T>
            </EmptyTitle>
            <EmptyDescription>
              <T>Ask this thread to create a command center.</T>
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : file?.truncated ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>Command center is too large</T>
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : file ? (
        <CommandCenterDocument key={file.contents} contents={file.contents} threadRef={threadRef} />
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>Loading command center…</T>
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
