<script setup lang="ts">
// The routing showcase (examples/routing-showcase, built into public/showcase by `pnpm build:showcase`), opened at
// one case's URL: the app's URLs are in the hash, so any of them loads the same file.
import { computed } from 'vue';
import { withBase } from 'vitepress';

const props = withDefaults(defineProps<{ url: string; height?: number; title?: string }>(), { height: 680 });
const src = computed(() => withBase(`/showcase/index.html?embed#${props.url}`));
const full = computed(() => withBase(`/showcase/index.html#${props.url}`));
</script>

<template>
  <figure class="showcase-frame">
    <iframe
      :src="src"
      :style="{ height: `${props.height}px` }"
      :title="props.title ?? `Routing showcase at ${props.url}`"
      loading="lazy"
    />
    <figcaption>
      Live, at <code>{{ props.url }}</code>. Tap around, use the inspector’s back and reload.
      <a :href="full" target="_blank" rel="noopener">Open it full size ↗</a>
    </figcaption>
  </figure>
</template>

<style scoped>
.showcase-frame {
  margin: 16px 0 24px;
}
.showcase-frame iframe {
  display: block;
  width: 100%;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: #e9e9ee;
}
.showcase-frame figcaption {
  margin-top: 6px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.showcase-frame figcaption a {
  margin-left: 6px;
}
</style>
