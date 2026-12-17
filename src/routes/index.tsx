import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/helix/studio";

export const Route = createFileRoute("/")({ component: Studio });
