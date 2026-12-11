package expo.modules.liftlogupdater

import android.content.SharedPreferences
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class LegacyUpdateDiagnosticsTest {
  @Test
  fun `clearing removes every legacy diagnostic key and keeps the stored attempt`() {
    val preferences = InMemoryPreferences(
      mapOf(
        UpdaterContract.ATTEMPT_ID to "attempt-1",
        UpdaterContract.STAGE to UpdateStage.COMMITTED.wireValue,
        UpdaterContract.TARGET_VERSION_CODE to 11L,
        UpdaterContract.UPDATE_EXCLUDED to true,
        "diagnostics" to "encoded",
        "dropped_diagnostic_count" to 2L,
        "exposed_diagnostic_id" to "diagnostic-1",
        "exposed_dropped_diagnostic_count" to 1L,
        "legacy_diagnostic_attempt_ids" to setOf("attempt-0")
      )
    )
    val attempt = preferences.all.filterKeys { it !in LegacyUpdateDiagnostics.keys }

    LegacyUpdateDiagnostics.clear(preferences)

    LegacyUpdateDiagnostics.keys.forEach { assertFalse(it, preferences.contains(it)) }
    assertEquals(attempt, preferences.all)
  }

  @Test
  fun `clearing without legacy keys writes nothing`() {
    val preferences = InMemoryPreferences(mapOf(UpdaterContract.ATTEMPT_ID to "attempt-1"))

    LegacyUpdateDiagnostics.clear(preferences)

    assertEquals(0, preferences.commits)
    assertEquals(mapOf(UpdaterContract.ATTEMPT_ID to "attempt-1"), preferences.all)
  }
}

private class InMemoryPreferences(initial: Map<String, Any?>) : SharedPreferences {
  private val values = initial.toMutableMap()
  var commits = 0

  override fun getAll(): Map<String, *> = values.toMap()
  override fun getString(key: String, defValue: String?) = values[key] as String? ?: defValue
  @Suppress("UNCHECKED_CAST")
  override fun getStringSet(key: String, defValues: Set<String>?) = values[key] as Set<String>? ?: defValues
  override fun getInt(key: String, defValue: Int) = values[key] as Int? ?: defValue
  override fun getLong(key: String, defValue: Long) = values[key] as Long? ?: defValue
  override fun getFloat(key: String, defValue: Float) = values[key] as Float? ?: defValue
  override fun getBoolean(key: String, defValue: Boolean) = values[key] as Boolean? ?: defValue
  override fun contains(key: String) = key in values
  override fun edit(): SharedPreferences.Editor = Editor()
  override fun registerOnSharedPreferenceChangeListener(listener: SharedPreferences.OnSharedPreferenceChangeListener) = Unit
  override fun unregisterOnSharedPreferenceChangeListener(listener: SharedPreferences.OnSharedPreferenceChangeListener) = Unit

  private inner class Editor : SharedPreferences.Editor {
    private val puts = mutableMapOf<String, Any?>()
    private val removals = mutableSetOf<String>()
    private var clearAll = false

    override fun putString(key: String, value: String?) = apply { puts[key] = value }
    override fun putStringSet(key: String, values: Set<String>?) = apply { puts[key] = values }
    override fun putInt(key: String, value: Int) = apply { puts[key] = value }
    override fun putLong(key: String, value: Long) = apply { puts[key] = value }
    override fun putFloat(key: String, value: Float) = apply { puts[key] = value }
    override fun putBoolean(key: String, value: Boolean) = apply { puts[key] = value }
    override fun remove(key: String) = apply { removals += key }
    override fun clear() = apply { clearAll = true }
    override fun commit(): Boolean {
      if (clearAll) values.clear()
      removals.forEach(values::remove)
      values.putAll(puts)
      commits += 1
      return true
    }
    override fun apply() {
      commit()
    }
  }
}
