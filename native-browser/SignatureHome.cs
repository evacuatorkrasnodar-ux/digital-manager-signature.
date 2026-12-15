using System.Drawing.Drawing2D;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Seyveo.Browser;

// Original mobile Browser+ stylesheet rendered directly on the selected Home.
// A simple native fallback remains available if the local renderer cannot start.
internal sealed class SignatureHome : Control
{
    internal static readonly Color Ink = Color.FromArgb(33, 69, 66);
    internal static readonly Color Accent = Color.FromArgb(33, 109, 104);
    internal static readonly Color Chrome = Color.FromArgb(244, 248, 247);
    internal static readonly Color Velvet = Color.FromArgb(8, 43, 39);
    internal static readonly Color Pearl = Color.FromArgb(231, 244, 239);
    private static Bitmap? original;
    private static string OriginalPath => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SEYVEO", "NativeBrowserV178", "signature-silver-mint-original.png");

    // The true R162 engine already exports PNG. Use only a user-selected static
    // frame, never start a second WebGL renderer or use the old substitute sphere.
    private static Bitmap ReadOriginal(string path)
    {
        var info = new FileInfo(path);
        if (!info.Exists || info.Length < 33 || info.Length > 16*1024*1024)
            throw new InvalidDataException("Допустим PNG до 16 МБ.");
        using var input = File.OpenRead(path);
        Span<byte> header = stackalloc byte[24];
        input.ReadExactly(header);
        if (!header[..8].SequenceEqual(new byte[]{137,80,78,71,13,10,26,10}) ||
            !header.Slice(12,4).SequenceEqual("IHDR"u8))
            throw new InvalidDataException("Требуется исходный PNG.");
        int w = System.Buffers.Binary.BinaryPrimitives.ReadInt32BigEndian(header.Slice(16,4));
        int h = System.Buffers.Binary.BinaryPrimitives.ReadInt32BigEndian(header.Slice(20,4));
        if (w < 64 || h < 64 || w > 4096 || h > 4096 || w != h)
            throw new InvalidDataException("Нужен квадратный PNG 64–4096 пикселей.");
        input.Position = 0;
        using var image = Image.FromStream(input,false,true);
        if (image.Width != w || image.Height != h) throw new InvalidDataException("Некорректный PNG.");
        int side=Math.Min(w,1024);
        var copy = new Bitmap(side,side,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
        using var g = Graphics.FromImage(copy);
        g.CompositingMode = CompositingMode.SourceCopy;
        g.InterpolationMode=InterpolationMode.HighQualityBicubic;
        g.DrawImage(image,new Rectangle(0,0,side,side));
        return copy;
    }
    internal static void ImportOriginal(string path)
    {
        using var verified = ReadOriginal(path);
        string dest=OriginalPath;
        Directory.CreateDirectory(Path.GetDirectoryName(dest)!);
        string tmp=dest+"."+Guid.NewGuid().ToString("N")+".tmp";
        try
        {
            verified.Save(tmp,System.Drawing.Imaging.ImageFormat.Png);
            File.Move(tmp,dest,true);
            var next=new Bitmap(verified);
            var old=original; original=next; originalChecked=true; old?.Dispose();
        }
        finally { if (File.Exists(tmp)) File.Delete(tmp); }
    }
    private static bool originalChecked;
    private static void EnsureOriginal()
    {
        if (originalChecked) return;
        originalChecked=true;
        try { original=ReadOriginal(OriginalPath); } catch { }
    }

    // V226: respect Windows DPI, never inflate controls just because the window is large.
    internal static float VisualScale(int width,int height,int dpi) => 1f;

    public SignatureHome()
    {
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint |
            ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        Dock = DockStyle.Fill;
        TabStop = false;
        AccessibleName = "SEYVEO Browser. Pure Intelligent Performance.";
        BackColor = Chrome;
        geometryTimer.Tick+=(_,_)=>{geometryTimer.Stop();if(WantsOriginal()&&BackdropSize()!=renderSize)ReloadOriginalFrame();};
        Resize+=(_,_)=>QueueGeometry();
    }

    private static void CenterText(Graphics g, string value, Font font, Color color,
        float center, float y, float width, float height)
    {
        using var brush = new SolidBrush(color);
        using var format = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
        g.DrawString(value, font, brush, new RectangleF(center-width/2, y, width, height), format);
    }

    internal static GraphicsPath Capsule(RectangleF r)
    {
        float d = Math.Min(r.Width, r.Height);
        var path = new GraphicsPath();
        if (d <= 1) { path.AddRectangle(r); return path; }
        path.AddArc(r.X,r.Y,d,d,90,180);
        path.AddArc(r.Right-d,r.Y,d,d,270,180);
        path.CloseFigure();
        return path;
    }

    // V231: directly render the original application's CSS, not a reconstruction.
    // The local home is read-only and has no script, bridge, external network or browsing access.
    private Func<Task<CoreWebView2Environment>>? originalEnvironment;
    private WebView2? originalView;
    private bool originalForeground=true,originalFailed;
    private bool originalDisposed;
    private int originalGeneration;
    private string? originalError;
    private const string HomeUri="https://seyveo-home.invalid/index.html";
    private const string WallpaperUri="https://seyveo-home.invalid/wallpaper.svg";
    internal const int HomeDockHeight=66;
    private byte[]? activeWallpaper;
    private readonly System.Windows.Forms.Timer geometryTimer=new(){Interval=320};
    private CancellationTokenSource? renderCancel;
    private Size renderSize;
    private int dockHeight;
    private Size BackdropSize()=>new(ClientSize.Width,ClientSize.Height+dockHeight);
    internal void SetBackdropGeometry(int height)
    {
        if(dockHeight!=height){dockHeight=Math.Max(0,height);QueueGeometry();}
    }
    private void QueueGeometry()
    {
        if(originalDisposed||IsDisposed||geometryTimer==null||!WantsOriginal())return;
        if(originalView==null){SyncOriginalView();return;}
        geometryTimer.Stop();
        if(BackdropSize()!=renderSize)geometryTimer.Start();
    }
    private Bitmap? dockStrip;
    private Size dockStripSize;
    private int dockContentHeight;
    internal event Action? WallpaperChanged;
    internal bool HasWallpaper()=>activeWallpaper!=null&&!SystemInformation.HighContrast;
    private void SetWallpaper(byte[]? bytes)
    {
        activeWallpaper=bytes;
        dockStrip?.Dispose();dockStrip=null;
        WallpaperChanged?.Invoke();
    }
    // Render only the small native dock strip sampled from the same SVG gradients.
    // The vector home extends behind the 66 logical pixel dock.
    internal void PaintDockBackdrop(Graphics g,Size size,int contentHeight)
    {
        if(!HasWallpaper()||size.Width<1||size.Height<1||contentHeight<1)return;
        if(dockStrip==null||dockStripSize!=size||dockContentHeight!=contentHeight)
        {
            try
            {
                using var input=new MemoryStream(activeWallpaper!,false);
                using var source=Image.FromStream(input,false,true);
                var crop=new RectangleF(0,0,source.Width,source.Height);
                var next=new Bitmap(size.Width,size.Height,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
                try
                {
                    using var paint=Graphics.FromImage(next);
                    paint.InterpolationMode=InterpolationMode.HighQualityBicubic;
                    paint.PixelOffsetMode=PixelOffsetMode.HighQuality;
                    using var attrs=new System.Drawing.Imaging.ImageAttributes();
                    attrs.SetWrapMode(WrapMode.TileFlipXY);
                    if(source.Width==size.Width&&source.Height==size.Height)paint.DrawImageUnscaled(source,0,0);
                    else paint.DrawImage(source,new Rectangle(0,0,size.Width,size.Height),crop.X,crop.Y,crop.Width,crop.Height,GraphicsUnit.Pixel,attrs);
                }
                catch{next.Dispose();throw;}
                var old=dockStrip;dockStrip=next;dockStripSize=size;dockContentHeight=contentHeight;old?.Dispose();
            }
            catch { return; }
        }
        g.DrawImageUnscaled(dockStrip!,0,0);
    }
    internal void ConfigureOriginal(Func<Task<CoreWebView2Environment>> provider)
    {
        originalEnvironment=provider;
        SyncOriginalView();
    }
    internal void SetOriginalForeground(bool active)
    {
        originalForeground=active;
        if(!active)CloseOriginalView();
        else SyncOriginalView();
    }
    internal void ReloadOriginalFrame()
    {
        originalFailed=false;originalError=null;
        CloseOriginalView();
        SyncOriginalView();
        Invalidate();
    }
    private void CloseOriginalView()
    {
        originalGeneration++;
        if(!originalDisposed)geometryTimer.Stop();
        renderCancel?.Cancel();renderCancel=null;
        renderSize=Size.Empty;
        var old=originalView;
        originalView=null;
        if(old!=null){Controls.Remove(old);old.Dispose();}
        if(activeWallpaper!=null||dockStrip!=null)SetWallpaper(null);
    }
    private bool WantsOriginal()=>!originalDisposed&&!IsDisposed&&!Disposing&&originalForeground&&Visible&&IsHandleCreated&&
        originalEnvironment!=null&&ClientSize.Width>0&&ClientSize.Height>0&&!SystemInformation.HighContrast;
    // Right-hand pearl/teal sphere reference; static vector, no external assets.
    private const string SilverMintSphere = """
<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 5 184 190"><defs>
<clipPath id="ball"><circle cx="100" cy="96" r="82"/></clipPath>
<radialGradient id="teal" cx=".28" cy=".2" r=".95" fx=".22" fy=".2"><stop stop-color="#90c8c0"/><stop offset=".37" stop-color="#539e96"/><stop offset=".67" stop-color="#287c75"/><stop offset="1" stop-color="#124943"/></radialGradient>
<radialGradient id="pearlTop" cx=".28" cy=".13" r="1.02"><stop stop-color="#fff"/><stop offset=".27" stop-color="#f6f9f8"/><stop offset=".58" stop-color="#dce6e5"/><stop offset=".86" stop-color="#b2c4c4"/><stop offset="1" stop-color="#879fa0"/></radialGradient>
<radialGradient id="pearlBottom" cx=".1" cy=".12" r="1.1"><stop stop-color="#fff"/><stop offset=".32" stop-color="#f1f7f5"/><stop offset=".67" stop-color="#cfdedc"/><stop offset="1" stop-color="#9db5b2"/></radialGradient>
<radialGradient id="sheen" cx=".32" cy=".13" r=".95"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".54" stop-color="#fff" stop-opacity="0"/><stop offset=".86" stop-color="#173f3e" stop-opacity=".03"/><stop offset="1" stop-color="#173f3e" stop-opacity=".19"/></radialGradient>
<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".8"/><stop offset=".46" stop-color="#edf8f4" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>
<radialGradient id="ground"><stop stop-color="#254f4a" stop-opacity=".24"/><stop offset=".5" stop-color="#335b55" stop-opacity=".12"/><stop offset="1" stop-color="#335b55" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="1.5"/></filter>
</defs><ellipse cx="104" cy="180" rx="76" ry="12" fill="url(#ground)"/>
<g clip-path="url(#ball)"><circle cx="100" cy="96" r="82" fill="url(#teal)"/>
<path d="M111 14 C83 13 68 33 71 52 C74 70 94 77 119 83 C146 90 163 106 159 130 C155 151 137 171 112 178 C157 172 184 140 184 95 C184 48 151 13 111 14 Z" transform="translate(-1 2)" fill="#164b45" opacity=".23" filter="url(#soft)"/>
<path d="M111 14 C83 13 68 33 71 52 C74 70 94 77 119 83 C146 90 163 106 159 130 C155 151 137 171 112 178 C157 172 184 140 184 95 C184 48 151 13 111 14 Z" fill="url(#pearlTop)"/>
<path d="M83 16 C52 27 34 47 33 74 C31 101 49 117 74 126 C101 136 123 143 122 159 C121 174 106 181 86 178 C46 172 17 141 17 95 C17 55 42 24 83 16 Z" transform="translate(2 2)" fill="#164b45" opacity=".22" filter="url(#soft)"/>
<path d="M83 16 C52 27 34 47 33 74 C31 101 49 117 74 126 C101 136 123 143 122 159 C121 174 106 181 86 178 C46 172 17 141 17 95 C17 55 42 24 83 16 Z" fill="url(#pearlBottom)"/>
<path d="M111 14 C83 13 68 33 71 52 C74 70 94 77 119 83 C146 90 163 106 159 130 C155 151 137 171 112 178 M83 16 C52 27 34 47 33 74 C31 101 49 117 74 126 C101 136 123 143 122 159 C121 174 106 181 86 178" stroke="url(#edge)" stroke-width=".85" fill="none"/>
<circle cx="100" cy="96" r="82" fill="url(#sheen)"/></g></svg>
""";

    private static string OriginalHtml(double dockPercent)
    {
        var path=AppContext.BaseDirectory;
        string css=File.ReadAllText(Path.Combine(path,"seyveo-browser.css"));
        if(css.Length>200000||css.Contains("</style",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("Invalid local browser style.");
        EnsureOriginal();
        string image;
        if(original!=null)
        {
            using var png=new MemoryStream();
            // A 512px source is sufficient for the original 112px mobile scene.
            using var frame=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
            using(var g=Graphics.FromImage(frame))
            {
                g.CompositingMode=CompositingMode.SourceCopy;
                g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.DrawImage(original,new Rectangle(0,0,512,512));
            }
            frame.Save(png,System.Drawing.Imaging.ImageFormat.Png);
            image="data:image/png;base64,"+Convert.ToBase64String(png.ToArray());
        }
        else
        {
            // Dedicated browser-home vector sphere; do not change shared tab icons.
            string svg=SilverMintSphere;
            image="data:image/svg+xml;base64,"+Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(svg));
        }
        return ("""
            <!doctype html><html lang="ru"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https://seyveo-home.invalid/wallpaper.svg; script-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
            <style>
            html,body{margin:0;width:100%;height:100%;overflow:hidden}
            """+css+"""
            #seyveoBrowser:not([hidden]){animation:none}
            #seyveoBrowser{background:#d0dfde}
            #seyveoBrowser::before{display:block!important;content:""!important;inset:0 0 -DOCK_PERCENT%;width:auto;height:auto;transform:none;border:0;border-radius:0;background:url('https://seyveo-home.invalid/wallpaper.svg') center center / 100% 100% no-repeat}
            #seyveoBrowser::after{display:none!important;content:none!important}
            #seyveoBrowser .browser-sayvi-avatar img{width:100%;height:100%;object-fit:contain;display:block}
            #seyveoBrowser .browser-sayvi-avatar{width:76%;height:76%}
            </style></head><body>
            <div id="seyveoBrowser" class="seyveo-browser is-browser-home">
              <div class="seyveo-browser-home">
                <div class="seyveo-browser-scene" aria-hidden="true">
                  <div class="seyveo-browser-sphere"><span class="sv-sayvi-avatar browser-sayvi-avatar"><img alt="" src="
            """+image+"""
            "></span></div></div>
                <div class="seyveo-browser-hero"><h2>SEYVEO</h2><p>Pure Intelligent Performance.</p></div>
              </div>
            </div></body></html>
            """).Replace("DOCK_PERCENT",dockPercent.ToString("0.########",System.Globalization.CultureInfo.InvariantCulture),StringComparison.Ordinal);
    }
    private async void SyncOriginalView()
    {
        if(!WantsOriginal()){if(originalView!=null)CloseOriginalView();return;}
        if(originalView!=null||originalFailed)return;
        int generation=++originalGeneration;
        var cancel=new CancellationTokenSource();renderCancel=cancel;
        renderSize=BackdropSize();
        double dockPercent=100d*dockHeight/Math.Max(1,ClientSize.Height);
        var local=new WebView2{Dock=DockStyle.Fill,Visible=true,TabStop=false,DefaultBackgroundColor=Chrome};
        originalView=local;
        Controls.Add(local);
        local.BringToFront();
        string stage="HTML";
        try
        {
            stage="Silver Mint vector render";
            var wallpaper=await SilverMint.RenderAsync(renderSize,dockHeight,cancel.Token);
            if(generation!=originalGeneration||!WantsOriginal())return;
            string html=OriginalHtml(dockPercent);
            stage="environment";
            var env=await originalEnvironment!();
            if(generation!=originalGeneration||!WantsOriginal())return;
            stage="controller";
            local.CreateControl();
            await local.EnsureCoreWebView2Async(env);
            if(generation!=originalGeneration||!WantsOriginal())return;
            stage="settings";
            var core=local.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.IsScriptEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            stage="resource filters";
            byte[] document=System.Text.Encoding.UTF8.GetBytes(html);
            // Fulfill a single synthetic HTTPS document in memory; no DNS/server or file mapping.
            // Every other HTTP(S) or file request is blocked. No scripts or host bridge.
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(_,e)=>
            {
                string uri=e.Request.Uri;
                if(uri==HomeUri && e.ResourceContext==CoreWebView2WebResourceContext.Document)
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(document,false),200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                else if(uri==WallpaperUri && e.ResourceContext==CoreWebView2WebResourceContext.Image)
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(wallpaper.svg,false),200,"OK","Content-Type: image/svg+xml\r\nCache-Control: no-store");
                else if(!uri.StartsWith("data:",StringComparison.OrdinalIgnoreCase))
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(),403,"Forbidden","Content-Type: text/plain");
            };
            bool loading=true;
            core.NavigationStarting+=(_,e)=>{if(!loading||e.Uri!=HomeUri)e.Cancel=true;};
            core.NewWindowRequested+=(_,e)=>e.Handled=true;
            core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.DownloadStarting+=(_,e)=>e.Cancel=true;
            core.NavigationCompleted+=(_,e)=>
            {
                if(generation!=originalGeneration||!WantsOriginal())return;
                loading=false;
                if(!e.IsSuccess){FailOriginal("navigation: "+e.WebErrorStatus);return;}
                local.Visible=true;
                local.BringToFront();
                SetWallpaper(wallpaper.strip);
                Invalidate();
            };
            stage="navigation";
            core.Navigate(HomeUri);
        }
        catch(OperationCanceledException) when(cancel.IsCancellationRequested) { }
        catch(Exception ex)
        {
            if(generation==originalGeneration)FailOriginal(stage+": "+ex.GetType().Name+" (0x"+ex.HResult.ToString("X8")+")");
        }
        finally { if(ReferenceEquals(renderCancel,cancel))renderCancel=null;cancel.Dispose(); }
    }

    private void FailOriginal(string reason)
    {
        originalFailed=true;originalError=reason;
        CloseOriginalView();Invalidate();
        try
        {
            string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SEYVEO","NativeBrowserV178","home-render.log");
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            File.WriteAllText(path,DateTime.Now.ToString("O")+" V240 "+reason);
        }
        catch { }
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        SyncOriginalView();
    }
    protected override void OnHandleDestroyed(EventArgs e)
    {
        CloseOriginalView();
        base.OnHandleDestroyed(e);
    }
    protected override void OnVisibleChanged(EventArgs e)
    {
        base.OnVisibleChanged(e);
        SyncOriginalView();
    }
    protected override void Dispose(bool disposing)
    {
        if(disposing&&!originalDisposed)
        {
            geometryTimer.Stop();
            originalDisposed=true;
            originalEnvironment=null;
            WallpaperChanged=null;
            CloseOriginalView();
            geometryTimer.Dispose();
        }
        base.Dispose(disposing);
    }

    // Plain diagnostic fallback only. All branding and effects live in the original CSS.
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        int w=ClientSize.Width,h=ClientSize.Height;
        if(w<2||h<2)return;
        var g=e.Graphics;
        bool hc=SystemInformation.HighContrast;
        g.Clear(hc?SystemColors.Window:Chrome);
        float scale=DeviceDpi/96f;
        using var title=new Font("Segoe UI",22,FontStyle.Regular);
        using var detail=new Font("Segoe UI",11,FontStyle.Regular);
        CenterText(g,"SEYVEO Browser",title,hc?SystemColors.WindowText:Ink,w/2f,h/2f-48*scale,w,42*scale);
        if(originalError!=null)
            CenterText(g,"Ошибка оригинальной заставки: "+originalError,detail,hc?SystemColors.WindowText:Color.Maroon,w/2f,h/2f+8*scale,w,40*scale);
        else if(!hc)
            CenterText(g,"Загрузка оформления…",detail,Ink,w/2f,h/2f+8*scale,w,30*scale);
    }
}

internal sealed class SignatureAddress : Panel
{
    public SignatureAddress()
    {
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint |
            ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw,true);
        Dock = DockStyle.Fill;
        BackColor = SignatureHome.Chrome;
    }
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        if (Width < 4 || Height < 4) return;
        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using var path = SignatureHome.Capsule(new RectangleF(1,1,Width-2,Height-2));
        using var fill = new SolidBrush(SystemInformation.HighContrast ? SystemColors.Window : Color.White);
        using var pen = new Pen(SystemInformation.HighContrast ? SystemColors.WindowText : Color.FromArgb(216,230,226));
        e.Graphics.FillPath(fill,path);
        e.Graphics.DrawPath(pen,path);
    }
}


// Native vector icons: one consistent stroke, normal Button keyboard/click behavior,
// no text glyph substitution, images, animation or additional rendering surface.
internal sealed class SignatureGlyphButton : Button
{
    private string glyph;
    private bool hovered, pressed;
    internal SignatureGlyphButton(string kind)
    {
        glyph=kind;
        SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw|ControlStyles.SupportsTransparentBackColor,true);
        FlatStyle=FlatStyle.Flat;
        FlatAppearance.BorderSize=0;
        Text="";
    }
    internal void SetGlyph(string kind)
    {
        if(glyph==kind)return;
        glyph=kind; Invalidate();
    }
    protected override void OnMouseEnter(EventArgs e){base.OnMouseEnter(e);hovered=true;Invalidate();}
    protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hovered=false;Invalidate();}
    protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);if(e.Button==MouseButtons.Left){pressed=true;Invalidate();}}
    protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);pressed=false;Invalidate();}
    protected override void OnMouseCaptureChanged(EventArgs e){base.OnMouseCaptureChanged(e);if(!Capture){pressed=false;Invalidate();}}
    protected override void OnEnabledChanged(EventArgs e){base.OnEnabledChanged(e);Invalidate();}
    protected override void OnPaint(PaintEventArgs e)
    {
        var g=e.Graphics;
        bool hc=SystemInformation.HighContrast;
        Color bg=hc?SystemColors.Control:BackColor;
        if(!hc&&Enabled)
        {
            Color next=pressed?FlatAppearance.MouseDownBackColor:hovered?FlatAppearance.MouseOverBackColor:Color.Empty;
            if(!next.IsEmpty)bg=next;
        }
        if(bg.A==0)base.OnPaintBackground(e);else g.Clear(bg);
        if(Width<4||Height<4)return;
        Color ink=hc?(Enabled?SystemColors.ControlText:SystemColors.GrayText):ForeColor;
        if(!Enabled&&!hc){var neutral=bg.A==0?SignatureHome.Chrome:bg;ink=Color.FromArgb((ink.R+neutral.R)/2,(ink.G+neutral.G)/2,(ink.B+neutral.B)/2);}
        var state=g.Save();
        g.SmoothingMode=SmoothingMode.AntiAlias;
        float scale=Math.Min(DeviceDpi/96f,Math.Min(Width,Height)/24f);
        g.TranslateTransform(Width/2f,Height/2f);
        g.ScaleTransform(scale,scale);
        using var pen=new Pen(ink,1.55f){StartCap=LineCap.Round,EndCap=LineCap.Round,LineJoin=LineJoin.Round};
        switch(glyph)
        {
            case "back": g.DrawLines(pen,[new PointF(1,-6),new PointF(-5,0),new PointF(1,6)]); g.DrawLine(pen,-5,0,7,0);break;
            case "forward": g.DrawLines(pen,[new PointF(-1,-6),new PointF(5,0),new PointF(-1,6)]);g.DrawLine(pen,-7,0,5,0);break;
            case "reload":g.DrawArc(pen,-6,-6,12,12,-70,298);g.DrawLines(pen,[new PointF(6,-7),new PointF(6,-2),new PointF(1,-2)]);break;
            case "search":g.DrawEllipse(pen,-7,-7,11,11);g.DrawLine(pen,3,3,7,7);break;
            case "menu":using(var dot=new SolidBrush(ink)){foreach(int x in new[]{-6,0,6})g.FillEllipse(dot,x-1.25f,-1.25f,2.5f,2.5f);}break;
            case "plus":g.DrawLine(pen,-6,0,6,0);g.DrawLine(pen,0,-6,0,6);break;
            case "min":g.DrawLine(pen,-6,3,6,3);break;
            case "max":g.DrawRectangle(pen,-5.5f,-5.5f,11,11);break;
            case "restore":g.DrawLines(pen,[new PointF(-3,-5),new PointF(-3,-7),new PointF(7,-7),new PointF(7,3),new PointF(5,3)]);g.DrawRectangle(pen,-6,-4,10,10);break;
            case "close":g.DrawLine(pen,-5,-5,5,5);g.DrawLine(pen,-5,5,5,-5);break;
        }
        g.Restore(state);
        if(Focused&&ShowFocusCues)ControlPaint.DrawFocusRectangle(g,Rectangle.Inflate(ClientRectangle,-3,-3),ink,bg);
    }
}
