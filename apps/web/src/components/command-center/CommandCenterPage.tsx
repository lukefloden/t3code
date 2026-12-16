import type { EnvironmentId } from "@t3tools/contracts";
import { injectHtmlRenderBootstrap } from "@t3tools/shared/htmlRender";
import { T, useGT } from "gt-react";
import { NetworkIcon, RefreshCwIcon } from "lucide-react";
import { useState } from "react";

import { isElectron } from "~/env";
import { useEnvironments } from "~/state/environments";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { HtmlRenderDocument } from "../files/BrowserDocumentFrame";
import { useProjectEntriesQuery, useProjectFileQuery } from "../files/projectFilesQueryState";
import { Button } from "../ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../ui/empty";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { SidebarInset } from "../ui/sidebar";

const COMMAND_CENTERS = "/Users/bb/.local/state/project-command-center";

export function CommandCenterPage() {
  const gt = useGT();
  const { environments } = useEnvironments();
  const [selectedEnvironment, setSelectedEnvironment] = useState<EnvironmentId | null>(null);
  const environment =
    environments.find((item) => item.environmentId === selectedEnvironment) ??
    environments.find((item) => item.label.toLowerCase() === "lilac") ??
    environments[0];

  return (
    <SidebarInset className="h-dvh min-w-0 overflow-hidden">
      <WorkspacePageHeader electron={isElectron}>
        <NetworkIcon className="size-4 shrink-0 text-muted-foreground" />
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">
          <T>Command Center</T>
        </h1>
        <div className="max-w-48 [-webkit-app-region:no-drag]">
          <Select value={environment?.environmentId ?? null} onValueChange={setSelectedEnvironment}>
            <SelectTrigger size="sm" aria-label={gt`Environment`}>
              <SelectValue>{environment?.label}</SelectValue>
            </SelectTrigger>
            <SelectPopup>
              {environments.map((item) => (
                <SelectItem key={item.environmentId} value={item.environmentId}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
      </WorkspacePageHeader>
      {environment ? (
        <CommandCenters key={environment.environmentId} environmentId={environment.environmentId} />
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>Connect to an environment</T>
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </SidebarInset>
  );
}

function CommandCenters({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const listing = useProjectEntriesQuery(environmentId, COMMAND_CENTERS);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const projects = (listing.data?.entries ?? [])
    .filter((entry) => entry.kind === "directory" && !entry.path.includes("/"))
    .sort((a, b) => a.path.localeCompare(b.path));
  const project =
    projects.find((entry) => entry.path === selectedProject)?.path ?? projects[0]?.path;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-3 border-b px-5 py-3">
        <div className="min-w-0 max-w-md flex-1">
          <Select value={project ?? null} onValueChange={setSelectedProject}>
            <SelectTrigger aria-label={gt`Project`} disabled={!projects.length}>
              <SelectValue>{project?.replaceAll("-", " ") ?? gt`Choose a project`}</SelectValue>
            </SelectTrigger>
            <SelectPopup>
              {projects.map((entry) => (
                <SelectItem key={entry.path} value={entry.path}>
                  {entry.path.replaceAll("-", " ")}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={listing.isPending}
          onClick={listing.refresh}
          aria-label={gt`Refresh projects`}
        >
          <RefreshCwIcon className="size-4" />
        </Button>
      </div>
      {listing.error ? (
        <CommandCenterMessage title={gt`Command centers unavailable`} description={listing.error} />
      ) : project ? (
        <CommandCenterDocument key={project} environmentId={environmentId} project={project} />
      ) : (
        <CommandCenterMessage
          title={listing.isPending ? gt`Loading command centers…` : gt`No command centers yet`}
          description={gt`Project command centers on this environment appear here.`}
        />
      )}
    </div>
  );
}

function CommandCenterDocument({
  environmentId,
  project,
}: {
  readonly environmentId: EnvironmentId;
  readonly project: string;
}) {
  const gt = useGT();
  const file = useProjectFileQuery(environmentId, COMMAND_CENTERS, `${project}/index.html`);
  const title = project.replaceAll("-", " ");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 justify-end px-5 py-2">
        <Button variant="ghost" size="sm" disabled={file.isPending} onClick={file.refresh}>
          <RefreshCwIcon className="size-3.5" />
          <T>Refresh</T>
        </Button>
      </div>
      {file.error ? (
        <CommandCenterMessage
          title={gt`Could not load this command center`}
          description={file.error}
        />
      ) : file.data?.truncated ? (
        <CommandCenterMessage
          title={gt`Command center is too large`}
          description={gt`The environment could not return the complete page.`}
        />
      ) : file.data ? (
        <HtmlRenderDocument
          key={file.data.contents}
          src="about:blank"
          srcDoc={injectHtmlRenderBootstrap(file.data.contents)}
          title={title}
          className="min-h-0 w-full flex-1 border-0"
        />
      ) : (
        <CommandCenterMessage title={gt`Loading command center…`} />
      )}
    </div>
  );
}

function CommandCenterMessage({
  title,
  description,
}: {
  readonly title: string;
  readonly description?: string;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        {description ? <EmptyDescription>{description}</EmptyDescription> : null}
      </EmptyHeader>
    </Empty>
  );
}
