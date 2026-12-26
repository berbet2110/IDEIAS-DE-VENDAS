package app.palma.deck;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.webkit.WebView;
import com.google.zxing.integration.android.IntentIntegrator;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowToast;

/** O que acontece depois que a câmera lê (ou não lê) o QR code. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class PrincipalTest {
  private static final String BOM = "http://192.168.0.10:4750/?k=0123456789abcdef01234567";
  private final Principal app = Robolectric.buildActivity(Principal.class).setup().get();

  private String abriu() { return shadowOf((WebView) app.findViewById(R.id.deck)).getLastLoadedUrl(); }
  private void leu(String texto) {
    Intent i = new Intent().putExtra("SCAN_RESULT", texto).putExtra("SCAN_RESULT_FORMAT", "QR_CODE");
    app.onActivityResult(IntentIntegrator.REQUEST_CODE, Activity.RESULT_OK, i);
  }

  @Test public void qrDoPalmaAbreODeck() { leu(BOM); assertEquals(BOM, abriu()); }
  @Test public void outroQrEhRecusado() { leu("https://exemplo.com"); assertNull(abriu()); assertEquals("Esse QR code não é do Palma.", ShadowToast.getTextOfLatestToast()); }
  @Test public void voltarSemLerNaoQuebra() { app.onActivityResult(IntentIntegrator.REQUEST_CODE, Activity.RESULT_CANCELED, null); assertNull(abriu()); }
  @Test public void semPermissaoExplicaOQueFazer() {
    app.onActivityResult(IntentIntegrator.REQUEST_CODE, Activity.RESULT_CANCELED, new Intent().putExtra("MISSING_CAMERA_PERMISSION", true));
    assertEquals("Para ler o QR code, permita a câmera para o Palma nas configurações do celular.", ShadowToast.getTextOfLatestToast());
  }
}
