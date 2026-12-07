// ** Third-Party Imports
import QRCode from "qrcode";

/** QR modules as one SVG path, so it renders the same on the card and in share images. */
export function qrPath(text: string) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  let d = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { d, size };
}
