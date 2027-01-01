param([int]$Dono = 0)
# Recebe comandos da Orla (uma linha por comando) e avisa mudancas. Ao terminar, por qualquer motivo, devolve a barra do Windows.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr p); int UnregisterControlChangeNotify(IntPtr p);
  int GetChannelCount(out int n);
  int SetMasterVolumeLevel(float db, IntPtr ctx); int SetMasterVolumeLevelScalar(float v, IntPtr ctx);
  int GetMasterVolumeLevel(out float db); int GetMasterVolumeLevelScalar(out float v);
  int SetChannelVolumeLevel(uint c, float db, IntPtr ctx); int SetChannelVolumeLevelScalar(uint c, float v, IntPtr ctx);
  int GetChannelVolumeLevel(uint c, out float db); int GetChannelVolumeLevelScalar(uint c, out float v);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, IntPtr ctx); int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate([In] ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int EnumAudioEndpoints(int f, int m, out IntPtr p); int GetDefaultAudioEndpoint(int fluxo, int papel, out IMMDevice d); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }

[StructLayout(LayoutKind.Sequential, Pack = 4)] public struct Chave { public Guid fmt; public uint pid; }
[StructLayout(LayoutKind.Explicit, Size = 24)] public struct Valor { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr p; }
[ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore {
  [PreserveSig] int GetCount(out uint n); [PreserveSig] int GetAt(uint i, out Chave k);
  [PreserveSig] int GetValue([In] ref Chave k, out Valor v); [PreserveSig] int SetValue([In] ref Chave k, [In] ref Valor v); [PreserveSig] int Commit();
}

public static class Ajudante {
  delegate bool Enumerar(IntPtr h, IntPtr p);
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Enumerar f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr pai, IntPtr depois, string classe, string t);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll", SetLastError = true)] static extern bool SystemParametersInfo(uint a, uint p, ref RECT r, uint f);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint a, bool h, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint f, StringBuilder s, ref int n);
  [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, [In] ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore s);
  [DllImport("ole32.dll")] static extern int PropVariantClear(ref Valor v);

  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr depois, int x, int y, int w, int a, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "SystemParametersInfoW")] static extern bool SpiTexto(uint a, uint p, StringBuilder s, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "SystemParametersInfoW")] static extern bool SpiGravar(uint a, uint p, string s, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, string l, uint f, uint t, out IntPtr r);

  static StreamWriter saida;
  static uint dono;
  static bool escondida; static int reserva, reservaTopo; static RECT areaOriginal;
  static Dictionary<uint, string> caminhos = new Dictionary<uint, string>();

  static readonly object trava = new object();
  static void Dizer(string s) { lock (trava) { saida.WriteLine(s); saida.Flush(); } }
  static string B64(string s) { return Convert.ToBase64String(Encoding.UTF8.GetBytes(s ?? "")); }
  static string Classe(IntPtr h) { StringBuilder s = new StringBuilder(128); GetClassName(h, s, 128); return s.ToString(); }

  // ---- Barra de tarefas: so e escondida e a area util so muda nesta sessao; nada e gravado no Windows. ----
  static List<IntPtr> Barras() {
    List<IntPtr> l = new List<IntPtr>(); IntPtr h = IntPtr.Zero;
    foreach (string c in new string[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" }) { h = IntPtr.Zero; while ((h = FindWindowEx(IntPtr.Zero, h, c, null)) != IntPtr.Zero) l.Add(h); }
    return l;
  }
  static bool Igual(RECT a, RECT b) { return a.l == b.l && a.t == b.t && a.r == b.r && a.b == b.b; }
  // Sem avisar os programas: com o aviso, o Explorer recalcula a area e desfaz a mudanca.
  static void MudarArea(RECT quer) {
    RECT tem = new RECT(); SystemParametersInfo(0x30, 0, ref tem, 0);
    if (Igual(quer, tem)) return;
    SystemParametersInfo(0x2F, 0, ref quer, 0);
    // Janelas ja maximizadas acompanham a nova altura.
    int dif = quer.b - tem.b, difT = quer.t - tem.t, larg = GetSystemMetrics(0);
    if (dif != 0 || difT != 0) EnumWindows(delegate(IntPtr h, IntPtr p) {
      uint pid; RECT r;
      if (IsZoomed(h) && EhDeApp(h, out pid) && GetWindowRect(h, out r) && r.l < larg && r.r > 0 && Math.Abs(r.b - tem.b) < 24 && Math.Abs(r.t - tem.t) < 24) SetWindowPos(h, IntPtr.Zero, r.l, r.t + difT, r.r - r.l, r.b - r.t + dif - difT, 0x4014);
      return true;
    }, IntPtr.Zero);
  }
  // pedida: ao ligar o PC, a Orla pode abrir antes de a barra existir. Sem insistir, a barra
  // nasce por cima da dock e fica com todos os cliques.
  static bool pedida;
  static void ManterBarra() {
    if (pedida && !escondida && Barras().Count > 0) { Barra(false); return; }
    if (!escondida) return;
    foreach (IntPtr h in Barras()) if (IsWindowVisible(h)) ShowWindowAsync(h, 0); // Async: nao espera um Explorer travado
    RECT quer = new RECT(); quer.t = reservaTopo; quer.r = GetSystemMetrics(0); quer.b = GetSystemMetrics(1) - reserva;
    MudarArea(quer);
  }
  static void Devolver() {
    if (!escondida) return;
    escondida = false; foreach (IntPtr h in Barras()) ShowWindowAsync(h, 5);
    MudarArea(areaOriginal);
  }
  // Se um ajudante anterior morreu sem devolver a barra, calcula a area original pela altura dela.
  static RECT LerOriginal(IntPtr barra, bool sumida) {
    RECT a = new RECT(), r; SystemParametersInfo(0x30, 0, ref a, 0);
    if (sumida && GetWindowRect(barra, out r)) { int alt = GetSystemMetrics(1); a.l = 0; a.t = 0; a.r = GetSystemMetrics(0); a.b = r.t > alt / 2 && r.b >= alt ? r.t : alt; }
    return a;
  }
  static void Barra(bool visivel) {
    List<IntPtr> bs = Barras(); bool sumida = bs.Count > 0 && !IsWindowVisible(bs[0]);
    if (!escondida && bs.Count > 0 && (!visivel || sumida)) { areaOriginal = LerOriginal(bs[0], sumida); escondida = true; }
    if (visivel) Devolver(); else ManterBarra();
    List<IntPtr> b = Barras(); Dizer("barra\t" + (b.Count > 0 && IsWindowVisible(b[0]) ? "1" : "0"));
  }

  // ---- Area de trabalho ----
  static bool mesaLimpa;
  static IntPtr IconesDaMesa() {
    IntPtr v = FindWindowEx(FindWindowEx(IntPtr.Zero, IntPtr.Zero, "Progman", null), IntPtr.Zero, "SHELLDLL_DefView", null), w = IntPtr.Zero;
    while (v == IntPtr.Zero && (w = FindWindowEx(IntPtr.Zero, w, "WorkerW", null)) != IntPtr.Zero) v = FindWindowEx(w, IntPtr.Zero, "SHELLDLL_DefView", null);
    return v == IntPtr.Zero ? v : FindWindowEx(v, IntPtr.Zero, "SysListView32", null);
  }
  static void Mesa(bool limpa) { if (limpa == mesaLimpa) return; mesaLimpa = limpa; IntPtr h = IconesDaMesa(); if (h != IntPtr.Zero) ShowWindowAsync(h, limpa ? 0 : 5); }
  static void Papel(string arquivo) {
    using (Microsoft.Win32.RegistryKey k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey("Control Panel\\Desktop", true)) { k.SetValue("WallpaperStyle", "10"); k.SetValue("TileWallpaper", "0"); }
    SpiGravar(0x14, 0, arquivo, 3); DizerPapel();
  }
  static void DizerPapel() { StringBuilder s = new StringBuilder(1024); SpiTexto(0x73, 1024, s, 0); Dizer("papel\t" + B64(s.ToString())); }
  static void TemaWindows(int claro) {
    using (Microsoft.Win32.RegistryKey k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize")) { k.SetValue("AppsUseLightTheme", claro, Microsoft.Win32.RegistryValueKind.DWord); k.SetValue("SystemUsesLightTheme", claro, Microsoft.Win32.RegistryValueKind.DWord); }
    IntPtr r; SendMessageTimeout(new IntPtr(0xffff), 0x1A, IntPtr.Zero, "ImmersiveColorSet", 2, 500, out r);
  }

  // ---- Janelas ----
  static string Caminho(uint pid) {
    string c; if (caminhos.TryGetValue(pid, out c)) return c;
    IntPtr p = OpenProcess(0x1000, false, pid); c = "";
    if (p != IntPtr.Zero) { StringBuilder s = new StringBuilder(1024); int n = 1024; if (QueryFullProcessImageName(p, 0, s, ref n)) c = s.ToString(); CloseHandle(p); }
    if (caminhos.Count > 500) caminhos.Clear();
    caminhos[pid] = c; return c;
  }
  static string Aumid(IntPtr h) {
    IPropertyStore s = null;
    try {
      Guid iid = typeof(IPropertyStore).GUID;
      if (SHGetPropertyStoreForWindow(h, ref iid, out s) != 0 || s == null) return "";
      Chave k = new Chave(); k.fmt = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"); k.pid = 5;
      Valor v; if (s.GetValue(ref k, out v) != 0) return "";
      string t = v.vt == 31 ? Marshal.PtrToStringUni(v.p) : ""; PropVariantClear(ref v); return t;
    } catch (Exception) { return ""; }
    finally { if (s != null) Marshal.ReleaseComObject(s); }
  }
  static bool EhDeApp(IntPtr h, out uint pid) {
    pid = 0;
    if (!IsWindowVisible(h)) return false;
    int ex = GetWindowLong(h, -20); bool app = (ex & 0x40000) != 0;
    if (!app && ((ex & 0x80) != 0 || (ex & 0x08000000) != 0 || GetWindow(h, 4) != IntPtr.Zero)) return false;
    int oculta; if (DwmGetWindowAttribute(h, 14, out oculta, 4) == 0 && oculta != 0) return false;
    GetWindowThreadProcessId(h, out pid);
    if (pid == dono) return false;
    string c = Classe(h); return c != "Progman" && c != "WorkerW" && c != "Shell_TrayWnd";
  }
  static string Janelas() {
    StringBuilder b = new StringBuilder("janelas");
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      uint pid; if (!EhDeApp(h, out pid)) return true;
      StringBuilder t = new StringBuilder(256); if (GetWindowText(h, t, 256) == 0) return true;
      b.Append('\t').Append(h.ToInt64()).Append('|').Append(B64(Caminho(pid))).Append('|').Append(B64(Aumid(h))).Append('|').Append(B64(t.ToString()));
      return true;
    }, IntPtr.Zero);
    return b.ToString();
  }
  // Alguma janela maximizada a vista no monitor principal?
  static bool TemMaximizada() {
    bool achou = false; int larg = GetSystemMetrics(0), alt = GetSystemMetrics(1);
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      uint pid; RECT r;
      if (!IsZoomed(h) || IsIconic(h) || !EhDeApp(h, out pid) || !GetWindowRect(h, out r)) return true;
      int x = (r.l + r.r) / 2, y = (r.t + r.b) / 2; achou = x >= 0 && x < larg && y >= 0 && y < alt;
      return !achou;
    }, IntPtr.Zero);
    return achou;
  }
  // ---- Tela cheia: lembra do jogo para a dock nao aparecer por cima dele quando o foco vai para outro monitor. ----
  static IntPtr cheia = IntPtr.Zero;
  static bool CobreTela(IntPtr h) {
    RECT r; if (!IsWindowVisible(h) || IsIconic(h) || !GetWindowRect(h, out r)) return false;
    if (r.l > 0 || r.t > 0 || r.r < GetSystemMetrics(0) || r.b < GetSystemMetrics(1)) return false;
    return !IsZoomed(h) || (GetWindowLong(h, -16) & 0x00C40000) == 0; // maximizada comum tem titulo ou borda
  }
  static IntPtr PrimeiraNaTela() {
    IntPtr achou = IntPtr.Zero; int larg = GetSystemMetrics(0), alt = GetSystemMetrics(1);
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      uint pid; RECT r; if (IsIconic(h) || !EhDeApp(h, out pid) || !GetWindowRect(h, out r)) return true;
      int x = (r.l + r.r) / 2, y = (r.t + r.b) / 2; if (x < 0 || x >= larg || y < 0 || y >= alt) return true;
      achou = h; return false;
    }, IntPtr.Zero);
    return achou;
  }
  static string Foco() {
    IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return null;
    uint pid; GetWindowThreadProcessId(h, out pid); if (pid == dono) return null;
    RECT r; GetWindowRect(h, out r); string c = Classe(h);
    bool mesa = c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Windows.UI.Core.CoreWindow" || c == "XamlExplorerHostIslandWindow";
    if (!mesa && CobreTela(h)) cheia = h;
    else if (cheia != IntPtr.Zero && (!CobreTela(cheia) || PrimeiraNaTela() != cheia)) cheia = IntPtr.Zero;
    return "foco\t" + h.ToInt64() + "\t" + r.l + "\t" + r.t + "\t" + r.r + "\t" + r.b + "\t" + (IsZoomed(h) ? 1 : 0) + "\t" + (mesa ? 1 : 0) + "\t" + (TemMaximizada() ? 1 : 0) + "\t" + (cheia != IntPtr.Zero ? 1 : 0);
  }
  static void Focar(IntPtr h) {
    if (IsIconic(h)) ShowWindowAsync(h, 9);
    keybd_event(0, 0, 0, UIntPtr.Zero); // o Windows so deixa trocar o foco quem recebeu a ultima entrada
    SetForegroundWindow(h);
  }
  static void Tecla(byte k, uint f) { keybd_event(k, 0, f, UIntPtr.Zero); }
  static void Atalho(IntPtr h, byte k) { Focar(h); Thread.Sleep(120); Tecla(0x11, 0); Tecla(k, 0); Thread.Sleep(20); Tecla(k, 2); Tecla(0x11, 2); }
  static void WinMais(byte k) { keybd_event(0x5B, 0, 1, UIntPtr.Zero); keybd_event(k, 0, 0, UIntPtr.Zero); Thread.Sleep(30); keybd_event(k, 0, 2, UIntPtr.Zero); keybd_event(0x5B, 0, 3, UIntPtr.Zero); }

  // ---- Volume ----
  static IAudioEndpointVolume Audio() {
    try {
      IMMDevice d; object o; IMMDeviceEnumerator e = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      e.GetDefaultAudioEndpoint(0, 0, out d); Marshal.ReleaseComObject(e); if (d == null) return null;
      Guid iid = typeof(IAudioEndpointVolume).GUID; d.Activate(ref iid, 23, IntPtr.Zero, out o); Marshal.ReleaseComObject(d); return (IAudioEndpointVolume)o;
    } catch (Exception) { return null; }
  }
  static string Volume() {
    IAudioEndpointVolume a = Audio(); if (a == null) return null;
    float v; bool m; a.GetMasterVolumeLevelScalar(out v); a.GetMute(out m); Marshal.ReleaseComObject(a);
    return "volume\t" + v.ToString("0.000", CultureInfo.InvariantCulture) + "\t" + (m ? "1" : "0");
  }

  // O som tem uma fila propria: ao voltar da suspensao ele pode demorar, e nao pode segurar o resto.
  static BlockingCollection<string> filaSom = new BlockingCollection<string>();
  static void CuidarDoSom() {
    string antes = null;
    while (true) try {
      string c;
      if (filaSom.TryTake(out c, 350)) {
        IAudioEndpointVolume a = Audio(); bool m;
        if (a != null) {
          if (c == "mudo") { a.GetMute(out m); a.SetMute(!m, IntPtr.Zero); }
          else { a.SetMasterVolumeLevelScalar(float.Parse(c, CultureInfo.InvariantCulture), IntPtr.Zero); a.SetMute(false, IntPtr.Zero); }
          Marshal.ReleaseComObject(a);
        }
        if (filaSom.Count > 0) continue;
      }
      string s = Volume(); if (s != null && s != antes) { antes = s; Dizer(s); }
    } catch (IOException) { return; } catch (Exception) { Thread.Sleep(1000); }
  }

  // ---- Bateria e rede, para a barra de cima ----
  [StructLayout(LayoutKind.Sequential)] struct Energia { public byte tomada, estado, pct, economia; public int resta, total; }
  [DllImport("kernel32.dll")] static extern bool GetSystemPowerStatus(out Energia e);
  static string Rede() {
    string r = "nada";
    foreach (NetworkInterface n in NetworkInterface.GetAllNetworkInterfaces()) {
      if (n.OperationalStatus != OperationalStatus.Up || n.NetworkInterfaceType == NetworkInterfaceType.Loopback || n.NetworkInterfaceType == NetworkInterfaceType.Tunnel) continue;
      if (n.GetIPProperties().GatewayAddresses.Count == 0) continue;
      if (n.NetworkInterfaceType == NetworkInterfaceType.Wireless80211) return "wifi";
      r = "cabo";
    }
    return r;
  }
  static void CuidarDoEstado() {
    string antes = null;
    while (true) {
      try {
        Energia e; bool tem = GetSystemPowerStatus(out e) && (e.estado & 128) == 0 && e.pct <= 100;
        string s = "aparelho\t" + (tem ? e.pct.ToString() : "") + "\t" + (tem && e.tomada == 1 ? 1 : 0) + "\t" + Rede();
        if (s != antes) { antes = s; Dizer(s); }
      } catch (IOException) { return; } catch (Exception) { }
      Thread.Sleep(5000);
    }
  }
  static void EmParalelo(ThreadStart f) { Thread t = new Thread(f); t.IsBackground = true; t.Start(); }

  static void Executar(string linha) {
    string[] p = linha.Split(' ');
    IntPtr h = IntPtr.Zero; long n; if (p.Length > 1 && long.TryParse(p[1], out n)) h = new IntPtr(n);
    switch (p[0]) {
      case "barra": if (p[1] == "esconder") { reserva = int.Parse(p[2]); reservaTopo = p.Length > 3 ? int.Parse(p[3]) : 0; pedida = true; Barra(false); } else { pedida = false; Barra(true); } break;
      case "focar": Focar(h); break;
      case "minimizar": ShowWindowAsync(h, 6); break;
      case "maximizar": ShowWindowAsync(h, IsZoomed(h) ? 9 : 3); break;
      case "atalho": Atalho(h, (byte)p[2][0]); break;
      case "lado": Focar(h); Thread.Sleep(120); Tecla(0x5B, 1); Tecla(p[2] == "esquerda" ? (byte)0x25 : (byte)0x27, 1); Thread.Sleep(30); Tecla(p[2] == "esquerda" ? (byte)0x25 : (byte)0x27, 3); Tecla(0x5B, 3); break;
      case "vermesa": WinMais(0x44); break;
      case "oi": Dizer("vivo"); break;
      case "fechar": PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); break;
      case "mudo": filaSom.Add("mudo"); break;
      case "volume": filaSom.Add(p[1]); break;
      case "mesa": Mesa(p[1] == "limpa"); break;
      case "papel": Papel(Encoding.UTF8.GetString(Convert.FromBase64String(p[1]))); break;
      case "qualpapel": DizerPapel(); break;
      case "tema": TemaWindows(p[1] == "claro" ? 1 : 0); break;
      case "fundo": SetWindowPos(h, new IntPtr(1), 0, 0, 0, 0, 0x13); break; // manda o widget para tras das janelas
      case "rapidos": WinMais(0x41); break;
      case "avisos": WinMais(0x4E); break;
    }
  }
  public static void Rodar(int pidDono) {
    dono = (uint)pidDono;
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (Exception) { }
    saida = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
    Dizer("pid\t" + Process.GetCurrentProcess().Id);
    BlockingCollection<string> fila = new BlockingCollection<string>();
    StreamReader entrada = new StreamReader(Console.OpenStandardInput(), Encoding.UTF8);
    Thread leitor = new Thread(delegate() { try { string l; while ((l = entrada.ReadLine()) != null) fila.Add(l.Trim()); } catch (Exception) { } fila.CompleteAdding(); });
    leitor.IsBackground = true; leitor.Start();
    string jAntes = null, fAntes = null; Stopwatch r = Stopwatch.StartNew(); long prox = 0, vivo = 0;
    EmParalelo(CuidarDoSom); EmParalelo(CuidarDoEstado);
    try {
      while (!fila.IsCompleted) {
        string c;
        if (fila.TryTake(out c, 100)) { try { Executar(c); } catch (IOException) { throw; } catch (Exception e) { Dizer("erro\t" + e.Message.Replace('\n', ' ').Replace('\r', ' ')); } prox = Math.Min(prox, r.ElapsedMilliseconds + 60); }
        if (r.ElapsedMilliseconds < prox) continue;
        prox = r.ElapsedMilliseconds + 350;
        ManterBarra();
        string s = Foco(); if (s != null && s != fAntes) { fAntes = s; Dizer(s); }
        s = Janelas(); if (s != jAntes) { jAntes = s; Dizer(s); }
        if (r.ElapsedMilliseconds > vivo) { vivo = r.ElapsedMilliseconds + 3000; Dizer("vivo"); } // a Orla reinicia este ajudante se o sinal parar
      }
    } catch (IOException) { }
    finally { Mesa(false); Devolver(); }
  }
}
'@
[Ajudante]::Rodar($Dono)
