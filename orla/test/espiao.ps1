# Olha de fora se a barra de tarefas esta visivel e qual e a area util. Usado so nos testes.
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class E {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, uint p, ref R r, uint f);
  public static string Ver() { IntPtr h = FindWindow("Shell_TrayWnd", null); R r = new R(); SystemParametersInfo(0x30, 0, ref r, 0); return "{\"existe\":" + (h != IntPtr.Zero ? "true" : "false") + ",\"visivel\":" + (IsWindowVisible(h) ? "true" : "false") + ",\"area\":\"" + r.l + "," + r.t + "," + r.r + "," + r.b + "\"}"; }
}
'@
[E]::Ver()
