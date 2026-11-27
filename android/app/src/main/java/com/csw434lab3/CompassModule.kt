package com.csw434lab3

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.csw434lab3.specs.NativeCompassModuleSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sqrt

class CompassModule(reactContext: ReactApplicationContext) :
  NativeCompassModuleSpec(reactContext),
  SensorEventListener,
  LifecycleEventListener {

  private val sensorManager =
    reactContext.getSystemService(Context.SENSOR_SERVICE) as SensorManager

  private val magnetometer: Sensor? =
    sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
  private val accelerometer: Sensor? =
    sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

  private val accelerometerReading = FloatArray(3)
  private val magnetometerReading = FloatArray(3)
  private val rotationMatrix = FloatArray(9)
  private val orientationAngles = FloatArray(3)

  private var hasAccelData = false
  private var hasMagData = false
  private var lastAccuracy = SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM
  private var smoothedAzimuth = 0.0
  private var hasSmoothedAzimuth = false
  private var lastEmitTimeMs = 0L

  @Volatile
  private var isListening = false

  @Volatile
  private var isMockActive = false

  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun getSensorAvailability(promise: Promise) {
    val result = Arguments.createMap().apply {
      putBoolean("hasMagnetometer", magnetometer != null)
      putBoolean("hasAccelerometer", accelerometer != null)
      putBoolean("isListening", isListening)
    }
    promise.resolve(result)
  }

  override fun startCompass(promise: Promise) {
    isListening = true
    registerSensorListeners()
    promise.resolve(magnetometer != null && accelerometer != null)
  }

  override fun stopCompass(promise: Promise) {
    isListening = false
    unregisterSensorListeners()
    promise.resolve(true)
  }

  override fun setMockHeading(azimuth: Double) {
    isMockActive = true
    val normalized = ((azimuth % 360.0) + 360.0) % 360.0
    smoothedAzimuth = normalized
    hasSmoothedAzimuth = true

    val rad = Math.toRadians(normalized)
    val mockX = (42.0 * kotlin.math.sin(rad)).toFloat()
    val mockY = (42.0 * kotlin.math.cos(rad)).toFloat()
    val mockZ = -18.5f

    emitHeading(
      azimuth = normalized,
      rawAzimuth = normalized,
      pitch = 0.0,
      roll = 0.0,
      magX = mockX,
      magY = mockY,
      magZ = mockZ,
      accuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH,
      isMock = true,
    )
  }

  override fun clearMockHeading() {
    isMockActive = false
    hasSmoothedAzimuth = false
  }

  private fun registerSensorListeners() {
    accelerometer?.let {
      sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI)
    }
    magnetometer?.let {
      sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI)
    }
  }

  private fun unregisterSensorListeners() {
    sensorManager.unregisterListener(this)
  }

  override fun onSensorChanged(event: SensorEvent) {
    if (!isListening || isMockActive) return

    when (event.sensor.type) {
      Sensor.TYPE_ACCELEROMETER -> {
        lowPassFilter(event.values, accelerometerReading, SENSOR_ALPHA)
        hasAccelData = true
      }
      Sensor.TYPE_MAGNETIC_FIELD -> {
        lowPassFilter(event.values, magnetometerReading, SENSOR_ALPHA)
        hasMagData = true
      }
      else -> return
    }

    if (!hasAccelData || !hasMagData) return

    val rotationSuccess = SensorManager.getRotationMatrix(
      rotationMatrix,
      null,
      accelerometerReading,
      magnetometerReading,
    )

    if (!rotationSuccess) return

    SensorManager.getOrientation(rotationMatrix, orientationAngles)

    val rawAzimuth = ((Math.toDegrees(orientationAngles[0].toDouble()) + 360.0) % 360.0)
    val pitch = Math.toDegrees(orientationAngles[1].toDouble())
    val roll = Math.toDegrees(orientationAngles[2].toDouble())

    smoothedAzimuth = smoothAngle(rawAzimuth)

    val now = System.currentTimeMillis()
    if (now - lastEmitTimeMs < EMIT_INTERVAL_MS) return
    lastEmitTimeMs = now

    emitHeading(
      azimuth = smoothedAzimuth,
      rawAzimuth = rawAzimuth,
      pitch = pitch,
      roll = roll,
      magX = magnetometerReading[0],
      magY = magnetometerReading[1],
      magZ = magnetometerReading[2],
      accuracy = lastAccuracy,
      isMock = false,
    )
  }

  override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) {
    if (sensor.type == Sensor.TYPE_MAGNETIC_FIELD) {
      lastAccuracy = accuracy
    }
  }

  private fun smoothAngle(target: Double): Double {
    if (!hasSmoothedAzimuth) {
      hasSmoothedAzimuth = true
      return target
    }
    var delta = target - smoothedAzimuth
    if (delta > 180.0) delta -= 360.0
    if (delta < -180.0) delta += 360.0
    if (abs(delta) < 0.25) return smoothedAzimuth
    return ((smoothedAzimuth + ANGLE_SMOOTHING_ALPHA * delta) + 360.0) % 360.0
  }

  private fun lowPassFilter(input: FloatArray, output: FloatArray, alpha: Float) {
    for (i in input.indices) {
      output[i] = output[i] + alpha * (input[i] - output[i])
    }
  }

  private fun emitHeading(
    azimuth: Double,
    rawAzimuth: Double,
    pitch: Double,
    roll: Double,
    magX: Float,
    magY: Float,
    magZ: Float,
    accuracy: Int,
    isMock: Boolean,
  ) {
    val magnitude = sqrt((magX * magX + magY * magY + magZ * magZ).toDouble())
    val magMap = Arguments.createMap().apply {
      putDouble("x", roundTwoDecimals(magX.toDouble()))
      putDouble("y", roundTwoDecimals(magY.toDouble()))
      putDouble("z", roundTwoDecimals(magZ.toDouble()))
      putDouble("magnitude", roundTwoDecimals(magnitude))
    }

    val payload = Arguments.createMap().apply {
      putDouble("azimuth", roundTwoDecimals(azimuth))
      putDouble("rawAzimuth", roundTwoDecimals(rawAzimuth))
      putDouble("pitch", roundTwoDecimals(pitch))
      putDouble("roll", roundTwoDecimals(roll))
      putString("direction", getCardinalDirection(azimuth))
      putMap("magneticField", magMap)
      putInt("accuracy", accuracy)
      putBoolean("isMock", isMock)
    }

    emitOnHeadingChanged(payload)
  }

  private fun getCardinalDirection(azimuth: Double): String {
    val index = (((azimuth + 22.5) % 360.0) / 45.0).toInt()
    return CARDINALS[index.coerceIn(0, 7)]
  }

  private fun roundTwoDecimals(value: Double): Double =
    (value * 100.0).roundToInt() / 100.0

  override fun onHostResume() {
    if (isListening) {
      registerSensorListeners()
    }
  }

  override fun onHostPause() {
    unregisterSensorListeners()
  }

  override fun onHostDestroy() {
    isListening = false
    unregisterSensorListeners()
  }

  override fun invalidate() {
    isListening = false
    unregisterSensorListeners()
    reactApplicationContext.removeLifecycleEventListener(this)
    super.invalidate()
  }

  companion object {
    private const val SENSOR_ALPHA = 0.18f
    private const val ANGLE_SMOOTHING_ALPHA = 0.25
    private const val EMIT_INTERVAL_MS = 40L
    private val CARDINALS = arrayOf("N", "NE", "E", "SE", "S", "SW", "W", "NW")
  }
}
