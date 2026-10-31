let counter = 0

// Two requests can start within the same millisecond, so the time alone is not enough
export function createRef() {
  return `${Date.now()}-${++counter}`
}
