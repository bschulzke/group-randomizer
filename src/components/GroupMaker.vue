<script setup lang="ts">
import { computed, ref } from 'vue'

import AttributeLabels from '@/components/AttributeLabels.vue'
import { describe, toRule } from '@/lib/constraints'
import { generate, groupCount, type SizeMode } from '@/lib/generate'
import { newId, useClassesStore, type Group, type SchoolClass } from '@/stores/classes'

const props = defineProps<{ schoolClass: SchoolClass }>()
const groups = defineModel<Group[]>('groups')
defineEmits<{ share: [] }>()

const store = useClassesStore()

const mode = defineModel<SizeMode>('mode', { required: true })
const number = defineModel<number | ''>('number', { required: true })
const message = ref('')
const saveName = ref('')
const saveMessage = ref('')

const rules = () =>
  store.constraintsOf(props.schoolClass.id).map((constraint) => ({
    constraint,
    rule: toRule(constraint, props.schoolClass),
  }))

function make() {
  groups.value = undefined
  saveMessage.value = ''
  const { students } = props.schoolClass
  const total = groupCount(students.length, mode.value, Number(number.value))
  if (total === null) {
    message.value = 'Enter a number of at least 1, and no more groups than there are students.'
    return
  }
  const found = generate(
    students.length,
    total,
    rules().map((r) => r.rule),
  )
  if (!found) {
    message.value =
      'No groups could be made that meet every strict constraint. Change one, or turn strict off.'
    return
  }
  message.value = ''
  groups.value = found.map((group, i) => ({
    name: `Group ${i + 1}`,
    members: group.map((s) => students[s]!.id),
  }))
}

/** The groups with their students and the flags for the constraints they break. */
const shown = computed(() => {
  if (!groups.value) return []
  const { students } = props.schoolClass
  const indexOf = new Map(students.map((s, i) => [s.id, i]))
  const arrangement = groups.value.map((g) => g.members.map((id) => indexOf.get(id)!))
  const broken = rules().map(({ constraint, rule }) => ({
    id: constraint.id,
    text: describe(constraint, props.schoolClass),
    at: rule.exceptions(arrangement),
  }))
  return groups.value.map((group, i) => ({
    group,
    members: arrangement[i]!.map((s) => students[s]!),
    flags: broken.filter((flag) => flag.at.includes(i)),
  }))
})

function move(id: string, from: number, event: Event) {
  const to = Number((event.target as HTMLSelectElement).value)
  const [source, target] = [groups.value![from]!, groups.value![to]!]
  source.members = source.members.filter((member) => member !== id)
  target.members.push(id)
}

function save() {
  const name = saveName.value.trim()
  const { saved } = props.schoolClass
  if (!name) {
    saveMessage.value = 'Enter a name to save this grouping.'
  } else if (saved.some((s) => s.name === name)) {
    saveMessage.value = 'There is already a saved grouping with that name.'
  } else {
    saved.push({ id: newId(), name, groups: JSON.parse(JSON.stringify(groups.value)) })
    // Further edits go to the grouping just saved.
    groups.value = saved[saved.length - 1]!.groups
    saveName.value = ''
    saveMessage.value = ''
  }
}

function openSaved(saved: Group[]) {
  groups.value = saved
  message.value = ''
  saveMessage.value = ''
}
</script>

<template>
  <section class="card">
    <h3>Groups</h3>
    <form @submit.prevent>
      <select v-model="mode" data-testid="group-mode" aria-label="Group size rule">
        <option value="size">Groups of about</option>
        <option value="count">Split into this many groups</option>
      </select>
      <input
        v-model="number"
        class="number"
        type="number"
        min="1"
        data-testid="group-number"
        aria-label="Number"
      />
      <button class="primary" data-testid="generate" @click="make">Generate</button>
    </form>
    <p v-if="message" role="alert" class="alert" data-testid="generate-message">{{ message }}</p>

    <template v-if="groups">
      <div class="toolbar">
        <form @submit.prevent>
          <input
            v-model="saveName"
            data-testid="save-name"
            aria-label="Name for this grouping"
            placeholder="Name this grouping"
          />
          <button data-testid="save-grouping" @click="save">Save grouping</button>
        </form>
        <button data-testid="screen-share" @click="$emit('share')">Screen share</button>
      </div>
      <p v-if="saveMessage" role="alert" class="alert" data-testid="save-message">
        {{ saveMessage }}
      </p>

      <div class="groups">
        <div
          v-for="({ group, members, flags }, i) in shown"
          :key="i"
          class="group"
          data-testid="group"
        >
          <input
            v-model="group.name"
            class="group-name"
            data-testid="group-name"
            aria-label="Group name"
          />
          <p class="hint">
            {{ members.length }} {{ members.length === 1 ? 'student' : 'students' }}
          </p>
          <p v-for="flag in flags" :key="flag.id" class="alert flag" data-testid="constraint-flag">
            ⚠ {{ flag.text }}
          </p>
          <ul>
            <li v-for="student in members" :key="student.id" data-testid="member">
              <div class="who">
                <span data-testid="member-name">{{ student.name }}</span>
                <AttributeLabels :student="student" :attributes="schoolClass.attributes" />
              </div>
              <select
                :value="i"
                data-testid="move-to"
                :aria-label="`Move ${student.name} to`"
                title="Move to another group"
                @change="move(student.id, i, $event)"
              >
                <option v-for="(other, j) in groups" :key="j" :value="j">{{ other.name }}</option>
              </select>
            </li>
          </ul>
        </div>
      </div>
    </template>

    <template v-if="schoolClass.saved.length">
      <h3>Saved groupings</h3>
      <ul class="saved">
        <li v-for="item in schoolClass.saved" :key="item.id" data-testid="saved-item">
          <span data-testid="saved-name">{{ item.name }}</span>
          <button
            data-testid="open-saved"
            :aria-label="`Open ${item.name}`"
            @click="openSaved(item.groups)"
          >
            Open
          </button>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.number {
  width: 5rem;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border);
}
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr));
  align-items: start;
  gap: 1rem;
}
.group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-2);
}
/* Reads as a heading until you point at it or type in it. */
.group-name {
  width: 100%;
  border-color: transparent !important;
  background: transparent !important;
  font-size: 1.1rem;
  font-weight: 700;
}
.group-name:hover,
.group-name:focus {
  border-color: var(--control-border) !important;
  background: var(--surface) !important;
}
.flag {
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}
.group li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.4rem 0;
  border-top: 1px solid var(--border);
}
.who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  overflow-wrap: anywhere;
}
.group select {
  flex: none;
  width: 8rem;
  min-height: 2rem;
  padding-block: 0.15rem;
  color: var(--muted);
  font-size: 0.85rem;
}
.saved li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.4rem 0;
  border-top: 1px solid var(--border);
  overflow-wrap: anywhere;
}
</style>
