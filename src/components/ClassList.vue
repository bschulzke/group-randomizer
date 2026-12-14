<script setup lang="ts">
import { ref } from 'vue'

import { newId, useClassesStore } from '@/stores/classes'

defineProps<{ openId?: string }>()
defineEmits<{ open: [id: string] }>()

const store = useClassesStore()
const name = ref('')

function add() {
  if (!name.value.trim()) return
  store.classes.push({
    id: newId(),
    name: name.value.trim(),
    students: [],
    attributes: [],
    saved: [],
  })
  name.value = ''
}
</script>

<template>
  <section class="card">
    <h2>Classes</h2>
    <form @submit.prevent>
      <input
        v-model="name"
        data-testid="new-class-name"
        aria-label="Class name"
        placeholder="e.g. Period 1"
      />
      <button class="primary" data-testid="add-class" @click="add">Add class</button>
    </form>
    <ul v-if="store.classes.length">
      <li v-for="item in store.classes" :key="item.id" data-testid="class-item">
        <span class="name" data-testid="class-name">{{ item.name }}</span>
        <button
          data-testid="open-class"
          :aria-current="item.id === openId"
          :aria-label="`Open ${item.name}`"
          @click="$emit('open', item.id)"
        >
          Open
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
h2 {
  font-size: 1.05rem;
}
form > * {
  flex: 1 1 100%;
}
ul {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
li {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.3rem 0.3rem 0.3rem 0.75rem;
  border-radius: 0.5rem;
}
li:hover {
  background: var(--surface-2);
}
li:has([aria-current='true']) {
  background: var(--accent-soft);
  font-weight: 600;
}
.name {
  min-width: 0;
  overflow-wrap: anywhere;
}
/* The whole row opens the class. */
li button::after {
  content: '';
  position: absolute;
  inset: 0;
}
</style>
