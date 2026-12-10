<template>
  <div v-if="modelValue" class="lightbox" @click.self="close">
    <div class="lb-topbar">
      <span class="lb-counter">{{ currentIndex + 1 }} / {{ images.length }}</span>
      <div class="lb-actions">
        <button class="lb-icon-btn" @click.stop="toggleExif" title="Infos EXIF">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </button>
        <a class="lb-icon-btn" :href="images[currentIndex]" :download="imageNames[currentIndex]" @click.stop title="Télécharger">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </a>
        <button class="lb-icon-btn" @click="close" title="Fermer">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
    <button v-if="canNavigate" class="lb-prev" @click="prevPhoto">‹</button>
    <Transition name="lb-slide" @before-leave="onBeforeLeave">
      <img :key="currentIndex" class="lb-photo" :src="images[currentIndex]" :alt="imageNames[currentIndex]" :style="{ '--lb-dir': String(slideDir) }" @click.self="close" @touchstart="onTouchStart" @touchend="onTouchEnd" />
    </Transition>
    <button v-if="canNavigate" class="lb-next" @click="nextPhoto">›</button>
    <transition name="slide-right">
      <ExifPanel
        v-if="showExif"
        :filename="imageNames[currentIndex]"
        :loading="exifLoading"
        :data="exifData"
      />
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, shallowRef } from "vue";
import ExifPanel from "@/components/ExifPanel.vue";
import { parseExif } from "@/exif";

const props = defineProps<{
  modelValue: boolean;
  images: string[];
  imageNames: string[];
  startIndex?: number;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
}>();

const currentIndex = ref(0);
// Sens du glissement : 1 = photo suivante (arrive par la droite), -1 = précédente
const slideDir = ref(1);
const showExif = ref(false);
const exifData = shallowRef<Record<string, string> | null>(null);
const exifLoading = ref(false);

watch(() => props.startIndex, (val) => {
  if (val !== undefined) currentIndex.value = val;
});

watch(() => props.modelValue, (val) => {
  if (val && props.startIndex !== undefined) {
    currentIndex.value = props.startIndex;
    showExif.value = false;
    exifData.value = null;
  }
});

function close() {
  emit("update:modelValue", false);
  showExif.value = false;
  exifData.value = null;
}

function navigate(newIndex: number, dir: 'next' | 'prev') {
  slideDir.value = dir === 'next' ? 1 : -1;
  currentIndex.value = newIndex;
}

// La photo qui sort part dans le sens de la navigation en cours, et non dans celui de son arrivée
function onBeforeLeave(el: Element) {
  el.classList.remove("lb-photo");
  el.classList.add("lb-photo-out");
  (el as HTMLElement).style.setProperty("--lb-dir", String(slideDir.value));
}

// Une seule photo : pas de navigation (flèches, touches et glissements sont inactifs)
const canNavigate = computed(() => props.images.length > 1);

function nextPhoto() {
  if (!canNavigate.value) return;
  navigate((currentIndex.value + 1) % props.images.length, 'next');
}

function prevPhoto() {
  if (!canNavigate.value) return;
  navigate((currentIndex.value - 1 + props.images.length) % props.images.length, 'prev');
}

let touchStartX = 0;
let touchStartY = 0;

function onTouchStart(e: TouchEvent) {
  touchStartX = e.changedTouches[0].clientX;
  touchStartY = e.changedTouches[0].clientY;
}

function onTouchEnd(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
    if (dx < 0) nextPhoto();
    else prevPhoto();
  }
}

function onKeydown(e: KeyboardEvent) {
  if (!props.modelValue) return;
  if (e.key === "Escape") close();
  if (e.key === "ArrowRight") nextPhoto();
  if (e.key === "ArrowLeft") prevPhoto();
}

function toggleExif() {
  showExif.value = !showExif.value;
  if (showExif.value && !exifData.value) {
    loadExif();
  }
}

async function loadExif() {
  exifLoading.value = true;
  exifData.value = null;
  try {
    const url = props.images[currentIndex.value];
    const resp = await fetch(url, { headers: { Range: "bytes=0-65535" } });
    const buf = await resp.arrayBuffer();
    const parsed = parseExif(buf);
    exifData.value = parsed && Object.keys(parsed).length > 0 ? parsed : null;
  } catch {
    exifData.value = null;
  }
  exifLoading.value = false;
}

watch(currentIndex, () => {
  if (showExif.value) {
    exifData.value = null;
    loadExif();
  }
});

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
});
</script>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

/* Chaque photo occupe tout l'écran, quelles que soient ses dimensions : le glissement déplace
   donc un cadre identique, et l'image est centrée dedans (object-fit) */
.lb-photo,
.lb-photo-out {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.lb-photo-out {
  pointer-events: none;
}

.lb-slide-enter-active,
.lb-slide-leave-active {
  transition: transform 0.35s ease;
}
/* Entrée et sortie partent ensemble : la nouvelle photo pousse l'ancienne sur le côté */
.lb-slide-enter-from {
  transform: translateX(calc(var(--lb-dir) * 100%));
}
.lb-slide-leave-to {
  transform: translateX(calc(var(--lb-dir) * -100%));
}

@media (prefers-reduced-motion: reduce) {
  .lb-slide-enter-active,
  .lb-slide-leave-active {
    transition: none;
  }
}

.lb-topbar {
  position: fixed;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  z-index: 1002;
}

.lb-counter {
  color: rgba(255,255,255,0.6);
  font-size: 0.85rem;
  margin-right: 0.5rem;
}

.lb-actions {
  display: flex;
  gap: 0.25rem;
}

.lb-icon-btn {
  background: none;
  border: none;
  color: #fff;
  cursor: pointer;
  padding: 0.4rem;
  opacity: 0.8;
  transition: opacity 0.2s;
  text-decoration: none;
  display: flex;
  align-items: center;
}

.lb-icon-btn:hover {
  opacity: 1;
}

.slide-right-enter-active,
.slide-right-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}
.slide-right-enter-from,
.slide-right-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.lb-prev,
.lb-next {
  position: fixed;
  background: none;
  border: none;
  color: #fff;
  font-size: 3rem;
  cursor: pointer;
  padding: 1rem;
  z-index: 1001;
  opacity: 0.5;
  transition: opacity 0.2s;
  top: 50%;
  transform: translateY(-50%);
}

.lb-prev { left: 0.5rem; }
.lb-next { right: 0.5rem; }

.lb-prev:hover,
.lb-next:hover {
  opacity: 1;
}

@media (max-width: 768px) {
  .lb-prev,
  .lb-next {
    font-size: 2rem;
    padding: 0.5rem;
  }

  .lb-topbar {
    padding: 0.5rem;
  }

  .lb-counter {
    font-size: 0.75rem;
  }
}
</style>
