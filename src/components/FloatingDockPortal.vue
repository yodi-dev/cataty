<script setup>
import { ref, onMounted } from 'vue'

const targetExists = ref(
  typeof document !== 'undefined' && Boolean(document.getElementById('cataty-dock-portal'))
)

onMounted(() => {
  targetExists.value = Boolean(document.getElementById('cataty-dock-portal'))
})
</script>

<template>
  <Teleport v-if="targetExists" to="#cataty-dock-portal">
    <Transition name="dock-fade" appear>
      <slot />
    </Transition>
  </Teleport>
  <slot v-else />
</template>
