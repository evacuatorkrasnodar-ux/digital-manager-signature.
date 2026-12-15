using System.Drawing.Imaging;
using System.Runtime.InteropServices;

namespace Seyveo.Browser;

// Direct port of the approved /tmp/seyveo_render.py Pressed Signature.
 // No pre-rendered wallpaper, GPU loop or network access. The palette and four
 // Bezier curves below are unchanged. Evaluate at physical output pixel centers.
internal static class PressedSignature
{
    private readonly record struct Rgb(double R,double G,double B)
    {
        public static Rgb operator +(Rgb a,Rgb b)=>new(a.R+b.R,a.G+b.G,a.B+b.B);
        public static Rgb operator -(Rgb a,Rgb b)=>new(a.R-b.R,a.G-b.G,a.B-b.B);
        public static Rgb operator *(Rgb a,double b)=>new(a.R*b,a.G*b,a.B*b);
        public static Rgb operator /(Rgb a,double b)=>a*(1/b);
    }
    private static Rgb Mix(Rgb a,Rgb b,double t)=>a+(b-a)*t;
    private static double Clamp(double x)=>Math.Clamp(x,0,1);
    private static double Smooth(double x){x=Clamp(x);return x*x*(3-2*x);}
    private static readonly double[] X=[0,.16,.34,.52,.70,.86,1];
    private static readonly double[] Y=[0,.25,.5,.75,1];
    private static readonly Rgb[][] Base=[
        [new(194,225,222),new(181,219,214),new(185,222,216),new(167,213,205),new(132,191,180),new(94,165,153),new(65,143,131)],
        [new(198,230,226),new(215,239,236),new(221,242,239),new(198,233,226),new(151,207,197),new(103,177,164),new(64,143,130)],
        [new(203,233,228),new(216,240,236),new(219,241,237),new(195,231,223),new(151,204,194),new(104,176,163),new(66,144,131)],
        [new(196,230,224),new(210,238,233),new(209,237,231),new(185,224,216),new(141,198,187),new(99,170,157),new(65,141,129)],
        [new(185,224,217),new(195,230,224),new(191,227,220),new(169,215,205),new(128,190,179),new(88,163,151),new(59,136,124)]
    ];
    private static readonly Rgb[] MidTop=[new(164,215,207),new(161,213,205),new(155,210,201),new(143,202,192),new(122,188,177),new(105,174,162),new(94,165,153)];
    private static readonly Rgb[] MidBottom=[new(190,229,224),new(198,234,228),new(202,235,229),new(201,235,229),new(185,227,219),new(157,211,202),new(128,190,179)];
    private static readonly Rgb[] LowTop=[new(169,220,212),new(165,218,210),new(159,213,204),new(147,205,195),new(128,191,179),new(113,180,167),new(106,175,161)];
    private static readonly Rgb[] LowBottom=[new(146,202,192),new(126,190,178),new(103,177,165),new(86,165,153),new(73,153,140),new(67,146,134),new(62,140,127)];

    // SciPy CubicSpline's not-a-knot boundary conditions, solved for second
    // derivatives. This is not a linear gradient or a new color approximation.
    private sealed class Spline
    {
        private readonly double[] x;
        private readonly Rgb[] a,m;
        internal Spline(double[] knots,Rgb[] values)
        {
            x=knots;a=values;int n=x.Length;
            var z=new double[n,n];m=new Rgb[n];
            double h0=x[1]-x[0],h1=x[2]-x[1];
            z[0,0]=-h1;z[0,1]=h0+h1;z[0,2]=-h0;
            for(int i=1;i<n-1;i++)
            {
                double l=x[i]-x[i-1],r=x[i+1]-x[i];
                z[i,i-1]=l;z[i,i]=2*(l+r);z[i,i+1]=r;
                m[i]=((a[i+1]-a[i])/r-(a[i]-a[i-1])/l)*6;
            }
            double hl=x[n-2]-x[n-3],hr=x[n-1]-x[n-2];
            z[n-1,n-3]=-hr;z[n-1,n-2]=hl+hr;z[n-1,n-1]=-hl;
            for(int i=0;i<n;i++)
            {
                int p=i;for(int j=i+1;j<n;j++)if(Math.Abs(z[j,i])>Math.Abs(z[p,i]))p=j;
                if(p!=i)
                {
                    for(int j=0;j<n;j++)(z[i,j],z[p,j])=(z[p,j],z[i,j]);
                    (m[i],m[p])=(m[p],m[i]);
                }
                double v=z[i,i];for(int j=i;j<n;j++)z[i,j]/=v;m[i]/=v;
                for(int k=0;k<n;k++)if(k!=i)
                {
                    double f=z[k,i];if(f==0)continue;
                    for(int j=i;j<n;j++)z[k,j]-=f*z[i,j];m[k]-=m[i]*f;
                }
            }
        }
        internal Rgb At(double t)
        {
            int i=0;while(i<x.Length-2&&t>x[i+1])i++;
            double h=x[i+1]-x[i],b=(t-x[i])/h,u=1-b;
            return a[i]*u+a[i+1]*b+(m[i]*(u*u*u-u)+m[i+1]*(b*b*b-b))*(h*h/6);
        }
    }

    private readonly record struct Pt(double X,double Y);
    private sealed class Curve(Pt a,Pt b,Pt c,Pt d,bool byY)
    {
        private Pt At(double t)
        {
            double q=1-t;return new(q*q*q*a.X+3*q*q*t*b.X+3*q*t*t*c.X+t*t*t*d.X,
                q*q*q*a.Y+3*q*q*t*b.Y+3*q*t*t*c.Y+t*t*t*d.Y);
        }
        private Pt Derivative(double t)
        {
            double q=1-t;return new(3*q*q*(b.X-a.X)+6*q*t*(c.X-b.X)+3*t*t*(d.X-c.X),
                3*q*q*(b.Y-a.Y)+6*q*t*(c.Y-b.Y)+3*t*t*(d.Y-c.Y));
        }
        internal (double pos,double slope) Evaluate(double value)
        {
            double first=byY?a.Y:a.X,last=byY?d.Y:d.X;
            // The off-canvas tails are already outside the visible petal;
            // extrapolate tangentially there, invert the exact Bezier inside.
            double t;
            if(value<=first)t=0;else if(value>=last)t=1;
            else
            {
                double lo=0,hi=1;
                for(int i=0;i<48;i++){double m=(lo+hi)/2;var p=At(m);if((byY?p.Y:p.X)<value)lo=m;else hi=m;}
                t=(lo+hi)/2;
            }
            var pt=At(t);var v=Derivative(t);
            double slope=byY?v.X/v.Y:v.Y/v.X;
            return ((byY?pt.X:pt.Y)+slope*(value-(byY?pt.Y:pt.X)),slope);
        }
    }
    private static readonly Curve Left=new(new(.225,-.065),new(.125,.095),new(.035,.29),new(-.035,.565),true);
    private static readonly Curve Main=new(new(-.09,1.31),new(.28,.78),new(.70,.33),new(1.075,.46),false);
    private static readonly Curve Lower=new(new(-.08,.983),new(.28,1.01),new(.65,.665),new(1.075,.645),false);
    private static readonly Curve Right=new(new(1.035,.15),new(.98,.45),new(.89,.73),new(.73,1.085),true);
    private static readonly Spline[] BaseX=Base.Select(row=>new Spline(X,row)).ToArray();
    private static readonly Spline MT=new(X,MidTop),MB=new(X,MidBottom),LT=new(X,LowTop),LB=new(X,LowBottom);
    private static readonly Spline RR=new([0,.30,.55,.72,1],[new(68,148,136),new(80,158,146),new(133,200,189),new(110,182,170),new(68,149,136)]);
    private static Rgb Seam(Rgb c,double d,double strength)
    {
        if(Math.Abs(d)>30)return c;
        static double G(double x)=>Math.Exp(-.5*x*x);
        double shade=(-.16*G((d+.65)/.85)+.105*G((d-1.10)/.75)-.025*G((d+2.5)/2.8))*strength;
        return c+(shade>=0?new Rgb(255,255,255)-c:c)*shade;
    }
    private sealed class Column
    {
        internal readonly double U,MainY,LowerY,MainNorm,LowerNorm;
        internal readonly Rgb Mt,Mb,Lt,Lb;
        internal readonly Spline Field;
        internal Column(int x,int w,int h)
        {
            U=(x+.5)/w;var m=Main.Evaluate(U);var l=Lower.Evaluate(U);
            MainY=m.pos;LowerY=l.pos;
            MainNorm=Math.Sqrt(1+Math.Pow(h/(double)w*m.slope,2));
            LowerNorm=Math.Sqrt(1+Math.Pow(h/(double)w*l.slope,2));
            Field=new(Y,BaseX.Select(s=>s.At(U)).ToArray());Mt=MT.At(U);Mb=MB.At(U);Lt=LT.At(U);Lb=LB.At(U);
        }
    }
    private readonly record struct Row(double V,double LeftX,double RightX,double LeftNorm,double RightNorm,Rgb RightColor)
    {
        internal static Row Create(int y,int w,int h)
        {
            double v=(y+.5)/h;var l=Left.Evaluate(v);var r=Right.Evaluate(v);
            return new(v,l.pos,r.pos,Math.Sqrt(1+Math.Pow(w/(double)h*l.slope,2)),
                Math.Sqrt(1+Math.Pow(w/(double)h*r.slope,2)),RR.At(v));
        }
    }
    private static Rgb Pixel(Column x,Row y,int w,int h)
    {
        Rgb c=x.Field.At(y.V);
        double dlft=(y.LeftX-x.U)*w/y.LeftNorm;
        var leftColor=c+new Rgb(-9,-5,-4)+new Rgb(10,8,7)*Clamp(dlft/260);
        c=Seam(Mix(c,leftColor,Smooth(dlft+.5)),dlft,.72);
        double dm=(y.V-x.MainY)*h/x.MainNorm;
        var mid=Mix(x.Mt,x.Mb,Smooth((y.V-x.MainY)/Math.Max(.05,x.LowerY-x.MainY)));
        c=Seam(Mix(c,mid,Smooth(dm+.5)),dm,.88);
        double dl=(y.V-x.LowerY)*h/x.LowerNorm;
        var bottom=Mix(x.Lt,x.Lb,Smooth((y.V-x.LowerY)/Math.Max(.05,1-x.LowerY)));
        c=Seam(Mix(c,bottom,Smooth(dl+.5)),dl,.68);
        double dr=(x.U-y.RightX)*w/y.RightNorm;
        var rc=y.RightColor+new Rgb(-9,-5,-4)*Clamp(dr/430);
        return Seam(Mix(c,rc,Smooth(dr+.5)),dr,.75);
    }
    private static int DitherIndex(int x,int y)
    {
        int b=0;
        for(int bit=0;bit<3;bit++){int xx=(x>>bit)&1,yy=(y>>bit)&1;b=4*b+((xx^yy)*2+yy);}
        return b;
    }
    private static int Packed(Rgb rgb,int x,int y)
    {
        double d=(DitherIndex(x,y)+.5)/64-.5;
        int Q(double n)=>Math.Clamp((int)Math.Floor(Math.Clamp(n,0,255)+.5+d),0,255);
        return unchecked((int)0xff000000)|(Q(rgb.R)<<16)|(Q(rgb.G)<<8)|Q(rgb.B);
    }
    private static readonly SemaphoreSlim RenderGate=new(1,1);
    private static Size cachedSize;
    private static byte[]? cachedPng;
    internal static async Task<byte[]> RenderAsync(Size size,CancellationToken cancel)
    {
        if(size.Width<1||size.Height<1||size.Width>8192||size.Height>8192||(long)size.Width*size.Height>34000000)
            throw new InvalidDataException("Unsupported native wallpaper size.");
        await RenderGate.WaitAsync(cancel);
        try
        {
            if(cachedPng!=null&&cachedSize==size)return cachedPng;
            var result=await Task.Run(()=>Render(size,cancel),cancel);
            cancel.ThrowIfCancellationRequested();
            cachedSize=size;cachedPng=result;return result;
        }
        finally{RenderGate.Release();}
    }
    private static byte[] Render(Size size,CancellationToken cancel)
    {
        int w=size.Width,h=size.Height;
        var cols=new Column[w];
        for(int x=0;x<w;x++){cancel.ThrowIfCancellationRequested();cols[x]=new(x,w,h);}
        using var bitmap=new Bitmap(w,h,PixelFormat.Format32bppPArgb);
        var data=bitmap.LockBits(new Rectangle(0,0,w,h),ImageLockMode.WriteOnly,PixelFormat.Format32bppPArgb);
        try
        {
            Parallel.For(0,h,new ParallelOptions{CancellationToken=cancel,MaxDegreeOfParallelism=Math.Min(4,Environment.ProcessorCount)},y=>
            {
                var row=Row.Create(y,w,h);var pixels=new int[w];
                for(int x=0;x<w;x++)pixels[x]=Packed(Pixel(cols[x],row,w,h),x,y);
                Marshal.Copy(pixels,0,IntPtr.Add(data.Scan0,y*data.Stride),w);
            });
        }
        finally{bitmap.UnlockBits(data);}
        cancel.ThrowIfCancellationRequested();
        using var output=new MemoryStream();bitmap.Save(output,ImageFormat.Png);return output.ToArray();
    }

    // Reference samples are from the actual approved first 3840x2160 PNG.
    // Small float/dither differences are allowed, a palette or curve change isn't.
    internal static bool Test()
    {
        (int x,int y,int r,int g,int b)[] probes=[
        (0,0,194,227,224),(3839,0,65,143,131),(0,2159,164,216,207),(3839,2159,59,144,132),
        (1920,1080,198,233,225),(600,700,216,240,237),(3200,1500,115,181,168),(1300,1950,157,211,202),
        (600,2119,145,204,194),(600,2121,144,203,192),(600,2123,143,202,192),
        (600,2061,183,214,208),(600,2063,165,217,209),(600,2065,166,219,211),
        (1300,1677,192,219,213),(1300,1679,169,204,197),(1300,1681,161,213,205),
        (1300,1920,195,228,222),(1300,1922,179,209,203),(1300,1924,164,215,206),
        (2500,1132,146,190,181),(2500,1134,126,188,178),(2500,1136,130,193,183),
        (2500,1626,179,215,208),(2500,1628,140,194,184),(2500,1630,136,196,185),
        (3500,944,85,159,146),(3500,946,78,144,132),(3500,948,109,175,163),
        (3500,1440,120,190,179),(3500,1442,120,190,179),(3500,1444,120,190,178),
        (568,150,182,218,215),(145,700,188,219,216),(3834,700,82,156,145),
        (3474,1400,123,189,178),(3068,2000,66,144,132)];
        int failures=0;
        foreach(var p in probes)
        {
            int v=Packed(Pixel(new Column(p.x,3840,2160),Row.Create(p.y,3840,2160),3840,2160),p.x,p.y);
            int err=Math.Max(Math.Abs(((v>>16)&255)-p.r),Math.Max(Math.Abs(((v>>8)&255)-p.g),Math.Abs((v&255)-p.b)));
            if(err>2){failures++;Console.Error.WriteLine($"Pressed Signature reference mismatch {p.x},{p.y}: {err}");}
        }
        Console.WriteLine($"Pressed Signature: {probes.Length-failures}/{probes.Length} 4K reference probes within 2 levels.");
        return failures==0;
    }
}
