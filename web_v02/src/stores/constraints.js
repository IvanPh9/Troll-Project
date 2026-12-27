import { defineStore } from 'pinia'
import { ref } from 'vue'
import constraintsSeed from '../api/mockData/globalConstraints.json'
import { constraintsListFromJson } from '../api/adapters/constraintAdapter.js'
import {
  fetchConstraintsApi,
  updateConstraintApi,
  createConstraintApi,
  deleteConstraintApi
} from '../api/constraintsApi.js'

export const useConstraintsStore = defineStore('constraints', () => {
  const constraints = ref([])
  const isLoading = ref(false)

  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_constraints_v1') : null
      const source = raw ? JSON.parse(raw) : constraintsSeed
      constraints.value = constraintsListFromJson(Array.isArray(source) && source.length > 0 ? source : constraintsSeed)
    } catch {
      constraints.value = constraintsListFromJson(constraintsSeed)
    }
  }

  hydrateInitial()

  async function fetchConstraints() {
    isLoading.value = true
    try {
      constraints.value = await fetchConstraintsApi()
      return constraints.value
    } finally {
      isLoading.value = false
    }
  }

  async function updateConstraint(code, updated) {
    const saved = await updateConstraintApi(code, updated)
    const idx = constraints.value.findIndex(c => c.constraintCode === code)
    if (idx !== -1) constraints.value[idx] = saved
    return saved
  }

  async function addConstraint(constraint) {
    const created = await createConstraintApi(constraint)
    constraints.value.push(created)
    return created
  }

  async function deleteConstraint(code) {
    constraints.value = constraints.value.filter(c => c.constraintCode !== code)
    await deleteConstraintApi(code)
  }

  fetchConstraints().catch(() => {})

  return {
    constraints,
    isLoading,
    fetchConstraints,
    updateConstraint,
    addConstraint,
    deleteConstraint
  }
})
