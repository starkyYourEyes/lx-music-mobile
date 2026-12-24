package com.guichaguri.trackplayer.service.metadata;

import android.graphics.Bitmap;
import android.media.browse.MediaBrowser;
import android.media.session.MediaSession;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.service.media.MediaBrowserService;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;

import androidx.media3.common.util.UnstableApi;

import java.util.Collections;
import java.util.List;

/**
 * Makes the heart work on the music card of vivo phones, which is what their island and lock screen show.
 *
 * The card only offers the playback buttons, unless the app has a media browser service for the action of the card
 * (see the manifest). The card connects to that service to get the media session, and reads from the metadata of the
 * session what it may offer. The heart is the rating of the song, and tapping it rates the song.
 */
@UnstableApi
public class MusicCardService extends MediaBrowserService {

    private static final String CARD_PACKAGE = "com.vivo.musicwidgetmix";

    private static final String KEY_SUPPORT_EVENT = "vivomusicmix.media.metadata.support_event";
    private static final long PLAY_CONTROL = 1, SONG_INFO = 2, COVER = 4, SEEK = 16, HEART = 64;

    /** The card starts to listen for the metadata a moment after it has connected. */
    private static final long LISTENING_DELAY = 1500;

    private static boolean connected = false;

    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        setSessionToken((MediaSession.Token) MetadataManager.getSharedSession(this).getSessionToken().getToken());
    }

    @Override
    public BrowserRoot onGetRoot(String clientPackageName, int clientUid, Bundle rootHints) {
        // There is nothing to browse for anyone else
        if(!CARD_PACKAGE.equals(clientPackageName)) return null;

        connected = true;
        publishAgain();
        handler.postDelayed(this::publishAgain, LISTENING_DELAY);

        return new BrowserRoot("music_card", null);
    }

    @Override
    public void onLoadChildren(String parentId, Result<List<MediaBrowser.MediaItem>> result) {
        result.sendResult(Collections.emptyList());
    }

    @Override
    public void onDestroy() {
        connected = false;
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private void publishAgain() {
        MediaSessionCompat session = MetadataManager.getSharedSession(this);
        MediaMetadataCompat metadata = session.getController().getMetadata();
        if(metadata != null) session.setMetadata(forCard(metadata));
    }

    /** Adds what the card needs to the metadata of a song. */
    static MediaMetadataCompat forCard(MediaMetadataCompat metadata) {
        MediaMetadataCompat.Builder builder = new MediaMetadataCompat.Builder(metadata);
        builder.putLong(KEY_SUPPORT_EVENT, PLAY_CONTROL | SONG_INFO | COVER | SEEK | HEART);

        Bitmap cover = connected ? metadata.getBitmap(MediaMetadataCompat.METADATA_KEY_ART) : null;
        if(cover != null) {
            // The card prefers the address of the cover, but can only open it if it is a file
            builder.putString(MediaMetadataCompat.METADATA_KEY_ART_URI, null);
            builder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, cover);
            builder.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, cover);
        }

        return builder.build();
    }

}
