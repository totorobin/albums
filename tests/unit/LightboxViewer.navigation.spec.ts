// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import LightboxViewer from "@/components/LightboxViewer.vue";

let wrapper: VueWrapper | undefined;

function mountWith(images: string[]) {
  wrapper = mount(LightboxViewer, {
    props: {
      modelValue: true,
      images,
      imageNames: images.map((i) => i.split("/").pop() as string),
      startIndex: 0,
    },
  });
  return wrapper;
}

// Simule un glissement : touchstart puis touchend, dx pixels plus loin
function swipe(target: Element, dx: number) {
  const touch = (x: number) => [{ clientX: x, clientY: 0 }];
  const start = new Event("touchstart", { bubbles: true });
  Object.defineProperty(start, "changedTouches", { value: touch(300) });
  const end = new Event("touchend", { bubbles: true });
  Object.defineProperty(end, "changedTouches", { value: touch(300 + dx) });
  target.dispatchEvent(start);
  target.dispatchEvent(end);
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("LightboxViewer — navigation", () => {
  it("affiche les flèches quand il y a plusieurs photos", () => {
    const w = mountWith(["/a/1.jpg", "/a/2.jpg"]);
    expect(w.find(".lb-prev").exists()).toBe(true);
    expect(w.find(".lb-next").exists()).toBe(true);
  });

  it("masque les flèches quand il n'y a qu'une seule photo", () => {
    const w = mountWith(["/a/1.jpg"]);
    expect(w.find(".lb-prev").exists()).toBe(false);
    expect(w.find(".lb-next").exists()).toBe(false);
    expect(w.find(".lb-counter").text()).toBe("1 / 1");
  });

  it("ignore les touches fléchées quand il n'y a qu'une seule photo", async () => {
    const w = mountWith(["/a/1.jpg"]);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    await w.vm.$nextTick();
    expect(w.find(".lb-photo").attributes("alt")).toBe("1.jpg");
    expect(w.find(".lb-counter").text()).toBe("1 / 1");
  });

  it("ignore le glissement quand il n'y a qu'une seule photo", async () => {
    const w = mountWith(["/a/1.jpg"]);
    swipe(w.find(".lb-photo").element, -200);
    await w.vm.$nextTick();
    expect(w.find(".lb-photo").attributes("alt")).toBe("1.jpg");
  });

  it("change de photo avec les touches et le glissement quand il y a plusieurs photos", async () => {
    const w = mountWith(["/a/1.jpg", "/a/2.jpg"]);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    await w.vm.$nextTick();
    expect(w.find(".lb-photo").attributes("alt")).toBe("2.jpg");

    swipe(w.find(".lb-photo").element, 200);
    await w.vm.$nextTick();
    expect(w.find(".lb-photo").attributes("alt")).toBe("1.jpg");
  });
});
