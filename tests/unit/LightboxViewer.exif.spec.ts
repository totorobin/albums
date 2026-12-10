// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import LightboxViewer from "@/components/LightboxViewer.vue";

// --- Construction de JPEG avec bloc EXIF ------------------------------------

type Value = string | number | [number, number];
interface Field {
  tag: number;
  type: 2 | 3 | 4 | 5; // ASCII, SHORT, LONG, RATIONAL
  values: Value[];
}

// Entiers encodés selon l'ordre des octets du TIFF ("II" = little, "MM" = big)
const u16 = (v: number, le: boolean) => (le ? [v & 0xff, (v >> 8) & 0xff] : [(v >> 8) & 0xff, v & 0xff]);
const u32 = (v: number, le: boolean) =>
  le
    ? [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]
    : [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
const be16 = (v: number) => u16(v, false);

function encodeValues(type: number, values: Value[], le: boolean): number[] {
  const out: number[] = [];
  for (const v of values) {
    if (type === 2) out.push(...[...String(v)].map((c) => c.charCodeAt(0)), 0);
    else if (type === 3) out.push(...u16(v as number, le));
    else if (type === 4) out.push(...u32(v as number, le));
    else {
      const [num, den] = v as [number, number];
      out.push(...u32(num, le), ...u32(den, le));
    }
  }
  return out;
}

// IFD : nombre d'entrées, entrées de 12 octets, pointeur vers l'IFD suivante (0).
// Les valeurs de plus de 4 octets sont écrites après l'IFD (offsets relatifs au début du TIFF).
function encodeIfd(fields: Field[], ifdStart: number, le: boolean): { ifd: number[]; data: number[] } {
  const dataStart = ifdStart + 2 + fields.length * 12 + 4;
  const ifd: number[] = [...u16(fields.length, le)];
  const data: number[] = [];
  for (const f of fields) {
    const encoded = encodeValues(f.type, f.values, le);
    const count = f.type === 2 ? encoded.length : f.values.length;
    ifd.push(...u16(f.tag, le), ...u16(f.type, le), ...u32(count, le));
    if (encoded.length <= 4) {
      ifd.push(...encoded, ...new Array(4 - encoded.length).fill(0));
    } else {
      ifd.push(...u32(dataStart + data.length, le));
      data.push(...encoded);
    }
  }
  ifd.push(...u32(0, le));
  return { ifd, data };
}

// IFD0, et sous-IFD Exif reliée par le tag 0x8769 (comme dans un vrai fichier)
function buildTiff(ifd0: Field[], subIfd: Field[] = [], le = true): number[] {
  const header = [...(le ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42, le), ...u32(8, le)];
  const pointer = (offset: number): Field => ({ tag: 0x8769, type: 4, values: [offset] });
  const placeholder = encodeIfd([...ifd0, pointer(0)], 8, le);
  const subStart = 8 + placeholder.ifd.length + placeholder.data.length;
  const first = encodeIfd([...ifd0, pointer(subStart)], 8, le);
  const sub = encodeIfd(subIfd, subStart, le);
  return [...header, ...first.ifd, ...first.data, ...sub.ifd, ...sub.data];
}

// Segment APP1 : marqueur FFE1, longueur (big endian, incluant ses 2 octets), contenu
function app1(payload: number[]): number[] {
  return [0xff, 0xe1, ...be16(payload.length + 2), ...payload];
}

function jpeg(...segments: number[][]): ArrayBuffer {
  return new Uint8Array([0xff, 0xd8, ...segments.flat()]).buffer;
}

const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"

function exifJpeg(tiff: number[]): ArrayBuffer {
  return jpeg(app1([...EXIF_HEADER, ...tiff]));
}

// Photo 1 : Canon EOS R5, 1/250 s, f/2.8, ISO 400, 50 mm (dans la sous-IFD)
const EXIF_PHOTO_1_TIFF = buildTiff(
  [
    { tag: 0x010f, type: 2, values: ["Canon"] },
    { tag: 0x0110, type: 2, values: ["EOS R5"] },
    { tag: 0x0112, type: 3, values: [1] },
  ],
  [
    { tag: 0x829a, type: 5, values: [[1, 250]] },
    { tag: 0x829d, type: 5, values: [[28, 10]] },
    { tag: 0x8827, type: 3, values: [400] },
    { tag: 0x920a, type: 5, values: [[50, 1]] },
    { tag: 0x9003, type: 2, values: ["2024:11:26 14:03:00"] },
  ],
);
const EXIF_PHOTO_1 = exifJpeg(EXIF_PHOTO_1_TIFF);

const EXIF_PHOTO_1_VALUES = {
  "Fabricant": "Canon",
  "Modèle": "EOS R5",
  "Orientation": "1",
  "Temps d'exposition": "1/250s",
  "Ouverture (f/)": "f/2.8",
  "ISO": "400",
  "Focale (mm)": "50",
  "Date de prise": "2024:11:26 14:03:00",
};

// Photo 2 : autre appareil, pour vérifier le rechargement au changement de photo
const EXIF_PHOTO_2 = exifJpeg(
  buildTiff([
    { tag: 0x010f, type: 2, values: ["Nikon"] },
    { tag: 0x0110, type: 2, values: ["Z6"] },
  ]),
);

// JPEG sans bloc APP1 (donc sans EXIF)
const JPEG_WITHOUT_EXIF = jpeg([0xff, 0xdb, 0x00, 0x02]);

// --- Helpers de test --------------------------------------------------------

const IMAGES = ["/photos/album/1.jpg", "/photos/album/2.jpg"];
const NAMES = ["1.jpg", "2.jpg"];
const NO_DATA = "Aucune donnée EXIF disponible.";

let wrapper: VueWrapper | undefined;

function mountLightbox(startIndex = 0) {
  wrapper = mount(LightboxViewer, {
    props: { modelValue: true, images: IMAGES, imageNames: NAMES, startIndex },
  });
  return wrapper;
}

function stubFetch(buffers: Record<string, ArrayBuffer | "reject">) {
  const fetchMock = vi.fn(async (url: string) => {
    const entry = buffers[url];
    if (entry === "reject") throw new Error("réseau indisponible");
    return new Response(entry);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function openExifPanel(w: VueWrapper) {
  return w.find('button[title="Infos EXIF"]').trigger("click");
}

// Lit le tableau EXIF sous forme { libellé: valeur }
function exifRows(w: VueWrapper): Record<string, string> {
  const rows: Record<string, string> = {};
  for (const tr of w.findAll(".exif-table tr")) {
    rows[tr.find(".exif-key").text()] = tr.find(".exif-value").text();
  }
  return rows;
}

// Monte la lightbox sur un fichier donné, ouvre le panneau EXIF et attend la lecture
async function panelStateFor(buffer: ArrayBuffer) {
  stubFetch({ [IMAGES[0]]: buffer });
  const w = mountLightbox();
  await openExifPanel(w);
  await flushPromises();
  return w;
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.unstubAllGlobals();
});

// --- Tests : comportement nominal ------------------------------------------

describe("LightboxViewer — panneau d'informations EXIF", () => {
  it("ouvre le panneau avec le nom du fichier et charge ses données EXIF", async () => {
    const fetchMock = stubFetch({ [IMAGES[0]]: EXIF_PHOTO_1 });
    const w = mountLightbox();

    expect(w.find(".exif-panel").exists()).toBe(false);
    await openExifPanel(w);
    await flushPromises();

    expect(w.find(".exif-panel").exists()).toBe(true);
    expect(w.find(".exif-title").text()).toBe("Informations");
    expect(w.find(".exif-filename").text()).toBe("1.jpg");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(IMAGES[0]);
    expect(fetchMock.mock.calls[0][1]).toEqual({ headers: { Range: "bytes=0-65535" } });
  });

  it("affiche les valeurs EXIF formatées (IFD0 et sous-IFD)", async () => {
    stubFetch({ [IMAGES[0]]: EXIF_PHOTO_1 });
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();

    expect(exifRows(w)).toEqual(EXIF_PHOTO_1_VALUES);
  });

  it("affiche 'Chargement…' pendant la lecture du fichier", async () => {
    let resolveBuffer!: (buf: ArrayBuffer) => void;
    const pending = new Promise<ArrayBuffer>((r) => (resolveBuffer = r));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(await pending)));
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();
    expect(w.find(".exif-loading").text()).toBe("Chargement…");
    expect(w.find(".exif-table").exists()).toBe(false);

    resolveBuffer(EXIF_PHOTO_1);
    await flushPromises();
    expect(w.find(".exif-loading").exists()).toBe(false);
    expect(w.find(".exif-table").exists()).toBe(true);
  });

  it("indique l'absence de données quand le fichier n'a pas de bloc EXIF", async () => {
    const w = await panelStateFor(JPEG_WITHOUT_EXIF);

    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
    expect(w.find(".exif-table").exists()).toBe(false);
  });

  it("indique l'absence de données quand la requête échoue", async () => {
    stubFetch({ [IMAGES[0]]: "reject" });
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();

    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("replie le panneau au second clic sur le bouton", async () => {
    stubFetch({ [IMAGES[0]]: EXIF_PHOTO_1 });
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();
    expect(w.find(".exif-panel").exists()).toBe(true);

    await openExifPanel(w);
    expect(w.find(".exif-panel").exists()).toBe(false);
  });

  it("ne relance pas la lecture quand le panneau est rouvert pour la même photo", async () => {
    const fetchMock = stubFetch({ [IMAGES[0]]: EXIF_PHOTO_1 });
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();
    await openExifPanel(w);
    await openExifPanel(w);
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(exifRows(w)["Fabricant"]).toBe("Canon");
  });

  it("recharge les données EXIF quand on passe à la photo suivante", async () => {
    const fetchMock = stubFetch({ [IMAGES[0]]: EXIF_PHOTO_1, [IMAGES[1]]: EXIF_PHOTO_2 });
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();
    await w.find(".lb-next").trigger("click");
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(IMAGES[1]);
    expect(w.find(".exif-filename").text()).toBe("2.jpg");
    expect(exifRows(w)).toEqual({ "Fabricant": "Nikon", "Modèle": "Z6" });
  });

  it("masque le panneau quand la lightbox est fermée, puis le réinitialise à la réouverture", async () => {
    const fetchMock = stubFetch({ [IMAGES[0]]: EXIF_PHOTO_1 });
    const w = mountLightbox();

    await openExifPanel(w);
    await flushPromises();
    await w.find('button[title="Fermer"]').trigger("click");
    expect(w.emitted("update:modelValue")).toEqual([[false]]);

    await w.setProps({ modelValue: false });
    await w.setProps({ modelValue: true });
    expect(w.find(".exif-panel").exists()).toBe(false);

    // Réouverture du panneau : les données sont relues (elles ont été réinitialisées)
    await openExifPanel(w);
    await flushPromises();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(exifRows(w)["Fabricant"]).toBe("Canon");
  });
});

// --- Tests : cas limites du parseur -----------------------------------------

describe("LightboxViewer — cas limites du parseur EXIF", () => {
  it("n'affiche pas de données pour un fichier trop court pour être un JPEG", async () => {
    const w = await panelStateFor(new Uint8Array([0xff, 0xd8]).buffer);
    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("n'affiche pas de données pour un fichier qui n'est pas un JPEG (signature PNG)", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]).buffer;
    const w = await panelStateFor(png);
    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("ignore un segment APP1 qui n'est pas de l'EXIF (XMP)", async () => {
    const xmpPayload = [...new TextEncoder().encode("http://ns.adobe.com/xap/1.0/\0"), 0x3c, 0x78, 0x3e];
    const w = await panelStateFor(jpeg(app1(xmpPayload)));
    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("n'affiche pas de données si l'en-tête 'Exif' est suivi d'octets invalides", async () => {
    const badHeader = [0x45, 0x78, 0x69, 0x66, 0x01, 0x00, ...EXIF_PHOTO_1_TIFF];
    const w = await panelStateFor(jpeg(app1(badHeader)));
    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("ignore les segments qui précèdent le bloc EXIF", async () => {
    // SOI, puis un segment COM (FFFE, longueur 5, contenu "abc"), puis l'APP1 EXIF
    const comment = [0xff, 0xfe, ...be16(5), 0x61, 0x62, 0x63];
    const w = await panelStateFor(jpeg(comment, app1([...EXIF_HEADER, ...EXIF_PHOTO_1_TIFF])));
    expect(exifRows(w)).toEqual(EXIF_PHOTO_1_VALUES);
  });

  it("lit un TIFF en big endian ('MM')", async () => {
    const bigEndianTiff = buildTiff(
      [
        { tag: 0x010f, type: 2, values: ["Leica"] },
        { tag: 0x0110, type: 2, values: ["Q3"] },
      ],
      [{ tag: 0x8827, type: 3, values: [800] }],
      false,
    );
    const w = await panelStateFor(exifJpeg(bigEndianTiff));
    expect(exifRows(w)).toEqual({ "Fabricant": "Leica", "Modèle": "Q3", "ISO": "800" });
  });

  it("lit une valeur ASCII de 3 caractères stockée directement dans l'entrée", async () => {
    // "ABC\0" tient sur 4 octets : pas de pointeur, valeur inline
    const tiff = buildTiff([{ tag: 0x010f, type: 2, values: ["ABC"] }]);
    const w = await panelStateFor(exifJpeg(tiff));
    expect(exifRows(w)).toEqual({ "Fabricant": "ABC" });
  });

  it("formate une exposition supérieure à 1 seconde en décimales", async () => {
    const tiff = buildTiff([], [{ tag: 0x829a, type: 5, values: [[13, 10]] }]);
    const w = await panelStateFor(exifJpeg(tiff));
    expect(exifRows(w)).toEqual({ "Temps d'exposition": "1.3s" });
  });

  it("affiche '0' pour une valeur rationnelle dont le dénominateur est nul", async () => {
    const tiff = buildTiff([], [{ tag: 0x829a, type: 5, values: [[1, 0]] }]);
    const w = await panelStateFor(exifJpeg(tiff));
    expect(exifRows(w)).toEqual({ "Temps d'exposition": "0" });
  });

  it("ignore les tags qui ne sont pas dans la liste connue", async () => {
    const tiff = buildTiff([{ tag: 0x9999, type: 3, values: [42] }]);
    const w = await panelStateFor(exifJpeg(tiff));
    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("n'affiche pas de données pour un fichier tronqué au milieu du bloc EXIF", async () => {
    // L'en-tête APP1 annonce plus d'octets que le fichier n'en contient : aucune exception ne doit remonter
    const truncated = new Uint8Array(EXIF_PHOTO_1).slice(0, 40).buffer;
    const w = await panelStateFor(truncated);
    expect(w.find(".exif-loading").text()).toBe(NO_DATA);
  });

  it("affiche les entrées lisibles d'une IFD dont le nombre d'entrées dépasse la fin du fichier", async () => {
    const tiff = [
      0x49, 0x49, ...u16(42, true), ...u32(8, true),
      ...u16(10, true), // annonce 10 entrées…
      ...u16(0x0112, true), ...u16(3, true), ...u32(1, true), ...u16(1, true), 0, 0, // …une seule est présente
      ...u32(0, true),
    ];
    const w = await panelStateFor(exifJpeg(tiff));
    expect(exifRows(w)).toEqual({ "Orientation": "1" });
  });

  it("affiche les données de l'IFD0 quand le pointeur vers la sous-IFD est hors du fichier", async () => {
    const tiff = [
      0x49, 0x49, ...u16(42, true), ...u32(8, true),
      ...u16(2, true),
      ...u16(0x010f, true), ...u16(2, true), ...u32(4, true), 0x41, 0x42, 0x43, 0, // Fabricant "ABC" (valeur inline)
      ...u16(0x8769, true), ...u16(4, true), ...u32(1, true), ...u32(0xffff0000, true), // sous-IFD hors du fichier
      ...u32(0, true),
    ];
    const w = await panelStateFor(exifJpeg(tiff));
    expect(exifRows(w)).toEqual({ "Fabricant": "ABC" });
  });
});
