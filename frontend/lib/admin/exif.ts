export const captureFields = {
  camera: "Camera", lens: "Lens", focalLengthMm: "Focal length (mm)",
  aperture: "Aperture", shutterSpeedSeconds: "Shutter (s)", iso: "ISO",
};
export type Capture = Partial<Record<keyof typeof captureFields | "takenAt", string>>;

export async function readCapture(file: File): Promise<Capture> {
  try {
    const exifr = await import("exifr");
    const data = await exifr.parse(file, {
      pick: ["DateTimeOriginal", "CreateDate", "Model", "LensModel", "FocalLength", "FNumber", "ExposureTime", "ISO"],
      gps: false,
    });
    if (!data) return {};
    const values: Capture = {};
    const date = data.DateTimeOriginal ?? data.CreateDate;
    if (date instanceof Date && Number.isFinite(date.getTime())) {
      values.takenAt = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map(value => String(value).padStart(2, "0")).join("-");
    }
    if (typeof data.Model === "string") values.camera = data.Model.trim().slice(0, 150);
    if (typeof data.LensModel === "string") values.lens = data.LensModel.trim().slice(0, 200);
    for (const [key, value] of Object.entries({
      focalLengthMm: data.FocalLength, aperture: data.FNumber,
      shutterSpeedSeconds: data.ExposureTime, iso: data.ISO,
    })) {
      if (Number.isFinite(value) && value > 0) values[key as keyof Capture] = String(value);
    }
    return values;
  } catch {
    return {};
  }
}
