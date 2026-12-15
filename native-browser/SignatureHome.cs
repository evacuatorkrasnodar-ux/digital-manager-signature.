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
        "SEYVEO", "NativeBrowserV178", "signature-original.png");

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
        shimmerTimer.Tick+=ShimmerTick;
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
    private bool originalForeground=true,originalReady,originalFailed;
    private bool originalDisposed;
    private int originalGeneration;
    private string? originalError;
    private const string HomeUri="https://seyveo-home.invalid/index.html";
    internal event Action? OriginalMaterialChanged;
    internal bool IsOriginalRendered()=>originalReady;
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
        var old=originalView;
        originalView=null;
        if(old!=null){Controls.Remove(old);old.Dispose();}
        if(originalReady){originalReady=false;OriginalMaterialChanged?.Invoke();}
    }
    private bool WantsOriginal()=>!originalDisposed&&!IsDisposed&&!Disposing&&originalForeground&&Visible&&IsHandleCreated&&
        originalEnvironment!=null&&!SystemInformation.HighContrast;
    private static string OriginalHtml()
    {
        var path=AppContext.BaseDirectory;
        string css=File.ReadAllText(Path.Combine(path,"seyveo-browser.css"));
        if(css.Length>200000||css.Contains("</style",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("Invalid local browser style.");
        EnsureOriginal();
        string image;
        if(original!=null)
        {
            using var png=new MemoryStream();
            // The local WebView2 NavigateToString payload has a 2 MiB limit.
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
            var svg=File.ReadAllBytes(Path.Combine(path,"seyveo-tab-sayvi-color.svg"));
            if(svg.Length>256000)throw new InvalidDataException("Invalid local signature image.");
            image="data:image/svg+xml;base64,"+Convert.ToBase64String(svg);
        }
        return """
            <!doctype html><html lang="ru"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
            <style>
            html,body{margin:0;width:100%;height:100%;overflow:hidden}
            """+css+"""
            /* Desktop host adaptation only: remove entrance transition and hide native-app grab handle.
               Original background, orbits, wordmark, spacing, colors and letter-light are unmodified. */
            #seyveoBrowser:not([hidden]){animation:none}
            #seyveoBrowser .browser-sayvi-avatar img{width:100%;height:100%;object-fit:contain;display:block}
            #seyveoBrowser .browser-sayvi-avatar{width:52%;height:52%}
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
            """;
    }
    private async void SyncOriginalView()
    {
        if(!WantsOriginal()){if(originalView!=null)CloseOriginalView();return;}
        if(originalView!=null||originalFailed)return;
        int generation=++originalGeneration;
        var local=new WebView2{Dock=DockStyle.Fill,Visible=true,TabStop=false,DefaultBackgroundColor=Chrome};
        originalView=local;
        Controls.Add(local);
        local.BringToFront();
        string stage="HTML";
        try
        {
            string html=OriginalHtml();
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
                originalReady=true;
                local.Visible=true;
                local.BringToFront();
                SyncShimmer();
                OriginalMaterialChanged?.Invoke();
            };
            stage="navigation";
            core.Navigate(HomeUri);
        }
        catch(Exception ex)
        {
            if(generation==originalGeneration)FailOriginal(stage+": "+ex.GetType().Name+" (0x"+ex.HResult.ToString("X8")+")");
        }
    }

    private void FailOriginal(string reason)
    {
        originalFailed=true;originalError=reason;
        CloseOriginalView();Invalidate();
        try
        {
            string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SEYVEO","NativeBrowserV178","home-render.log");
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            File.WriteAllText(path,DateTime.Now.ToString("O")+" V232 "+reason);
        }
        catch { }
    }

    // Only the simple emergency fallback uses native drawing.
    internal static void DrawBackdropFor(Graphics g,Control surface,Control root)
    {
        using var fill=new SolidBrush(Chrome);
        g.FillRectangle(fill,surface.ClientRectangle);
    }

    private readonly System.Windows.Forms.Timer shimmerTimer=new(){Interval=8000};
    private Form? shimmerOwner;
    private bool shimmerDisposed;
    private long shimmerStart;
    private float shimmer=-1;
    private Rectangle mottoBounds;
    private bool CanShimmer()=>!originalReady&&Visible&&IsHandleCreated&&!IsDisposed&&shimmerOwner!=null&&
        shimmerOwner.WindowState!=FormWindowState.Minimized&&Form.ActiveForm==shimmerOwner&&
        !SystemInformation.HighContrast&&SystemInformation.IsMenuAnimationEnabled;
    private void SyncShimmer()
    {
        if(shimmerDisposed)return;
        if(CanShimmer())
        {
            if(!shimmerTimer.Enabled){shimmerStart=Environment.TickCount64;shimmerTimer.Interval=40;shimmerTimer.Start();}
        }
        else
        {
            shimmerTimer.Stop();
            if(shimmer>=0){shimmer=-1;Invalidate(mottoBounds);}
        }
    }
    private void ShimmerTick(object? sender,EventArgs e)
    {
        if(!CanShimmer()){SyncShimmer();return;}
        long elapsed=(Environment.TickCount64-shimmerStart)%8000;
        if(elapsed<1650)
        {
            shimmer=(float)elapsed/1650;
            shimmerTimer.Interval=40;
        }
        else
        {
            shimmer=-1;
            shimmerTimer.Interval=(int)Math.Max(40,8000-elapsed);
        }
        if(!mottoBounds.IsEmpty)Invalidate(mottoBounds);
    }
    private void OwnerChanged(object? sender,EventArgs e)=>SyncShimmer();
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        shimmerOwner=FindForm();
        if(shimmerOwner!=null){shimmerOwner.Activated+=OwnerChanged;shimmerOwner.Deactivate+=OwnerChanged;shimmerOwner.Resize+=OwnerChanged;}
        SyncShimmer();
        SyncOriginalView();
    }
    protected override void OnHandleDestroyed(EventArgs e)
    {
        CloseOriginalView();
        if(!shimmerDisposed)shimmerTimer.Stop();
        if(shimmerOwner!=null){shimmerOwner.Activated-=OwnerChanged;shimmerOwner.Deactivate-=OwnerChanged;shimmerOwner.Resize-=OwnerChanged;shimmerOwner=null;}
        base.OnHandleDestroyed(e);
    }
    protected override void OnVisibleChanged(EventArgs e){base.OnVisibleChanged(e);if(shimmerTimer!=null){SyncShimmer();SyncOriginalView();}}
    protected override void Dispose(bool disposing)
    {
        if(disposing&&!originalDisposed){originalDisposed=true;CloseOriginalView();OriginalMaterialChanged=null;}
        if(disposing&&!shimmerDisposed){shimmerDisposed=true;shimmerTimer.Stop();if(shimmerOwner!=null){shimmerOwner.Activated-=OwnerChanged;shimmerOwner.Deactivate-=OwnerChanged;shimmerOwner.Resize-=OwnerChanged;shimmerOwner=null;}shimmerTimer.Dispose();}
        base.Dispose(disposing);
    }

    private static GraphicsPath TrackedText(Graphics g,string value,Font font,float spacing,float cx,float cy)
    {
        using var fmt=(StringFormat)StringFormat.GenericTypographic.Clone();
        fmt.FormatFlags|=StringFormatFlags.MeasureTrailingSpaces;
        var path=new GraphicsPath();
        float x=0;
        foreach(char ch in value)
        {
            string glyph=ch.ToString();
            if(!char.IsWhiteSpace(ch))path.AddString(glyph,font.FontFamily,(int)font.Style,font.Size,new PointF(x,0),fmt);
            x+=g.MeasureString(glyph,font,PointF.Empty,fmt).Width+spacing;
        }
        if(path.PointCount>0)
        {
            var r=path.GetBounds();
            using var matrix=new Matrix();
            matrix.Translate(cx-r.X-r.Width/2,cy-r.Y-r.Height/2);
            path.Transform(matrix);
        }
        return path;
    }
    private static void DrawLettering(Graphics g,GraphicsPath path,Color ink,float scale)
    {
        var state=g.Save();
        g.TranslateTransform(0,.8f*scale);
        using(var white=new SolidBrush(Color.FromArgb(158,255,255,255)))g.FillPath(white,path);
        g.Restore(state);
        state=g.Save();g.TranslateTransform(0,-.5f*scale);
        using(var dark=new SolidBrush(Color.FromArgb(70,12,44,41)))g.FillPath(dark,path);
        g.Restore(state);
        using var fill=new SolidBrush(ink);g.FillPath(fill,path);
    }
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        int w=ClientSize.Width,h=ClientSize.Height;
        if(w<2||h<2)return;
        var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
        EnsureOriginal();
        if(SystemInformation.HighContrast)
        {
            g.Clear(SystemColors.Window);
            using var f=new Font("Segoe UI",22);
            CenterText(g,"SEYVEO Browser",f,SystemColors.WindowText,w/2f,h/2f-30,w,60);
            return;
        }
        Control root=this;
        for(Control? p=Parent;p!=null;p=p.Parent)if(p is BrowserPane){root=p;break;}
        DrawBackdropFor(g,this,root);
        float scale=Math.Min(DeviceDpi/96f,Math.Max(.45f,h/310f));
        float cx=w/2f,cy=h*.46f;
        // Mobile source: 36px weight 300, .24em; Browser 1.15em/.045em;
        // motto 12px weight 400/.10em. No manual spaces in the wordmark.
        float d=112*scale;
        float y=cy-35*scale;
        if(original!=null)
        {
            var orb=new RectangleF(cx-d/2,cy-158*scale,d,d);
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            g.DrawImage(original,orb);
        }
        using var brand=new Font("Segoe UI Light",36*scale,FontStyle.Regular,GraphicsUnit.Pixel);
        using var browser=new Font("Segoe UI Light",41.4f*scale,FontStyle.Regular,GraphicsUnit.Pixel);
        using var motto=new Font("Segoe UI",12*scale,FontStyle.Regular,GraphicsUnit.Pixel);
        using var namePath=TrackedText(g,"SEYVEO",brand,brand.Size*.24f,cx,y);
        using var browserPath=TrackedText(g,"Browser",browser,browser.Size*.045f,cx,y+52*scale);
        using var mottoPath=TrackedText(g,"Pure Intelligent Performance.",motto,motto.Size*.10f,cx,y+103*scale);
        DrawLettering(g,namePath,Color.FromArgb(23,74,70),scale);
        DrawLettering(g,browserPath,Color.FromArgb(23,74,70),scale);
        DrawLettering(g,mottoPath,Color.FromArgb(36,75,71),scale);
        if(originalError!=null)
        {
            using var errorFont=new Font("Segoe UI",12*scale,FontStyle.Regular,GraphicsUnit.Pixel);
            CenterText(g,"Ошибка оригинальной заставки: "+originalError,errorFont,Color.Maroon,cx,y+135*scale,w,30*scale);
        }
        var m=mottoPath.GetBounds();
        mottoBounds=Rectangle.Ceiling(RectangleF.Inflate(m,4*scale,4*scale));
        if(shimmer>=0&&m.Width>1)
        {
            float width=m.Width*.46f,left=m.Left-width+(m.Width+width)*shimmer;
            var band=new RectangleF(left,m.Top-2,width,m.Height+4);
            var state=g.Save();
            try
            {
                g.SetClip(mottoPath,CombineMode.Intersect);
                float fade=Math.Clamp(Math.Min(shimmer/.12f,(1-shimmer)/.13f),0f,1f);
                Color C(int a,int v)=>Color.FromArgb((int)(a*fade),v,v,Math.Min(255,v+3));
                using var shine=new LinearGradientBrush(band,Color.Transparent,Color.Transparent,15f);
                shine.InterpolationColors=new ColorBlend{Colors=[C(0,95),C(36,99),C(235,155),C(250,250),C(235,155),C(36,99),C(0,95)],Positions=[0f,.2f,.34f,.5f,.66f,.8f,1f]};
                g.FillRectangle(shine,band);
            }
            finally{g.Restore(state);}
        }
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
