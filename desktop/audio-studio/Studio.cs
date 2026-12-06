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
    private readonly ComboBox source = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 335 };
    private readonly ComboBox output = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 335 };
    private readonly CheckBox consent = new() { AutoSize = true, Text = "Источник — виртуальный выход, колонки отдельные, громкость снижена" };
    private readonly Button refresh = new() { Text = "Обновить устройства", AutoSize = true };
    private readonly Button start = new() { Text = "Запустить", AutoSize = true };
    private readonly Button stop = new() { Text = "Остановить", AutoSize = true, Enabled = false };
    private readonly Button apply = new() { Text = "Применить EQ", AutoSize = true, Enabled = false };
    private readonly Button flat = new() { Text = "Сбросить ползунки", AutoSize = true, Enabled = false };
    private readonly CheckBox eqOn = new() { Text = "EQ включён", AutoSize = true, Checked = true, Enabled = false };
    private readonly Label status = new() { AutoSize = true, MaximumSize = new Size(1000, 0), Text = "Маршрут остановлен" };
    private readonly Label revision = new() { AutoSize = true, Text = "DSP: не подключён" };
    private readonly Dictionary<int, TrackBar> sliders = new();
    private readonly System.Windows.Forms.Timer poll = new() { Interval = 600 };
    private CancellationTokenSource? lifetime;
    private Task? route;
    private string? pipe;
    private bool busy, closing, allowClose, synchronizing;
    private HashSet<int> available = new();

    public Studio()
    {
        Text = "SEYVEO Sound Lab — Windows / инженерный стенд";
        BackColor = Color.White;
        Font = new Font("Segoe UI", 10);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1200, 620);
        MinimumSize = new Size(680, 480);
        var root = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true, Padding = new Padding(18) };
        Controls.Add(root);
        root.Controls.Add(new Label { Text = "SEYVEO  /  Windows Audio Engine", AutoSize = true, Font = new Font("Segoe UI", 19, FontStyle.Bold) });
        root.Controls.Add(new Label { Text = "Экспериментальный стереомаршрут. Не устанавливает драйвер и не меняет системный выход.", AutoSize = true });
        root.Controls.Add(Line(new Label { Text = "Виртуальный источник", AutoSize = true }, source, refresh));
        root.Controls.Add(Line(new Label { Text = "Физический выход", AutoSize = true }, output));
        root.Controls.Add(consent);
        root.Controls.Add(Line(start, stop, eqOn, apply, flat));
        root.Controls.Add(status);
        root.Controls.Add(revision);
        var bands = new FlowLayoutPanel { AutoScroll = true, WrapContents = false, Height = 250, Width = 1130, Margin = new Padding(0, 14, 0, 0) };
        foreach (int hz in global::Program.Bands)
        {
            var bar = new TrackBar { Orientation = Orientation.Vertical, Minimum = -6, Maximum = 6, TickFrequency = 3, Height = 160, Width = 37, Enabled = false };
            var value = new Label { Text = "0", AutoSize = false, Width = 37, TextAlign = ContentAlignment.MiddleCenter };
            bar.ValueChanged += (_, _) => value.Text = (bar.Value > 0 ? "+" : "") + bar.Value;
            var col = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, WrapContents = false, Width = 39, Height = 225, Margin = new Padding(0) };
            col.Controls.Add(value);
            col.Controls.Add(bar);
            col.Controls.Add(new Label { Text = hz >= 1000 ? (hz / 1000d).ToString("0.##") + "k" : hz.ToString(), AutoSize = false, Width = 39, TextAlign = ContentAlignment.MiddleCenter });
            bands.Controls.Add(col);
            sliders.Add(hz, bar);
        }
        root.Controls.Add(bands);
        root.SizeChanged += (_, _) => bands.Width = Math.Max(250, root.ClientSize.Width - 48);
        refresh.Click += (_, _) => ListDevices();
        start.Click += async (_, _) => await StartRoute();
        stop.Click += async (_, _) => await StopRoute();
        apply.Click += async (_, _) => await Command(new { protocol = 1, command = "setProfile", gains = sliders.Where(x => available.Contains(x.Key)).ToDictionary(x => x.Key, x => x.Value.Value) });
        flat.Click += (_, _) => { foreach (var bar in sliders.Values) bar.Value = 0; };
        eqOn.CheckedChanged += async (_, _) => { if (!synchronizing) await Command(new { protocol = 1, command = "setEnabled", enabled = eqOn.Checked }); };
        poll.Tick += async (_, _) => await Command(new { protocol = 1, command = "status" });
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
            consent.Checked = false;
            status.Text = "Выберите отдельный виртуальный источник и физический выход. Найдено: " + devices.Count;
        }
        catch (Exception ex) { status.Text = "Ошибка устройств: " + ex.Message; }
        UpdateControls();
    }

    private void UpdateControls()
    {
        bool running = lifetime != null;
        bool connected = running && pipe != null && !closing && !lifetime!.IsCancellationRequested;
        source.Enabled = output.Enabled = refresh.Enabled = consent.Enabled = !running && !closing;
        start.Enabled = !running && !closing && consent.Checked && source.SelectedItem is Endpoint a && output.SelectedItem is Endpoint b && !StringComparer.OrdinalIgnoreCase.Equals(a.Id,b.Id);
        stop.Enabled = running && !closing;
        apply.Enabled = eqOn.Enabled = flat.Enabled = connected && !busy;
        foreach (var (hz, bar) in sliders) bar.Enabled = connected && !busy && available.Contains(hz);
    }

    private async Task StartRoute()
    {
        if (lifetime != null || closing || !consent.Checked || source.SelectedItem is not Endpoint a ||
            output.SelectedItem is not Endpoint b || StringComparer.OrdinalIgnoreCase.Equals(a.Id,b.Id)) return;
        if (MessageBox.Show(this, "Подтвердите: приложение направлено на виртуальный выход Windows, мониторинг кабеля отключён, физический выход отдельный, громкость низкая. Продолжить?", "Экспериментальный маршрут", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
        var cts = new CancellationTokenSource();
        lifetime = cts; pipe = null; available.Clear();
        status.Text = "Запуск маршрута...";
        revision.Text = "DSP: ожидает подключения";
        foreach (var bar in sliders.Values) bar.Value = 0;
        UpdateControls();
        var ready = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        var worker = Task.Run(() => global::Program.RunNativeRoute(a.Id, b.Id, name => ready.TrySetResult(name), cts.Token));
        route = worker;
        try
        {
            var first = await Task.WhenAny(ready.Task, worker, Task.Delay(10000, cts.Token));
            if (first == ready.Task && !cts.IsCancellationRequested)
            {
                pipe = await ready.Task;
                status.Text = "Маршрут запущен. Наличие звука на выходе не проверено.";
                await Command(new { protocol = 1, command = "status" });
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
            revision.Text = "DSP: не подключён"; UpdateControls();
        }
    }

    private async Task Command(object request)
    {
        if (busy || pipe == null || lifetime == null || closing || lifetime.IsCancellationRequested) return;
        var session = lifetime;
        var name = pipe;
        busy = true; UpdateControls();
        try
        {
            using var response = JsonDocument.Parse(await global::AudioControl.Send(name, JsonSerializer.Serialize(request), session.Token));
            if (session != lifetime || session.IsCancellationRequested || closing) return;
            var r = response.RootElement;
            if (r.GetProperty("protocol").GetInt32() != 1 || !r.GetProperty("ok").GetBoolean())
                throw new InvalidOperationException("Движок отклонил команду.");
            available = r.GetProperty("availableBands").EnumerateArray().Select(x => x.GetInt32()).ToHashSet();
            synchronizing = true;
            try { eqOn.Checked = r.GetProperty("eqEnabled").GetBoolean(); }
            finally { synchronizing = false; }
            long requested = r.GetProperty("requestedRevision").GetInt64(), applied = r.GetProperty("appliedRevision").GetInt64();
            revision.Text = "DSP: " + r.GetProperty("sampleRate").GetInt32() + " Гц • профиль " + applied + "/" + requested +
                (applied == requested ? " применён" : " ожидает применения") + " • EQ " + (eqOn.Checked ? "on" : "bypass");
        }
        catch (OperationCanceledException) when (session.IsCancellationRequested) {}
        catch (Exception ex)
        {
            if (session == lifetime && !session.IsCancellationRequested)
            {
                status.Text = "Ошибка локального управления: " + ex.Message + ". Остановка.";
                session.Cancel();
            }
        }
        finally { busy = false; UpdateControls(); }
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
