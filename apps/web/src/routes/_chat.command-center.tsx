import { createFileRoute } from "@tanstack/react-router";

import { CommandCenterPage } from "../components/command-center/CommandCenterPage";

export const Route = createFileRoute("/_chat/command-center")({
  component: CommandCenterPage,
});
