import Link from "next/link";
import {
  ShotInspectorClient,
  type ResolvedShotAttempt,
} from "@/components/ShotInspectorClient";
import { StudioShell } from "@/components/StudioShell";
import {
  getProjectDetail,
  getStorageModeLabel,
  resolveProjectMediaUrl,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ShotInspectorPage({
  params,
}: {
  params: Promise<{ projectId: string; shotId: string }>;
}) {
  const { projectId, shotId } = await params;
  const mode = getStorageModeLabel();
  const project = getProjectDetail(projectId);
  const shot = project?.shots.find((s) => s.id === shotId);

  if (!project || !shot) {
    return (
      <StudioShell
        mode={mode}
        breadcrumb={[
          { label: "Workspace", href: "/" },
          { label: projectId, href: `/projects/${projectId}` },
          { label: shotId },
        ]}
      >
        <div className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-white">
            Shot "{shotId}" not found in "{projectId}"
          </h1>
          <Link
            href={`/projects/${projectId}`}
            className="inline-block text-sm text-cyan-300 underline"
          >
            Back to Project Mission Control
          </Link>
        </div>
      </StudioShell>
    );
  }

  const resolvedAttempts: ResolvedShotAttempt[] = shot.attempts.map((a) => ({
    ...a,
    videoUrl: resolveProjectMediaUrl(projectId, a.videoPath),
    anchorFrameUrl: a.anchorFramePath
      ? resolveProjectMediaUrl(projectId, a.anchorFramePath)
      : undefined,
    frameUrls: a.frames
      ? {
          start: resolveProjectMediaUrl(projectId, a.frames.start),
          mid: resolveProjectMediaUrl(projectId, a.frames.mid),
          end: resolveProjectMediaUrl(projectId, a.frames.end),
          last: resolveProjectMediaUrl(projectId, a.frames.last),
        }
      : undefined,
  }));

  return (
    <StudioShell
      mode={mode}
      breadcrumb={[
        { label: "Workspace", href: "/" },
        { label: project.meta.title, href: `/projects/${projectId}` },
        { label: shot.id },
      ]}
    >
      <ShotInspectorClient
        projectId={projectId}
        projectTitle={project.meta.title}
        bible={project.bible}
        shot={shot}
        attempts={resolvedAttempts}
        allShots={project.shots}
        mode={mode}
      />
    </StudioShell>
  );
}
