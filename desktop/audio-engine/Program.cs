using System.Globalization;
using NAudio.CoreAudioApi;
using NAudio.Dsp;
using NAudio.Wave;
using NAudio.Wave.SampleProviders;

internal static class Program
{
    internal static readonly int[] Bands = { 20,25,31,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000 };

    public static int Main(string[] args)
    {
        try
        {
            if (args.Length == 1 && args[0] == "--self-test") { SelfTest(); return 0; }
            if (args.Length == 1 && args[0] == "--stage-test") { SEYVEO.Audio.StereoStage.SelfTest(); SEYVEO.Audio.OutputSpectrum.SelfTest(); return 0; }
            if (args.Length == 1 && args[0] == "--fx-test") { SEYVEO.Audio.StereoEffects.SelfTest(); return 0; }
            if (args.Length == 1 && args[0] == "--direct-test") { DirectPlayback.SelfTest(); return 0; }
            if (args.Length == 1 && args[0] == "--bridge-test") { AudioControl.SelfTest().GetAwaiter().GetResult(); return 0; }
            if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("Windows required.");
            if (args.Length == 3 && args[0] == "--control") { Console.WriteLine(AudioControl.Send(args[1], args[2], CancellationToken.None).GetAwaiter().GetResult()); return 0; }
            using var enumerator = new MMDeviceEnumerator();
            var endpoints = enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active);
            if (args.Length == 1 && args[0] == "--list")
            {
                foreach (var endpoint in endpoints) Console.WriteLine(endpoint.FriendlyName + "\n  " + endpoint.ID);
                return 0;
            }
            if (args.Length < 4 || args[0] != "--route" || args[3] != "--confirm-virtual-source")
            {
                Console.WriteLine("SEYVEO Windows Audio Engine (experimental)");
                Console.WriteLine("--list");
                Console.WriteLine("--self-test");
                Console.WriteLine("--bridge-test");
                Console.WriteLine("--control PIPE_NAME JSON");
                Console.WriteLine("--route \"source endpoint ID\" \"output endpoint ID\" --confirm-virtual-source [frequency=gainDb ...]");
                Console.WriteLine("Select a virtual playback source and a different physical stereo output. No automatic changes to Windows audio.");
                return 0;
            }
            if (string.Equals(args[1], args[2], StringComparison.OrdinalIgnoreCase))
                throw new ArgumentException("Source and destination must differ.");
            using var source = enumerator.GetDevice(args[1]);
            using var output = enumerator.GetDevice(args[2]);
            if (source.DataFlow != DataFlow.Render || output.DataFlow != DataFlow.Render ||
                source.State != DeviceState.Active || output.State != DeviceState.Active)
                throw new ArgumentException("Both endpoints must be active playback endpoints.");
            var gains = new Dictionary<int, float>();
            foreach (var arg in args.Skip(4))
            {
                var parts = arg.Split('=');
                if (parts.Length != 2 || !int.TryParse(parts[0], out int hz) || !Bands.Contains(hz) ||
                    !float.TryParse(parts[1], NumberStyles.Float, CultureInfo.InvariantCulture, out float db) ||
                    !float.IsFinite(db) || db < -6 || db > 6 || !gains.TryAdd(hz, db))
                    throw new ArgumentException("Use each supported band at most once: frequency=gainDb, gain -6..+6 dB.");
            }
            RunRoute(source, output, gains);
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine(ex.Message); return 1; }
    }

    // Native host owns cancellation and explicitly selects both endpoints.
    internal static void RunNativeRoute(string sourceId, string outputId, Action<string> ready, CancellationToken token)
    {
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("Windows required.");
        if (string.Equals(sourceId, outputId, StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Source and destination must differ.");
        token.ThrowIfCancellationRequested();
        using var enumerator = new MMDeviceEnumerator();
        using var source = enumerator.GetDevice(sourceId);
        using var output = enumerator.GetDevice(outputId);
        if (source.DataFlow != DataFlow.Render || output.DataFlow != DataFlow.Render ||
            source.State != DeviceState.Active || output.State != DeviceState.Active)
            throw new ArgumentException("Both endpoints must be active playback endpoints.");
        RunRoute(source, output, new Dictionary<int, float>(), ready, token);
    }

    private static void RunRoute(MMDevice source, MMDevice output, Dictionary<int, float> gains,
        Action<string>? ready = null, CancellationToken token = default)
    {
        using var capture = new WasapiLoopbackCapture(source);
        var original = capture.WaveFormat;
        bool ieeeFloat = original.Encoding == WaveFormatEncoding.IeeeFloat ||
            original is WaveFormatExtensible ext && ext.SubFormat == new Guid("00000003-0000-0010-8000-00aa00389b71");
        if (!ieeeFloat || original.BitsPerSample != 32 || original.Channels != 2 ||
            original.BlockAlign != 8 || original.SampleRate < 44100 || original.SampleRate > 96000)
            throw new NotSupportedException("Prototype requires stereo 32-bit float WASAPI mix format, 44.1..96 kHz.");
        var format = WaveFormat.CreateIeeeFloatWaveFormat(original.SampleRate, 2);
        var buffer = new BufferedWaveProvider(format) { BufferDuration = TimeSpan.FromMilliseconds(250), ReadFully = true, DiscardOnBufferOverflow = false };
        var eq = new SafeEq(buffer.ToSampleProvider(), gains);
        using var player = new WasapiOut(output, AudioClientShareMode.Shared, true, 80);
        using var stopped = new ManualResetEventSlim(false);
        Exception? failure = null;
        void Fail(Exception ex) { Interlocked.CompareExchange(ref failure, ex, null); stopped.Set(); }
        capture.DataAvailable += (_, e) =>
        {
            try { buffer.AddSamples(e.Buffer, 0, e.BytesRecorded); }
            catch (Exception ex) { Fail(ex); }
        };
        capture.RecordingStopped += (_, e) => { if (e.Exception != null) Fail(e.Exception); else stopped.Set(); };
        player.PlaybackStopped += (_, e) => { if (e.Exception != null) Fail(e.Exception); else stopped.Set(); };
        ConsoleCancelEventHandler cancel = (_, e) => { e.Cancel = true; stopped.Set(); };
        if (ready == null) Console.CancelKeyPress += cancel;
        using var registration = token.Register(() => stopped.Set());
        using var controlStop = new CancellationTokenSource();
        Task? controlTask = null;
        try
        {
            Console.WriteLine("Source: " + source.FriendlyName + "\nOutput: " + output.FriendlyName);
            Console.WriteLine("Keep output volume low. B = EQ on/off; Q or Ctrl+C = stop.");
            Console.WriteLine("Safety attenuation remains active in both modes. Not bit-perfect.");
            token.ThrowIfCancellationRequested();
            player.Init(eq.ToWaveProvider());
            capture.StartRecording();
            player.Play();
            var control = new AudioControl(eq);
            Console.WriteLine("Local control pipe: " + control.Name);
            controlTask = control.Run(controlStop.Token);
            ready?.Invoke(control.Name);
            while (!stopped.Wait(100))
            {
                if (controlTask.IsFaulted) { Fail(controlTask.Exception!.GetBaseException()); break; }
                if (ready != null || Console.IsInputRedirected || !Console.KeyAvailable) continue;
                switch (Console.ReadKey(true).Key)
                {
                    case ConsoleKey.B: eq.Enabled = !eq.Enabled; Console.WriteLine("EQ: " + (eq.Enabled ? "on" : "bypass")); break;
                    case ConsoleKey.Q: stopped.Set(); break;
                }
            }
        }
        finally
        {
            if (ready == null) Console.CancelKeyPress -= cancel;
            controlStop.Cancel();
            try { controlTask?.GetAwaiter().GetResult(); }
            catch (Exception ex) { Fail(ex); }
            try { capture.StopRecording(); }
            finally { player.Stop(); }
        }
        if (failure != null) throw new InvalidOperationException("Audio route stopped: " + failure.Message, failure);
    }

    private static void SelfTest()
    {
        var dry = new SafeEq(new Tone(48000), new Dictionary<int,float> { [1000] = -6 }) { Enabled = false };
        var wet = new SafeEq(new Tone(48000), new Dictionary<int,float> { [1000] = -6 });
        var a = new float[96000]; var b = new float[96000];
        dry.Read(a,0,a.Length); wet.Read(b,0,b.Length);
        static double Rms(float[] x) => Math.Sqrt(x.Skip(x.Length/2).Average(v => (double)v*v));
        double db = 20*Math.Log10(Rms(b)/Rms(a));
        if (db < -6.5 || db > -5.5 || b.Any(v => !float.IsFinite(v) || Math.Abs(v) > .95f))
            throw new Exception("EQ self-test failed: " + db.ToString("F2", CultureInfo.InvariantCulture));
        Console.WriteLine("DSP self-test passed: 1 kHz cut = " + db.ToString("F2", CultureInfo.InvariantCulture) + " dB");
        Console.WriteLine("This does not test Windows endpoints, latency or real audio routing.");
    }
}

internal sealed class SafeEq : ISampleProvider
{
    private readonly ISampleProvider input;
    internal SEYVEO.Audio.StereoEffects Effects { get; }
    internal SEYVEO.Audio.StereoStage Stage { get; }
    internal SEYVEO.Audio.OutputSpectrum Spectrum { get; }
    private BiQuadFilter[][] filters;
    private BiQuadFilter[][]? previous;
    private Profile? pending;
    private Profile requested;
    private long revision;
    private long applied;
    private float profileMix = 1;
    private long transitioningRevision;
    private sealed record Profile(long Revision, Dictionary<int,float> Gains, BiQuadFilter[][] Filters);
    public long AppliedRevision => Interlocked.Read(ref applied);
    public long RequestedRevision => Volatile.Read(ref requested).Revision;
    public IReadOnlyDictionary<int,float> RequestedGains => Volatile.Read(ref requested).Gains;
    private readonly float rampStep;
    private float mix = 1;
    private int channel;
    private double meterBefore, meterAfter;
    private float peakInput,peakLeft,peakRight;
    private double stereoL,stereoR,stereoCross;
    private long stereoPeaks;
    private float reportedInput,reportedCorrelation;
    private float outputLevel=1, outputSmooth=1;
    public float OutputLevel { get=>Volatile.Read(ref outputLevel); set=>Volatile.Write(ref outputLevel,Math.Clamp(float.IsFinite(value)?value:0,0,1)); }
    public (float Input,float Left,float Right,float Correlation) PeakMeter
    {
        get
        {
            long bits=Interlocked.Read(ref stereoPeaks);
            return (Volatile.Read(ref reportedInput),BitConverter.Int32BitsToSingle(unchecked((int)(bits>>32))),BitConverter.Int32BitsToSingle(unchecked((int)bits)),Volatile.Read(ref reportedCorrelation));
        }
    }
    private int meterSamples;
    private long meterPacked;
    public (float Before, float After) Meter
    {
        get
        {
            long bits = Interlocked.Read(ref meterPacked);
            return (BitConverter.Int32BitsToSingle(unchecked((int)(bits >> 32))), BitConverter.Int32BitsToSingle(unchecked((int)bits)));
        }
    }
    private volatile bool enabled = true;
    public bool Enabled { get => enabled; set => enabled = value; }
    public WaveFormat WaveFormat => input.WaveFormat;

    public SafeEq(ISampleProvider input, IReadOnlyDictionary<int, float> gains)
    {
        this.input = input;
        Effects = new SEYVEO.Audio.StereoEffects(input.WaveFormat.SampleRate);
        Stage = new SEYVEO.Audio.StereoStage(input.WaveFormat.SampleRate);
        Spectrum = new SEYVEO.Audio.OutputSpectrum(input.WaveFormat.SampleRate);
        if (input.WaveFormat.Channels != 2) throw new ArgumentException("Stereo only.");
        rampStep = 1f / (input.WaveFormat.SampleRate * 0.02f);
        filters = Build(gains);
        requested = new Profile(0, new Dictionary<int,float>(gains), filters);
    }
    private BiQuadFilter[][] Build(IReadOnlyDictionary<int,float> gains)
    {
        foreach (var (hz, db) in gains)
            if (!Program.Bands.Contains(hz) || hz >= WaveFormat.SampleRate * .45 || !float.IsFinite(db) || db < -6 || db > 6)
                throw new ArgumentException("Invalid or unavailable EQ band: " + hz);
        return Enumerable.Range(0, 2).Select(_ => gains.OrderBy(x => x.Key)
            .Where(x => x.Value != 0).Select(x => BiQuadFilter.PeakingEQ(WaveFormat.SampleRate, x.Key, 4.318f, x.Value)).ToArray()).ToArray();
    }
    // Called by the single control thread. Filter allocation never occurs in Read.
    public long SetProfile(IReadOnlyDictionary<int,float> gains)
    {
        var next = new Profile(Interlocked.Increment(ref revision), new Dictionary<int,float>(gains), Build(gains));
        Volatile.Write(ref requested, next);
        Interlocked.Exchange(ref pending, next);
        return next.Revision;
    }
    public int Read(float[] buffer, int offset, int count)
    {
        int n = input.Read(buffer, offset, count);
        if ((n & 1) != 0) throw new InvalidOperationException("Unaligned stereo audio frame.");
        double beforePower = 0;
        for (int i = offset; i < offset + n; i++)
        {
            if (channel == 0)
            {
                mix = Math.Clamp(mix + (enabled ? rampStep : -rampStep), 0, 1);
                if (previous == null && Interlocked.Exchange(ref pending, null) is Profile next)
                {
                    previous = filters;
                    filters = next.Filters;
                    transitioningRevision = next.Revision;
                    profileMix = 0;
                }
                if (previous != null) profileMix = Math.Min(1, profileMix + rampStep);
            }
            float dry = float.IsFinite(buffer[i]) ? buffer[i] * .25118864f : 0; // -12 dB headroom
            float wet = dry;
            foreach (var filter in filters[channel]) wet = filter.Transform(wet);
            if (previous != null)
            {
                float old = dry;
                foreach (var filter in previous[channel]) old = filter.Transform(old);
                wet = old + (wet - old) * profileMix;
                if (channel == 1 && profileMix >= 1)
                {
                    previous = null;
                    Interlocked.Exchange(ref applied, transitioningRevision);
                }
            }
            float sample = Effects.Process(dry + (wet - dry) * mix, channel);
            buffer[i] = float.IsFinite(sample) ? sample : 0;
            beforePower += (double)dry * dry;
            peakInput=Math.Max(peakInput,Math.Abs(dry));
            if(channel==1)
            {
                float l=buffer[i-1],r=buffer[i];
                Stage.Process(ref l,ref r);
                float target=OutputLevel;
                outputSmooth+=Math.Clamp(target-outputSmooth,-rampStep,rampStep);
                l*=outputSmooth;r*=outputSmooth;
                buffer[i-1]=l;buffer[i]=r;
                peakLeft=Math.Max(peakLeft,Math.Abs(l));peakRight=Math.Max(peakRight,Math.Abs(r));
                stereoL+=(double)l*l;stereoR+=(double)r*r;stereoCross+=(double)l*r;
                Spectrum.Push(l,r);
                meterBefore += beforePower;beforePower=0;
                meterAfter += (double)l*l+(double)r*r;
                meterSamples+=2;
                if (meterSamples >= WaveFormat.SampleRate / 5)
                {
                    long before = (uint)BitConverter.SingleToInt32Bits((float)(meterBefore / meterSamples));
                    long after = (uint)BitConverter.SingleToInt32Bits((float)(meterAfter / meterSamples));
                    Interlocked.Exchange(ref meterPacked, (before << 32) | after);
                    long pl=(uint)BitConverter.SingleToInt32Bits(peakLeft),pr=(uint)BitConverter.SingleToInt32Bits(peakRight);
                    Interlocked.Exchange(ref stereoPeaks,(pl<<32)|pr);
                    Volatile.Write(ref reportedInput,peakInput);
                    Volatile.Write(ref reportedCorrelation,stereoL*stereoR>1e-20? (float)Math.Clamp(stereoCross/Math.Sqrt(stereoL*stereoR),-1,1):float.NaN);
                    peakInput=peakLeft=peakRight=0;stereoL=stereoR=stereoCross=0;
                    meterBefore = meterAfter = 0;meterSamples = 0;
                }
            }
            channel = (channel + 1) % 2;
        }
        return n;
    }
}

internal sealed class Tone : ISampleProvider
{
    private long position;
    public WaveFormat WaveFormat { get; }
    public Tone(int sampleRate) => WaveFormat = WaveFormat.CreateIeeeFloatWaveFormat(sampleRate, 2);
    public int Read(float[] buffer, int offset, int count)
    {
        for (int i = offset; i < offset + count; i++, position++)
            buffer[i] = (float)(.5 * Math.Sin(2 * Math.PI * 1000 * (position / 2) / WaveFormat.SampleRate));
        return count;
    }
}
