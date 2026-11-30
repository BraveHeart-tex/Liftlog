package expo.modules.liftlogexactalarm

import android.os.Build
import android.provider.Settings
import org.junit.Assert.assertEquals
import org.junit.Test

class ExactAlarmContractTest {
  @Test
  fun `Android 11 grants access without checking exact alarm capability`() {
    val access = ExactAlarmContract.access(Build.VERSION_CODES.R) {
      error("Exact alarm capability is unavailable on Android 11")
    }

    assertEquals(ExactAlarmAccess(supported = false, granted = true), access)
  }

  @Test
  fun `Android 12 checks exact alarm capability and reports its result`() {
    for (granted in listOf(false, true)) {
      var calls = 0
      val access = ExactAlarmContract.access(Build.VERSION_CODES.S) {
        calls++
        granted
      }

      assertEquals(1, calls)
      assertEquals(ExactAlarmAccess(supported = true, granted = granted), access)
    }
  }

  @Test
  fun `exact alarm settings target this application`() {
    val intent = ExactAlarmContract.exactAlarmSettingsIntent(
      Build.VERSION_CODES.S,
      "com.example.liftlog"
    )

    assertEquals(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, intent?.action)
    assertEquals("package:com.example.liftlog", intent?.data)
  }

  @Test
  fun `older Android has no exact alarm settings intent`() {
    assertEquals(
      null,
      ExactAlarmContract.exactAlarmSettingsIntent(
        Build.VERSION_CODES.R,
        "com.example.liftlog"
      )
    )
  }

  @Test
  fun `notification settings target the rest timer channel`() {
    val intent = ExactAlarmContract.notificationChannelSettingsIntent(
      "com.example.liftlog",
      "rest-timer-v2"
    )

    assertEquals(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS, intent.action)
    assertEquals(
      "com.example.liftlog",
      intent.extras[Settings.EXTRA_APP_PACKAGE]
    )
    assertEquals("rest-timer-v2", intent.extras[Settings.EXTRA_CHANNEL_ID])
  }
}
