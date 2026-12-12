import type { D1PreparedStatement } from '@cloudflare/workers-types'
import { maxAllowedSpinDuration, minAllowedSpinDuration } from '~~/shared/constants/wheel'
import type { EditableSettings } from '~~/shared/types/wheel'

interface UpdateSettingsBody {
  spinDuration?: unknown
  soundMuted?: unknown
  mysteryMode?: unknown
}

interface SettingRow {
  key: string
  value: string
}

export default defineEventHandler(async (event): Promise<EditableSettings> => {
  const body = await readBody<UpdateSettingsBody | null>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Request body must be a JSON object'
    })
  }

  const updates: Array<[string, string]> = []

  if (body.spinDuration !== undefined) {
    if (!isSpinDuration(body.spinDuration)) {
      throw createError({
        statusCode: 400,
        statusMessage: `spinDuration must be an integer between ${minAllowedSpinDuration} and ${maxAllowedSpinDuration}`
      })
    }
    updates.push(['spin_duration', JSON.stringify(body.spinDuration)])
  }

  if (body.soundMuted !== undefined) {
    if (!isBoolean(body.soundMuted)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'soundMuted must be a boolean'
      })
    }
    updates.push(['sound_muted', JSON.stringify(body.soundMuted)])
  }

  if (body.mysteryMode !== undefined) {
    if (!isBoolean(body.mysteryMode)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'mysteryMode must be a boolean'
      })
    }
    updates.push(['mystery_mode', JSON.stringify(body.mysteryMode)])
  }

  if (updates.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'At least one setting field is required'
    })
  }

  const db = getD1Database(event)
  const upsertSql = `INSERT INTO app_settings (key, value)
       VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value`

  const statements: D1PreparedStatement[] = updates.map(([key, value]) =>
    db.prepare(upsertSql).bind(key, value)
  )
  statements.push(
    db.prepare(
      "SELECT key, value FROM app_settings WHERE key IN ('spin_duration', 'sound_muted', 'mystery_mode')"
    )
  )

  let results
  try {
    results = await db.batch(statements)
  } catch {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to update settings in D1'
    })
  }

  if (results.some(result => !result?.success)) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to update settings in D1'
    })
  }

  const selectResult = results[results.length - 1]
  const settingRows = (selectResult?.results ?? []) as SettingRow[]
  const settingMap = new Map(settingRows.map(row => [row.key, row.value]))

  return {
    spinDuration: readRequiredSetting(settingMap, 'spin_duration', isSpinDuration),
    soundMuted: readRequiredSetting(settingMap, 'sound_muted', isBoolean),
    mysteryMode: readRequiredSetting(settingMap, 'mystery_mode', isBoolean)
  }
})
