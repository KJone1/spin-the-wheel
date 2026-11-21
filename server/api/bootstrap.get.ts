import type { AppSettings, BootstrapPayload, Preset, PresetEntry } from '~~/shared/types/wheel'

interface SettingRow {
  key: string
  value: string
}

interface PresetRow {
  id: string
  slug: string
  title: string
  is_default: number
  respin_active: number
  respin_replicas: number
}

interface PresetEntryRow {
  id: string
  preset_id: string
  label: string
  replicas: number
  color: string
}

function isSpinDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 60
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString)
}

function readRequiredSetting<T>(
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

export default defineEventHandler(async (event): Promise<BootstrapPayload> => {
  const db = getD1Database(event)

  let settingsResult
  let presetsResult
  let entriesResult
  try {
    ;[settingsResult, presetsResult, entriesResult] = await db.batch([
      db.prepare('SELECT key, value FROM app_settings'),
      db.prepare(
        'SELECT id, slug, title, is_default, respin_active, respin_replicas FROM presets ORDER BY sort_order ASC, id ASC'
      ),
      db.prepare(
        'SELECT id, preset_id, label, replicas, color FROM preset_entries ORDER BY sort_order ASC, id ASC'
      )
    ])
  } catch {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to load wheel configuration from D1'
    })
  }

  if (!settingsResult?.success || !presetsResult?.success || !entriesResult?.success) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to load wheel configuration from D1'
    })
  }

  const settingRows = (settingsResult.results ?? []) as SettingRow[]
  const presetRows = (presetsResult.results ?? []) as PresetRow[]
  const entryRows = (entriesResult.results ?? []) as PresetEntryRow[]

  if (presetRows.length === 0) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Database has no seeded presets'
    })
  }

  const settingMap = new Map(settingRows.map(row => [row.key, row.value]))

  const settings: AppSettings = {
    spinDuration: readRequiredSetting(settingMap, 'spin_duration', isSpinDuration),
    soundMuted: readRequiredSetting(settingMap, 'sound_muted', isBoolean),
    mysteryMode: readRequiredSetting(settingMap, 'mystery_mode', isBoolean),
    respinLabel: readRequiredSetting(settingMap, 'respin_label', isNonEmptyString),
    respinColor: readRequiredSetting(settingMap, 'respin_color', isNonEmptyString),
    autoRespinDelayMs: readRequiredSetting(settingMap, 'auto_respin_delay_ms', isNonNegativeNumber),
    sliceColors: readRequiredSetting(settingMap, 'slice_colors', isStringArray)
  }

  const entriesByPreset = new Map<string, PresetEntry[]>()
  for (const row of entryRows) {
    const list = entriesByPreset.get(row.preset_id) ?? []
    list.push({
      id: row.id,
      label: row.label,
      replicas: row.replicas,
      color: row.color
    })
    entriesByPreset.set(row.preset_id, list)
  }

  const presets: Preset[] = presetRows.map(row => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    isDefault: row.is_default === 1,
    respinActive: row.respin_active === 1,
    respinReplicas: row.respin_replicas,
    entries: entriesByPreset.get(row.id) ?? []
  }))

  return { settings, presets }
})
