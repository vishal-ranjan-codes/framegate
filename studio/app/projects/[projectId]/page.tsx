import Link from "next/link";
import { ProjectMissionClient } from "@/components/ProjectMissionClient";
import { StudioShell } from "@/components/StudioShell";
import { getProjectDetail, getStorageModeLabel } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ProjectMissionPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const mode = getStorageModeLabel();
  const project = getProjectDetail(projectId);

  if (!project) {
    return (
      <StudioShell
        mode={mode}
        breadcrumb={[
          { label: "Workspace", href: "/" },
          { label: projectId },
        ]}
      >
        <div className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-white">
            Project "{projectId}" not found
          </h1>
          <Link
            href="/"
            className="inline-block text-sm text-cyan-300 underline"
          >
            Back to Workspace
          </Link>
        </div>
      </StudioShell>
    );
  }

  return (
    <StudioShell
      mode={mode}
      breadcrumb={[
        { label: "Workspace", href: "/" },
        { label: project.meta.title },
      ]}
    >
      <ProjectMissionClient project={project} mode={mode} />
    </StudioShell>
  );
}
