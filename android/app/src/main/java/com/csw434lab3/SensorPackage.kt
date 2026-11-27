package com.csw434lab3

import com.csw434lab3.specs.NativeCompassModuleSpec
import com.csw434lab3.specs.NativeNfcModuleSpec
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class SensorPackage : BaseReactPackage() {

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
    return when (name) {
      NativeNfcModuleSpec.NAME -> NfcModule(reactContext)
      NativeCompassModuleSpec.NAME -> CompassModule(reactContext)
      else -> null
    }
  }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    return ReactModuleInfoProvider {
      mapOf(
        NativeNfcModuleSpec.NAME to ReactModuleInfo(
          NativeNfcModuleSpec.NAME,
          NativeNfcModuleSpec.NAME,
          false,
          false,
          false,
          true,
        ),
        NativeCompassModuleSpec.NAME to ReactModuleInfo(
          NativeCompassModuleSpec.NAME,
          NativeCompassModuleSpec.NAME,
          false,
          false,
          false,
          true,
        ),
      )
    }
  }
}
