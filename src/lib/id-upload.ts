export const maxIdBytes = 5 * 1024 * 1024;
export const idFileMessage = "Select a JPEG or PNG up to 5 MB.";

// Leave room for multipart fields and Next's action envelope under Vercel's
// default 4.5 MB request limit. The server still validates and encrypts the ID.
const transferLimit = 3 * 1024 * 1024;

export async function prepareIdUpload(file: File): Promise<File> {
  if (!file.size || file.size > maxIdBytes || !["image/jpeg", "image/png"].includes(file.type)) {
    throw new Error(idFileMessage);
  }
  if (file.size <= transferLimit) return file;

  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const scale = Math.min(1, 1800 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d", { alpha: false });
    if (context) {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.92, 0.84, 0.76]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality),
        );
        if (blob?.type === "image/jpeg" && blob.size && blob.size <= transferLimit) {
          return new File([blob], "owner-id.jpg", { type: blob.type });
        }
      }
    }
  } catch {
    // Keep the form intact so the owner can choose another image.
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error("Could not prepare this ID photo. Choose a readable JPEG or PNG under 3 MB.");
}
