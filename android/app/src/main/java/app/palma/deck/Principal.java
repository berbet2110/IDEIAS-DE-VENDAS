package app.palma.deck;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;
import com.google.zxing.integration.android.IntentIntegrator;
import com.google.zxing.integration.android.IntentResult;
import java.util.regex.Pattern;

/** Mostra o deck do PC em tela cheia, com a tela sempre acesa. */
public class Principal extends Activity {
  // Só aceita o endereço que o Palma do PC gera: um IP e a chave secreta.
  private static final Pattern ENDERECO = Pattern.compile("http://\\d{1,3}(\\.\\d{1,3}){3}:\\d{2,5}/\\?k=[0-9a-f]{24}");
  private View raiz, inicio;
  private WebView deck;
  private boolean falhou;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    setContentView(R.layout.principal);
    raiz = findViewById(R.id.raiz);
    inicio = findViewById(R.id.inicio);
    deck = findViewById(R.id.deck);
    findViewById(R.id.ler).setOnClickListener(v -> lerQr());
    findViewById(R.id.tentar).setOnClickListener(v -> abrir());
    if (Build.VERSION.SDK_INT >= 28) raiz.setOnApplyWindowInsetsListener((v, i) -> { // não deixa a câmera cobrir botões
      if (Build.VERSION.SDK_INT >= 30) { Insets c = i.getInsets(WindowInsets.Type.displayCutout()); v.setPadding(c.left, c.top, c.right, c.bottom); }
      else { DisplayCutout c = i.getDisplayCutout(); if (c != null) v.setPadding(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom()); }
      return i;
    });
    deck.setBackgroundColor(Color.TRANSPARENT);
    deck.setOverScrollMode(View.OVER_SCROLL_NEVER);
    deck.getSettings().setJavaScriptEnabled(true);
    deck.getSettings().setTextZoom(100);
    deck.addJavascriptInterface(new Ponte(), "PalmaApp");
    deck.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return !r.getUrl().toString().equals(salvo()); }
      @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) { falhou = true; mostrarInicio(true); } }
      @Override public void onPageFinished(WebView w, String url) { if (!falhou) { inicio.setVisibility(View.GONE); deck.setVisibility(View.VISIBLE); } }
    });
    abrir();
  }

  private String salvo() { return getSharedPreferences("palma", MODE_PRIVATE).getString("endereco", ""); }

  private void abrir() {
    String url = salvo();
    if (!ENDERECO.matcher(url).matches()) { mostrarInicio(false); return; }
    falhou = false;
    ((TextView) findViewById(R.id.titulo)).setText("Conectando ao PC");
    ((TextView) findViewById(R.id.texto)).setText("");
    findViewById(R.id.tentar).setVisibility(View.GONE);
    deck.loadUrl(url);
  }

  private void mostrarInicio(boolean semPc) {
    deck.setVisibility(View.GONE);
    inicio.setVisibility(View.VISIBLE);
    ((TextView) findViewById(R.id.titulo)).setText(semPc ? "Não achei o PC" : "Conecte ao seu PC");
    ((TextView) findViewById(R.id.texto)).setText(semPc
        ? "Confira se o Palma está aberto no computador e se os dois estão no mesmo Wi-Fi."
        : "Abra o Palma no computador, clique em Conectar celular e aponte a câmera.");
    findViewById(R.id.tentar).setVisibility(semPc ? View.VISIBLE : View.GONE);
  }

  private void lerQr() {
    new IntentIntegrator(this).setDesiredBarcodeFormats(IntentIntegrator.QR_CODE).setBeepEnabled(false).setOrientationLocked(false)
        .setPrompt("Aponte para o QR code na tela do PC").initiateScan();
  }

  @Override protected void onActivityResult(int pedido, int resposta, Intent dados) {
    super.onActivityResult(pedido, resposta, dados);
    IntentResult r = IntentIntegrator.parseActivityResult(pedido, resposta, dados);
    if (r == null) return;
    if (r.getContents() == null) {
      if (dados != null && dados.getBooleanExtra("MISSING_CAMERA_PERMISSION", false))
        Toast.makeText(this, "Para ler o QR code, permita a câmera para o Palma nas configurações do celular.", Toast.LENGTH_LONG).show();
      return;
    }
    if (!ENDERECO.matcher(r.getContents()).matches()) { Toast.makeText(this, "Esse QR code não é do Palma.", Toast.LENGTH_LONG).show(); return; }
    getSharedPreferences("palma", MODE_PRIVATE).edit().putString("endereco", r.getContents()).apply();
    abrir();
  }

  @Override public void onWindowFocusChanged(boolean foco) {
    super.onWindowFocusChanged(foco);
    if (!foco) return;
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
    } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override protected void onDestroy() { deck.destroy(); super.onDestroy(); }

  /** O que a página do deck pode pedir ao app. */
  private class Ponte {
    @JavascriptInterface public void lerQr() { runOnUiThread(Principal.this::lerQr); }
    @JavascriptInterface public void cor(int r, int g, int b) { runOnUiThread(() -> raiz.setBackgroundColor(Color.rgb(r, g, b))); }
  }
}
