<script setup lang="ts">
import { computed } from 'vue'

import type { Attribute, Student } from '@/stores/classes'

const props = defineProps<{ student: Student; attributes: Attribute[] }>()

const labels = computed(() =>
  props.attributes.flatMap(({ id, name, values }) => {
    const text = values ? props.student.choices[id] : props.student.tags.includes(id) && name
    return text ? [{ id, name, text }] : []
  }),
)
</script>

<template>
  <span
    v-for="label in labels"
    :key="label.id"
    class="label"
    :title="label.name"
    data-testid="attribute-label"
    >{{ label.text }}</span
  >
</template>

<style scoped>
.label {
  padding: 0.05rem 0.55rem;
  border-radius: 1rem;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.8rem;
  font-weight: 600;
}
</style>
