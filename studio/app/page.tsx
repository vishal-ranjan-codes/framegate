import { StudioShell } from "@/components/StudioShell";
import { WorkspaceClient } from "@/components/WorkspaceClient";
import {
  getStorageModeLabel,
  listBrands,
  listProjects,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const mode = getStorageModeLabel();
  const projects = listProjects();
  const brands = listBrands();

  return (
    <StudioShell mode={mode} activeNav="workspace">
      <WorkspaceClient projects={projects} brands={brands} mode={mode} />
    </StudioShell>
  );
}
