import fs from "node:fs";

/**
 * Uploads a local `last_frame.png` anchor image to the target provider's media
 * storage so `i2v_last_frame` continuity shots can pass a valid remote URL.
 */
export async function uploadAnchorFrame(
  provider: "wavespeed" | "kie",
  localPngPath: string,
  apiKey: string,
): Promise<string> {
  if (!fs.existsSync(localPngPath)) {
    throw new Error(`Anchor frame not found: ${localPngPath}`);
  }
  const buffer = fs.readFileSync(localPngPath);

  if (provider === "wavespeed") {
    const res = await fetch("https://api.wavespeed.ai/api/v3/media/uploads", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filename: "anchor_last_frame.png",
        content_type: "image/png",
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        data?: { upload_url?: string; download_url?: string };
        upload_url?: string;
        download_url?: string;
      };
      const uploadUrl = json.data?.upload_url ?? json.upload_url;
      const downloadUrl = json.data?.download_url ?? json.download_url;

      if (uploadUrl && downloadUrl) {
        const putRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": "image/png" },
          body: buffer,
        });
        if (!putRes.ok) {
          throw new Error(`WaveSpeed media PUT failed (${putRes.status})`);
        }
        return downloadUrl;
      }
      if (downloadUrl) {
        return downloadUrl;
      }
    }

    // Fallback to inline base64 data URI supported by WaveSpeed v3 image inputs
    return `data:image/png;base64,${buffer.toString("base64")}`;
  }

  // Kie.ai base64 upload endpoint
  const res = await fetch("https://kieai.redpandaai.co/api/file-base64-upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      base64Data: `data:image/png;base64,${buffer.toString("base64")}`,
      uploadPath: "framegate/anchors",
      fileName: `anchor-${Date.now()}.png`,
    }),
  });

  if (!res.ok) {
    throw new Error(`Kie.ai file upload failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as {
    code?: number;
    data?: { downloadUrl?: string };
    msg?: string;
  };
  if ((json.code && json.code !== 200) || !json.data?.downloadUrl) {
    throw new Error(`Kie.ai upload rejected: ${json.msg ?? JSON.stringify(json)}`);
  }
  return json.data.downloadUrl;
}

export async function downloadFileToLocal(url: string, outPath: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed downloading output clip (${res.status}) from ${url}`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, bytes);
}
