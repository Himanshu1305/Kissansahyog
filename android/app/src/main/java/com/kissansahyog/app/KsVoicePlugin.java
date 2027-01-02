package com.kissansahyog.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

// App 0.1.3 - voice search uses Android's own voice box (usually Google's). It records and turns speech into words
// itself and hands back text, so this app needs no microphone permission and never records sound. Recording inside
// the WebView (getUserMedia) closed the whole app on a real phone.
@CapacitorPlugin(name = "KsVoice")
public class KsVoicePlugin extends Plugin {

    private static Intent speechIntent() {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject out = new JSObject();
        out.put("available", speechIntent().resolveActivity(getContext().getPackageManager()) != null);
        call.resolve(out);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        Intent intent = speechIntent()
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("lang", "hi-IN"))
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        String prompt = call.getString("prompt");
        if (prompt != null) intent.putExtra(RecognizerIntent.EXTRA_PROMPT, prompt);
        try {
            startActivityForResult(call, intent, "onSpeech");
        } catch (ActivityNotFoundException | SecurityException e) {
            finish(call, "unavailable", "");
        }
    }

    @ActivityCallback
    private void onSpeech(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        ArrayList<String> words = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (result.getResultCode() == Activity.RESULT_OK && words != null && !words.isEmpty()) finish(call, "ok", words.get(0));
        else if (result.getResultCode() == Activity.RESULT_CANCELED) finish(call, "cancelled", "");
        else finish(call, "nomatch", "");
    }

    private static void finish(PluginCall call, String status, String text) {
        JSObject out = new JSObject();
        out.put("status", status);
        out.put("text", text);
        call.resolve(out);
    }
}
