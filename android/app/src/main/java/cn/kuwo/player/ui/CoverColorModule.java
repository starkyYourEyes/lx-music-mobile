package cn.kuwo.player.ui;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

public class CoverColorModule extends ReactContextBaseJavaModule {
  private static final int TIMEOUT_MS = 8000;
  private static final int MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
  private final ExecutorService workers = Executors.newFixedThreadPool(2);

  public CoverColorModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return "CoverColor";
  }

  @ReactMethod
  public void samplePixels(String uri, int size, Promise promise) {
    if (uri == null || size <= 0 || (long) size * size > Integer.MAX_VALUE / 4) {
      promise.resolve(null);
      return;
    }
    try {
      workers.execute(() -> {
        WritableArray pixels = null;
        try {
          pixels = decode(sourceFor(Uri.parse(uri)), size);
        } catch (IOException | RuntimeException | OutOfMemoryError ignored) {
          // Missing, unreadable or oversized covers use the theme accent in JS.
        }
        promise.resolve(pixels);
      });
    } catch (RejectedExecutionException ignored) {
      promise.resolve(null);
    }
  }

  @Override
  public void invalidate() {
    workers.shutdown();
    super.invalidate();
  }

  private interface ImageSource {
    InputStream open() throws IOException;
  }

  private ImageSource sourceFor(Uri uri) throws IOException {
    String scheme = uri.getScheme();
    if ("file".equals(scheme) || "content".equals(scheme)) {
      return () -> getReactApplicationContext().getContentResolver().openInputStream(uri);
    }
    if ("http".equals(scheme) || "https".equals(scheme)) {
      byte[] image = download(uri);
      return () -> new ByteArrayInputStream(image);
    }
    throw new IOException("Unsupported cover URI");
  }

  private static byte[] download(Uri uri) throws IOException {
    HttpURLConnection connection = (HttpURLConnection) new URL(uri.toString()).openConnection();
    try {
      connection.setConnectTimeout(TIMEOUT_MS);
      connection.setReadTimeout(TIMEOUT_MS);
      int status = connection.getResponseCode();
      if (status < 200 || status >= 300 || connection.getContentLength() > MAX_DOWNLOAD_BYTES) {
        throw new IOException("Invalid cover response");
      }
      try (InputStream input = connection.getInputStream()) {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        while ((count = input.read(buffer)) != -1) {
          if (output.size() + count > MAX_DOWNLOAD_BYTES) throw new IOException("Cover too large");
          output.write(buffer, 0, count);
        }
        return output.toByteArray();
      }
    } finally {
      connection.disconnect();
    }
  }

  private static WritableArray decode(ImageSource source, int size) throws IOException {
    BitmapFactory.Options options = new BitmapFactory.Options();
    options.inJustDecodeBounds = true;
    try (InputStream input = source.open()) {
      BitmapFactory.decodeStream(input, null, options);
    }
    if (options.outWidth <= 0 || options.outHeight <= 0) return null;
    int longest = Math.max(options.outWidth, options.outHeight);
    options.inSampleSize = Integer.highestOneBit(Math.max(1, longest / size));
    options.inJustDecodeBounds = false;
    options.inPreferredConfig = Bitmap.Config.ARGB_8888;
    Bitmap decoded;
    try (InputStream input = source.open()) {
      decoded = BitmapFactory.decodeStream(input, null, options);
    }
    if (decoded == null) return null;
    Bitmap scaled = null;
    try {
      scaled = Bitmap.createScaledBitmap(decoded, size, size, true);
      int[] pixels = new int[size * size];
      scaled.getPixels(pixels, 0, size, 0, 0, size, size);
      WritableArray rgba = Arguments.createArray();
      for (int pixel : pixels) {
        rgba.pushInt(Color.red(pixel));
        rgba.pushInt(Color.green(pixel));
        rgba.pushInt(Color.blue(pixel));
        rgba.pushInt(Color.alpha(pixel));
      }
      return rgba;
    } finally {
      if (scaled != null && scaled != decoded) scaled.recycle();
      decoded.recycle();
    }
  }
}
