using System.IO.Pipes;
using System.Text;
using System.Text.Json;

internal sealed class AudioControl
{
    private readonly SafeEq eq;
    private readonly string mode;
    public string Name { get; } = "seyveo-audio-" + Guid.NewGuid().ToString("N");
    private const int MaxBytes = 8192;
    private static readonly UTF8Encoding Utf8 = new(false, true);
    public AudioControl(SafeEq eq, string mode = "experimental-route") { this.eq = eq; this.mode = mode; }

    // One bounded request per connection. No listening TCP port, arbitrary commands,
    // device switching or file access. Pipe ACL is restricted to the current user.
    public async Task Run(CancellationToken cancellation)
    {
        while (!cancellation.IsCancellationRequested)
        {
            using var pipe = new NamedPipeServerStream(Name, PipeDirection.InOut, 1,
                PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
            try
            {
                await pipe.WaitForConnectionAsync(cancellation);
                using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
                deadline.CancelAfter(TimeSpan.FromSeconds(2));
                var request = await ReadLine(pipe, deadline.Token);
                await WriteLine(pipe, Handle(request), deadline.Token);
            }
            catch (OperationCanceledException) { if (cancellation.IsCancellationRequested) return; }
            catch (IOException) { /* Client disconnected or sent oversized data. */ }
            catch (DecoderFallbackException) { /* Invalid UTF-8. */ }
        }
    }

    private object MeterStatus()
    {
        var (before, after) = eq.Meter;
        if (before < 1e-10f || after < 1e-12f) return new { beforeDb = (double?)null, afterDb = (double?)null, deltaDb = (double?)null };
        return new { beforeDb = (double?)(10*Math.Log10(before)), afterDb = (double?)(10*Math.Log10(after)), deltaDb = (double?)(10*Math.Log10(after/before)) };
    }

    private object PeakStatus()
    {
        var p=eq.PeakMeter;
        return new { input=p.Input,left=p.Left,right=p.Right,correlation=float.IsFinite(p.Correlation)?(float?)p.Correlation:null };
    }
    private string Status() => JsonSerializer.Serialize(new {
        meter = MeterStatus(),
        peaks = PeakStatus(),
        stage = new { settings = eq.Stage.Requested, reductionDb = eq.Stage.ReductionDb },
        spectrum = eq.Spectrum.Read(),
        effects = new { settings = eq.Effects.Requested, reductionDb = eq.Effects.ReductionDb },
        ok = true, protocol = 1, mode = mode, eqEnabled = eq.Enabled,
        requestedRevision = eq.RequestedRevision, appliedRevision = eq.AppliedRevision,
        gains = eq.RequestedGains, sampleRate = eq.WaveFormat.SampleRate,
        availableBands = Program.Bands.Where(hz => hz < eq.WaveFormat.SampleRate * .45),
        capabilities = new { eq = true, bass = true, compressor = true, stereoStage = true, spectrum = true, peakProtection = true, surround = false, autoTune = false, bitPerfect = false }
    });

    internal string Handle(string request)
    {
        try
        {
            using var doc = JsonDocument.Parse(request, new JsonDocumentOptions { MaxDepth = 5 });
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) throw new ArgumentException("Object required.");
            var names = new HashSet<string>();
            foreach (var prop in root.EnumerateObject())
                if (!names.Add(prop.Name)) throw new ArgumentException("Duplicate field.");
            if (!root.TryGetProperty("protocol", out var version) || version.GetInt32() != 1)
                throw new ArgumentException("Unsupported protocol.");
            switch (root.GetProperty("command").GetString())
            {
                case "status":
                    if (names.Count != 2) throw new ArgumentException("Unexpected field.");
                    break;
                case "setEnabled":
                    if (names.Count != 3) throw new ArgumentException("Unexpected field.");
                    eq.Enabled = root.GetProperty("enabled").GetBoolean();
                    break;
                case "setStage":
                    if (names.Count != 5) throw new ArgumentException("Unexpected field.");
                    eq.Stage.Set(new SEYVEO.Audio.StageSettings(root.GetProperty("width").GetSingle(),
                        root.GetProperty("balance").GetSingle(),root.GetProperty("space").GetSingle()));
                    break;
                case "setEffects":
                    if (names.Count != 6) throw new ArgumentException("Unexpected field.");
                    eq.Effects.Set(new SEYVEO.Audio.FxSettings(root.GetProperty("bassDb").GetSingle(),
                        root.GetProperty("compressor").GetBoolean(), root.GetProperty("thresholdDb").GetSingle(),
                        root.GetProperty("ratio").GetSingle()));
                    break;
                case "setProfile":
                    if (names.Count != 3) throw new ArgumentException("Unexpected field.");
                    var gains = new Dictionary<int,float>();
                    foreach (var prop in root.GetProperty("gains").EnumerateObject())
                    {
                        if (!int.TryParse(prop.Name, out int hz) || prop.Name != hz.ToString(System.Globalization.CultureInfo.InvariantCulture)
                            || !gains.TryAdd(hz, prop.Value.GetSingle()) || gains.Count > 31)
                            throw new ArgumentException("Invalid gain entry.");
                    }
                    eq.SetProfile(gains);
                    break;
                default: throw new ArgumentException("Unknown command.");
            }
            return Status();
        }
        catch (Exception ex) when (ex is JsonException or ArgumentException or InvalidOperationException or FormatException or KeyNotFoundException or OverflowException)
        { return JsonSerializer.Serialize(new { ok = false, protocol = 1, error = "invalid-request" }); }
    }

    private static async Task<string> ReadLine(Stream stream, CancellationToken token)
    {
        var data = new byte[MaxBytes];
        var one = new byte[1];
        for (int i = 0; i < MaxBytes; i++)
        {
            if (await stream.ReadAsync(one.AsMemory(), token) == 0) throw new IOException("Incomplete frame.");
            if (one[0] == 10) return Utf8.GetString(data, 0, i);
            data[i] = one[0];
        }
        throw new IOException("Frame too large.");
    }

    private static Task WriteLine(Stream stream, string value, CancellationToken token)
    {
        var bytes = Utf8.GetBytes(value + "\n");
        if (bytes.Length > MaxBytes || value.Contains('\n')) throw new IOException("Invalid frame.");
        return stream.WriteAsync(bytes.AsMemory(), token).AsTask();
    }

    internal static async Task<string> Send(string name, string json, CancellationToken cancellation)
    {
        if (!name.StartsWith("seyveo-audio-", StringComparison.Ordinal) ||
            !Guid.TryParseExact(name["seyveo-audio-".Length..], "N", out _))
            throw new ArgumentException("Invalid local pipe name.");
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
        deadline.CancelAfter(TimeSpan.FromSeconds(3));
        using var pipe = new NamedPipeClientStream(".", name, PipeDirection.InOut,
            PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
        await pipe.ConnectAsync(deadline.Token);
        await WriteLine(pipe, json, deadline.Token);
        return await ReadLine(pipe, deadline.Token);
    }

    internal static async Task SelfTest()
    {
        var eq = new SafeEq(new Tone(48000), new Dictionary<int,float>());
        var bridge = new AudioControl(eq);
        using var cancellation = new CancellationTokenSource();
        var server = bridge.Run(cancellation.Token);
        try
        {
            async Task<JsonDocument> Call(string json) => JsonDocument.Parse(await Send(bridge.Name, json, CancellationToken.None));
            using var status = await Call("{\"protocol\":1,\"command\":\"status\"}");
            if (!status.RootElement.GetProperty("ok").GetBoolean()) throw new Exception("Status failed.");
            using var invalid = await Call("{\"protocol\":1,\"command\":\"setProfile\",\"gains\":{\"1000\":99}}");
            if (invalid.RootElement.GetProperty("ok").GetBoolean() || eq.RequestedRevision != 0) throw new Exception("Invalid profile accepted.");
            using var profile = await Call("{\"protocol\":1,\"command\":\"setProfile\",\"gains\":{\"1000\":-6}}");
            if (!profile.RootElement.GetProperty("ok").GetBoolean() || eq.AppliedRevision != 0) throw new Exception("Profile ack incorrect.");
            var data = new float[96000];
            eq.Read(data, 0, data.Length);
            if (eq.AppliedRevision != eq.RequestedRevision || eq.AppliedRevision == 0 || data.Any(v => !float.IsFinite(v))) throw new Exception("Profile not applied.");
            using var measured = await Call("{\"protocol\":1,\"command\":\"status\"}");
            if (Math.Abs(measured.RootElement.GetProperty("meter").GetProperty("deltaDb").GetDouble()+6) > .5) throw new Exception("Meter EQ failed.");
            using var bypass = await Call("{\"protocol\":1,\"command\":\"setEnabled\",\"enabled\":false}");
            if (!bypass.RootElement.GetProperty("ok").GetBoolean() || eq.Enabled) throw new Exception("Bypass failed.");
            double wet = Math.Sqrt(data.Skip(48000).Average(x => (double)x*x));
            eq.Read(data, 0, data.Length);
            double dry = Math.Sqrt(data.Skip(48000).Average(x => (double)x*x));
            var peaks=eq.PeakMeter;
            if(peaks.Left<.1f||Math.Abs(peaks.Left-peaks.Right)>1e-5||peaks.Correlation<.99f)throw new Exception("Native stereo meters failed.");
            using var measuredDry = await Call("{\"protocol\":1,\"command\":\"status\"}");
            if (Math.Abs(measuredDry.RootElement.GetProperty("meter").GetProperty("deltaDb").GetDouble()) > .1) throw new Exception("Meter bypass failed.");
            double db = 20 * Math.Log10(wet / dry);
            if (Math.Abs(db + 6) > .5) throw new Exception("Dynamic EQ failed: " + db);
            using var invalidFx = await Call("{\"protocol\":1,\"command\":\"setEffects\",\"bassDb\":99,\"compressor\":true,\"thresholdDb\":-30,\"ratio\":4}");
            if(invalidFx.RootElement.GetProperty("ok").GetBoolean()) throw new Exception("Invalid FX accepted.");
            using var validFx = await Call("{\"protocol\":1,\"command\":\"setEffects\",\"bassDb\":3,\"compressor\":true,\"thresholdDb\":-30,\"ratio\":4}");
            if(!validFx.RootElement.GetProperty("ok").GetBoolean() || eq.Effects.Requested.BassDb!=3 || !eq.Effects.Requested.Compressor) throw new Exception("FX bridge failed.");
            using var invalidStage=await Call("{\"protocol\":1,\"command\":\"setStage\",\"width\":999,\"balance\":0,\"space\":0}");
            if(invalidStage.RootElement.GetProperty("ok").GetBoolean())throw new Exception("Invalid stage accepted.");
            using var validStage=await Call("{\"protocol\":1,\"command\":\"setStage\",\"width\":130,\"balance\":0,\"space\":20}");
            if(!validStage.RootElement.GetProperty("ok").GetBoolean()||eq.Stage.Requested.Width!=130)throw new Exception("Stage bridge failed.");
            Console.WriteLine("Local bridge test passed: status, rejected profile, applied EQ, bypass.");
        }
        finally { cancellation.Cancel(); await server; }
    }
}
