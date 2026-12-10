// Lecture des métadonnées EXIF d'un JPEG, sans dépendance externe.
// Ne lit que les tags listés dans EXIF_TAGS, dans IFD0 et dans la sous-IFD Exif.

const EXIF_TAGS: Record<number, string> = {
  0x010F: "Fabricant", 0x0110: "Modèle", 0x0112: "Orientation",
  0x829A: "Temps d'exposition", 0x829D: "Ouverture (f/)",
  0x8827: "ISO", 0x9003: "Date de prise", 0x9004: "Date numérisée",
  0x920A: "Focale (mm)", 0xA405: "Focale éq. 35mm",
  0xA001: "Espace colorimétrique", 0xA002: "Largeur", 0xA003: "Hauteur",
  0x0131: "Logiciel", 0x013B: "Artiste", 0x8298: "Copyright",
};

export function parseExif(buffer: ArrayBuffer): Record<string, string> | null {
  const view = new DataView(buffer);
  if (view.byteLength < 4) return null;
  if (view.getUint16(0) !== 0xFFD8) return null;

  let offset = 2;
  while (offset < view.byteLength - 4) {
    const marker = view.getUint16(offset);
    if (marker === 0xFFE1) {
      const length = view.getUint16(offset + 2);
      return parseExifBlock(buffer, offset + 4, length - 2);
    }
    if ((marker & 0xFF00) !== 0xFF00) break;
    const segLen = view.getUint16(offset + 2);
    offset += 2 + segLen;
  }
  return null;
}

function parseExifBlock(buffer: ArrayBuffer, start: number, length: number): Record<string, string> | null {
  const view = new DataView(buffer, start, length);
  if (view.getUint32(0) !== 0x45786966 || view.getUint16(4) !== 0x0000) return null;

  const tiffStart = start + 6;
  const tiffView = new DataView(buffer, tiffStart);
  const littleEndian = tiffView.getUint16(0) === 0x4949;

  const ifdOffset = tiffView.getUint32(4, littleEndian);
  const result: Record<string, string> = {};

  readIFD(buffer, tiffStart, ifdOffset, littleEndian, result);

  const subIfdTag = findTagValue(buffer, tiffStart, ifdOffset, littleEndian, 0x8769);
  if (subIfdTag !== null) {
    readIFD(buffer, tiffStart, subIfdTag, littleEndian, result);
  }

  return result;
}

function findTagValue(buffer: ArrayBuffer, tiffStart: number, ifdOffset: number, le: boolean, targetTag: number): number | null {
  const view = new DataView(buffer, tiffStart);
  if (ifdOffset + 2 > view.byteLength) return null;
  const count = view.getUint16(ifdOffset, le);
  for (let i = 0; i < count; i++) {
    const entryOff = ifdOffset + 2 + i * 12;
    if (entryOff + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOff, le);
    if (tag === targetTag) {
      return view.getUint32(entryOff + 8, le);
    }
  }
  return null;
}

function readIFD(buffer: ArrayBuffer, tiffStart: number, ifdOffset: number, le: boolean, result: Record<string, string>) {
  const view = new DataView(buffer, tiffStart);
  if (ifdOffset + 2 > view.byteLength) return;
  const count = view.getUint16(ifdOffset, le);

  for (let i = 0; i < count; i++) {
    const entryOff = ifdOffset + 2 + i * 12;
    if (entryOff + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOff, le);
    const type = view.getUint16(entryOff + 2, le);
    const numValues = view.getUint32(entryOff + 4, le);
    const valueOffset = view.getUint32(entryOff + 8, le);

    const label = EXIF_TAGS[tag];
    if (!label) continue;

    let val = "";
    try {
      if (type === 2) {
        const bytes = new Uint8Array(buffer, tiffStart + (numValues > 4 ? valueOffset : entryOff + 8), numValues - 1);
        val = new TextDecoder().decode(bytes);
      } else if (type === 3) {
        val = String(view.getUint16(entryOff + 8, le));
      } else if (type === 4) {
        val = String(valueOffset);
      } else if (type === 5) {
        const fullView = new DataView(buffer);
        const rNum = fullView.getUint32(tiffStart + valueOffset, le);
        const rDen = fullView.getUint32(tiffStart + valueOffset + 4, le);
        if (rDen === 1) val = String(rNum);
        else if (rDen === 0) val = "0";
        else if (tag === 0x829A) val = rDen > rNum ? `1/${Math.round(rDen / rNum)}s` : `${(rNum / rDen).toFixed(1)}s`;
        else if (tag === 0x829D) val = `f/${(rNum / rDen).toFixed(1)}`;
        else if (tag === 0x920A) val = `${(rNum / rDen).toFixed(0)} mm`;
        else val = `${rNum}/${rDen}`;
      }
    } catch { val = ""; }

    if (val) result[label] = val;
  }
}
