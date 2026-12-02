import { BrandManagerClient } from "@/components/BrandManagerClient";
import { StudioShell } from "@/components/StudioShell";
import {
  getStorageModeLabel,
  listBrands,
  listSharedTemplates,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function BrandDetailPage({
  params,
}: {
  params: Promise<{ brandId: string }>;
}) {
  const { brandId } = await params;
  const mode = getStorageModeLabel();
  const brands = listBrands();
  const templates = listSharedTemplates();

  return (
    <StudioShell
      mode={mode}
      activeNav="brands"
      breadcrumb={[
        { label: "Workspace", href: "/" },
        { label: "Brand Kits", href: "/brands" },
        { label: brandId },
      ]}
    >
      <BrandManagerClient
        initialBrands={brands}
        initialBrandId={brandId}
        templates={templates}
        mode={mode}
      />
    </StudioShell>
  );
}
