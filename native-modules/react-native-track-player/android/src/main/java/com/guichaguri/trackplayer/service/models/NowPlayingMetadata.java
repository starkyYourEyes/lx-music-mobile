package com.guichaguri.trackplayer.service.models;

import static android.support.v4.media.MediaMetadataCompat.METADATA_KEY_MEDIA_ID;

import android.content.Context;
import android.os.Bundle;
import android.support.v4.media.MediaMetadataCompat;

import androidx.media3.common.util.UnstableApi;

@UnstableApi
public class NowPlayingMetadata extends TrackMetadata {

    public String id;

    public double elapsedTime;

    public NowPlayingMetadata(Context context, Bundle bundle, int ratingType) {
        setMetadata(context, bundle, ratingType);
    }

    @Override
    public void setMetadata(Context context, Bundle bundle, int ratingType) {
        super.setMetadata(context, bundle, ratingType);

        id = bundle.getString("id");
        elapsedTime = bundle.getDouble("elapsedTime", 0);
    }

    @Override
    public MediaMetadataCompat.Builder toMediaMetadata() {
        return super.toMediaMetadata().putString(METADATA_KEY_MEDIA_ID, id);
    }
    
}
