import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import type { ProjectReadFileResult, ScopedThreadRef } from "@t3tools/contracts";
import { injectHtmlRenderBootstrap } from "@t3tools/shared/htmlRender";
import { AsyncResult, Atom } from "effect/reactivity";
import { T, useGT } from "gt-react";
import { RefreshCwIcon } from "lucide-react";

import { useFilesystemReadAccess } from "~/state/filesystem";
import { projectEnvironment } from "~/state/projects";
import { HtmlRenderDocument } from "../files/BrowserDocumentFrame";
import { Button } from "../ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../ui/empty";

const EMPTY_QUERY = Atom.make(AsyncResult.initial<ProjectReadFileResult, never>());
const COMMAND_CENTERS = "/Users/bb/.local/state/project-command-center";

export function CommandCenterPanel({ threadRef }: { readonly threadRef: ScopedThreadRef }) {
  const gt = useGT();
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

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2">
        <span className="text-xs text-muted-foreground">
          <T>This thread’s command center</T>
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={result.waiting || access.isPending}
          onClick={() => refresh()}
        >
          <RefreshCwIcon className="size-3.5" />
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
        <HtmlRenderDocument
          key={file.contents}
          src="about:blank"
          threadRef={threadRef}
          allowCommandCenterShortcut
          srcDoc={injectHtmlRenderBootstrap(file.contents)}
          title={gt`Command Center`}
          className="min-h-0 w-full flex-1 border-0"
        />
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
