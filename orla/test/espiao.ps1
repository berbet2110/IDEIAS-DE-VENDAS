param([string]$Programa = '')
# Com -Programa, maximiza a janela dele e diz o tamanho. Sem, olha de fora se a barra de tarefas esta visivel e qual e a area util. Usado so nos testes.
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class E {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, uint p, ref R r, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  public static string Janela(IntPtr h) { R r; GetWindowRect(h, out r); return "{\"maximizada\":" + (IsZoomed(h) ? "true" : "false") + ",\"l\":" + r.l + ",\"t\":" + r.t + ",\"r\":" + r.r + ",\"b\":" + r.b + "}"; }
  public static string Ver() { IntPtr h = FindWindow("Shell_TrayWnd", null); R r = new R(); SystemParametersInfo(0x30, 0, ref r, 0); return "{\"existe\":" + (h != IntPtr.Zero ? "true" : "false") + ",\"visivel\":" + (IsWindowVisible(h) ? "true" : "false") + ",\"area\":\"" + r.l + "," + r.t + "," + r.r + "," + r.b + "\"}"; }
}
'@
if ($Programa) { $h = (Get-Process $Programa | Where-Object MainWindowHandle | Select-Object -First 1).MainWindowHandle; [void][E]::ShowWindow($h, 3); Start-Sleep 1; [E]::Janela($h) } else { [E]::Ver() }
