<script setup lang="ts">
import { computed, ref } from 'vue'

import ClassList from '@/components/ClassList.vue'
import ConstraintList from '@/components/ConstraintList.vue'
import GroupMaker from '@/components/GroupMaker.vue'
import ShareView from '@/components/ShareView.vue'
import StudentList from '@/components/StudentList.vue'
import type { SizeMode } from '@/lib/generate'
import { useClassesStore, type Group } from '@/stores/classes'

const store = useClassesStore()
const classId = ref<string>()
const current = computed(() => store.classes.find((c) => c.id === classId.value))
/** The groups on screen. Those of a saved grouping are the saved ones, so edits are kept. */
const groups = ref<Group[]>()
const sharing = ref(false)
// The size rule lives here so that it survives a visit to the screen share view.
const mode = ref<SizeMode>('size')
const number = ref<number | ''>('')

function open(id: string) {
  if (id === classId.value) return
  classId.value = id
  groups.value = undefined
}
</script>

<template>
  <ShareView
    v-if="sharing && current && groups"
    :school-class="current"
    :groups="groups"
    @exit="sharing = false"
  />
  <!-- Removed while sharing, so nothing about attributes or constraints is left on the page. -->
  <template v-else>
    <header class="top">
      <h1>Group randomizer</h1>
      <p class="hint">Make fair, random classroom groups. Everything is saved in this browser.</p>
    </header>
    <div class="layout">
      <aside>
        <ClassList :open-id="classId" @open="open" />
      </aside>
      <main>
        <div v-if="current" :key="current.id" class="class">
          <h2>{{ current.name }}</h2>
          <StudentList :school-class="current" />
          <ConstraintList :school-class="current" />
          <GroupMaker
            v-model:groups="groups"
            v-model:mode="mode"
            v-model:number="number"
            :school-class="current"
            @share="sharing = true"
          />
        </div>
        <div v-else class="card welcome">
          <h2>{{ store.classes.length ? 'Choose a class' : 'Add your first class' }}</h2>
          <p class="hint">
            {{
              store.classes.length
                ? 'Open a class from the list to add students and make groups.'
                : 'Name a class, open it, then add your students.'
            }}
          </p>
        </div>
      </main>
    </div>
  </template>
</template>

<style scoped>
.top,
.layout {
  max-width: 76rem;
  margin: 0 auto;
  padding: 1.25rem;
}
.top {
  padding-bottom: 0;
}
.layout {
  display: grid;
  grid-template-columns: 17rem minmax(0, 1fr);
  align-items: start;
  gap: 1.25rem;
}
.class {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.class > h2 {
  overflow-wrap: anywhere;
}
.welcome {
  align-items: center;
  padding: 3rem 1.25rem;
  text-align: center;
}
@media (max-width: 48rem) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
