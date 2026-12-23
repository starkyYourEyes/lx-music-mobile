package cn.kuwo.player;

import android.os.Bundle;

import androidx.annotation.Nullable;

import com.reactnativenavigation.NavigationActivity;

import cn.kuwo.player.ui.LaunchTheme;

public class MainActivity extends NavigationActivity {
  @Override
  protected void onCreate(@Nullable Bundle savedInstanceState) {
    LaunchTheme.apply(this);
    super.onCreate(savedInstanceState);
  }
}
