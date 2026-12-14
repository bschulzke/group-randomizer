<script setup lang="ts">
import { computed, ref } from 'vue'

import { describe } from '@/lib/constraints'
import {
  newId,
  useClassesStore,
  type Constraint,
  type ConstraintType,
  type SchoolClass,
} from '@/stores/classes'

const props = defineProps<{ schoolClass: SchoolClass }>()

const TYPES: Record<ConstraintType, string> = {
  'each-group-has': 'Every group has a student with X',
  'at-least': 'No fewer than N students with X',
  'at-most': 'No more than N students with X',
  exactly: 'Exactly N students with X',
  'spread-evenly': 'Spread X evenly across groups',
  share: 'Group members have X in common',
  differ: 'Group members do not have X in common',
  together: 'Two students must be together',
  apart: 'Two students must be apart',
  requires: 'A group with X must also have Y',
}

const store = useClassesStore()
const constraints = computed(() => store.constraintsOf(props.schoolClass.id))

const type = ref<ConstraintType>('each-group-has')
const x = ref({ attribute: '', value: '' })
const y = ref({ attribute: '', value: '' })
const count = ref<number | ''>(1)
const a = ref('')
const b = ref('')
const message = ref('')

const aboutStudents = computed(() => type.value === 'together' || type.value === 'apart')
const counted = computed(() => ['at-least', 'at-most', 'exactly'].includes(type.value))
/** Whether the constraint can be about an attribute as a whole, rather than one of its values. */
const anyValue = computed(() => ['spread-evenly', 'share', 'differ'].includes(type.value))

const valuesOf = (id: string) => props.schoolClass.attributes.find((i) => i.id === id)?.values

/** The attribute pickers: X, and also Y for "requires". */
const targets = computed(() => (type.value === 'requires' ? [x.value, y.value] : [x.value]))

function build(): Constraint | string {
  const constraint: Constraint = { id: newId(), type: type.value, strict: false }
  if (aboutStudents.value) {
    if (!a.value || !b.value || a.value === b.value) return 'Pick two different students.'
    return { ...constraint, a: a.value, b: b.value }
  }
  for (const target of targets.value) {
    if (!target.attribute) return 'Pick an attribute.'
    if (valuesOf(target.attribute) && !target.value && !anyValue.value) return 'Pick a value.'
  }
  constraint.x = { ...x.value }
  if (type.value === 'requires') constraint.y = { ...y.value }
  if (counted.value) {
    const n = count.value
    if (n === '' || !Number.isInteger(n) || n < 0) return 'Enter a whole number.'
    constraint.count = n
  }
  return constraint
}

function add() {
  const built = build()
  message.value = typeof built === 'string' ? built : ''
  if (typeof built !== 'string') constraints.value.push(built)
}

const dragged = ref<number>()
/** Where the dragged constraint would land, to highlight it. */
const over = ref<number>()

function endDrag() {
  dragged.value = undefined
  over.value = undefined
}

function startDrag(index: number, event: DragEvent) {
  dragged.value = index
  // Firefox only starts a drag that carries data.
  event.dataTransfer?.setData('text/plain', String(index))
}

function drop(index: number) {
  if (dragged.value === undefined) return
  const [moved] = constraints.value.splice(dragged.value, 1)
  constraints.value.splice(index, 0, moved!)
  endDrag()
}
</script>

<template>
  <section class="card">
    <h3>Constraints</h3>
    <p class="hint">
      Optional rules for the groups. Strict ones are never broken; the others are met as closely as
      possible.
    </p>
    <form @submit.prevent>
      <select v-model="type" data-testid="constraint-type" aria-label="Kind of constraint">
        <option v-for="(label, key) in TYPES" :key="key" :value="key">{{ label }}</option>
      </select>
      <template v-if="aboutStudents">
        <select v-model="a" data-testid="constraint-student-a" aria-label="First student">
          <option value="" disabled>First student…</option>
          <option v-for="s in schoolClass.students" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <select v-model="b" data-testid="constraint-student-b" aria-label="Second student">
          <option value="" disabled>Second student…</option>
          <option v-for="s in schoolClass.students" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </template>
      <template v-else>
        <input
          v-if="counted"
          v-model="count"
          class="count"
          type="number"
          min="0"
          data-testid="constraint-count"
          aria-label="N"
        />
        <template v-for="(target, i) in targets" :key="i">
          <span v-if="i">must also have</span>
          <select
            v-model="target.attribute"
            :data-testid="i ? 'constraint-attribute-2' : 'constraint-attribute'"
            :aria-label="i ? 'Attribute Y' : 'Attribute X'"
            @change="target.value = ''"
          >
            <option value="" disabled>{{ i ? 'Attribute Y…' : 'Attribute X…' }}</option>
            <option v-for="item in schoolClass.attributes" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
          <select
            v-if="valuesOf(target.attribute)"
            v-model="target.value"
            :data-testid="i ? 'constraint-value-2' : 'constraint-value'"
            :aria-label="i ? 'Value of Y' : 'Value of X'"
          >
            <option value="">{{ anyValue ? 'Any value' : 'Pick a value' }}</option>
            <option v-for="value in valuesOf(target.attribute)" :key="value" :value="value">
              {{ value }}
            </option>
          </select>
        </template>
      </template>
      <button data-testid="add-constraint" @click="add">Add constraint</button>
    </form>
    <p v-if="message" role="alert" class="alert">{{ message }}</p>
    <p v-if="constraints.length > 1" class="hint">Highest priority first. Drag to reorder.</p>
    <ol v-if="constraints.length">
      <li
        v-for="(constraint, index) in constraints"
        :key="constraint.id"
        :class="{ dragging: dragged === index, over: over === index && dragged !== index }"
        data-testid="constraint"
        draggable="true"
        @dragstart="startDrag(index, $event)"
        @dragover="dragged !== undefined && ($event.preventDefault(), (over = index))"
        @drop.prevent="drop(index)"
        @dragend="endDrag"
      >
        <span class="grip" aria-hidden="true"></span>
        <span class="text">{{ describe(constraint, schoolClass) }}</span>
        <label>
          <input v-model="constraint.strict" type="checkbox" data-testid="constraint-strict" />
          Strict
        </label>
        <button data-testid="remove-constraint" @click="constraints.splice(index, 1)">
          Remove
        </button>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.count {
  width: 5rem;
}
ol {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  background: var(--surface-2);
  cursor: grab;
}
li.dragging {
  opacity: 0.5;
}
li.over {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.grip::before {
  content: '⠿';
  color: var(--muted);
}
.text {
  flex: 1 1 12rem;
  overflow-wrap: anywhere;
}
button {
  min-height: 2rem;
  padding-block: 0.15rem;
}
</style>
