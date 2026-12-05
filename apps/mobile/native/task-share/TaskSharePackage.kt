package com.myactivity.share

import android.content.Intent
import android.content.ClipData
import android.net.Uri
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File

class TaskShareFileProvider : FileProvider()

class TaskSharePackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(TaskShareModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class TaskShareModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "TaskShare"

  @ReactMethod
  fun share(text: String, paths: ReadableArray, promise: Promise) {
    try {
      val activity = context.currentActivity ?: throw IllegalStateException("No active screen is available for sharing.")
      val shareRoot = File(context.cacheDir, "task-share").canonicalFile
      val uris = ArrayList<Uri>()
      for (index in 0 until paths.size()) {
        val source = paths.getString(index) ?: throw IllegalArgumentException("Missing file URI.")
        val path = Uri.parse(source).path ?: throw IllegalArgumentException("Invalid file URI.")
        val file = File(path).canonicalFile
        require(file.path.startsWith(shareRoot.path + File.separator) && file.isFile) { "Invalid shared file." }
        uris.add(FileProvider.getUriForFile(context, context.packageName + ".taskshare", file))
      }
      val intent = Intent(if (uris.size > 1) Intent.ACTION_SEND_MULTIPLE else Intent.ACTION_SEND).apply {
        type = if (uris.isEmpty()) "text/plain" else "image/*"
        putExtra(Intent.EXTRA_TEXT, text)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (uris.isNotEmpty()) {
          clipData = ClipData.newRawUri("Images", uris[0]).apply {
            for (index in 1 until uris.size) addItem(ClipData.Item(uris[index]))
          }
        }
        if (uris.size > 1) putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
        else if (uris.size == 1) putExtra(Intent.EXTRA_STREAM, uris[0])
      }
      activity.startActivity(Intent.createChooser(intent, "Share tasks"))
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ERR_TASK_SHARE", error.message, error)
    }
  }
}
