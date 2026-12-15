using System.Drawing.Drawing2D;

namespace Seyveo.Browser;

// Static native artwork adapted from the SEYVEO mobile landing-screen reference.
// No bitmap download, WebView, timer, or animation loop.
internal sealed class SignatureHome : Control
{
    internal static readonly Color Ink = Color.FromArgb(33, 69, 66);
    internal static readonly Color Accent = Color.FromArgb(33, 109, 104);
    internal static readonly Color Chrome = Color.FromArgb(244, 248, 247);

    // Scale relative to usable window size, in logical pixels; DPI is applied once.
    internal static float VisualScale(int width,int height,int dpi)
    {
        float d=Math.Max(1f,dpi/96f);
        return Math.Clamp(Math.Min(width/d/1250f,height/d/730f),1f,1.65f);
    }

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
        if (SystemInformation.HighContrast)
        {
            g.Clear(SystemColors.Window);
            using var f = new Font("Segoe UI", 22, FontStyle.Regular);
            CenterText(g, "SEYVEO Browser", f, SystemColors.WindowText, w/2f, h/2f-30, w, 60);
            return;
        }
        using (var bg = new LinearGradientBrush(ClientRectangle, Color.White, Color.FromArgb(121,179,174), 5f))
        {
            bg.InterpolationColors = new ColorBlend {
                Colors = [Color.FromArgb(233,240,240), Color.White, Color.FromArgb(199,226,223), Color.FromArgb(112,172,166)],
                Positions = [0f,.34f,.69f,1f]
            };
            g.FillRectangle(bg, ClientRectangle);
        }
        using (var wave = new GraphicsPath())
        {
            wave.StartFigure();
            wave.AddBezier(-w*.1f,h*1.02f,w*.25f,h*.89f,w*.64f,h*.75f,w*1.08f,h*.68f);
            wave.AddLine(w*1.08f,h*.68f,w*1.08f,h*1.1f); wave.AddLine(w*1.08f,h*1.1f,-w*.1f,h*1.1f); wave.CloseFigure();
            using var wash = new SolidBrush(Color.FromArgb(82,255,255,255));
            using var line = new Pen(Color.FromArgb(145,255,255,255),1f);
            g.FillPath(wash,wave); g.DrawPath(line,wave);
        }
        using (var line = new Pen(Color.FromArgb(110,255,255,255),1f))
            g.DrawBezier(line,w*.56f,h*1.06f,w*.71f,h*.92f,w*.92f,h*.91f,w*1.03f,h*.79f);

        float scale = Math.Min(DeviceDpi/96f*VisualScale(w,h,DeviceDpi), Math.Max(.45f,h/285f));
        float d = 84*scale, cx=w/2f;
        // Center the entire brand group rather than just the sphere.
        float cy=h*.48f-70*scale;
        var orb = new RectangleF(cx-d/2,cy-d/2,d,d);
        using (var shape = new GraphicsPath())
        {
            shape.AddEllipse(orb);
            using (var shadowShape = new GraphicsPath())
            {
                shadowShape.AddEllipse(orb.X-5*scale,orb.Y+5*scale,orb.Width+10*scale,orb.Height+8*scale);
                using var shadow = new PathGradientBrush(shadowShape);
                shadow.CenterColor = Color.FromArgb(80,21,66,63);
                shadow.SurroundColors = [Color.FromArgb(0,21,66,63)];
                g.FillPath(shadow,shadowShape);
            }
            using var pearl = new PathGradientBrush(shape);
            pearl.CenterPoint = new PointF(orb.X+d*.64f,orb.Y+d*.19f);
            pearl.CenterColor = Color.White;
            pearl.SurroundColors = [Color.FromArgb(114,151,145)];
            pearl.FocusScales = new PointF(.23f,.23f);
            g.FillPath(pearl,shape);
            var state=g.Save();
            g.SetClip(shape,CombineMode.Intersect);
            // Flowing green S ribbon, reconstructed as native vector artwork.
            using var ribbon = new GraphicsPath();
            ribbon.AddBezier(orb.X+d*.62f,orb.Y-d*.06f,orb.X+d*.04f,orb.Y+d*.05f,
                orb.X+d*.09f,orb.Y+d*.43f,orb.X+d*.44f,orb.Y+d*.53f);
            ribbon.AddBezier(orb.X+d*.44f,orb.Y+d*.53f,orb.X+d*.83f,orb.Y+d*.64f,
                orb.X+d*.73f,orb.Y+d*.83f,orb.X+d*.48f,orb.Y+d*1.05f);
            ribbon.AddBezier(orb.X+d*.48f,orb.Y+d*1.05f,orb.X+d*1.03f,orb.Y+d*.94f,
                orb.X+d*.96f,orb.Y+d*.49f,orb.X+d*.55f,orb.Y+d*.39f);
            ribbon.AddBezier(orb.X+d*.55f,orb.Y+d*.39f,orb.X+d*.22f,orb.Y+d*.30f,
                orb.X+d*.28f,orb.Y+d*.12f,orb.X+d*.62f,orb.Y-d*.06f);
            ribbon.CloseFigure();
            using var green = new LinearGradientBrush(orb,Color.FromArgb(16,71,66),Color.FromArgb(77,156,145),45f);
            green.InterpolationColors = new ColorBlend {
                Colors = [Color.FromArgb(12,61,57), Color.FromArgb(43,119,108), Color.FromArgb(18,76,70)],
                Positions = [0f,.48f,1f]
            };
            g.FillPath(green,ribbon);
            using (var glint = new GraphicsPath())
            {
                glint.AddEllipse(orb.X+d*.40f,orb.Y+d*.06f,d*.46f,d*.34f);
                using var shine = new PathGradientBrush(glint);
                shine.CenterColor = Color.FromArgb(125,255,255,255);
                shine.SurroundColors = [Color.FromArgb(0,255,255,255)];
                g.FillPath(shine,glint);
            }
            g.Restore(state);
            using var rim = new Pen(Color.FromArgb(130,255,255,255),Math.Max(1f,scale));
            g.DrawEllipse(rim,orb);
        }
        using var brand = new Font("Segoe UI Light", 26*scale, FontStyle.Regular, GraphicsUnit.Pixel);
        using var browser = new Font("Segoe UI Light", 32*scale, FontStyle.Regular, GraphicsUnit.Pixel);
        using var motto = new Font("Segoe UI", 15*scale, FontStyle.Regular, GraphicsUnit.Pixel);
        float y=orb.Bottom+20*scale;
        CenterText(g,"S E Y V E O",brand,Ink,cx,y,w,32*scale);
        CenterText(g,"Browser",browser,Ink,cx,y+39*scale,w,40*scale);
        CenterText(g,"Pure Intelligent Performance.",motto,Ink,cx,y+91*scale,w,22*scale);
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
