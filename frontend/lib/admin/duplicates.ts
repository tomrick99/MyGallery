interface Fingerprint {
  fileHash?: string | null;
  visualHash?: string | null;
}

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}

export async function fingerprint(file: File) {
  const fileHash = await (async () => {
    if (!crypto.subtle) return null;
    return hex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
  })().catch(() => null);

  try {
    const image = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 9;
      canvas.height = 8;
      const context = canvas.getContext("2d");
      if (!context) return { fileHash, visualHash: null };
      context.drawImage(image, 0, 0, 9, 8);
      const pixels = context.getImageData(0, 0, 9, 8).data;
      const brightness = (i: number) => pixels[i] * 3 + pixels[i+1] * 6 + pixels[i+2];
      const rows = new Uint8Array(8);
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const index = 4 * (9 * y + x);
          if (brightness(index) > brightness(index + 4)) rows[y] |= 1 << x;
        }
      }
      return { fileHash, visualHash: hex(rows.buffer) };
    } finally {
      image.close();
    }
  } catch {
    return { fileHash, visualHash: null };
  }
}

function similar(a: string, b: string) {
  let distance = 0;
  for (let i = 0; i < 16; i++) {
    let bits = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (bits) {
      bits &= bits - 1;
      if (++distance > 6) return false;
    }
  }
  return true;
}

export function duplicate(item: Fingerprint, ...groups: Fingerprint[][]) {
  if (item.fileHash && groups.some(entries => entries.some(entry => entry.fileHash === item.fileHash))) return "Exact duplicate";
  const visual = item.visualHash;
  if (visual && groups.some(entries => entries.some(entry => entry.visualHash && similar(visual, entry.visualHash)))) return "Possible visual match";
  return null;
}
