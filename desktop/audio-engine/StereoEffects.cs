namespace SEYVEO.Audio;

internal sealed record FxSettings
{
    public float BassDb { get; }
    public bool Compressor { get; }
    public float ThresholdDb { get; }
    public float Ratio { get; }
    internal float BassGain { get; }
    internal float Threshold { get; }
    public FxSettings(float bassDb = 0, bool compressor = false, float thresholdDb = -24, float ratio = 3)
    {
        if (!float.IsFinite(bassDb) || bassDb < -6 || bassDb > 6 ||
            !float.IsFinite(thresholdDb) || thresholdDb < -36 || thresholdDb > -12 ||
            !float.IsFinite(ratio) || ratio < 2 || ratio > 6)
            throw new ArgumentException("FX settings out of range.");
        BassDb = bassDb; Compressor = compressor; ThresholdDb = thresholdDb; Ratio = ratio;
        BassGain = MathF.Pow(10,bassDb/20); Threshold = MathF.Pow(10,thresholdDb/20);
    }
}

// One shared compressor gain for L/R, based on the previous stereo frame.
// No makeup gain, lookahead, per-sample allocations, or locks.
internal sealed class StereoEffects
{
    private FxSettings requested = new();
    private readonly float lowAlpha, smooth, attack, release;
    private readonly float[] low = new float[2];
    private float bassGain = 1, gain = 1, leftPeak, framePeak, reportedReduction;
    private int report;
    public FxSettings Requested => Volatile.Read(ref requested);
    public float ReductionDb => Volatile.Read(ref reportedReduction);
    public void Set(FxSettings settings) => Volatile.Write(ref requested, settings);
    public StereoEffects(int sampleRate)
    {
        lowAlpha = 1-MathF.Exp(-2*MathF.PI*120/sampleRate);
        smooth = 1-MathF.Exp(-1f/(.020f*sampleRate));
        attack = 1-MathF.Exp(-1f/(.010f*sampleRate));
        release = 1-MathF.Exp(-1f/(.150f*sampleRate));
    }
    public float Process(float sample, int channel)
    {
        if (!float.IsFinite(sample)) sample=0;
        if (channel==0)
        {
            var cfg=Requested;
            bassGain += (cfg.BassGain-bassGain)*smooth;
            float target=1;
            if(cfg.Compressor && framePeak>cfg.Threshold)
                target=MathF.Pow(cfg.Threshold/framePeak,1-1/cfg.Ratio);
            gain += (target-gain)*(cfg.Compressor ? (target<gain ? attack : release) : smooth);
            framePeak=0;
            if ((++report & 255)==0) Volatile.Write(ref reportedReduction, -20*MathF.Log10(MathF.Max(gain,1e-6f)));
        }
        low[channel] += lowAlpha*(sample-low[channel]);
        float wet = sample+(bassGain-1)*low[channel];
        if(channel==0) leftPeak=MathF.Abs(wet);
        else framePeak=MathF.Max(leftPeak,MathF.Abs(wet));
        return wet*gain;
    }

    internal static void SelfTest()
    {
        const int sr=48000;
        static (double rms, float reduction) Measure(FxSettings config, double hz, float level)
        {
            var processor=new StereoEffects(48000);
            processor.Set(config);
            double sum=0;
            for(int i=0;i<96000;i++)
            {
                float v=level*(float)Math.Sin(2*Math.PI*hz*i/48000);
                float l=processor.Process(v,0), r=processor.Process(v,1);
                if(!float.IsFinite(l)||Math.Abs(l-r)>1e-6) throw new Exception("Stereo FX test failed.");
                if(i>=48000) sum+=l*l;
            }
            return (Math.Sqrt(sum/48000),processor.ReductionDb);
        }
        var neutral=Measure(new(),40,.1f);
        var bass=Measure(new(bassDb:6),40,.1f);
        var high=Measure(new(bassDb:6),5000,.1f);
        var highDry=Measure(new(),5000,.1f);
        double bassDb=20*Math.Log10(bass.rms/neutral.rms), highDb=20*Math.Log10(high.rms/highDry.rms);
        if(bassDb<4.5||bassDb>6.2||Math.Abs(highDb)>.5) throw new Exception("Bass response failed.");
        var loud=Measure(new(),1000,.2f);
        var compressed=Measure(new(compressor:true,thresholdDb:-30,ratio:4),1000,.2f);
        if(compressed.rms>=loud.rms*.85 || compressed.reduction<1) throw new Exception("Compressor response failed.");
        var quiet=Measure(new(compressor:true,thresholdDb:-12),1000,.01f);
        var quietDry=Measure(new(),1000,.01f);
        if(Math.Abs(20*Math.Log10(quiet.rms/quietDry.rms))>.1) throw new Exception("Below-threshold response failed.");
        Console.WriteLine($"FX self-test passed: bass {bassDb:F2} dB; compression reduces loud signal; stereo linked.");
    }
}
