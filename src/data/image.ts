import jpeg from "jpeg-js";
import { PNG } from "pngjs";

export interface RGBAImage {
  width: number;
  height: number;
  /** RGBA bytes, row-major. */
  data: Uint8Array;
}

const MAX_PIXELS = 16_000_000;

/** Decodes a PNG or JPEG by its magic bytes. Pure JavaScript, so it runs on any Actions runner. */
export function decodeImage(bytes: Uint8Array): RGBAImage {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47) {
    const png = PNG.sync.read(buf);
    if (png.width * png.height > MAX_PIXELS) throw new Error("image is too large");
    return { width: png.width, height: png.height, data: new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.byteLength) };
  }
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8) {
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: MAX_PIXELS / 1e6, maxMemoryUsageInMB: 256 });
    return { width: img.width, height: img.height, data: img.data };
  }
  throw new Error("unsupported image format; use PNG or JPEG");
}
