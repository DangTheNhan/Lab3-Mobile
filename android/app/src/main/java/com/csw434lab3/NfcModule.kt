package com.csw434lab3

import android.app.Activity
import android.content.Intent
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.Ndef
import android.os.Build
import com.csw434lab3.specs.NativeNfcModuleSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import java.lang.ref.WeakReference
import java.nio.charset.Charset
import java.util.Locale

class NfcModule(reactContext: ReactApplicationContext) :
  NativeNfcModuleSpec(reactContext),
  LifecycleEventListener {

  private val nfcAdapter: NfcAdapter? = NfcAdapter.getDefaultAdapter(reactContext)

  @Volatile
  private var isListening = false

  private val readerCallback = NfcAdapter.ReaderCallback { tag ->
    handleDiscoveredTag(tag)
  }

  init {
    reactContext.addLifecycleEventListener(this)
    activeInstance = WeakReference(this)
  }

  override fun getNfcStatus(promise: Promise) {
    val result = Arguments.createMap().apply {
      putBoolean("isSupported", nfcAdapter != null)
      putBoolean("isEnabled", nfcAdapter?.isEnabled == true)
      putBoolean("isListening", isListening)
    }
    promise.resolve(result)
  }

  override fun startListening(promise: Promise) {
    isListening = true
    val activity = reactApplicationContext.currentActivity
    if (nfcAdapter != null && nfcAdapter.isEnabled && activity != null) {
      enableReaderModeOnActivity(activity)
      processIntentIfNfc(activity.intent)
    }
    promise.resolve(true)
  }

  override fun stopListening(promise: Promise) {
    isListening = false
    val activity = reactApplicationContext.currentActivity
    if (nfcAdapter != null && activity != null) {
      disableReaderModeOnActivity(activity)
    }
    promise.resolve(true)
  }

  override fun simulateMockNdefRecord(
    payloadText: String,
    recordKind: String,
    promise: Promise,
  ) {
    try {
      val cleanPayload = payloadText.ifBlank { "Sample NFC text" }
      val record = when (recordKind.lowercase(Locale.ROOT)) {
        "uri" -> {
          val normalizedUri =
            if (cleanPayload.contains("://")) cleanPayload else "https://$cleanPayload"
          NdefRecord.createUri(normalizedUri)
        }
        "mime" -> NdefRecord.createMime(
          "application/json",
          cleanPayload.toByteArray(Charsets.UTF_8),
        )
        else -> NdefRecord.createTextRecord("en", cleanPayload)
      }

      val mockMessage = NdefMessage(arrayOf(record))
      val mockTagId = "04 A1 B2 C3 D4 E5 F6"
      val mockTechList = listOf(
        "android.nfc.tech.Ndef",
        "android.nfc.tech.NfcA",
      )

      emitOnNfcTagDetected(
        buildTagEventMap(
          tagId = mockTagId,
          techList = mockTechList,
          ndefMessage = mockMessage,
          isMock = true,
        ),
      )

      promise.resolve(
        buildTagEventMap(
          tagId = mockTagId,
          techList = mockTechList,
          ndefMessage = mockMessage,
          isMock = true,
        ),
      )
    } catch (e: Exception) {
      val errorMsg = e.message ?: "Failed to create mock NDEF record"
      emitError(errorMsg)
      promise.reject("MOCK_NDEF_ERROR", errorMsg, e)
    }
  }

  fun onExternalNfcIntent(intent: Intent?) {
    if (isListening) {
      processIntentIfNfc(intent)
    }
  }

  private fun enableReaderModeOnActivity(activity: Activity) {
    activity.runOnUiThread {
      try {
        nfcAdapter?.enableReaderMode(
          activity,
          readerCallback,
          READER_FLAGS,
          null,
        )
      } catch (e: Exception) {
        emitError("Unable to enable NFC reader mode: ${e.message}")
      }
    }
  }

  private fun disableReaderModeOnActivity(activity: Activity) {
    activity.runOnUiThread {
      try {
        nfcAdapter?.disableReaderMode(activity)
      } catch (_: Exception) {
      }
    }
  }

  private fun processIntentIfNfc(intent: Intent?) {
    if (intent == null) return
    val action = intent.action ?: return
    if (
      action != NfcAdapter.ACTION_NDEF_DISCOVERED &&
      action != NfcAdapter.ACTION_TECH_DISCOVERED &&
      action != NfcAdapter.ACTION_TAG_DISCOVERED
    ) {
      return
    }

    val tag: Tag? = getTagFromIntent(intent)
    val ndefMessages = getNdefMessagesFromIntent(intent)

    if (ndefMessages.isNotEmpty()) {
      val tagId = tag?.id?.toHexString() ?: "UNKNOWN"
      val techList = tag?.techList?.toList() ?: emptyList()
      emitOnNfcTagDetected(
        buildTagEventMap(
          tagId = tagId,
          techList = techList,
          ndefMessage = ndefMessages.first(),
          isMock = false,
        ),
      )
    } else if (tag != null) {
      handleDiscoveredTag(tag)
    }

    intent.action = ""
  }

  private fun handleDiscoveredTag(tag: Tag) {
    val tagId = tag.id.toHexString()
    val techList = tag.techList.toList()
    var ndefMessage: NdefMessage? = null
    val ndef = Ndef.get(tag)

    if (ndef != null) {
      try {
        ndef.connect()
        ndefMessage = ndef.ndefMessage ?: ndef.cachedNdefMessage
      } catch (e: Exception) {
        ndefMessage = ndef.cachedNdefMessage
        if (ndefMessage == null) {
          emitError("Failed to read NDEF tag: ${e.message}")
        }
      } finally {
        try {
          ndef.close()
        } catch (_: Exception) {
        }
      }
    }

    emitOnNfcTagDetected(
      buildTagEventMap(
        tagId = tagId,
        techList = techList,
        ndefMessage = ndefMessage,
        isMock = false,
      ),
    )
  }

  private fun buildTagEventMap(
    tagId: String,
    techList: List<String>,
    ndefMessage: NdefMessage?,
    isMock: Boolean,
  ): WritableMap {
    val techArray = Arguments.createArray()
    techList.forEach { techArray.pushString(it.substringAfterLast('.')) }

    val recordsArray = Arguments.createArray()
    val summaryParts = mutableListOf<String>()

    val records = ndefMessage?.records ?: emptyArray()
    for (record in records) {
      val parsed = parseNdefRecord(record)
      recordsArray.pushMap(parsed.first)
      if (parsed.second.isNotBlank()) {
        summaryParts.add(parsed.second)
      }
    }

    val rawSummary =
      if (summaryParts.isNotEmpty()) summaryParts.joinToString(" | ")
      else "Tag detected ($tagId) with ${records.size} NDEF record(s)"

    return Arguments.createMap().apply {
      putString("tagId", tagId)
      putArray("techList", techArray)
      putBoolean("isMock", isMock)
      putDouble("timestamp", System.currentTimeMillis().toDouble())
      putArray("records", recordsArray)
      putString("rawSummary", rawSummary)
    }
  }

  private fun parseNdefRecord(record: NdefRecord): Pair<WritableMap, String> {
    val tnf = record.tnf.toInt()
    val tnfLabel = when (record.tnf) {
      NdefRecord.TNF_EMPTY -> "TNF_EMPTY"
      NdefRecord.TNF_WELL_KNOWN -> "TNF_WELL_KNOWN"
      NdefRecord.TNF_MIME_MEDIA -> "TNF_MIME_MEDIA"
      NdefRecord.TNF_ABSOLUTE_URI -> "TNF_ABSOLUTE_URI"
      NdefRecord.TNF_EXTERNAL_TYPE -> "TNF_EXTERNAL_TYPE"
      NdefRecord.TNF_UNKNOWN -> "TNF_UNKNOWN"
      NdefRecord.TNF_UNCHANGED -> "TNF_UNCHANGED"
      else -> "TNF_OTHER($tnf)"
    }

    val recordType = String(record.type, Charsets.UTF_8).ifEmpty { "(none)" }
    val recordId = record.id.toHexString().ifEmpty { "(none)" }
    val payload = record.payload ?: ByteArray(0)
    val payloadHex = payload.toHexString()

    val mimeType = record.toMimeType()
    val uriObj = record.toUri()
    var uriString = uriObj?.toString()
    var payloadText = ""

    if (record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_TEXT)) {
      payloadText = decodeTextRecord(payload)
    } else if (record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_URI)) {
      val decodedUri = decodeUriRecord(payload)
      if (uriString == null && decodedUri.isNotEmpty()) {
        uriString = decodedUri
      }
      payloadText = uriString ?: decodedUri
    } else if (record.tnf == NdefRecord.TNF_ABSOLUTE_URI) {
      payloadText = String(record.type, Charsets.UTF_8)
      if (uriString == null) uriString = payloadText
    } else if (payload.isNotEmpty()) {
      payloadText = String(payload, Charsets.UTF_8)
    }

    val map = Arguments.createMap().apply {
      putInt("tnf", tnf)
      putString("tnfLabel", tnfLabel)
      putString("recordType", recordType)
      putString("id", recordId)
      putString("payloadText", payloadText)
      putString("payloadHex", payloadHex)
      putString("uri", uriString)
      putString("mimeType", mimeType)
    }

    return Pair(map, payloadText)
  }

  private fun decodeTextRecord(payload: ByteArray): String {
    if (payload.isEmpty()) return ""
    val statusByte = payload[0].toInt()
    val textEncoding: Charset =
      if ((statusByte and 0x80) == 0) Charsets.UTF_8 else Charsets.UTF_16
    val languageCodeLength = statusByte and 0x3F
    val textStart = 1 + languageCodeLength
    if (textStart >= payload.size) return ""
    return String(payload, textStart, payload.size - textStart, textEncoding)
  }

  private fun decodeUriRecord(payload: ByteArray): String {
    if (payload.isEmpty()) return ""
    val prefixCode = payload[0].toInt() and 0xFF
    val prefix = URI_PREFIX_MAP.getOrElse(prefixCode) { "" }
    val body = String(payload, 1, payload.size - 1, Charsets.UTF_8)
    return prefix + body
  }

  private fun emitError(message: String) {
    val map = Arguments.createMap().apply {
      putString("message", message)
    }
    emitOnNfcError(map)
  }

  @Suppress("DEPRECATION")
  private fun getTagFromIntent(intent: Intent): Tag? {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(NfcAdapter.EXTRA_TAG, Tag::class.java)
    } else {
      intent.getParcelableExtra(NfcAdapter.EXTRA_TAG)
    }
  }

  @Suppress("DEPRECATION")
  private fun getNdefMessagesFromIntent(intent: Intent): List<NdefMessage> {
    val rawMessages = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES, NdefMessage::class.java)
    } else {
      intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES)
    }
    return rawMessages?.mapNotNull { it as? NdefMessage } ?: emptyList()
  }

  override fun onHostResume() {
    val activity = reactApplicationContext.currentActivity
    if (isListening && nfcAdapter != null && nfcAdapter.isEnabled && activity != null) {
      enableReaderModeOnActivity(activity)
    }
  }

  override fun onHostPause() {
    val activity = reactApplicationContext.currentActivity
    if (nfcAdapter != null && activity != null) {
      disableReaderModeOnActivity(activity)
    }
  }

  override fun onHostDestroy() {
    isListening = false
  }

  override fun invalidate() {
    isListening = false
    reactApplicationContext.removeLifecycleEventListener(this)
    val activity = reactApplicationContext.currentActivity
    if (nfcAdapter != null && activity != null) {
      disableReaderModeOnActivity(activity)
    }
    super.invalidate()
  }

  private fun ByteArray.toHexString(): String =
    joinToString(" ") { byte -> "%02X".format(byte) }

  companion object {
    private const val READER_FLAGS =
      NfcAdapter.FLAG_READER_NFC_A or
        NfcAdapter.FLAG_READER_NFC_B or
        NfcAdapter.FLAG_READER_NFC_F or
        NfcAdapter.FLAG_READER_NFC_V or
        NfcAdapter.FLAG_READER_NFC_BARCODE

    private val URI_PREFIX_MAP = listOf(
      "",
      "http://www.",
      "https://www.",
      "http://",
      "https://",
      "tel:",
      "mailto:",
      "ftp://anonymous:anonymous@",
      "ftp://ftp.",
      "ftps://",
      "sftp://",
      "smb://",
      "nfs://",
      "ftp://",
      "dav://",
      "news:",
      "telnet://",
      "imap:",
      "rtsp://",
      "urn:",
      "pop:",
      "sip:",
      "sips:",
      "tftp:",
      "btspp://",
      "btl2cap://",
      "btgoep://",
      "tcpobex://",
      "irdaobex://",
      "file://",
      "urn:epc:id:",
      "urn:epc:tag:",
      "urn:epc:pat:",
      "urn:epc:raw:",
      "urn:epc:",
      "urn:nfc:",
    )

    private var activeInstance: WeakReference<NfcModule>? = null

    fun handleExternalIntent(intent: Intent?) {
      activeInstance?.get()?.onExternalNfcIntent(intent)
    }
  }
}
