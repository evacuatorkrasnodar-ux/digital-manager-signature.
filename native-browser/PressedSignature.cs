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



// V240 Silver Mint: approved SVG geometry and palette, copied from the approved
// silver-mint-preview.html. Build static vector gradients once, without script,
// network, GPU loops or a stored raster wallpaper. Native dock samples those same
// gradient stops; its tiny pixel buffer is only a WinForms compositing surface.
internal static class SilverMint
{
    private const double W=1648,H=928;
    private static readonly double[][] Curves=[[0.454942662,-4.316559432,17.997210968,-58.632896197,96.991533957],[1.184324123,-1.603132823,1.157252561,-0.618964784,0.3367036],[0.954867583,-0.054408441,-1.835708249,3.335417328,-2.587618721,0.833744653],[-75.819756886,367.693594748,-656.362964802,519.834273356,-155.049440197]];
    private static readonly double[][][] Models=[[[238.75482,271.37113,267.3283],[105.65313,66.79483,92.23276],[-10.98711,-11.94291,11.11474],[-124.68874,-86.54072,-90.27816],[-157.69027,-88.45115,-105.80635],[-56.62257,-26.13789,-31.36621],[10.1325,27.97687,28.79608],[99.04126,70.36558,80.81559],[-107.7861,-57.61409,-78.67708],[-21.31103,-16.92773,-14.45553],[51.71214,11.6783,32.26669],[-84.83681,-40.92155,-50.78995],[-124.26356,-37.67627,-89.51226],[97.96082,95.71108,83.75158],[173.5559,106.3672,126.17679],[-82.68723,-57.87421,-65.68123],[22.47428,38.57501,41.92553],[285.07782,173.19564,204.35253],[-8.11239,-12.67562,-3.31862],[113.59258,53.07757,82.39941],[-10.92228,-9.59876,-14.29425],[16.88884,2.3146,9.39735],[24.69865,5.75949,14.8123],[15.33091,30.23603,21.90976],[30.49019,8.59763,19.41454],[-5.1065,-11.60959,-7.41977],[117.55674,65.04254,89.49497],[29.39039,5.17918,34.95717],[66.07536,23.59762,60.87534],[-13.29186,-6.76237,-6.16383],[9.24651,-10.95345,16.08491],[-47.1619,-37.54082,-27.64899],[-15.81118,-20.94585,-15.5634],[12.06592,0.15615,2.08532],[98.12338,43.60959,76.37573],[17.15163,24.11278,28.5954],[-2.12264,-7.57847,-0.78053],[18.11842,26.56657,20.17845],[25.73219,25.6782,22.5341],[2.68426,3.43014,0.64567],[13.60911,-2.6609,5.50396],[4.47256,0.02016,-5.45322],[46.9602,30.90165,35.98786],[-145.53881,-86.99038,-110.97706],[-190.5161,-125.19903,-131.53992],[48.6534,10.86244,19.60196],[168.68301,109.56491,145.66824],[114.38589,91.91597,102.75822],[-165.1872,-112.3629,-124.81389],[-50.36562,-10.30459,-43.29369],[-85.26166,8.2825,-43.52635],[0.21929,8.33364,6.47064],[8.39245,7.37388,13.91759],[10.30705,8.41481,10.67793],[-63.77286,-40.56844,-50.23789],[-48.6131,-31.0879,-36.86908],[34.46538,10.60661,23.44965],[6.9549,6.19935,-10.15826],[78.83032,30.5655,31.0197],[26.65351,15.20462,23.93701],[136.9477,66.16651,88.20694],[129.69575,74.38933,86.18023],[162.39458,76.69272,111.25609],[0.98286,21.5761,6.97078],[-125.80439,-46.8449,-54.75721],[-3.23907,-6.2724,-9.70139],[0.98844,0.38262,2.69196],[3.85861,2.71613,4.14515],[-9.14443,-7.33984,-4.67756],[-18.87885,-14.23753,-15.3303],[-4.12219,-1.39071,-3.06108],[-23.95401,-24.98994,-17.63744],[1.91541,-5.87648,-1.89526],[36.02592,21.51939,22.12549],[-22.82593,-23.94518,-32.7957],[-85.74153,-36.48369,-46.12006],[-37.81577,-13.20229,-19.55843],[-77.06723,-10.91728,-15.3536],[115.40545,59.83261,93.10545],[105.37433,50.0059,37.24484],[197.45826,80.985,90.5907]],[[149.25743,199.86233,180.81494],[0.30191,-0.10007,-0.29014],[-28.54884,-12.98423,-7.95706],[20.89192,12.28689,16.8095],[-8.63962,-8.46588,-10.78126],[2.35362,8.68809,-6.43425],[-26.43337,-16.97609,-23.47737],[27.86051,15.80846,21.33114],[-0.24142,-5.07043,-12.14249],[9.5765,11.10164,3.07541],[-25.62005,-23.20594,-10.30338],[24.78788,14.62199,22.97513],[-26.89105,-12.07227,-18.57971],[-4.6137,-1.50063,3.38996],[-1.50342,-3.95253,11.6289],[-12.20576,-7.39757,-13.60699],[14.09829,2.55268,7.36435],[23.09688,16.18991,15.54642],[-5.77363,-0.99017,-0.97168],[3.16832,7.33562,6.481],[27.82809,10.09203,20.80543],[-10.50674,-3.12698,-1.60243],[-14.40315,-4.97586,-3.19765],[-8.81937,5.79111,-1.18523],[-27.76894,-6.25901,-6.22399],[-16.78201,-6.67455,-2.02684],[-5.62005,-0.4086,-0.71088],[-13.78734,-6.72618,-5.22623],[-19.23166,-5.72647,-4.89656],[-30.02306,-14.51946,-17.27713],[-2.81264,-2.13942,5.83349],[-20.67931,-9.1435,-15.26137],[-4.75336,-6.35396,-6.48955],[-22.64457,-9.57291,-17.74754],[-4.9383,-4.99377,-0.11441],[21.99164,7.0221,19.67665]],[[127.10348,221.68719,190.79744],[34.95853,17.84404,11.61775],[13.13967,-2.42462,-7.28167],[-5.78674,0.41576,-4.9777],[5.531,9.02262,5.27469],[-22.23719,-6.49338,-8.72745],[-10.31358,-11.88166,5.07932],[11.18008,19.87941,21.04342],[2.6323,-4.46246,-0.23797],[-16.12366,-12.20137,-10.45789],[30.80993,14.52939,15.98308],[-40.68757,-25.06584,-24.0904],[21.26425,28.922,16.99208],[11.86745,6.53467,1.10339],[-51.50614,-29.21066,-32.70431],[-124.95752,-57.54015,-72.78607],[-32.62169,3.4619,-11.09132],[42.25326,30.65555,23.4236],[-32.72821,-20.89205,-29.60634],[-103.24281,-51.09943,-64.8315],[155.30905,82.78419,103.84447],[-31.47842,-35.55034,-35.31503],[37.9329,32.27648,38.78824],[-32.23569,-20.56367,-22.94817],[-8.78328,-5.8252,-8.04829],[7.55196,8.17826,1.02236],[49.65956,57.24181,61.47894],[-34.51777,-23.73605,-30.47112],[45.4955,39.99937,54.46471],[14.64911,22.66577,9.9379],[11.02862,-5.9304,7.39455],[-10.81705,-4.56421,-24.77206],[11.79922,8.58384,10.8523],[-22.53654,-12.89905,-9.77793],[-30.47155,-27.89709,-36.47647],[16.36058,13.09014,12.14819],[9.70174,2.94926,8.42778],[-12.1967,-5.4532,-10.23318],[-3.07911,10.31737,7.63602],[6.1901,-7.87285,-8.78952],[22.94239,22.00164,23.74217],[-41.00527,-11.47519,-15.04081],[26.73203,14.18626,23.76736],[-70.9857,-38.30215,-43.39828],[-19.87658,6.96721,-22.79846],[26.68025,1.60399,27.10718],[10.37963,6.60497,-13.83959],[-28.89814,-6.36372,-9.03459],[45.12646,11.83077,20.1444],[47.19935,34.54381,32.73946],[-10.73449,-9.03794,-12.23771],[1.25026,0.28951,1.08207],[1.87875,0.33031,1.51942],[1.01248,0.83728,0.42689],[-5.33137,-6.01975,-5.16754],[-3.27424,-7.02372,-3.89262],[14.81278,15.30811,12.69159],[0.59585,5.59568,0.14011],[10.56089,12.13326,8.26335],[15.59359,10.86722,10.32952],[-33.96772,-26.60107,-22.20416],[-6.58576,-7.91094,-4.75861],[-19.12251,-36.8,-14.6004],[28.57128,16.09507,14.21574],[39.20157,30.50563,32.84994],[-49.4685,-25.24456,-34.44033]],[[276.36938,310.23831,284.66972],[-13.704,-5.11513,-7.3578],[-24.30511,-13.7466,-15.33398],[-27.01468,-18.73849,-18.49142],[-22.22184,-19.19773,-16.85315],[-10.41634,-14.68623,-10.63147],[22.29761,10.29052,12.44938],[21.17062,11.48177,12.39805],[13.7244,8.92881,8.28686],[0.33034,2.1765,0.26385],[-18.57419,-8.92146,-11.40478],[-27.67154,-17.74558,-17.4127],[-12.33473,-8.5326,-7.26503],[7.68729,4.3896,5.98055],[32.00999,20.98363,22.04245],[21.34655,16.43609,14.60871],[-3.8204,-1.82158,-2.99177],[-32.31636,-23.0675,-22.67884],[-10.35254,-8.80417,-8.35642],[21.41841,16.46182,14.422],[-0.84298,-2.21468,1.85244],[-12.21396,-7.82499,-10.02408],[-3.13967,-4.03867,-4.12211],[2.95755,4.32736,4.24835],[-4.36334,-16.00651,-7.92394],[-2.37032,-10.59267,-5.72775],[0.66518,10.915,5.66094],[33.72897,5.80833,17.34172],[-2.63795,-11.86152,-6.52756],[3.41993,12.83767,6.83268],[6.68242,-6.57811,0.66774],[30.89511,15.73236,20.06356],[-38.19789,-23.98249,-25.71619],[7.85786,1.89191,2.91831],[23.75939,10.23746,15.36033],[-31.24675,-18.73659,-22.16586],[2.61927,-4.56412,-5.73777],[-3.79674,7.18845,-1.90107],[0.36935,-1.45059,-0.24555],[-20.92429,-11.98108,-11.39517],[-10.87613,-11.95546,-4.92106],[-7.22245,5.94464,1.38351],[21.91937,4.22335,12.93895],[9.17799,10.36081,14.02875],[15.82083,9.76172,10.13951],[21.70179,10.11703,15.50369],[34.4873,24.34441,23.95377],[2.22007,3.06889,3.52745],[14.55537,9.07144,11.88624],[34.01022,21.13293,20.99035],[-6.3049,-0.92687,-1.34698]],[[57.93911,195.9182,158.25757],[7.22174,1.19531,-3.9581],[-17.91232,-29.41494,-26.6984],[-64.17778,-68.01345,-54.80807],[-50.13342,-48.53277,-36.16036],[82.88637,72.8657,64.13315],[-47.79739,-36.72673,-40.46839],[-13.67138,-32.53603,-19.50166],[69.24113,30.94378,43.97637],[74.70292,50.74731,56.99184],[-25.17385,6.35073,0.48253],[-8.62695,19.00263,-2.91957],[-47.13144,-44.61352,-37.96756],[-10.11828,-15.56955,-3.48651],[86.01045,63.05813,63.61392],[-1.99856,12.33336,-2.54233],[43.87998,2.04781,11.05013],[1.71687,-28.96155,4.11653],[-116.6465,-66.96126,-61.14305],[16.30322,-11.11769,-4.74922],[-78.5024,-29.33773,-36.87423],[-23.17947,-13.44859,-17.91109],[-19.59449,-5.81088,-9.34989],[24.40284,7.40221,11.80948],[-59.21253,-14.51302,-25.47451],[-21.74862,-2.78118,-6.95857],[34.80351,9.64379,16.19057],[29.27796,19.51477,20.451],[38.46111,22.09245,25.60925],[-17.3678,-14.73765,-16.28718],[27.83942,20.70744,11.40109],[9.28858,7.35907,7.37776],[-11.21386,-11.3173,-4.86981],[27.21959,18.94395,30.56963],[-12.57409,-9.43872,-12.30568],[26.15337,21.2973,32.36659],[-25.061,-22.05463,-24.44933],[14.97112,10.45803,14.96525],[45.01281,22.14148,39.3213],[-60.1996,-25.40163,-48.58237],[44.05419,14.9333,28.10976],[115.4311,50.4939,74.48624],[-78.67578,-35.76613,-28.63886],[36.0807,22.85464,15.42395],[107.00621,62.29636,68.09315],[-5.89123,-18.13386,-33.05798],[77.44051,47.68686,61.40261],[82.28919,35.67004,36.24671],[37.61978,5.53437,28.7415],[13.86135,16.49361,18.33045],[63.57577,47.65876,53.60492],[-6.44876,-16.64258,-10.11255],[-11.97398,-20.35536,-18.73483],[9.06514,25.84529,22.04233],[22.1558,9.70171,19.21125],[18.2029,27.9039,24.51967],[-21.67218,-16.89301,-32.45848],[-20.32276,-17.54239,-16.27784],[-47.59329,-27.78554,-42.21495],[26.73566,17.45811,28.95343],[34.74008,29.19335,17.82859],[59.21128,22.7433,35.76986],[-6.74264,33.72578,22.38677],[-25.92933,-25.29734,-21.1907],[64.88595,26.04816,47.91727],[-89.49936,-64.30287,-79.45909]],[[97.84422,209.54341,158.72271],[6.85698,-5.64497,-13.24387],[-119.2404,-81.40535,-86.07593],[-133.98967,-96.09571,-100.634],[201.3464,114.23779,131.4318],[-114.25136,-72.21559,-85.19564],[12.49411,8.39695,21.31401],[66.58845,31.36486,38.11278],[-21.78089,-18.31413,-11.50596],[-94.13344,-54.91587,-51.94268],[196.58884,148.16945,159.37498],[-21.632,-16.24288,-0.89597],[53.88919,24.23028,31.76469],[12.64723,-0.08211,1.526],[-91.19334,-55.57685,-59.89224],[-48.60114,-34.01107,-22.65734],[19.20205,11.57155,14.56374],[23.0434,11.67586,0.6697],[-45.31683,-31.88344,-31.42728],[-10.82261,8.61184,3.57435],[-6.13423,-7.80271,-27.21742],[31.58898,27.81281,31.99386],[-58.05566,-46.89625,-52.79054],[3.75901,-7.80665,-6.27185],[78.48801,52.64123,61.80798],[-42.77882,-42.3288,-48.68273],[-79.82975,-39.61763,-46.61245],[-15.32162,-3.73251,0.52731],[-94.77905,-49.05518,-60.52235],[87.06591,41.1792,39.74643],[-19.77063,-23.93397,-25.82124],[48.93048,18.63496,17.69476],[-11.96198,-0.37494,5.8216],[20.34653,13.11712,22.35477],[107.45389,68.00385,78.27208],[-44.15543,-9.23801,-7.41245]]];
    private static readonly int[][] Active=[[0,1,2,3],[0],[1,2,3],[1,2],[1,2,3],[3]];
    private static readonly double[] Widths=[3,9,24,65,140],Scale=[0.42004832,0.5049886,0.47839306],Offset=[138.45537509,112.74089121,123.01533952];
    private static readonly double[][] Derivatives=Curves.Select(c=>c.Skip(1).Select((v,i)=>v*(i+1)).ToArray()).ToArray();
    private const string Template="""
<svg id="scene" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1648 928" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs id="defs"><clipPath id="upper"><path d="M0.000 422.187 C9.201 399.821 18.403 379.015 27.604 359.527 C36.805 340.039 46.007 321.870 55.208 304.804 C64.409 287.739 73.611 271.779 82.812 256.739 C92.013 241.699 101.215 227.579 110.416 214.222 C119.617 200.865 128.819 188.272 138.020 176.314 C147.221 164.356 156.423 153.033 165.624 142.246 C174.825 131.459 184.027 121.207 193.228 111.420 C202.429 101.632 211.631 92.308 220.832 83.405 C230.033 74.503 239.235 66.021 248.436 57.945 C257.637 49.869 266.839 42.199 276.040 34.948 C285.241 27.698 294.443 20.867 303.644 14.497 C312.845 8.128 322.047 2.220 331.248 -3.156 L0 -10 Z"/></clipPath><clipPath id="main"><path d="M0.000 1099.053 C45.778 1057.728 91.556 1018.883 137.333 982.218 C183.111 945.552 228.889 911.065 274.667 878.515 C320.444 845.965 366.222 815.351 412.000 786.492 C457.778 757.633 503.556 730.530 549.333 705.059 C595.111 679.589 640.889 655.752 686.667 633.488 C732.444 611.224 778.222 590.531 824.000 571.411 C869.778 552.290 915.556 534.741 961.333 518.822 C1007.111 502.904 1052.889 488.616 1098.667 476.079 C1144.444 463.541 1190.222 452.755 1236.000 443.898 C1281.778 435.042 1327.556 428.115 1373.333 423.360 C1419.111 418.604 1464.889 416.019 1510.667 415.906 C1556.444 415.792 1602.222 418.149 1648.000 423.338 L1648 1200 H0 Z"/></clipPath><clipPath id="low"><path d="M0.000 886.117 C45.778 884.715 91.556 879.405 137.333 871.758 C183.111 864.111 228.889 854.121 274.667 842.958 C320.444 831.795 366.222 819.453 412.000 806.762 C457.778 794.072 503.556 781.027 549.333 768.183 C595.111 755.338 640.889 742.688 686.667 730.571 C732.444 718.454 778.222 706.866 824.000 695.992 C869.778 685.119 915.556 674.956 961.333 665.599 C1007.111 656.241 1052.889 647.686 1098.667 640.001 C1144.444 632.315 1190.222 625.495 1236.000 619.642 C1281.778 613.789 1327.556 608.899 1373.333 605.171 C1419.111 601.444 1464.889 598.873 1510.667 597.818 C1556.444 596.762 1602.222 597.217 1648.000 599.761 L1648 1200 H0 Z"/></clipPath><clipPath id="right"><path d="M1219.520 932.129 C1231.422 925.032 1243.324 916.238 1255.227 906.258 C1267.129 896.278 1279.031 885.111 1290.933 873.144 C1302.836 861.176 1314.738 848.406 1326.640 835.093 C1338.542 821.780 1350.444 807.922 1362.347 793.652 C1374.249 779.382 1386.151 764.698 1398.053 749.605 C1409.956 734.512 1421.858 719.010 1433.760 702.976 C1445.662 686.942 1457.564 670.376 1469.467 653.027 C1481.369 635.679 1493.271 617.549 1505.173 598.261 C1517.076 578.973 1528.978 558.526 1540.880 536.418 C1552.782 514.309 1564.684 490.539 1576.587 464.477 C1588.489 438.414 1600.391 410.060 1612.293 378.657 C1624.196 347.253 1636.098 312.801 1648.000 274.415 L1648 1100 H1100 Z"/></clipPath><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient><mask id="crossfade" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1"><rect width="1" height="1" fill="url(#fade)"/></mask></defs><g id="s0"/><g clip-path="url(#low)"><g id="s3"/></g><g clip-path="url(#main)"><g id="s2"/><g clip-path="url(#low)"><g id="s4"/></g></g><g clip-path="url(#upper)"><g id="s1"/></g><g clip-path="url(#right)"><g id="s5"/></g><defs><linearGradient id="rim0" gradientUnits="userSpaceOnUse" x1="0" y1="415" x2="325" y2="0"><stop stop-color="#e1fff6" stop-opacity=".03"/><stop offset=".5" stop-color="#e0fff8" stop-opacity=".65"/><stop offset="1" stop-color="#e2fff7" stop-opacity=".85"/></linearGradient><linearGradient id="rim1" gradientUnits="userSpaceOnUse" x1="208" y1="928" x2="1648" y2="423.338"><stop stop-color="#d9fff3" stop-opacity=".14"/><stop offset=".32" stop-color="#dffff6" stop-opacity=".50"/><stop offset=".75" stop-color="#e3fff8" stop-opacity=".76"/><stop offset="1" stop-color="#dcfff4" stop-opacity=".43"/></linearGradient><linearGradient id="rim2" gradientUnits="userSpaceOnUse" x1="0" y1="887" x2="1648" y2="599.761"><stop stop-color="#d8fff3" stop-opacity=".15"/><stop offset=".55" stop-color="#e3fff9" stop-opacity=".48"/><stop offset="1" stop-color="#e0fff4" stop-opacity=".38"/></linearGradient><linearGradient id="rim3" gradientUnits="userSpaceOnUse" x1="1230" y1="928" x2="1648" y2="275"><stop stop-color="#ddfff7" stop-opacity=".12"/><stop offset=".35" stop-color="#e0fff6" stop-opacity=".72"/><stop offset=".72" stop-color="#d8fff4" stop-opacity=".48"/><stop offset="1" stop-color="#d8fff4" stop-opacity=".08"/></linearGradient></defs><path d="M0.000 422.187 C9.201 399.821 18.403 379.015 27.604 359.527 C36.805 340.039 46.007 321.870 55.208 304.804 C64.409 287.739 73.611 271.779 82.812 256.739 C92.013 241.699 101.215 227.579 110.416 214.222 C119.617 200.865 128.819 188.272 138.020 176.314 C147.221 164.356 156.423 153.033 165.624 142.246 C174.825 131.459 184.027 121.207 193.228 111.420 C202.429 101.632 211.631 92.308 220.832 83.405 C230.033 74.503 239.235 66.021 248.436 57.945 C257.637 49.869 266.839 42.199 276.040 34.948 C285.241 27.698 294.443 20.867 303.644 14.497 C312.845 8.128 322.047 2.220 331.248 -3.156" fill="none" stroke="url(#rim0)" stroke-width="0.86"/><path d="M206.000 928.824 C244.591 899.700 283.181 872.035 321.772 845.698 C360.363 819.360 398.953 794.351 437.544 770.571 C476.135 746.790 514.725 724.239 553.316 702.848 C591.907 681.456 630.497 661.225 669.088 642.115 C707.679 623.005 746.269 605.017 784.860 588.142 C823.451 571.268 862.041 555.507 900.632 540.882 C939.223 526.257 977.813 512.768 1016.404 500.467 C1054.995 488.167 1093.585 477.056 1132.176 467.217 C1170.767 457.378 1209.357 448.811 1247.948 441.631 C1286.539 434.450 1325.129 428.655 1363.720 424.391 C1402.311 420.126 1440.901 417.392 1479.492 416.362 C1518.083 415.333 1556.673 416.008 1595.264 418.593 C1612.843 419.771 1630.421 421.345 1648.000 423.338" fill="none" stroke="url(#rim1)" stroke-width="0.92"/><path d="M0.000 886.117 C41.658 884.841 83.316 880.324 124.973 873.764 C166.631 867.204 208.289 858.598 249.947 848.863 C291.604 839.129 333.262 828.264 374.920 816.946 C416.578 805.628 458.236 793.855 499.893 782.103 C541.551 770.352 583.209 758.619 624.867 747.219 C666.524 735.819 708.182 724.750 749.840 714.201 C791.498 703.653 833.156 693.624 874.813 684.219 C916.471 674.813 958.129 666.030 999.787 657.929 C1041.444 649.827 1083.102 642.405 1124.760 635.714 C1166.418 629.024 1208.076 623.063 1249.733 617.915 C1291.391 612.768 1333.049 608.431 1374.707 605.060 C1416.364 601.689 1458.022 599.281 1499.680 598.100 C1549.120 596.699 1598.560 597.014 1648.000 599.761" fill="none" stroke="url(#rim2)" stroke-width="0.72"/><path d="M1229.408 925.852 C1241.036 918.037 1252.663 908.749 1264.291 898.433 C1275.918 888.118 1287.546 876.774 1299.173 864.732 C1310.801 852.691 1322.428 839.951 1334.056 826.728 C1345.684 813.504 1357.311 799.797 1368.939 785.705 C1380.566 771.613 1392.194 757.136 1403.821 742.258 C1415.449 727.379 1427.076 712.099 1438.704 696.284 C1450.332 680.469 1461.959 664.121 1473.587 646.990 C1485.214 629.860 1496.842 611.947 1508.469 592.890 C1520.097 573.832 1531.724 553.629 1543.352 531.802 C1554.980 509.975 1566.607 486.523 1578.235 460.853 C1589.862 435.183 1601.490 407.295 1613.117 376.478 C1624.745 345.661 1636.372 311.915 1648.000 274.415" fill="none" stroke="url(#rim3)" stroke-width="0.9"/></svg>
""";
    private static double Clamp(double x,double min=0,double max=1)=>Math.Clamp(x,min,max);
    private static double Poly(double[] c,double z){double v=0;for(int i=c.Length-1;i>=0;i--)v=v*z+c[i];return v;}
    private static double Distance(int k,double x,double y)
    {
        double z=k==0?Clamp(x,0,.199):k==3?Clamp(x,.75,1):x;
        double s=Poly(Derivatives[k],z),v=Poly(Curves[k],z)+(x-z)*s;
        return (y-v)*H/Math.Sqrt(1+Math.Pow(s*H/W,2));
    }
    private readonly record struct Rgb(double R,double G,double B)
    {
        internal static Rgb Mix(Rgb a,Rgb b,double t)=>new(a.R+(b.R-a.R)*t,a.G+(b.G-a.G)*t,a.B+(b.B-a.B)*t);
        internal int Packed=>unchecked((int)0xff000000)|(Q(R)<<16)|(Q(G)<<8)|Q(B);
        internal string Hex=>$"#{Q(R):x2}{Q(G):x2}{Q(B):x2}";
        private static int Q(double n)=>(int)Math.Floor(Clamp(n,0,255)+.5);
    }
    private static Rgb ColorAt(int r,double x,double y)
    {
        double X=2*x/W-1,Y=2*y/H-1;
        Span<double> p=stackalloc double[6],q=stackalloc double[6];
        p[0]=q[0]=1;
        for(int i=1;i<=5;i++){p[i]=p[i-1]*X;q[i]=q[i-1]*Y;}
        Span<double> a=stackalloc double[81];int n=0;
        for(int i=0;i<6;i++)for(int j=0;j<6-i;j++)a[n++]=p[i]*q[j];
        foreach(int k in Active[r])
        {
            double d=Math.Abs(Distance(k,x/W,y/H));
            foreach(double w in Widths){double v=Math.Exp(-d/w);a[n++]=v;a[n++]=v*X;a[n++]=v*Y;}
        }
        double rr=0,gg=0,bb=0;
        for(int i=0;i<n;i++){var m=Models[r][i];rr+=a[i]*m[0];gg+=a[i]*m[1];bb+=a[i]*m[2];}
        double Q(double v,int k)=>Math.Floor(Clamp(Clamp(v,0,255)*Scale[k]+Offset[k],0,255)+.5);
        return new(Q(rr,0),Q(gg,1),Q(bb,2));
    }
    private static string F(double v,string fmt="0.#####")=>v.ToString(fmt,System.Globalization.CultureInfo.InvariantCulture);
    private static double[] Positions(int r,double y,int x0,int x1)
    {
        var xs=new List<double>{x0,x1};
        for(int x=x0+24;x<x1;x+=24)xs.Add(x);
        foreach(int k in Active[r])
        {
            double last=x0,dl=Distance(k,last/W,y/H);
            for(int x=x0+16;x<=x1+16;x+=16)
            {
                double xx=Math.Min(x,x1),d=Distance(k,xx/W,y/H);
                if(dl*d<0)
                {
                    double l=last,h=xx;
                    for(int j=0;j<12;j++){double mid=(l+h)/2;if(Distance(k,mid/W,y/H)*dl>0)l=mid;else h=mid;}
                    double m=(l+h)/2;
                    foreach(int s in new[]{-45,-22,-10,-4,0,4,10,22,45})if(m+s>x0&&m+s<x1)xs.Add(m+s);
                }
                last=xx;dl=d;if(xx==x1)break;
            }
        }
        xs.Sort();return xs.ToArray();
    }
    private sealed class GradientRow
    {
        internal readonly double Y;
        internal readonly double[] X;
        internal readonly Rgb[] Colors;
        internal GradientRow(int r,double y,int x0,int x1)
        {
            Y=y;
            var raw=Positions(r,y,x0,x1);
            Colors=raw.Select(x=>ColorAt(r,x,y)).ToArray();
            X=raw.Select(x=>x0+Math.Round((x-x0)/(x1-x0),5,MidpointRounding.AwayFromZero)*(x1-x0)).ToArray();
        }
        internal Rgb Sample(double x)
        {
            if(x<=X[0])return Colors[0];if(x>=X[^1])return Colors[^1];
            int i=Array.BinarySearch(X,x);
            if(i>=0)return Colors[i];
            i=~i;
            return Rgb.Mix(Colors[i-1],Colors[i],Clamp((x-X[i-1])/Math.Max(1e-10,X[i]-X[i-1])));
        }
    }
    private sealed class Layer
    {
        private readonly int id,x0,x1,y0,y1;
        private readonly GradientRow[] rows;
        internal Layer(int r,int a,int b,int c,int d)
        {
            id=r;x0=a;x1=b;y0=c;y1=d;
            var ys=new List<int>{y0};for(int y=y0+4;y<y1;y+=4)ys.Add(y);ys.Add(y1);
            rows=ys.Select(y=>new GradientRow(r,y,x0,x1)).ToArray();
        }
        internal bool Contains(double x,double y)=>x>=x0&&x<=x1&&y>=y0&&y<=y1;
        internal Rgb Sample(double x,double y)
        {
            int i=Math.Clamp((int)Math.Floor((y-y0)/4),0,rows.Length-2);
            return Rgb.Mix(rows[i].Sample(x),rows[i+1].Sample(x),Clamp((y-rows[i].Y)/(rows[i+1].Y-rows[i].Y)));
        }
        internal string Markup(System.Text.StringBuilder defs)
        {
            var g=new System.Text.StringBuilder();
            for(int j=0;j<rows.Length;j++)
            {
                var row=rows[j];string name=$"g{id}_{j}";
                defs.Append($"<linearGradient id=\"{name}\" gradientUnits=\"userSpaceOnUse\" x1=\"{x0}\" y1=\"0\" x2=\"{x1}\" y2=\"0\">");
                for(int i=0;i<row.X.Length;i++)defs.Append($"<stop offset=\"{F((row.X[i]-x0)/(x1-x0),"F5")}\" stop-color=\"{row.Colors[i].Hex}\"/>");
                defs.Append("</linearGradient>");
                if(j==0)continue;
                double top=rows[j-1].Y,h=row.Y-top;
                string rect=$"<rect x=\"{x0}\" y=\"{F(top)}\" width=\"{x1-x0}\"";
                g.Append(rect+$" height=\"{F(h+1.6)}\" shape-rendering=\"crispEdges\" fill=\"url(#{name})\"/>");
                g.Append(rect+$" height=\"{F(h)}\" shape-rendering=\"crispEdges\" fill=\"url(#g{id}_{j-1})\" mask=\"url(#crossfade)\"/>");
            }
            return g.ToString();
        }
    }
    private sealed class Design
    {
        private readonly Layer[] layers=[new(0,0,1648,0,928),new(1,0,350,0,430),new(2,180,1648,410,928),new(3,0,410,810,928),new(4,180,1648,590,928),new(5,1200,1648,270,928)];
        internal readonly byte[] Svg;
        internal Design()
        {
            var defs=new System.Text.StringBuilder();
            string svg=Template;
            for(int i=0;i<layers.Length;i++)svg=svg.Replace($"<g id=\"s{i}\"/>",$"<g id=\"s{i}\">{layers[i].Markup(defs)}</g>",StringComparison.Ordinal);
            svg=svg.Replace("</mask></defs>","</mask>"+defs+"</defs>",StringComparison.Ordinal);
            Svg=System.Text.Encoding.UTF8.GetBytes(svg);
        }
        private Rgb Blend(Rgb color,int r,double x,double y,double coverage)=>layers[r].Contains(x,y)?Rgb.Mix(color,layers[r].Sample(x,y),Clamp(coverage)):color;
        private readonly record struct Stop(double T,Rgb Color,double Alpha);
        private static readonly Stop[][] Rims=[
            [new(0,new(225,255,246),.03),new(.5,new(224,255,248),.65),new(1,new(226,255,247),.85)],
            [new(0,new(217,255,243),.14),new(.32,new(223,255,246),.50),new(.75,new(227,255,248),.76),new(1,new(220,255,244),.43)],
            [new(0,new(216,255,243),.15),new(.55,new(227,255,249),.48),new(1,new(224,255,244),.38)],
            [new(0,new(221,255,247),.12),new(.35,new(224,255,246),.72),new(.72,new(216,255,244),.48),new(1,new(216,255,244),.08)]];
        private static readonly (double x0,double y0,double x1,double y1,double width,double minX,double maxX)[] RimGeometry=[
            (0,415,325,0,.86,0,331.248),(208,928,1648,423.338,.92,206,1648),
            (0,887,1648,599.761,.72,0,1648),(1230,928,1648,275,.9,1229.408,1648)];
        internal Rgb Pixel(double x,double y,double zoom)
        {
            x=Clamp(x,0,W);y=Clamp(y,0,H);
            Span<double> d=stackalloc double[4];
            for(int k=0;k<4;k++)d[k]=Distance(k,x/W,y/H);
            var c=layers[0].Sample(x,y);
            double low=Clamp(d[2]*zoom+.5),main=Clamp(d[1]*zoom+.5);
            c=Blend(c,3,x,y,low);
            c=Blend(c,2,x,y,main);
            c=Blend(c,4,x,y,low*main);
            c=Blend(c,1,x,y,.5-d[0]*zoom);
            c=Blend(c,5,x,y,.5+d[3]*zoom);
            for(int k=0;k<4;k++)
            {
                var g=RimGeometry[k];if(x<g.minX||x>g.maxX)continue;
                double w=g.width*zoom,coverage=Clamp((w+1)/2-Math.Abs(d[k])*zoom,0,Math.Min(1,w));
                if(coverage<=0)continue;
                double dx=g.x1-g.x0,dy=g.y1-g.y0,t=Clamp(((x-g.x0)*dx+(y-g.y0)*dy)/(dx*dx+dy*dy));
                var stops=Rims[k];int i=1;while(i<stops.Length-1&&t>stops[i].T)i++;
                var a=stops[i-1];var b=stops[i];double z=Clamp((t-a.T)/(b.T-a.T));
                c=Rgb.Mix(c,Rgb.Mix(a.Color,b.Color,z),coverage*(a.Alpha+(b.Alpha-a.Alpha)*z));
            }
            return c;
        }
    }
    private static readonly Lazy<Design> Artwork=new(()=>new Design(),LazyThreadSafetyMode.ExecutionAndPublication);
    internal static Task<(byte[] svg,byte[] strip)> RenderAsync(Size size,int dockHeight,CancellationToken cancel)
    {
        if(size.Width<1||size.Height<1||size.Width>8192||size.Height>8192||(long)size.Width*size.Height>34000000)throw new InvalidDataException("Unsupported Silver Mint size.");
        return Task.Run(()=>
        {
            cancel.ThrowIfCancellationRequested();
            var design=Artwork.Value;
            int w=size.Width,h=size.Height,dh=Math.Clamp(dockHeight,1,h);
            double zoom=Math.Max(w/W,h/H);
            using var bitmap=new Bitmap(w,dh,PixelFormat.Format32bppPArgb);
            var bits=bitmap.LockBits(new Rectangle(0,0,w,dh),ImageLockMode.WriteOnly,PixelFormat.Format32bppPArgb);
            try
            {
                var pixels=new int[w];
                for(int y=0;y<dh;y++)
                {
                    cancel.ThrowIfCancellationRequested();
                    double sy=(h-dh+y+.5-h/2d)/zoom+H/2;
                    for(int x=0;x<w;x++)pixels[x]=design.Pixel((x+.5-w/2d)/zoom+W/2,sy,zoom).Packed;
                    Marshal.Copy(pixels,0,IntPtr.Add(bits.Scan0,y*bits.Stride),w);
                }
            }
            finally{bitmap.UnlockBits(bits);}
            using var output=new MemoryStream();bitmap.Save(output,ImageFormat.Png);
            return (design.Svg,output.ToArray());
        },cancel);
    }
    internal static bool Test()
    {
        (int layer,int x,int y,int r,int g,int b)[] probes=[(0,0,0,138,175,164),(0,824,400,214,229,228),(0,1648,0,150,180,178),(1,100,100,214,228,228),(2,1000,600,209,228,225),(3,200,900,183,209,206),(4,1000,850,156,185,182),(5,1580,850,153,182,180),(5,1648,500,172,203,199),(2,1450,450,173,203,199)];
        foreach(var p in probes)
        {
            if(ColorAt(p.layer,p.x,p.y).Packed!=(unchecked((int)0xff000000)|(p.r<<16)|(p.g<<8)|p.b))
            {Console.Error.WriteLine($"Silver Mint color mismatch: {p.layer}/{p.x}/{p.y}");return false;}
        }
        string svg=System.Text.Encoding.UTF8.GetString(Artwork.Value.Svg);
        using var reader=System.Xml.XmlReader.Create(new StringReader(svg),new System.Xml.XmlReaderSettings{DtdProcessing=System.Xml.DtdProcessing.Prohibit,XmlResolver=null});
        int paths=0,gradients=0;
        while(reader.Read())if(reader.NodeType==System.Xml.XmlNodeType.Element)
        {
            if(reader.LocalName is "script" or "image" or "foreignObject")return false;
            if(reader.LocalName=="path")paths++;
            if(reader.LocalName=="linearGradient")gradients++;
        }
        bool ok=paths==8&&gradients==761;
        Console.WriteLine($"Silver Mint: {probes.Length} approved palette probes; {paths} vector paths; {gradients} gradients; no raster assets or script.");
        return ok;
    }
}
