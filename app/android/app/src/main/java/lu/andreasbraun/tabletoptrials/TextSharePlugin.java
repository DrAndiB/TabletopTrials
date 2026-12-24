package lu.andreasbraun.tabletoptrials;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// The game log (js/log.js) leaves the phone only through here, when the player taps Copy or Send in the options:
// onto the clipboard, or into the app they pick from Android's share sheet.
@CapacitorPlugin(name = "TextShare")
public class TextSharePlugin extends Plugin {
    private static final String LABEL = "Tabletop Trials log";

    @PluginMethod
    public void copy(PluginCall call) {
        final String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            ClipboardManager board = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (board == null) {
                call.reject("no clipboard");
                return;
            }
            board.setPrimaryClip(ClipData.newPlainText(LABEL, text));
            call.resolve();
        });
    }

    @PluginMethod
    public void share(PluginCall call) {
        final String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_SUBJECT, LABEL);
            send.putExtra(Intent.EXTRA_TEXT, text);
            getActivity().startActivity(Intent.createChooser(send, LABEL));
            call.resolve();
        });
    }
}
