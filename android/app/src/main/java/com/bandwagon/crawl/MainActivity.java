package com.bandwagon.crawl;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BandwagonSharePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
