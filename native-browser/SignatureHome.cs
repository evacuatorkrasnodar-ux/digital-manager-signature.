using System.Drawing.Drawing2D;

namespace Seyveo.Browser;

// Static native artwork adapted from the SEYVEO mobile landing-screen reference.
// No bitmap download, WebView, timer, or animation loop.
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

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        int w = ClientSize.Width, h = ClientSize.Height;
        if (w < 2 || h < 2) return;
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        EnsureOriginal();
        if (SystemInformation.HighContrast)
        {
            g.Clear(SystemColors.Window);
            using var f = new Font("Segoe UI", 22, FontStyle.Regular);
            CenterText(g, "SEYVEO Browser", f, SystemColors.WindowText, w/2f, h/2f-30, w, 60);
            return;
        }
        using (var bg = new LinearGradientBrush(ClientRectangle, Velvet, Color.FromArgb(3,25,23), 25f))
        {
            bg.InterpolationColors = new ColorBlend {
                Colors = [Color.FromArgb(19,80,70), Color.FromArgb(12,58,51), Color.FromArgb(5,35,31), Color.FromArgb(4,26,24)],
                Positions = [0f,.24f,.68f,1f]
            };
            g.FillRectangle(bg, ClientRectangle);
        }
        using (var lightShape = new GraphicsPath())
        {
            lightShape.AddEllipse(-w*.26f,-h*.75f,w*1.25f,h*1.65f);
            using var light = new PathGradientBrush(lightShape);
            light.CenterColor = Color.FromArgb(70,43,122,103);
            light.SurroundColors = [Color.FromArgb(0,43,122,103)];
            g.FillPath(light,lightShape);
        }
        using (var wave = new GraphicsPath())
        {
            wave.StartFigure();
            wave.AddBezier(-w*.1f,h*1.02f,w*.25f,h*.89f,w*.64f,h*.75f,w*1.08f,h*.68f);
            wave.AddLine(w*1.08f,h*.68f,w*1.08f,h*1.1f); wave.AddLine(w*1.08f,h*1.1f,-w*.1f,h*1.1f); wave.CloseFigure();
            using var wash = new SolidBrush(Color.FromArgb(31,81,151,134));
            using var line = new Pen(Color.FromArgb(65,150,210,187),1f);
            g.FillPath(wash,wave); g.DrawPath(line,wave);
        }
        using (var line = new Pen(Color.FromArgb(40,150,210,187),1f))
            g.DrawBezier(line,w*.56f,h*1.06f,w*.71f,h*.92f,w*.92f,h*.91f,w*1.03f,h*.79f);

        // Match the native dock's base color at the lower edge, avoiding a light seam.
        var lower = new Rectangle(0,Math.Max(0,h-(int)(h*.12f)),w,Math.Max(1,(int)(h*.12f)));
        using (var blend = new LinearGradientBrush(lower,Color.FromArgb(0,Velvet),Velvet,90f))
            g.FillRectangle(blend,lower);
        float scale = Math.Min(DeviceDpi/96f*VisualScale(w,h,DeviceDpi), Math.Max(.45f,h/285f));
        float cx=w/2f, d=128*scale, cy=h*.46f-60*scale;
        float y=h*.46f-40*scale;
        if (original!=null)
        {
            var orb=new RectangleF(cx-d/2,cy-d/2,d,d);
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            g.DrawImage(original,orb);
            y=orb.Bottom+12*scale;
        }
        using var brand = new Font("Segoe UI Light", 30*scale, FontStyle.Regular, GraphicsUnit.Pixel);
        using var browser = new Font("Segoe UI Light", 34*scale, FontStyle.Regular, GraphicsUnit.Pixel);
        using var motto = new Font("Segoe UI", 15*scale, FontStyle.Regular, GraphicsUnit.Pixel);
        CenterText(g,"S E Y V E O",brand,Pearl,cx,y,w,38*scale);
        CenterText(g,"Browser",browser,Pearl,cx,y+43*scale,w,44*scale);
        CenterText(g,"Pure Intelligent Performance.",motto,Pearl,cx,y+99*scale,w,24*scale);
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
        SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);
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
        g.Clear(bg);
        if(Width<4||Height<4)return;
        Color ink=hc?(Enabled?SystemColors.ControlText:SystemColors.GrayText):ForeColor;
        if(!Enabled&&!hc)ink=Color.FromArgb((ink.R+bg.R)/2,(ink.G+bg.G)/2,(ink.B+bg.B)/2);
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
