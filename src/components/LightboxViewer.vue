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
    <img class="lb-photo" :src="images[currentIndex]" :alt="imageNames[currentIndex]" @click.self="close" @touchstart="onTouchStart" @touchend="onTouchEnd" style="view-transition-name: lb-photo" />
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
import { ref, computed, watch, onMounted, onUnmounted, shallowRef, nextTick } from "vue";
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
  if ('startViewTransition' in document) {
    // Le sens de navigation est passé comme type de transition (cf. styles en bas de fichier)
    (document as any).startViewTransition({
      types: [dir],
      update: async () => {
        currentIndex.value = newIndex;
        await nextTick();
      },
    });
  } else {
    currentIndex.value = newIndex;
  }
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

.lb-photo {
  max-width: 100vw;
  max-height: 100vh;
  width: 100%;
  height: 100%;
  object-fit: contain;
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

<style>
/* La nouvelle photo est déposée par-dessus l'ancienne : l'ancienne reste en place,
   la nouvelle glisse depuis la droite (photo suivante) ou la gauche (photo précédente). */
@keyframes lb-drop-from-right {
  from { transform: translateX(100%); }
}
@keyframes lb-drop-from-left {
  from { transform: translateX(-100%); }
}

/* Pas de fondu de la page entière : seule la photo est animée */
::view-transition-old(root),
::view-transition-new(root),
::view-transition-old(lb-photo) {
  animation: none;
}

::view-transition-new(lb-photo) {
  animation-duration: 0.35s;
  animation-timing-function: ease-out;
}

:active-view-transition-type(next)::view-transition-new(lb-photo) {
  animation-name: lb-drop-from-right;
}
:active-view-transition-type(prev)::view-transition-new(lb-photo) {
  animation-name: lb-drop-from-left;
}
</style>
