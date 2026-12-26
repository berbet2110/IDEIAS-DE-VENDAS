param([string]$Saida, [string]$Icones)
# Lista os apps do Menu Iniciar e salva o icone de cada um em PNG.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class Icone {
  [StructLayout(LayoutKind.Sequential)] public struct SIZE { public int cx, cy; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItemImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out IntPtr hbm); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  static extern void SHCreateItemFromParsingName(string nome, IntPtr ctx, [In] ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory item);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  public static void Salvar(string appId, string arquivo) {
    Guid iid = typeof(IShellItemImageFactory).GUID;
    IShellItemImageFactory f;
    SHCreateItemFromParsingName("shell:AppsFolder\\" + appId, IntPtr.Zero, ref iid, out f);
    IntPtr h; SIZE s; s.cx = 128; s.cy = 128;
    int hr = f.GetImage(s, 0x4, out h); // SIIGBF_ICONONLY
    if (hr != 0) Marshal.ThrowExceptionForHR(hr);
    try {
      using (Bitmap cru = Image.FromHbitmap(h)) {
        if (Image.GetPixelFormatSize(cru.PixelFormat) < 32) { cru.Save(arquivo, ImageFormat.Png); return; }
        // FromHbitmap ignora a transparencia; reaproveita os mesmos pixels com o canal alfa.
        BitmapData d = cru.LockBits(new Rectangle(0, 0, cru.Width, cru.Height), ImageLockMode.ReadOnly, cru.PixelFormat);
        try { using (Bitmap b = new Bitmap(d.Width, d.Height, d.Stride, PixelFormat.Format32bppPArgb, d.Scan0)) b.Save(arquivo, ImageFormat.Png); }
        finally { cru.UnlockBits(d); }
      }
    } finally { DeleteObject(h); }
  }
}
'@
# Caminho do programa de cada atalho, para saber quais janelas pertencem a ele.
$destinos = @{}
try { foreach ($i in (New-Object -ComObject Shell.Application).NameSpace('shell:AppsFolder').Items()) { $destinos[$i.Path] = [string]$i.ExtendedProperty('System.Link.TargetParsingPath') } } catch { }
$sha = [Security.Cryptography.SHA1]::Create()
$lista = @(foreach ($a in Get-StartApps) {
  $hash = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($a.AppID)) | ForEach-Object { $_.ToString('x2') })
  $png = Join-Path $Icones "$hash.png"
  if (-not (Test-Path -LiteralPath $png)) { try { [Icone]::Salvar($a.AppID, $png) } catch { } }
  [pscustomobject]@{ nome = $a.Name; id = $a.AppID; exe = [string]$destinos[$a.AppID] }
})
[IO.File]::WriteAllText($Saida, (ConvertTo-Json -InputObject $lista -Compress), (New-Object Text.UTF8Encoding $false))
