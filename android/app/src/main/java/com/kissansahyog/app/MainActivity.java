package com.kissansahyog.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

// Batch 33 - the app asks for APPROXIMATE location only (no ACCESS_FINE_LOCATION in the manifest).
// Capacitor's own prompt always asks for coarse AND fine and, on Android 11 and older, refuses the page when fine is
// missing. This client asks for coarse alone and answers the page with that result. Everything else is Capacitor's.
public class MainActivity extends BridgeActivity {

    private GeolocationPermissions.Callback pendingCallback;
    private String pendingOrigin;

    private final ActivityResultLauncher<String> coarseLocation = registerForActivityResult(
        new ActivityResultContracts.RequestPermission(),
        (granted) -> {
            GeolocationPermissions.Callback callback = pendingCallback;
            pendingCallback = null;
            if (callback != null) callback.invoke(pendingOrigin, granted, false);
        }
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KsVoicePlugin.class); // before super: the bridge is built there
        super.onCreate(savedInstanceState);
        if (getBridge() == null) return;
        getBridge()
            .getWebView()
            .setWebChromeClient(
                new BridgeWebChromeClient(getBridge()) {
                    @Override
                    public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                        boolean has =
                            ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_COARSE_LOCATION) ==
                            PackageManager.PERMISSION_GRANTED;
                        if (has) {
                            callback.invoke(origin, true, false);
                            return;
                        }
                        if (pendingCallback != null) pendingCallback.invoke(pendingOrigin, false, false);
                        pendingOrigin = origin;
                        pendingCallback = callback;
                        coarseLocation.launch(Manifest.permission.ACCESS_COARSE_LOCATION);
                    }
                }
            );
    }
}
