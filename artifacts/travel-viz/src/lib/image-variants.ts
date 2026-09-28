// Canvas-based generator that letterboxes a base64 PNG onto a fixed aspect
// canvas (Story 9:16 or Post 1:1) painted with the same dark gradient that
// frames the RevealScreen, so the social variant feels like an extension of
// the cinematic reveal rather than a raw screenshot.

export type SocialVariant = "story" | "post";

const VARIANT_DIMS: Record<SocialVariant, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1080 },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export async function generateSocialVariant(
  imageBase64: string,
  variant: SocialVariant
): Promise<string> {
  const { w, h } = VARIANT_DIMS[variant];
  const img = await loadImage(`data:image/png;base64,${imageBase64}`);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  // Dark gradient background — matches the RevealScreen palette.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0B0B0F");
  grad.addColorStop(1, "#1A1A24");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Contain-fit the image with a comfortable margin.
  const margin = variant === "story" ? 0.08 : 0.06;
  const maxW = w * (1 - margin * 2);
  const maxH = h * (1 - margin * 2);
  const scale = Math.min(maxW / img.width, maxH / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const drawX = (w - drawW) / 2;
  const drawY = (h - drawH) / 2;

  // Soft drop shadow under the image.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  // Round-rect clip so the artwork inherits the same rounded corners as the
  // on-screen reveal.
  const radius = Math.min(drawW, drawH) * 0.04;
  roundRectPath(ctx, drawX, drawY, drawW, drawH, radius);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, drawX, drawY, drawW, drawH, radius);
  ctx.clip();
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadDataUrl(dataUrl: string, filename: string) {
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (mobile) {
    // Decode synchronously so navigator.share keeps the click's user activation.
    const [header, encoded] = dataUrl.split(",");
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const file = new File([bytes], filename, {
      type: header.match(/data:([^;]+)/)?.[1] || "image/png",
    });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        // Dismissing the sheet is not a failure and must not trigger a download.
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    // Embedded browsers may block file sharing. Keep the real image available
    // for the browser's long-press Save Image action without opening a popup.
    const chinese = navigator.language.startsWith("zh");
    const dialog = document.createElement("dialog");
    dialog.style.cssText = "width:min(94vw,640px);max-height:92dvh;padding:16px;border:0;border-radius:16px;background:#fff;color:#111;overflow:auto";
    const close = document.createElement("button");
    close.textContent = chinese ? "关闭" : "Close";
    close.style.cssText = "display:block;margin-left:auto;padding:10px 16px;font-size:16px";
    const instructions = document.createElement("p");
    instructions.textContent = chinese
      ? "长按图片，选择“存储图像”或“保存图片”。若没有此选项，请在 Safari 或 Chrome 中打开。"
      : "Touch and hold the image, then choose Save Image or Save to Photos. If unavailable, open this page in Safari or Chrome.";
    const image = document.createElement("img");
    image.src = dataUrl;
    image.alt = filename;
    image.style.cssText = "display:block;width:100%;height:auto";
    dialog.append(close, instructions, image);
    document.body.append(dialog);
    close.onclick = () => dialog.close();
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.showModal();
    return;
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
