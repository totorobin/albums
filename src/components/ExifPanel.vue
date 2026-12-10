<template>
  <div class="exif-panel">
    <h4 class="exif-title">Informations</h4>
    <p class="exif-filename">{{ filename }}</p>
    <p v-if="loading" class="exif-loading">Chargement…</p>
    <p v-else-if="!data" class="exif-loading">Aucune donnée EXIF disponible.</p>
    <table v-else class="exif-table">
      <tr v-for="(value, key) in data" :key="key">
        <td class="exif-key">{{ key }}</td>
        <td class="exif-value">{{ value }}</td>
      </tr>
    </table>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  filename: string;
  loading: boolean;
  data: Record<string, string> | null;
}>();
</script>

<style scoped>
.exif-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 320px;
  max-width: 80vw;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  padding: 3.5rem 1.25rem 1.25rem;
  overflow-y: auto;
  z-index: 1001;
}

.exif-title {
  color: #fff;
  font-size: 1rem;
  font-weight: 500;
  margin: 0 0 0.25rem;
}

.exif-filename {
  color: rgba(255,255,255,0.5);
  font-size: 0.8rem;
  margin: 0 0 1rem;
  word-break: break-all;
}

.exif-loading {
  color: rgba(255,255,255,0.6);
  font-size: 0.85rem;
  margin: 0;
}

.exif-table {
  width: 100%;
  border-collapse: collapse;
}

.exif-table tr {
  border-bottom: 1px solid rgba(255,255,255,0.1);
}

.exif-key {
  color: rgba(255,255,255,0.6);
  font-size: 0.8rem;
  padding: 0.3rem 0.5rem 0.3rem 0;
  white-space: nowrap;
  font-weight: 500;
}

.exif-value {
  color: #fff;
  font-size: 0.8rem;
  padding: 0.3rem 0;
}

@media (max-width: 768px) {
  .exif-panel {
    width: 100%;
    max-width: 100vw;
  }
}
</style>
