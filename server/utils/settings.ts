import { maxAllowedSpinDuration, minAllowedSpinDuration } from '~~/shared/constants/wheel'

export function isSpinDuration(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minAllowedSpinDuration &&
    value <= maxAllowedSpinDuration
  )
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString)
}

export function readRequiredSetting<T>(
  map: Map<string, string>,
  key: string,
  validate: (value: unknown) => value is T
): T {
  const raw = map.get(key)
  if (raw === undefined) {
    throw createError({
      statusCode: 500,
      statusMessage: `Missing required app_settings key: ${key}`
    })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw createError({
      statusCode: 500,
      statusMessage: `Invalid JSON for app_settings key: ${key}`
    })
  }

  if (!validate(parsed)) {
    throw createError({
      statusCode: 500,
      statusMessage: `Invalid value for app_settings key: ${key}`
    })
  }

  return parsed
}
