<script setup lang="ts">
import { computed } from 'vue'

import type { Group, SchoolClass } from '@/stores/classes'

const props = defineProps<{ schoolClass: SchoolClass; groups: Group[] }>()
defineEmits<{ exit: [] }>()

/** Names only: nothing about attributes or constraints reaches this view. */
const names = computed(() => new Map(props.schoolClass.students.map((s) => [s.id, s.name])))
</script>

<template>
  <main>
    <div class="groups">
      <section v-for="(group, i) in groups" :key="i" class="card" data-testid="share-group">
        <h2 data-testid="share-group-name">{{ group.name }}</h2>
        <ul>
          <li v-for="id in group.members" :key="id" data-testid="share-member">
            {{ names.get(id) }}
          </li>
        </ul>
      </section>
    </div>
    <button data-testid="exit-share" @click="$emit('exit')">Back</button>
  </main>
</template>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rem;
  min-height: 100vh;
  padding: 2rem;
  font-size: clamp(1.25rem, 2vw, 2rem);
}
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 22rem));
  justify-content: center;
  align-content: center;
  flex: 1;
  width: 100%;
  gap: 1.5rem;
}
h2 {
  padding-bottom: 0.5rem;
  border-bottom: 3px solid var(--accent);
  overflow-wrap: anywhere;
}
li {
  padding: 0.15rem 0;
  overflow-wrap: anywhere;
}
button {
  font-size: 1rem;
}
</style>
