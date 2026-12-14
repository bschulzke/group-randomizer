<script setup lang="ts">
import { ref } from 'vue'

import AttributeLabels from '@/components/AttributeLabels.vue'
import { newId, type SchoolClass, type Student } from '@/stores/classes'

// A model rather than a prop, because this component adds to and changes the class.
const schoolClass = defineModel<SchoolClass>('schoolClass', { required: true })

const studentName = ref('')
const attributeName = ref('')
const attributeType = ref<'tag' | 'choice'>('tag')
const attributeValues = ref('')

function addStudent() {
  const name = studentName.value.trim()
  if (!name) return
  schoolClass.value.students.push({ id: newId(), name, tags: [], choices: {} })
  studentName.value = ''
}

function addAttribute() {
  const name = attributeName.value.trim()
  // Two attributes of one name could not be told apart.
  if (!name || schoolClass.value.attributes.some((a) => a.name === name)) return
  const attribute = { id: newId(), name }
  if (attributeType.value === 'tag') {
    schoolClass.value.attributes.push(attribute)
  } else {
    const typed = attributeValues.value.split(',').map((v) => v.trim())
    const values = [...new Set(typed.filter(Boolean))]
    if (!values.length) return
    schoolClass.value.attributes.push({ ...attribute, values })
  }
  attributeName.value = ''
  attributeValues.value = ''
}

function setTag(student: Student, id: string, event: Event) {
  const on = (event.target as HTMLInputElement).checked
  student.tags = on ? [...student.tags, id] : student.tags.filter((t) => t !== id)
}

function setChoice(student: Student, id: string, event: Event) {
  const { value } = event.target as HTMLSelectElement
  if (value) student.choices[id] = value
  else delete student.choices[id]
}
</script>

<template>
  <section class="card">
    <h3>Attributes</h3>
    <p class="hint">
      Tags (like “leader”) or multiple choice (like “Gender”) that rules can be about.
    </p>
    <form @submit.prevent>
      <input
        v-model="attributeName"
        data-testid="new-attribute-name"
        aria-label="Attribute name"
        placeholder="Attribute name"
      />
      <select v-model="attributeType" data-testid="new-attribute-type" aria-label="Attribute type">
        <option value="tag">Tag</option>
        <option value="choice">Multiple choice</option>
      </select>
      <input
        v-show="attributeType === 'choice'"
        v-model="attributeValues"
        class="values"
        data-testid="new-attribute-values"
        aria-label="Values, separated by commas"
        placeholder="Values, separated by commas"
      />
      <button data-testid="add-attribute" @click="addAttribute">Add attribute</button>
    </form>
    <ul v-if="schoolClass.attributes.length" class="attributes">
      <li v-for="attribute in schoolClass.attributes" :key="attribute.id">
        <strong>{{ attribute.name }}</strong>
        <span class="hint">{{ attribute.values?.join(', ') ?? 'tag' }}</span>
      </li>
    </ul>
  </section>

  <section class="card">
    <h3>
      Students <span class="hint">{{ schoolClass.students.length }}</span>
    </h3>
    <form @submit.prevent>
      <input
        v-model="studentName"
        data-testid="new-student-name"
        aria-label="Student name"
        placeholder="Student name"
      />
      <button class="primary" data-testid="add-student" @click="addStudent">Add student</button>
    </form>
    <p v-if="!schoolClass.students.length" class="hint">
      No students yet. Type a name and press Enter.
    </p>
    <ul v-else class="students">
      <li v-for="student in schoolClass.students" :key="student.id" data-testid="student-row">
        <div class="who">
          <span data-testid="student-name">{{ student.name }}</span>
          <AttributeLabels :student="student" :attributes="schoolClass.attributes" />
        </div>
        <div v-if="schoolClass.attributes.length" class="controls">
          <label v-for="attribute in schoolClass.attributes" :key="attribute.id">
            {{ attribute.name }}
            <select
              v-if="attribute.values"
              :value="student.choices[attribute.id] ?? ''"
              :data-attribute="attribute.name"
              data-testid="student-choice"
              @change="setChoice(student, attribute.id, $event)"
            >
              <option value="">None</option>
              <option v-for="value in attribute.values" :key="value" :value="value">
                {{ value }}
              </option>
            </select>
            <input
              v-else
              type="checkbox"
              :checked="student.tags.includes(attribute.id)"
              :data-attribute="attribute.name"
              data-testid="student-tag"
              @change="setTag(student, attribute.id, $event)"
            />
          </label>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.values {
  flex: 1 1 16rem;
}
.attributes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.attributes li {
  display: flex;
  gap: 0.5rem;
  align-items: baseline;
  padding: 0.25rem 0.7rem;
  border-radius: 0.5rem;
  background: var(--surface-2);
}
.students li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--border);
}
.who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  overflow-wrap: anywhere;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  color: var(--muted);
  font-size: 0.9rem;
}
.controls select {
  min-height: 2rem;
  padding-block: 0.15rem;
  color: var(--text);
}
</style>
