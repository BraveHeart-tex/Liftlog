package expo.modules.liftlogupdater

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class UpdateCompletionTest {
  @Test
  fun `package replacement proves success and preserves installed version`() {
    assertEquals(
      PackageReplacementResult.Succeeded(
        UpdateCompletionAcknowledgement("attempt-1", "1.1.1", 12)
      ),
      InstallerResultHandling.packageReplaced(
        stage = UpdateStage.COMMITTED,
        attemptId = "attempt-1",
        targetVersionCode = 11,
        installedVersionName = "1.1.1",
        installedVersionCode = 12
      )
    )
  }

  @Test
  fun `unproven and unrelated replacements never create completion`() {
    assertEquals(
      PackageReplacementResult.Unproven,
      InstallerResultHandling.packageReplaced(
        UpdateStage.COMMITTED,
        "attempt-1",
        11,
        "1.0.9",
        10
      )
    )

    for (stage in listOf(
      UpdateStage.IDLE,
      UpdateStage.STAGED,
      UpdateStage.CANCELLED,
      UpdateStage.FAILED,
      UpdateStage.INTERRUPTED,
      UpdateStage.SUCCEEDED
    )) {
      assertEquals(
        stage.wireValue,
        PackageReplacementResult.Ignored,
        InstallerResultHandling.packageReplaced(stage, "attempt-1", 11, "1.1.0", 11)
      )
    }

    assertEquals(
      PackageReplacementResult.Ignored,
      InstallerResultHandling.packageReplaced(UpdateStage.COMMITTED, null, 11, "1.1.0", 11)
    )
  }

  @Test
  fun `completion acknowledgement encoding round trips installed metadata`() {
    val completion = UpdateCompletionAcknowledgement("attempt-1", "1.1.0", 11)

    assertEquals(completion, UpdateCompletionCodec.decode(UpdateCompletionCodec.encode(completion)))
    assertNull(UpdateCompletionCodec.decode("invalid"))
  }

  @Test
  fun `fallback only posts when permission and launcher entry point exist`() {
    assertEquals(
      CompletionNotificationOutcome.POSTED,
      CompletionNotificationDecision.decide(permissionGranted = true, launcherAvailable = true)
    )
    assertEquals(
      CompletionNotificationOutcome.PERMISSION_UNAVAILABLE,
      CompletionNotificationDecision.decide(permissionGranted = false, launcherAvailable = true)
    )
    assertEquals(
      CompletionNotificationOutcome.LAUNCHER_UNAVAILABLE,
      CompletionNotificationDecision.decide(permissionGranted = true, launcherAvailable = false)
    )
  }

  @Test
  fun `proven completion persists cleans and posts the notification`() {
    val effects = RecordingCompletionEffects()
    val handler = UpdateCompletionHandler(effects)
    val completion = UpdateCompletionAcknowledgement("attempt-1", "1.1.0", 11)

    assertEquals(true, handler.complete(PackageReplacementResult.Succeeded(completion)))
    assertEquals(completion, effects.persisted)
    assertEquals(1, effects.cleanupCalls)
    assertEquals(listOf(CompletionNotificationOutcome.POSTED), effects.notificationOutcomes)
  }

  @Test
  fun `ignored replacement has no effects and notification failure cannot change success`() {
    val ignoredEffects = RecordingCompletionEffects()
    assertEquals(
      false,
      UpdateCompletionHandler(ignoredEffects).complete(PackageReplacementResult.Ignored)
    )
    assertNull(ignoredEffects.persisted)
    assertEquals(0, ignoredEffects.cleanupCalls)
    assertEquals(emptyList<CompletionNotificationOutcome>(), ignoredEffects.notificationOutcomes)

    val failures = mutableListOf<Throwable>()
    val notificationFailure = RecordingCompletionEffects(failNotification = true)
    assertEquals(
      true,
      UpdateCompletionHandler(notificationFailure, onFailure = { failures += it })
        .complete(
          PackageReplacementResult.Succeeded(
            UpdateCompletionAcknowledgement("attempt-1", "1.1.0", 11)
          )
        )
    )
    assertEquals(UpdateStage.SUCCEEDED, notificationFailure.stage)
    assertEquals(1, failures.size)
  }
}

private class RecordingCompletionEffects(
  private val failNotification: Boolean = false
) : UpdateCompletionEffects {
  var stage = UpdateStage.COMMITTED
  var persisted: UpdateCompletionAcknowledgement? = null
  var cleanupCalls = 0
  val notificationOutcomes = mutableListOf<CompletionNotificationOutcome>()

  override fun persist(completion: UpdateCompletionAcknowledgement) {
    persisted = completion
    stage = UpdateStage.SUCCEEDED
  }

  override fun cleanup() {
    cleanupCalls += 1
  }

  override fun postNotification(): CompletionNotificationOutcome {
    if (failNotification) throw IllegalStateException("notification unavailable")
    return CompletionNotificationOutcome.POSTED.also { notificationOutcomes += it }
  }
}
