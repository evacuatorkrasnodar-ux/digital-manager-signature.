using System.Drawing;
using System.Text.Json;
using System.Windows.Forms;
using NAudio.CoreAudioApi;

namespace SEYVEO.AudioStudio;

internal static class Entry
{
    [STAThread]
    public static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new Studio());
    }
}

internal sealed record Endpoint(string Id, string Name)
{
    public override string ToString() => Name;
}

internal sealed class Studio : Form
{
    private readonly ComboBox mode = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 335 };
    private readonly Button chooseFile = new() { Text = "Выбрать MP3 / WAV", AutoSize = true };
    private readonly Label fileName = new() { AutoSize = true, MaximumSize = new Size(800, 0) };
    private readonly Label sourceLabel = new() { Text = "Виртуальный источник", AutoSize = true };
    private string? localFile;
    private string Kind => mode.SelectedIndex switch { 0=>"file", 1=>"tone", 2=>"bass", 3=>"left", 4=>"right", 5=>"route", _=>"file" };
    private bool IsRoute => Kind == "route";
    private readonly ComboBox source = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 335 };
    private readonly ComboBox output = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 335 };
    private readonly CheckBox consent = new() { AutoSize = true, Text = "Источник — виртуальный выход, колонки отдельные, громкость снижена" };
    private readonly Button refresh = new() { Text = "Обновить устройства", AutoSize = true };
    private readonly Button start = new() { Text = "Запустить", AutoSize = true };
    private readonly Button stop = new() { Text = "Остановить", AutoSize = true, Enabled = false };
    private readonly Button flat = new() { Text = "Сбросить ползунки", AutoSize = true, Enabled = false };
    private readonly CheckBox eqOn = new() { Text = "EQ включён", AutoSize = true, Checked = true, Enabled = false };
    private readonly Label status = new() { AutoSize = true, MaximumSize = new Size(1000, 0), Text = "Маршрут остановлен" };
    private readonly TrackBar bass = new() { Minimum=-6, Maximum=6, TickFrequency=3, Width=175, Enabled=false };
    private readonly CheckBox compressor = new() { Text="Компрессор", AutoSize=true, Enabled=false };
    private readonly TrackBar threshold = new() { Minimum=-36, Maximum=-12, Value=-24, TickFrequency=6, Width=175, Enabled=false };
    private readonly NumericUpDown ratio = new() { Minimum=2, Maximum=6, Value=3, Width=50, Enabled=false };
    private readonly Label bassValue = new() { Text="0 дБ", Width=58 };
    private readonly Label thresholdValue = new() { Text="-24 дБFS", Width=82 };
    private readonly Label reduction = new() { Text="Компрессия: —", AutoSize=true };
    private readonly TrackBar width = new() { Minimum=0,Maximum=150,Value=100,TickFrequency=25,Width=155,Enabled=false };
    private readonly TrackBar balance = new() { Minimum=-100,Maximum=100,Value=0,TickFrequency=50,Width=155,Enabled=false };
    private readonly TrackBar space = new() { Minimum=0,Maximum=100,Value=0,TickFrequency=25,Width=155,Enabled=false };
    private readonly Label stageValue = new() { Text="100% / 0 / 0%", Width=150 };
    private readonly Label limiter = new() { Text="Защита: —",AutoSize=true };
    private readonly SpectrumView spectrum = new();
    private bool stageDirty,stageAvailable;
    private readonly Label meter = new() { AutoSize = true, Text = "DSP RMS: —" };
    private readonly Label revision = new() { AutoSize = true, Text = "DSP: не подключён" };
    private readonly Dictionary<int, TrackBar> sliders = new();
    private readonly System.Windows.Forms.Timer poll = new() { Interval = 50 };
    private CancellationTokenSource? lifetime;
    private Task? route;
    private string? pipe;
    private bool closing, allowClose, synchronizing, profileDirty, enabledDirty, effectsDirty;
    private bool effectsAvailable;
    private CancellationTokenSource? commandSession;
    private long nextStatus;
    private HashSet<int> available = new();

    public Studio()
    {
        Text = "SEYVEO Sound Lab — Windows / инженерный стенд";
        BackColor = Color.White;
        Font = new Font("Segoe UI", 10);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1400, 900);
        MinimumSize = new Size(680, 480);
        var root = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true, Padding = new Padding(18) };
        Controls.Add(root);
        root.Controls.Add(new Label { Text = "SEYVEO  /  Windows Audio Engine", AutoSize = true, Font = new Font("Segoe UI", 19, FontStyle.Bold) });
        root.Controls.Add(new Label { Text = "Прямой тест без драйвера • системный маршрут отдельно • настройки Windows не меняются.", AutoSize = true });
        mode.Items.AddRange(new object[] {"Музыкальный файл (без кабеля)", "Тест EQ — 1 кГц", "Тест баса — 80 Гц", "Левая колонка", "Правая колонка", "Системный звук (нужен виртуальный кабель)"});
        mode.SelectedIndex = 0;
        root.Controls.Add(Line(new Label { Text = "Режим", AutoSize = true }, mode, chooseFile));
        root.Controls.Add(fileName);
        root.Controls.Add(Line(sourceLabel, source));
        root.Controls.Add(Line(refresh));
        root.Controls.Add(Line(new Label { Text = "Физический выход", AutoSize = true }, output));
        root.Controls.Add(consent);
        root.Controls.Add(Line(start, stop, eqOn, flat));
        root.Controls.Add(new Label { Text = "EQ применяется автоматически при движении ползунков", AutoSize = true });
        root.Controls.Add(status);
        root.Controls.Add(revision);
        root.Controls.Add(meter);
        root.Controls.Add(Line(new Label { Text="Бас ±6 дБ", AutoSize=true }, bass, bassValue));
        root.Controls.Add(Line(compressor, new Label { Text="Порог", AutoSize=true }, threshold, thresholdValue,
            new Label { Text="Ratio", AutoSize=true }, ratio, reduction));
        void MarkEffects() { if (!synchronizing && pipe != null && lifetime != null && !lifetime.IsCancellationRequested) effectsDirty=true; }
        bass.ValueChanged += (_,_) => { bassValue.Text = $"{bass.Value:+0;-0;0} дБ"; MarkEffects(); };
        threshold.ValueChanged += (_,_) => { thresholdValue.Text = $"{threshold.Value} дБFS"; MarkEffects(); };
        compressor.CheckedChanged += (_,_) => MarkEffects();
        ratio.ValueChanged += (_,_) => MarkEffects();
        root.Controls.Add(Line(new Label {Text="Ширина",AutoSize=true},width,new Label {Text="Баланс",AutoSize=true},balance,new Label {Text="Пространство",AutoSize=true},space,stageValue));
        root.Controls.Add(limiter);
        root.Controls.Add(new Label {Text="Спектр выходного сигнала • FFT, не акустический RTA",AutoSize=true});
        root.Controls.Add(spectrum);
        void MarkStage()
        {
            stageValue.Text=$"{width.Value}% / {balance.Value} / {space.Value}%";
            if(!synchronizing && pipe!=null && lifetime!=null && !lifetime.IsCancellationRequested)stageDirty=true;
        }
        width.ValueChanged+=(_,_)=>MarkStage();
        balance.ValueChanged+=(_,_)=>MarkStage();
        space.ValueChanged+=(_,_)=>MarkStage();
        var bands = new FlowLayoutPanel { AutoScroll = true, WrapContents = false, Height = 250, Width = 1130, Margin = new Padding(0, 14, 0, 0) };
        foreach (int hz in global::Program.Bands)
        {
            var bar = new TrackBar { Orientation = Orientation.Vertical, Minimum = -6, Maximum = 6, TickFrequency = 3, Height = 160, Width = 37, Enabled = false };
            var value = new Label { Text = "0", AutoSize = false, Width = 37, TextAlign = ContentAlignment.MiddleCenter };
            bar.ValueChanged += (_, _) =>
            {
                value.Text = (bar.Value > 0 ? "+" : "") + bar.Value;
                if (!synchronizing && pipe != null && lifetime != null && !lifetime.IsCancellationRequested)
                    profileDirty = true;
            };
            var col = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, WrapContents = false, Width = 43, Height = 225, Margin = new Padding(0) };
            col.Controls.Add(value);
            col.Controls.Add(bar);
            col.Controls.Add(new Label { Text = hz >= 1000 ? (hz / 1000d).ToString("0.##") + "k" : hz.ToString(), AutoSize = false, Width = 43, Margin = new Padding(0), TextAlign = ContentAlignment.MiddleCenter });
            bands.Controls.Add(col);
            sliders.Add(hz, bar);
        }
        root.Controls.Add(bands);
        root.SizeChanged += (_, _) => bands.Width = spectrum.Width = Math.Max(250, root.ClientSize.Width - 48);
        mode.SelectedIndexChanged += (_, _) => { consent.Checked = false; UpdateControls(); };
        chooseFile.Click += (_, _) =>
        {
            using var dialog = new OpenFileDialog { Filter = "Музыка (*.mp3;*.wav)|*.mp3;*.wav", CheckFileExists = true, Multiselect = false };
            if (dialog.ShowDialog(this) == DialogResult.OK)
            {
                localFile = dialog.FileName; fileName.Text = System.IO.Path.GetFileName(localFile);
                UpdateControls();
            }
        };
        refresh.Click += (_, _) => ListDevices();
        start.Click += async (_, _) => await StartRoute();
        stop.Click += async (_, _) => await StopRoute();
        flat.Click += (_, _) => { foreach (var bar in sliders.Values) bar.Value = 0; };
        eqOn.CheckedChanged += (_, _) => { if (!synchronizing && pipe != null) enabledDirty = true; };
        poll.Tick += async (_, _) => await Pump();
        consent.CheckedChanged += (_, _) => UpdateControls();
        source.SelectedIndexChanged += (_, _) => { consent.Checked = false; UpdateControls(); };
        output.SelectedIndexChanged += (_, _) => { consent.Checked = false; UpdateControls(); };
        FormClosing += OnClosing;
        Shown += (_, _) => ListDevices();
    }

    private static FlowLayoutPanel Line(params Control[] controls)
    {
        var row = new FlowLayoutPanel { AutoSize = true, WrapContents = false, Margin = new Padding(0, 4, 0, 4) };
        row.Controls.AddRange(controls);
        return row;
    }

    private void ListDevices()
    {
        if (lifetime != null) return;
        try
        {
            using var enumerator = new MMDeviceEnumerator();
            var devices = new List<Endpoint>();
            foreach (var device in enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active))
                using (device) devices.Add(new Endpoint(device.ID, device.FriendlyName));
            source.Items.Clear(); output.Items.Clear();
            source.Items.AddRange(devices.Cast<object>().ToArray());
            output.Items.AddRange(devices.Cast<object>().ToArray());
            var monitor = devices.FindIndex(x => x.Name.Contains("U32J59", StringComparison.OrdinalIgnoreCase));
            if (monitor >= 0) output.SelectedIndex = monitor;
            consent.Checked = false;
            status.Text = "Выберите выход и режим теста. Найдено устройств: " + devices.Count;
        }
        catch (Exception ex) { status.Text = "Ошибка устройств: " + ex.Message; }
        UpdateControls();
    }

    private void UpdateControls()
    {
        bool running = lifetime != null;
        bool connected = running && pipe != null && !closing && !lifetime!.IsCancellationRequested;
        bool idle = !running && !closing;
        source.Visible = sourceLabel.Visible = IsRoute;
        source.Enabled = idle && IsRoute;
        output.Enabled = refresh.Enabled = consent.Enabled = mode.Enabled = idle;
        chooseFile.Visible = fileName.Visible = Kind == "file";
        chooseFile.Enabled = idle;
        consent.Text = IsRoute ? "Источник виртуальный, выход отдельный, громкость снижена" : "Громкость колонок снижена";
        start.Enabled = idle && consent.Checked && output.SelectedItem is Endpoint b &&
            (IsRoute ? source.SelectedItem is Endpoint a && !StringComparer.OrdinalIgnoreCase.Equals(a.Id,b.Id) : Kind != "file" || localFile != null);
        stop.Enabled = running && !closing;
        eqOn.Enabled = flat.Enabled = connected;
        bass.Enabled = compressor.Enabled = threshold.Enabled = ratio.Enabled = connected && effectsAvailable;
        width.Enabled = balance.Enabled = space.Enabled = connected && stageAvailable;
        foreach (var (hz, bar) in sliders)
        {
            bool enabled = connected && available.Contains(hz);
            if (bar.Enabled != enabled) bar.Enabled = enabled;
        }
    }

    private async Task StartRoute()
    {
        if (lifetime != null || closing || !consent.Checked || output.SelectedItem is not Endpoint b) return;
        var kind = Kind;
        var path = localFile;
        var a = source.SelectedItem as Endpoint;
        if (kind == "route" && (a == null || StringComparer.OrdinalIgnoreCase.Equals(a.Id,b.Id))) return;
        if (kind == "file" && path == null) return;
        if (kind == "route" && MessageBox.Show(this, "Подтвердите: приложение направлено на виртуальный выход Windows, мониторинг кабеля отключён, физический выход отдельный, громкость низкая. Продолжить?", "Экспериментальный маршрут", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
        var cts = new CancellationTokenSource();
        lifetime = cts; pipe = null; available.Clear();
        profileDirty = enabledDirty = effectsDirty = false;
        effectsAvailable = false; stageAvailable=false;stageDirty=false;
        nextStatus = 0;
        synchronizing = true;
        try { eqOn.Checked = true; bass.Value=0; compressor.Checked=false; threshold.Value=-24; ratio.Value=3; width.Value=100; balance.Value=0; space.Value=0; } finally { synchronizing = false; }
        status.Text = "Запуск маршрута...";
        revision.Text = "DSP: ожидает подключения";
        foreach (var bar in sliders.Values) bar.Value = 0;
        UpdateControls();
        var ready = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        var worker = Task.Run(() => {
            if (kind == "route") global::Program.RunNativeRoute(a!.Id, b.Id, name => ready.TrySetResult(name), cts.Token);
            else global::DirectPlayback.Run(b.Id, kind, path, name => ready.TrySetResult(name), cts.Token);
        });
        route = worker;
        try
        {
            var first = await Task.WhenAny(ready.Task, worker, Task.Delay(10000, cts.Token));
            if (first == ready.Task && !cts.IsCancellationRequested)
            {
                pipe = await ready.Task;
                status.Text = kind == "route" ? "Системный маршрут запущен. Наличие звука не проверено." : "Прямое воспроизведение запущено. Проверьте звук в колонках.";
                await Pump();
                if (!cts.IsCancellationRequested) poll.Start();
            }
            else if (!worker.IsCompleted && !cts.IsCancellationRequested)
            {
                status.Text = "Тайм-аут запуска; остановка.";
                cts.Cancel();
            }
            await worker;
            status.Text = "Маршрут остановлен.";
        }
        catch (OperationCanceledException) { status.Text = "Маршрут остановлен."; }
        catch (Exception ex) { status.Text = "Маршрут остановлен: " + ex.Message; }
        finally
        {
            poll.Stop(); cts.Cancel(); pipe = null; route = null; lifetime = null; available.Clear();
            cts.Dispose(); consent.Checked = false;
            revision.Text = "DSP: не подключён"; meter.Text = "DSP RMS: —"; reduction.Text="Компрессия: —"; limiter.Text="Защита: —";spectrum.UpdateLevels(new float?[31]); UpdateControls();
        }
    }

    // Only one in-flight request per route. UI edits never disable controls.
    // Changes arriving while a request is in flight remain dirty for the next tick.
    private async Task Pump()
    {
        if (pipe == null || lifetime == null || closing || lifetime.IsCancellationRequested) return;
        var session = lifetime;
        if (commandSession == session) return;
        object request;
        if (enabledDirty)
        {
            enabledDirty = false;
            request = new { protocol = 1, command = "setEnabled", enabled = eqOn.Checked };
        }
        else if (stageDirty)
        {
            stageDirty=false;
            request=new {protocol=1,command="setStage",width=width.Value,balance=balance.Value,space=space.Value};
        }
        else if (effectsDirty)
        {
            effectsDirty=false;
            request = new { protocol=1, command="setEffects", bassDb=bass.Value, compressor=compressor.Checked, thresholdDb=threshold.Value, ratio=ratio.Value };
        }
        else if (profileDirty)
        {
            profileDirty = false;
            request = new { protocol = 1, command = "setProfile", gains = sliders.Where(x => available.Contains(x.Key)).ToDictionary(x => x.Key, x => x.Value.Value) };
        }
        else
        {
            if (Environment.TickCount64 < nextStatus) return;
            request = new { protocol = 1, command = "status" };
        }
        nextStatus = Environment.TickCount64 + 200;
        var name = pipe;
        var token = session.Token;
        commandSession = session;
        try
        {
            using var response = JsonDocument.Parse(await global::AudioControl.Send(name, JsonSerializer.Serialize(request), token));
            if (session != lifetime || token.IsCancellationRequested || closing) return;
            var r = response.RootElement;
            if (r.GetProperty("protocol").GetInt32() != 1 || !r.GetProperty("ok").GetBoolean())
                throw new InvalidOperationException("Движок отклонил команду.");
            var bands = r.GetProperty("availableBands").EnumerateArray().Select(x => x.GetInt32()).ToHashSet();
            var caps=r.GetProperty("capabilities");
            bool fx=caps.GetProperty("bass").GetBoolean() && caps.GetProperty("compressor").GetBoolean();
            bool stage=caps.GetProperty("stereoStage").GetBoolean();
            if (stageAvailable!=stage || effectsAvailable!=fx || !available.SetEquals(bands))
            {
                available = bands;
                effectsAvailable=fx;stageAvailable=stage;
                UpdateControls();
            }
            // Do not write polling responses into editable controls while the user is dragging.
            bool active = r.GetProperty("eqEnabled").GetBoolean();
            long requested = r.GetProperty("requestedRevision").GetInt64(), applied = r.GetProperty("appliedRevision").GetInt64();
            revision.Text = "DSP: " + r.GetProperty("sampleRate").GetInt32() + " Гц • профиль " + applied + "/" + requested +
                (applied == requested ? " применён" : " ожидает применения") + " • EQ " + (active ? "on" : "bypass");
            reduction.Text = $"Компрессия: {r.GetProperty("effects").GetProperty("reductionDb").GetDouble():F1} дБ";
            limiter.Text=$"Защита: {r.GetProperty("stage").GetProperty("reductionDb").GetDouble():F1} дБ";
            spectrum.UpdateLevels(r.GetProperty("spectrum").EnumerateArray().Select(x=>x.ValueKind==JsonValueKind.Number?(float?)x.GetSingle():null).ToArray());
            var m = r.GetProperty("meter");
            var delta = m.GetProperty("deltaDb");
            meter.Text = delta.ValueKind == JsonValueKind.Number
                ? $"DSP RMS: до DSP {m.GetProperty("beforeDb").GetDouble():F1} дБFS • после {m.GetProperty("afterDb").GetDouble():F1} дБFS • разница {delta.GetDouble():+0.0;-0.0;0.0} дБ"
                : "DSP RMS: нет достаточного сигнала";
        }
        catch (OperationCanceledException) when (token.IsCancellationRequested) {}
        catch (Exception ex)
        {
            if (session == lifetime && !token.IsCancellationRequested)
            {
                status.Text = "Ошибка локального управления: " + ex.Message + ". Остановка.";
                session.Cancel();
            }
        }
        finally { if (commandSession == session) commandSession = null; }
    }

    private async Task StopRoute()
    {
        poll.Stop();
        lifetime?.Cancel();
        var active = route;
        if (active != null) try { await active; } catch { /* StartRoute reports failure. */ }
    }

    private async void OnClosing(object? sender, FormClosingEventArgs e)
    {
        if (allowClose || lifetime == null) { poll.Dispose(); return; }
        e.Cancel = true;
        if (closing) return;
        closing = true; UpdateControls();
        await StopRoute();
        // Yield so StartRoute's finally can run before controls are disposed.
        await Task.Yield();
        allowClose = true; Close();
    }
}
