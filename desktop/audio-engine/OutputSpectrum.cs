using System.Numerics;
namespace SEYVEO.Audio;

// Fixed double-buffered blocks; audio thread writes only, control thread copies
// and transforms a stable block. No FFT, locks, or per-frame allocation in Push.
internal sealed class OutputSpectrum
{
    private const int N=8192;
    private readonly float[][] blocks={new float[N*2],new float[N*2]};
    private readonly int[] generation=new int[2];
    private readonly float[] snapshot=new float[N*2];
    private readonly Complex[] left=new Complex[N],right=new Complex[N];
    private readonly double[] window=new double[N];
    private readonly int rate;
    private int slot,position,published=-1;
    private int lastSlot=-1,lastGeneration;
    private float?[] cached=new float?[Program.Bands.Length];
    public OutputSpectrum(int rate)
    {
        this.rate=rate;
        for(int i=0;i<N;i++)window[i]=.5-.5*Math.Cos(2*Math.PI*i/N);
        generation[0]=1;
    }
    public void Push(float l,float r)
    {
        blocks[slot][position++]=l;blocks[slot][position++]=r;
        if(position!=N*2)return;
        Interlocked.Increment(ref generation[slot]); // completed, even
        Volatile.Write(ref published,slot);
        slot^=1;position=0;
        Interlocked.Increment(ref generation[slot]); // being written, odd
    }
    private static void Fft(Complex[] a)
    {
        for(int i=1,j=0;i<N;i++)
        {
            int bit=N>>1;for(; (j&bit)!=0;bit>>=1)j^=bit;j^=bit;
            if(i<j)(a[i],a[j])=(a[j],a[i]);
        }
        for(int len=2;len<=N;len*=2)
        {
            var step=Complex.FromPolarCoordinates(1,-2*Math.PI/len);
            for(int i=0;i<N;i+=len)
            {
                Complex w=Complex.One;
                for(int j=0;j<len/2;j++)
                {
                    var u=a[i+j];var v=a[i+j+len/2]*w;
                    a[i+j]=u+v;a[i+j+len/2]=u-v;w*=step;
                }
            }
        }
    }
    public float?[] Read()
    {
        int i=Volatile.Read(ref published);
        if(i<0)return cached;
        int g=Volatile.Read(ref generation[i]);
        if((g&1)!=0 || (i==lastSlot && g==lastGeneration))return cached;
        Array.Copy(blocks[i],snapshot,snapshot.Length);
        Thread.MemoryBarrier();
        if(g!=Volatile.Read(ref generation[i]))return cached;
        for(int k=0;k<N;k++){left[k]=snapshot[2*k]*window[k];right[k]=snapshot[2*k+1]*window[k];}
        Fft(left);Fft(right);
        var values=new float?[Program.Bands.Length];
        double span=Math.Pow(2,1.0/6);
        for(int b=0;b<values.Length;b++)
        {
            double hz=Program.Bands[b];
            if(hz*span>=rate*.5)continue;
            int lo=Math.Max(1,(int)Math.Ceiling(hz/span*N/rate));
            int hi=Math.Min(N/2-1,(int)Math.Floor(hz*span*N/rate));
            if(lo>hi)continue;
            double power=0;
            for(int k=lo;k<=hi;k++)
            {
                double l=left[k].Magnitude,r=right[k].Magnitude;
                power=Math.Max(power,(l*l+r*r)*8/(N*(double)N)); // Hann peak amplitude, stereo mean power
            }
            values[b]=(float)Math.Clamp(10*Math.Log10(Math.Max(power,1e-12)),-120,0);
        }
        lastSlot=i;lastGeneration=g;cached=values;return cached;
    }
    internal static void SelfTest()
    {
        var s=new OutputSpectrum(48000);
        for(int i=0;i<N;i++){float x=(float)(.25*Math.Sin(2*Math.PI*1000*i/48000));s.Push(x,-x);}
        var v=s.Read();int band=Array.IndexOf(Program.Bands,1000);
        if(v[band] is not float level||level< -16||level> -10||v.Where(x=>x.HasValue).Max()>level+.01)
            throw new Exception("Spectrum tone test failed.");
        Console.WriteLine("Output spectrum test passed, including anti-phase stereo.");
    }
}
