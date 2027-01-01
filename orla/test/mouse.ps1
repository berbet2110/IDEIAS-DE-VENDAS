param([string]$Fazer, [int]$X = 0, [int]$Y = 0, [int]$Id = 0)
# Mouse de verdade para os testes. "travar" congela a Orla enquanto o mouse mexe, como num PC lento ao ligar.
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Threading;
public static class M {
  [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr h);
  [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct P { public int x, y; }
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
  public static string Quem(int x, int y) { P p; p.x = x; p.y = y; System.Text.StringBuilder s = new System.Text.StringBuilder(200); GetWindowText(GetAncestor(WindowFromPoint(p), 2), s, 200); return s.ToString(); }
  public static void Ir(int x, int y) { mouse_event(0x8001, (x * 65536 + 32768) / GetSystemMetrics(0), (y * 65536 + 32768) / GetSystemMetrics(1), 0, UIntPtr.Zero); }
  public static void Clicar(int x, int y) { for (int i = 12; i >= 0; i--) { Ir(x + i, y); Thread.Sleep(50); } Thread.Sleep(400); mouse_event(2, 0, 0, 0, UIntPtr.Zero); Thread.Sleep(60); mouse_event(4, 0, 0, 0, UIntPtr.Zero); }
}
'@
switch ($Fazer) {
  'quem' { [M]::Quem($X, $Y) }
  'ir' { [M]::Ir($X, $Y) }
  'clicar' { [M]::Clicar($X, $Y) }
  'pausar' { $p = Get-Process -Id $Id; [void][M]::NtSuspendProcess($p.Handle) }
  'travar' { $p = Get-Process -Id $Id; [void][M]::NtSuspendProcess($p.Handle); $f = (Get-Date).AddSeconds(18); $i = 0; while ((Get-Date) -lt $f) { $i++; [M]::Ir(200 + $i % 100, 200); Start-Sleep -Milliseconds 100 }; if ([M]::NtResumeProcess($p.Handle) -ne 0) { throw 'nao destravou' } }
}
