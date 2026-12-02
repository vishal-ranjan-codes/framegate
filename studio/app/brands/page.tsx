import { BrandManagerClient } from "@/components/BrandManagerClient";
import { StudioShell } from "@/components/StudioShell";
import {
  getStorageModeLabel,
  listBrands,
  listSharedTemplates,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export default function BrandsPage() {
  const mode = getStorageModeLabel();
  const brands = listBrands();
  const templates = listSharedTemplates();

  return (
    <StudioShell
      mode={mode}
      activeNav="brands"
      breadcrumb={[{ label: "Workspace", href: "/" }, { label: "Brand Kits" }]}
    >
      <BrandManagerClient
        initialBrands={brands}
        templates={templates}
        mode={mode}
      />
    </StudioShell>
  );
}
