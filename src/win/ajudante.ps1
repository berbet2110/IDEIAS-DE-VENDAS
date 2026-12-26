# Fica aberto recebendo comandos do Palma (uma linha por comando) e avisando mudancas no Windows.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using System.IO;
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

public static class Ajudante {
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool LockWorkStation();
  static StreamWriter saida;

  static void Dizer(string s) { saida.WriteLine(s); saida.Flush(); }
  static void Teclas(params byte[] vks) {
    foreach (byte k in vks) keybd_event(k, 0, Ext(k), UIntPtr.Zero);
    Thread.Sleep(30);
    for (int i = vks.Length - 1; i >= 0; i--) keybd_event(vks[i], 0, Ext(vks[i]) | 2, UIntPtr.Zero);
  }
  static uint Ext(byte k) { return (k == 0x5B || k == 0x2C || k >= 0xAD && k <= 0xB3) ? 1u : 0u; }

  // Busca o aparelho padrao a cada uso: o usuario pode trocar de fone a qualquer momento.
  static IAudioEndpointVolume Audio(int fluxo) {
    try {
      IMMDevice d; object o;
      IMMDeviceEnumerator e = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      e.GetDefaultAudioEndpoint(fluxo, fluxo == 1 ? 2 : 0, out d);
      if (d == null) return null;
      Guid iid = typeof(IAudioEndpointVolume).GUID;
      d.Activate(ref iid, 23, IntPtr.Zero, out o);
      return (IAudioEndpointVolume)o;
    } catch (Exception) { return null; }
  }
  static void Inverter(int fluxo) {
    IAudioEndpointVolume a = Audio(fluxo); if (a == null) return;
    bool m; a.GetMute(out m); a.SetMute(!m, IntPtr.Zero);
  }
  static string Vivo() {
    float v = 0; bool m = false, mic = false;
    IAudioEndpointVolume a = Audio(0); if (a != null) { a.GetMasterVolumeLevelScalar(out v); a.GetMute(out m); }
    IAudioEndpointVolume b = Audio(1); if (b != null) b.GetMute(out mic);
    return "vivo\t" + v.ToString("0.000", CultureInfo.InvariantCulture) + "\t" + (m ? "1" : "0") + "\t" + (mic ? "1" : "0");
  }
  static string Processo() {
    try { uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); if (pid == 0) return null; using (Process p = Process.GetProcessById((int)pid)) return p.ProcessName; }
    catch (Exception) { return null; }
  }
  static string Janelas() {
    StringBuilder b = new StringBuilder("janelas");
    foreach (Process p in Process.GetProcesses()) {
      try { if (p.MainWindowHandle != IntPtr.Zero && p.MainWindowTitle.Length > 0) b.Append('\t').Append(p.ProcessName).Append('|').Append(p.MainWindowTitle.Replace('\t', ' ').Replace('\n', ' ').Replace('\r', ' ')); }
      catch (Exception) { }
      finally { p.Dispose(); }
    }
    return b.ToString();
  }
  static void Executar(string c) {
    if (c.StartsWith("volume ")) {
      float v = float.Parse(c.Substring(7), CultureInfo.InvariantCulture);
      IAudioEndpointVolume a = Audio(0); if (a != null) { a.SetMasterVolumeLevelScalar(v, IntPtr.Zero); if (v > 0) a.SetMute(false, IntPtr.Zero); }
      return;
    }
    switch (c) {
      case "mudo": Inverter(0); break;
      case "mic": Inverter(1); break;
      case "play": Teclas(0xB3); break;
      case "proxima": Teclas(0xB0); break;
      case "anterior": Teclas(0xB1); break;
      case "clipe": Teclas(0x5B, 0x12, 0x47); break;    // Win+Alt+G
      case "print": Teclas(0x5B, 0x2C); break;          // Win+PrintScreen
      case "desktop": Teclas(0x5B, 0x44); break;        // Win+D
      case "tarefas": Teclas(0x11, 0x10, 0x1B); break;  // Ctrl+Shift+Esc
      case "bloquear": LockWorkStation(); break;
      case "janelas": Dizer(Janelas()); break;
    }
  }
  public static void Rodar() {
    saida = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
    BlockingCollection<string> fila = new BlockingCollection<string>();
    StreamReader entrada = new StreamReader(Console.OpenStandardInput(), Encoding.UTF8);
    Thread leitor = new Thread(delegate() { string l; while ((l = entrada.ReadLine()) != null) fila.Add(l.Trim()); fila.CompleteAdding(); });
    leitor.IsBackground = true; leitor.Start();
    string vivoAntes = null, procAntes = null;
    Stopwatch relogio = Stopwatch.StartNew(); long proxima = 0;
    while (!fila.IsCompleted) {
      string c;
      if (fila.TryTake(out c, 150)) { try { Executar(c); } catch (Exception e) { Dizer("erro\t" + e.Message.Replace('\n', ' ').Replace('\r', ' ')); } proxima = Math.Min(proxima, relogio.ElapsedMilliseconds + 60); }
      if (relogio.ElapsedMilliseconds < proxima) continue;
      proxima = relogio.ElapsedMilliseconds + 600;
      string p = Processo(); if (p != null && p != procAntes) { procAntes = p; Dizer("processo\t" + p); }
      string v = Vivo(); if (v != vivoAntes) { vivoAntes = v; Dizer(v); }
    }
  }
}
'@
[Ajudante]::Rodar()
