package expo.modules.liftlogupdater

import android.content.SharedPreferences

// Earlier versions stored update failure diagnostics in the updater preferences.
internal object LegacyUpdateDiagnostics {
  val keys = listOf(
    "diagnostics",
    "dropped_diagnostic_count",
    "exposed_diagnostic_id",
    "exposed_dropped_diagnostic_count",
    "legacy_diagnostic_attempt_ids"
  )

  fun clear(preferences: SharedPreferences) {
    if (keys.none(preferences::contains)) return
    val editor = preferences.edit()
    keys.forEach { editor.remove(it) }
    if (!editor.commit()) {
      throw UpdaterException("UPDATER_STATE_WRITE_FAILED", "Could not clear legacy update diagnostics")
    }
  }
}
