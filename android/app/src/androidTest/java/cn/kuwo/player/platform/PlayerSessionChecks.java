package cn.kuwo.player.platform;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.ServiceConnection;
import android.media.Rating;
import android.media.session.MediaController;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Bundle;
import android.os.IBinder;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import androidx.localbroadcastmanager.content.LocalBroadcastManager;
import androidx.media3.common.util.UnstableApi;
import com.guichaguri.trackplayer.service.MusicBinder;
import com.guichaguri.trackplayer.service.MusicService;
import com.guichaguri.trackplayer.service.Utils;
import com.guichaguri.trackplayer.service.models.NowPlayingMetadata;
import com.guichaguri.trackplayer.service.models.Track;
import java.io.*;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static cn.kuwo.player.platform.SourceSyncChecks.check;
import static cn.kuwo.player.platform.SourceSyncChecks.main;

/** What the system shows of the player outside the app: the progress and the buttons of the notification. */
@UnstableApi
public final class PlayerSessionChecks {
  private static final int SONG_SECONDS = 600, SAMPLE_RATE = 8000;
  /** How long the fixture takes to answer for a part of the song that is not loaded yet. */
  private static final int LOADING = 2000;
  /** The sound starts a moment after the player is ready. */
  private static final int TOLERANCE = 700;

  private final Context context;
  private final MusicBinder binder;
  private MediaController controller;

  private PlayerSessionChecks(Context context, MusicBinder binder) {
    this.context = context;
    this.binder = binder;
  }

  private interface Check { void run() throws Exception; }

  public static String run(Context context) throws Exception {
    AtomicReference<MusicBinder> binder = new AtomicReference<>();
    CountDownLatch bound = new CountDownLatch(1);
    ServiceConnection connection = new ServiceConnection() {
      @Override public void onServiceConnected(ComponentName name, IBinder service) { binder.set((MusicBinder) service); bound.countDown(); }
      @Override public void onServiceDisconnected(ComponentName name) { }
    };
    Intent service = new Intent(context, MusicService.class).setAction(Utils.CONNECT_INTENT);
    context.startService(service);
    check(context.bindService(service, connection, Context.BIND_AUTO_CREATE), "bind TrackPlayer");
    check(bound.await(10, TimeUnit.SECONDS), "TrackPlayer connected");
    ServerSocket server = new ServerSocket(0, 8, InetAddress.getByName("127.0.0.1"));
    serve(server, silence());
    try {
      PlayerSessionChecks test = new PlayerSessionChecks(context, binder.get());
      test.start("http://127.0.0.1:" + server.getLocalPort() + "/silence.wav");
      Check[] checks = {
        test::progressFollowsSeek, test::progressWaitsForLoading, test::progressGoesOnAfterLyricLine,
        test::pausedProgressFollowsSeek, test::notificationHasFiveButtons, test::heartAsksForTheOpposite,
      };
      List<String> failures = new ArrayList<>();
      for (Check item : checks) {
        try { item.run(); } catch (AssertionError error) { failures.add(error.getMessage()); }
      }
      check(failures.isEmpty(), failures.size() + " of " + checks.length + " player session checks failed: " + failures);
      return "Player session: " + checks.length + " checks passed (progress, notification buttons, heart).\n";
    } finally {
      server.close();
      main(() -> binder.get().destroy());
      context.unbindService(connection);
      context.stopService(service);
    }
  }

  private void progressFollowsSeek() throws Exception {
    seek(20);
    SystemClock.sleep(1000);
    progressMatches("seek to a loaded part");
  }

  private void progressWaitsForLoading() throws Exception {
    seek(300);
    SystemClock.sleep(LOADING / 4);
    long shown = progress();
    check(shown >= 300_000 && shown < 300_000 + LOADING, "seek to a part that is not loaded: the system shows " + shown + " ms while it loads");
    await(this::isPlaying, "playback goes on after loading");
    SystemClock.sleep(1000);
    progressMatches("seek to a part that had to be loaded");
  }

  /** With lyrics in the title the app sends a line right after a seek, when the player is still loading. */
  private void progressGoesOnAfterLyricLine() throws Exception {
    await(this::isPlaying, "playback before the lyric line");
    main(() -> {
      binder.getPlayback().seekTo(200_000);
      binder.updateNowPlayingTitles(SONG_SECONDS * 1000L, "A line of the lyrics", "Silence", "");
    });
    await(this::isPlaying, "playback goes on after the lyric line");
    SystemClock.sleep(1000);
    int state = controller.getPlaybackState().getState();
    check(state == PlaybackState.STATE_PLAYING, "lyric line while loading: the system stays at state " + state + " although the song plays");
    progressMatches("lyric line while loading");
  }

  private void pausedProgressFollowsSeek() throws Exception {
    await(this::isPlaying, "playback before the pause");
    main(() -> binder.getPlayback().pause());
    show(false, false);
    seek(100);
    await(() -> binder.getPlayback().getState() == PlaybackState.STATE_PAUSED, "ready while paused");
    SystemClock.sleep(300);
    check(controller.getPlaybackState().getState() == PlaybackState.STATE_PAUSED, "a seek must not look like playing");
    progressMatches("seek while paused");
  }

  private void notificationHasFiveButtons() throws Exception {
    show(false, false);
    buttonsAre("Like", "Previous", "Play", "Stop", "Next");
    show(true, true);
    buttonsAre("Unlike", "Previous", "Pause", "Stop", "Next");
  }

  private void heartAsksForTheOpposite() throws Exception {
    show(false, true);
    int empty = heartIcon();
    check(tapHeart(), "an empty heart likes the song");
    show(true, true);
    check(heartIcon() != empty, "a liked song has a different heart");
    check(!tapHeart(), "a full heart takes the like back");
  }

  private void start(String url) throws Exception {
    Bundle options = new Bundle();
    options.putBoolean("autoUpdateMetadata", false); // As in the app, which sends the song information itself
    SourceSyncChecks.Result setup = new SourceSyncChecks.Result();
    main(() -> binder.setupPlayer(options, setup.promise));
    setup.await();

    ArrayList<Integer> buttons = new ArrayList<>();
    for (long action : new long[]{ PlaybackState.ACTION_PLAY, PlaybackState.ACTION_PAUSE, PlaybackState.ACTION_STOP,
      PlaybackState.ACTION_SKIP_TO_NEXT, PlaybackState.ACTION_SKIP_TO_PREVIOUS, PlaybackState.ACTION_SET_RATING }) buttons.add((int) action);
    Bundle controls = new Bundle();
    controls.putIntegerArrayList("capabilities", buttons);
    controls.putInt("ratingType", Rating.RATING_HEART);
    main(() -> binder.updateOptions(controls));

    Bundle song = new Bundle();
    song.putString("url", url);
    song.putString("title", "Silence");
    SourceSyncChecks.Result added = new SourceSyncChecks.Result();
    main(() -> binder.getPlayback().add(new Track(context, song, Rating.RATING_HEART), 0, added.promise));
    added.await();
    main(() -> binder.getPlayback().play());
    await(this::isPlaying, "playback starts");
    show(false, true);
    // The system gets to the session through the notification as well
    controller = new MediaController(context, (MediaSession.Token) notification().extras.getParcelable(Notification.EXTRA_MEDIA_SESSION));
  }

  /** What the app sends when a song starts, is paused or is liked. */
  private void show(boolean liked, boolean playing) throws Exception {
    Bundle song = new Bundle();
    song.putString("id", "silence");
    song.putString("title", "Silence");
    song.putDouble("duration", SONG_SECONDS);
    song.putBoolean("rating", liked);
    main(() -> binder.updateNowPlayingMetadata(new NowPlayingMetadata(context, song, binder.getRatingType()), playing));
  }

  private void seek(int seconds) throws Exception { main(() -> binder.getPlayback().seekTo(seconds * 1000L)); }
  private boolean isPlaying() { return binder.getPlayback().getState() == PlaybackState.STATE_PLAYING; }

  /** The system is not told the progress all the time. It counts on from what it was told last. */
  private long progress() {
    PlaybackState state = controller.getPlaybackState();
    if (state.getState() != PlaybackState.STATE_PLAYING) return state.getPosition();
    return state.getPosition() + (long) ((SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime()) * state.getPlaybackSpeed());
  }

  private void progressMatches(String message) throws Exception {
    main(() -> {
      long shown = progress(), actual = binder.getPlayback().getPosition();
      check(Math.abs(shown - actual) < TOLERANCE, message + ": the system shows " + shown + " ms, the player is at " + actual + " ms");
    });
  }

  private Notification notification() {
    for (int i = 0; i < 50; i++) { // The system takes a moment to post it
      for (StatusBarNotification item : context.getSystemService(NotificationManager.class).getActiveNotifications()) {
        if (item.getId() == 1 && item.getNotification().actions != null) return item.getNotification();
      }
      SystemClock.sleep(100);
    }
    throw new AssertionError("no player notification");
  }

  private void buttonsAre(String... expected) {
    List<String> found = new ArrayList<>();
    for (int i = 0; i < 20; i++) { // The system takes a moment to post a changed notification
      found.clear();
      for (Notification.Action action : notification().actions) found.add(action.title.toString());
      if (found.equals(Arrays.asList(expected))) return;
      SystemClock.sleep(100);
    }
    throw new AssertionError("buttons should be " + Arrays.asList(expected) + " but are " + found);
  }

  private int heartIcon() {
    SystemClock.sleep(500);
    return notification().actions[0].getIcon().getResId();
  }

  /** Taps the first button and returns what the app is asked for. */
  private boolean tapHeart() throws Exception {
    CountDownLatch asked = new CountDownLatch(1);
    AtomicReference<Bundle> data = new AtomicReference<>();
    BroadcastReceiver receiver = new BroadcastReceiver() {
      @Override public void onReceive(Context context, Intent intent) {
        if (!"remote-set-rating".equals(intent.getStringExtra("event"))) return;
        data.set(intent.getBundleExtra("data"));
        asked.countDown();
      }
    };
    LocalBroadcastManager.getInstance(context).registerReceiver(receiver, new IntentFilter(Utils.EVENT_INTENT));
    try {
      notification().actions[0].actionIntent.send();
      check(asked.await(5, TimeUnit.SECONDS), "the first button is not the heart");
      return data.get().getBoolean("rating");
    } finally {
      LocalBroadcastManager.getInstance(context).unregisterReceiver(receiver);
    }
  }

  private static void await(Callable<Boolean> condition, String message) throws Exception {
    long end = SystemClock.elapsedRealtime() + 8000;
    AtomicReference<Boolean> done = new AtomicReference<>(false);
    while (SystemClock.elapsedRealtime() < end) {
      main(() -> {
        try { done.set(condition.call()); } catch (Exception error) { throw new AssertionError(error); }
      });
      if (done.get()) return;
      SystemClock.sleep(50);
    }
    throw new AssertionError(message);
  }

  /** Sends the start of the song at once and any other part only after a while. */
  private static void serve(ServerSocket server, byte[] audio) {
    Thread http = new Thread(() -> {
      while (!server.isClosed()) {
        try {
          Socket client = server.accept();
          Thread answer = new Thread(() -> answer(client, audio));
          answer.setDaemon(true);
          answer.start();
        } catch (IOException ignored) { }
      }
    }, "player-session-fixture");
    http.setDaemon(true);
    http.start();
  }

  private static void answer(Socket socket, byte[] audio) {
    try (Socket client = socket) {
      BufferedReader reader = new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.US_ASCII));
      int start = 0;
      String line;
      while ((line = reader.readLine()) != null && !line.isEmpty()) {
        if (line.toLowerCase(Locale.ROOT).startsWith("range: bytes=")) start = Integer.parseInt(line.substring(13, line.indexOf('-')));
      }
      if (start > 0) SystemClock.sleep(LOADING);
      OutputStream out = client.getOutputStream();
      out.write(("HTTP/1.1 " + (start > 0 ? "206 Partial Content\r\nContent-Range: bytes " + start + "-" + (audio.length - 1) + "/" + audio.length : "200 OK") +
        "\r\nContent-Type: audio/wav\r\nContent-Length: " + (audio.length - start) + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
      out.write(audio, start, audio.length - start);
    } catch (IOException ignored) { }
  }

  private static byte[] silence() {
    int size = SONG_SECONDS * SAMPLE_RATE;
    byte[] wav = new byte[44 + size];
    Arrays.fill(wav, (byte) 0x80); // Silence in unsigned 8-bit audio
    ByteBuffer.wrap(wav).order(ByteOrder.LITTLE_ENDIAN).put("RIFF".getBytes()).putInt(36 + size).put("WAVEfmt ".getBytes()).putInt(16)
      .putShort((short) 1).putShort((short) 1).putInt(SAMPLE_RATE).putInt(SAMPLE_RATE).putShort((short) 1).putShort((short) 8)
      .put("data".getBytes()).putInt(size);
    return wav;
  }
}
