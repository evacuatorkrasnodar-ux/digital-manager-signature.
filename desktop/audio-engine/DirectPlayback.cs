using NAudio.CoreAudioApi;
using NAudio.Wave;
using NAudio.Wave.SampleProviders;

// UI thread only publishes desired controls. WASAPI and decoder are owned by the worker.
internal sealed class NativePlaybackControl
{
    private int paused, volume=100;
    private double position,duration;
    public bool Paused=>Volatile.Read(ref paused)!=0;
    public int Volume { get=>Volatile.Read(ref volume); set=>Volatile.Write(ref volume,Math.Clamp(value,0,100)); }
    public double Position=>Volatile.Read(ref position);
    public double Duration=>Volatile.Read(ref duration);
    public void Toggle()=>Interlocked.Exchange(ref paused,Paused?0:1);
    internal void Update(double seconds,double total){Volatile.Write(ref duration,total);Volatile.Write(ref position,Math.Clamp(seconds,0,total));}
}
internal static class DirectPlayback
{
    internal static void Run(string outputId, string kind, string? path, Action<string> ready, CancellationToken token, NativePlaybackControl? transport = null)
    {
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("Windows required.");
        token.ThrowIfCancellationRequested();
        using var enumerator = new MMDeviceEnumerator();
        using var output = enumerator.GetDevice(outputId);
        if (output.DataFlow != DataFlow.Render || output.State != DeviceState.Active)
            throw new ArgumentException("Active playback endpoint required.");
        using WaveStream? file = kind == "file"
            ? new MediaFoundationReader(path ?? throw new ArgumentException("Choose a local file first."))
            : null;
        ISampleProvider input = file != null ? file.ToSampleProvider() : new DiagnosticTone(kind);
        if (input.WaveFormat.Channels == 1) input = new MonoToStereoSampleProvider(input);
        if (input.WaveFormat.Channels != 2) throw new NotSupportedException("Only mono and stereo files are supported.");
        var eq = new SafeEq(input, new Dictionary<int, float>());
        if(transport!=null)eq.OutputLevel=transport.Volume/100f;
        using var player = new WasapiOut(output, AudioClientShareMode.Shared, true, 80);
        using var stopped = new ManualResetEventSlim(false);
        using var registration = token.Register(() => stopped.Set());
        using var controlStop = new CancellationTokenSource();
        Task? controlTask = null;
        Exception? failure = null;
        player.PlaybackStopped += (_, e) => { if (e.Exception != null) Interlocked.CompareExchange(ref failure, e.Exception, null); stopped.Set(); };
        try
        {
            token.ThrowIfCancellationRequested();
            player.Init(eq.ToWaveProvider());
            token.ThrowIfCancellationRequested();
            var control = new AudioControl(eq, "direct-playback");
            controlTask = control.Run(controlStop.Token);
            player.Play();
            if(file!=null)transport?.Update(0,file.TotalTime.TotalSeconds);
            ready(control.Name);
            bool paused=false;
            while (!stopped.Wait(30))
            {
                if (controlTask.IsFaulted) throw controlTask.Exception!.GetBaseException();
                if(transport==null)continue;
                eq.OutputLevel=transport.Volume/100f;
                bool wantPause=transport.Paused;
                if(wantPause!=paused){if(wantPause)player.Pause();else player.Play();paused=wantPause;}
                if(file!=null)transport.Update(file.CurrentTime.TotalSeconds,file.TotalTime.TotalSeconds);
            }
        }
        finally
        {
            controlStop.Cancel();
            try { player.Stop(); }
            finally { controlTask?.GetAwaiter().GetResult(); }
        }
        if (failure != null) throw new InvalidOperationException("Playback failed: " + failure.Message, failure);
    }

    internal static void SelfTest()
    {
        foreach (var kind in new[] {"tone", "bass", "left", "right"})
        {
            var tone = new DiagnosticTone(kind);
            var samples = new float[48000*2];
            if (tone.Read(samples, 0, samples.Length) != samples.Length ||
                samples.Any(v => !float.IsFinite(v) || Math.Abs(v) > .126f) ||
                !samples.Any(v => Math.Abs(v) > .05f)) throw new Exception("Tone amplitude failed.");
            if (kind == "left" && samples.Where((_,i)=>i%2==1).Any(v=>v!=0)) throw new Exception("Right channel leak.");
            if (kind == "right" && samples.Where((_,i)=>i%2==0).Any(v=>v!=0)) throw new Exception("Left channel leak.");
            int total = samples.Length, n;
            while ((n=tone.Read(samples,0,samples.Length))>0) total+=n;
            if (total != 48000*2*30 || samples.Last()!=0) throw new Exception("Tone duration/fade failed.");
        }
        Console.WriteLine("Direct diagnostic signals passed: amplitude, finite duration, stereo isolation.");
    }
}

internal sealed class DiagnosticTone : ISampleProvider
{
    private readonly string kind;
    private readonly double hz;
    private long position;
    private const int Rate=48000, Duration=30, Fade=2400;
    private const long Total=Rate*Duration*2L;
    public WaveFormat WaveFormat { get; } = WaveFormat.CreateIeeeFloatWaveFormat(Rate,2);
    public DiagnosticTone(string kind)
    {
        this.kind=kind;
        hz=kind switch {"tone" or "left" or "right"=>1000, "bass"=>80, _=>throw new ArgumentException("Unknown test signal.")};
    }
    public int Read(float[] buffer,int offset,int count)
    {
        int n=(int)Math.Min(count,Total-position);
        for(int i=0;i<n;i++,position++)
        {
            long frame=position/2;
            double envelope=Math.Min(1, Math.Min(frame,Rate*Duration-1-frame)/(double)Fade);
            bool muted=(kind=="left" && position%2==1)||(kind=="right" && position%2==0);
            buffer[offset+i]=muted?0:(float)(.125*envelope*Math.Sin(2*Math.PI*hz*frame/Rate));
        }
        return n;
    }
}
