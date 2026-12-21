package com.bandwagon.crawl;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/**
 * Android's web view has no share sheet (navigator.share), so the app asks
 * this for one: invite text, and the photo strip / story images.
 */
@CapacitorPlugin(name = "BandwagonShare")
public class BandwagonSharePlugin extends Plugin {

    @PluginMethod
    public void text(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        getActivity().startActivity(Intent.createChooser(send, call.getString("title", "Share")));
        call.resolve();
    }

    @PluginMethod
    public void image(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("no image to share");
            return;
        }
        try {
            File dir = new File(getContext().getCacheDir(), "share");
            dir.mkdirs();
            File file = new File(dir, call.getString("name", "bandwagon.png").replaceAll("[^A-Za-z0-9._-]", "_"));
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(data, Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(call.getString("type", "image/png"));
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri("", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, call.getString("title", "Share")));
            call.resolve();
        } catch (Exception e) {
            call.reject("couldn't share the image", e);
        }
    }
}
