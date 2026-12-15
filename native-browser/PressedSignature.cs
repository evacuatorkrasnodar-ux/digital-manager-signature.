using System.Drawing.Imaging;
using System.Runtime.InteropServices;

namespace Seyveo.Browser;

// V239 Silk Relief. Sampled reference colors, existing mathematical geometry.
// No pre-rendered wallpaper, GPU loop or network access.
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
    // RGB knots sampled from the user's original "Изысканные мятные волны" PNG.
    // The geometry and relief are independent of that reference's white lines.
    private static readonly Rgb[][] Base=[
        [new(224,239,238),new(189,219,216),new(179,213,210),new(159,202,199),new(150,193,190),new(127,176,173),new(103,158,154)],
        [new(215,234,233),new(214,234,234),new(213,233,233),new(207,232,229),new(182,217,214),new(140,189,185),new(104,162,156)],
        [new(209,232,233),new(229,242,242),new(228,242,241),new(200,227,224),new(168,208,204),new(155,199,193),new(138,187,183)],
        [new(211,233,233),new(225,240,239),new(215,236,234),new(216,237,236),new(204,230,227),new(185,220,215),new(164,206,202)],
        [new(211,233,232),new(225,240,240),new(215,236,236),new(216,237,236),new(204,230,227),new(185,220,215),new(164,206,202)]
    ];
    private static readonly Rgb[] MidTop=[new(211,233,232),new(225,240,240),new(214,235,234),new(193,223,221),new(169,208,205),new(151,196,190),new(137,187,183)];
    private static readonly Rgb[] MidBottom=[new(214,236,235),new(230,244,243),new(221,239,239),new(226,243,242),new(212,235,233),new(194,225,221),new(172,211,208)];
    private static readonly Rgb[] LowTop=[new(184,218,216),new(177,214,211),new(173,211,207),new(169,210,206),new(172,212,208),new(152,195,191),new(128,178,175)];
    private static readonly Rgb[] LowBottom=[new(180,216,214),new(153,198,196),new(132,180,177),new(105,157,156),new(92,146,145),new(82,136,135),new(73,127,126)];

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
    private static readonly Spline RR=new([0,.30,.55,.72,1],[new(103,158,155),new(112,168,162),new(150,197,193),new(107,160,158),new(73,127,127)]);
    // Narrow pearl rim followed by an asymmetric recessed shadow.
    // Three subpixel quadrature samples maintain the rim at oblique angles.
    private static Rgb Seam(Rgb c,double d,double strength,double depth,double unit)
    {
        if(d < -14*unit-1 || d > 170*unit+1)return c;
        static double G(double x)=>Math.Exp(-.5*x*x);
        double Profile(double offset)
        {
            double z=(d+offset)/unit;
            return .88*G((z+1.15)/1.12)+.10*G((z+2.6)/1.5)
                -.22*G((z-2.15)/1.55)-depth*.16*Smooth(z/2)*Math.Exp(-Math.Max(z,0)/17);
        }
        double shade=Math.Clamp((5*Profile(-.3872983346)+8*Profile(0)+5*Profile(.3872983346))/18*strength,-1,1);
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
        double unit=Math.Max(.65,Math.Min(w/3840d,h/2160d));
        Rgb c=x.Field.At(y.V);
        double dlft=(y.LeftX-x.U)*w/y.LeftNorm;
        var leftColor=c+new Rgb(-9,-5,-4)+new Rgb(10,8,7)*Clamp(dlft/260);
        c=Seam(Mix(c,leftColor,Smooth(dlft+.5)),-dlft,.95,1,unit);
        double dm=(y.V-x.MainY)*h/x.MainNorm;
        var mid=Mix(x.Mt,x.Mb,Smooth((y.V-x.MainY)/Math.Max(.05,x.LowerY-x.MainY)));
        c=Seam(Mix(c,mid,Smooth(dm+.5)),dm,1,1,unit);
        double dl=(y.V-x.LowerY)*h/x.LowerNorm;
        var bottom=Mix(x.Lt,x.Lb,Smooth((y.V-x.LowerY)/Math.Max(.05,1-x.LowerY)));
        c=Seam(Mix(c,bottom,Smooth(dl+.5)),dl,.83,.30,unit);
        c=Mix(c,Seam(c,dm,.72,.48,unit),Smooth(dl/8));
        double dr=(x.U-y.RightX)*w/y.RightNorm;
        var rc=y.RightColor+new Rgb(-9,-5,-4)*Clamp(dr/430);
        return Seam(Mix(c,rc,Smooth(dr+.5)),dr,.96,.65,unit);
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

    // Samples from the independently rendered V239 3840x2160 preview.
    // Allow small numerical differences between the renderers.
    internal static bool Test()
    {
        (int x,int y,int r,int g,int b)[] probes=[
        (0,0,224,241,240),(3839,0,103,158,154),(0,2159,183,217,215),
        (3839,2159,64,122,123),(1920,1080,203,229,226),(600,700,220,237,237),
        (3200,1500,153,195,191),(1300,1950,170,208,204),(600,2119,222,237,236),
        (600,2121,188,219,217),(600,2123,135,170,168),(600,2061,247,251,251),
        (600,2063,191,222,219),(600,2065,141,170,168),(1300,1677,247,251,251),
        (1300,1679,235,246,245),(1300,1681,153,168,167),(1300,1920,237,246,246),
        (1300,1922,240,248,248),(1300,1924,149,181,178),(2500,1132,244,249,249),
        (2500,1134,195,222,220),(2500,1136,115,139,137),(2500,1626,243,249,249),
        (2500,1628,204,229,226),(2500,1630,138,170,167),(3500,944,209,229,226),
        (3500,946,214,232,229),(3500,948,103,137,132),(3500,1440,122,173,170),
        (3500,1442,122,173,170),(3500,1444,122,172,170),(568,150,229,241,241),
        (145,700,233,243,244),(3834,700,155,195,191),(3474,1400,165,201,199),
        (3068,2000,117,159,159)];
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
