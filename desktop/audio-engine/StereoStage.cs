namespace SEYVEO.Audio;
internal sealed record StageSettings
{
    public float Width { get; }
    public float Balance { get; }
    public float Space { get; }
    public StageSettings(float width=100,float balance=0,float space=0)
    {
        if(!float.IsFinite(width)||width<0||width>150||!float.IsFinite(balance)||balance< -100||balance>100||!float.IsFinite(space)||space<0||space>100)
            throw new ArgumentException("Invalid stereo stage settings.");
        Width=width; Balance=balance; Space=space;
    }
}
internal sealed class StereoStage
{
    private StageSettings requested=new();
    private readonly float smooth, release;
    private readonly float[] delay;
    private int pos, report;
    private float width=1,balance,space,limiter=1,reductionDb;
    public StageSettings Requested=>Volatile.Read(ref requested);
    public float ReductionDb=>Volatile.Read(ref reductionDb);
    public void Set(StageSettings cfg)=>Volatile.Write(ref requested,cfg);
    public StereoStage(int rate)
    {
        smooth=1-MathF.Exp(-1f/(.025f*rate));
        release=1-MathF.Exp(-1f/(.080f*rate));
        delay=new float[Math.Max(1,(int)(rate*.012))];
    }
    public void Process(ref float l,ref float r)
    {
        if(!float.IsFinite(l))l=0;
        if(!float.IsFinite(r))r=0;
        var cfg=Requested;
        width+=(cfg.Width*.01f-width)*smooth;
        balance+=(cfg.Balance*.01f-balance)*smooth;
        space+=(cfg.Space*.01f-space)*smooth;
        float mid=(l+r)*.5f,side=(l-r)*.5f, echo=delay[pos];
        delay[pos]=side;
        if(++pos==delay.Length)pos=0;
        side=width*(side+.25f*space*echo);
        l=(mid+side)*(1-MathF.Max(0,balance));
        r=(mid-side)*(1+MathF.Min(0,balance));
        float peak=MathF.Max(MathF.Abs(l),MathF.Abs(r));
        float target=peak>.89f?.89f/peak:1;
        limiter=target<limiter?target:MathF.Min(target,limiter+(1-limiter)*release);
        l=Math.Clamp(l*limiter,-.89f,.89f);r=Math.Clamp(r*limiter,-.89f,.89f);
        if((++report&255)==0)Volatile.Write(ref reductionDb,-20*MathF.Log10(MathF.Max(limiter,1e-8f)));
    }
    internal static void SelfTest()
    {
        var s=new StereoStage(48000);
        for(int i=0;i<48000;i++){float l=.1f,r=-.03f;s.Process(ref l,ref r);if(Math.Abs(l-.1f)>1e-6||Math.Abs(r+.03f)>1e-6)throw new Exception("Neutral stage changed signal.");}
        s.Set(new StageSettings(150,0,50));
        for(int i=0;i<48000;i++){float l=.1f,r=.1f;s.Process(ref l,ref r);if(Math.Abs(l+r-.2f)>1e-6)throw new Exception("Mono sum changed.");}
        float x=.1f,y=-.1f;s.Process(ref x,ref y);if(x<.145f||Math.Abs(x+y)>1e-6)throw new Exception("Width failed.");
        x=4;y=2;s.Process(ref x,ref y);if(Math.Abs(x)>.89001f||Math.Abs(y)>.89001f)throw new Exception("Limiter failed.");
        Console.WriteLine("Stereo stage test passed.");
    }
}
