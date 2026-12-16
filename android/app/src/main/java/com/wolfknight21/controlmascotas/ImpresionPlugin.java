package com.wolfknight21.controlmascotas;

import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * El WebView de Android no soporta window.print(). Este plugin abre el diálogo
 * de impresión del sistema con la página actual (usa los estilos @media print),
 * donde se puede elegir "Guardar como PDF".
 */
@CapacitorPlugin(name = "Impresion")
public class ImpresionPlugin extends Plugin {

    @PluginMethod
    public void imprimir(PluginCall call) {
        String titulo = call.getString("titulo", "Control de mascotas");
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager printManager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(titulo);
                PrintAttributes atributos = new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .build();
                printManager.print(titulo, adapter, atributos);
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo abrir la impresión: " + e.getMessage());
            }
        });
    }

    /** Abre la pantalla de notificaciones de esta app en los ajustes de Android. */
    @PluginMethod
    public void abrirAjustesAvisos(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes: " + e.getMessage());
        }
    }
}
