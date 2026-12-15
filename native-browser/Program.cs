using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Net;
using System.Diagnostics;

namespace Seyveo.Browser;

internal static class AddressPolicy
{
    internal static bool Allowed(string? input, out Uri uri)
    {
        uri = null!;
        if (input is null || input.Length > 8192 ||
            input.Any(c => char.IsControl(c) || char.IsWhiteSpace(c) || c == '\\') ||
            !Uri.TryCreate(input, UriKind.Absolute, out var u) ||
            u.Scheme != Uri.UriSchemeHttps || !u.IsDefaultPort ||
            !string.IsNullOrEmpty(u.UserInfo) || u.HostNameType != UriHostNameType.Dns)
            return false;
        string host = u.IdnHost.TrimEnd('.').ToLowerInvariant();
        if (!host.Contains('.') || IPAddress.TryParse(host, out _) ||
            new[] { "localhost", "local", "internal", "onion", "invalid", "test", "home.arpa" }
            .Any(s => host == s || host.EndsWith("." + s, StringComparison.Ordinal)))
            return false;
        uri = u;
        return true;
    }
    internal static bool Parse(string input, out Uri uri)
    {
        input = input.Trim();
        if (!input.Contains("://", StringComparison.Ordinal))
            input = "https://" + input;
        return Allowed(input, out uri);
    }
    internal static int Test()
    {
        var cases = new (string, bool)[] {
            ("seyveo.com", true), ("https://example.org/a?x=1", true),
            ("пример.рф", true), ("http://example.org", false),
            ("https://127.0.0.1", false), ("https://[::1]", false),
            ("https://localhost", false), ("https://abc.local", false),
            ("https://user:pass@example.org", false),
            ("https://example.org:8443", false), ("file:///C:/test", false),
            ("javascript:alert(1)", false), ("https://example.org\\@evil.org", false),
            ("настройка акустики", false)
        };
        return cases.All(c => Parse(c.Item1, out _) == c.Item2) ? 0 : 1;
    }
}

internal sealed class BrowserWindow : Form
{
    private readonly WebView2 view = new() { Dock = DockStyle.Fill, Visible = false };
    private readonly TextBox address = new() { Dock = DockStyle.Fill, PlaceholderText = "HTTPS-адрес сайта" };
    private readonly Label status = new() { Dock = DockStyle.Fill, Text = "Инициализация WebView2…", AutoEllipsis = true };
    private readonly Button back = MakeButton("←", "Назад");
    private readonly Button forward = MakeButton("→", "Вперёд");
    private readonly Button reload = MakeButton("↻", "Обновить");
    private readonly Button go = MakeButton("Открыть", "Открыть сайт");
    private bool ready;
    private static Button MakeButton(string caption, string accessible) => new()
    {
        Text = caption, AccessibleName = accessible, Dock = DockStyle.Fill,
        FlatStyle = FlatStyle.Flat, Margin = new Padding(3), TabStop = true
    };
    public BrowserWindow()
    {
        Text = "SEYVEO Browser — V178";
        Size = new Size(1200, 800);
        MinimumSize = new Size(640, 420);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        Font = new Font("Segoe UI", 10);
        BackColor = Color.White;
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 52));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 28));
        var bar = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 5, RowCount = 1, Padding = new Padding(5) };
        for (int i = 0; i < 3; i++) bar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 44));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 100));
        bar.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        bar.Controls.Add(back, 0, 0);
        bar.Controls.Add(forward, 1, 0);
        bar.Controls.Add(reload, 2, 0);
        bar.Controls.Add(address, 3, 0);
        bar.Controls.Add(go, 4, 0);
        address.AccessibleName = "Адрес сайта";
        address.Margin = new Padding(6, 8, 6, 4);
        layout.Controls.Add(bar, 0, 0);
        layout.Controls.Add(view, 0, 1);
        layout.Controls.Add(status, 0, 2);
        Controls.Add(layout);
        back.Click += (_, _) => { if (ready && view.CoreWebView2.CanGoBack) view.CoreWebView2.GoBack(); };
        forward.Click += (_, _) => { if (ready && view.CoreWebView2.CanGoForward) view.CoreWebView2.GoForward(); };
        reload.Click += (_, _) => { if (ready) view.CoreWebView2.Reload(); };
        go.Click += (_, _) => NavigateInput();
        address.KeyDown += (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; NavigateInput(); } };
        KeyPreview = true;
        KeyDown += (_, e) => { if (e.Control && e.KeyCode == Keys.L) { address.Focus(); address.SelectAll(); e.SuppressKeyPress = true; } };
        SyncButtons();
        Shown += async (_, _) => await Initialize();
    }
    private void SyncButtons()
    {
        go.Enabled = ready;
        reload.Enabled = ready;
        back.Enabled = ready && view.CoreWebView2.CanGoBack;
        forward.Enabled = ready && view.CoreWebView2.CanGoForward;
    }
    private async Task Initialize()
    {
        try
        {
            string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SEYVEO", "NativeBrowserV178", "WebView2");
            var env = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.NavigationStarting += (sender, e) =>
            {
                if (!AddressPolicy.Allowed(e.Uri, out _))
                {
                    e.Cancel = true;
                    status.Text = "Переход заблокирован: разрешены HTTPS-адреса сайтов.";
                    return;
                }
                address.Text = e.Uri;
                status.Text = "Загрузка…";
            };
            core.NavigationCompleted += (_, e) =>
            {
                status.Text = e.IsSuccess ? "Страница загружена." : "Ошибка загрузки: " + e.WebErrorStatus;
                SyncButtons();
            };
            core.SourceChanged += (_, _) =>
            {
                if (AddressPolicy.Allowed(core.Source, out _)) address.Text = core.Source;
            };
            core.HistoryChanged += (_, _) => SyncButtons();
            core.NewWindowRequested += (_, e) => { e.Handled = true; status.Text = "Новые окна пока отключены."; };
            core.PermissionRequested += (_, e) => { e.State = CoreWebView2PermissionState.Deny; };
            core.DownloadStarting += (_, e) => { e.Cancel = true; status.Text = "Загрузки появятся в следующем этапе."; };
            core.LaunchingExternalUriScheme += (_, e) => { e.Cancel = true; };
            // No host bridge, script injection, local privileged pages or TLS bypass.
            // This prototype is not a network sandbox for arbitrary sites.
            ready = true;
            view.Visible = true;
            status.Text = "Введите HTTPS-адрес, например seyveo.com. Профиль хранится локально.";
            SyncButtons();
            address.Focus();
        }
        catch (Exception ex)
        {
            if (IsDisposed) return;
            status.Text = "WebView2 недоступен. " + ex.GetType().Name;
            MessageBox.Show(this, "Не удалось запустить WebView2. Проверьте установленный Microsoft Edge WebView2 Runtime.\n\n" + ex.Message,
                "SEYVEO Browser", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }
    private void NavigateInput()
    {
        if (!ready) return;
        if (!AddressPolicy.Parse(address.Text, out var uri))
        {
            status.Text = "Введите HTTPS-адрес сайта. Поиск пока работает в прежнем окне SEYVEO.";
            return;
        }
        try { view.CoreWebView2.Navigate(uri.AbsoluteUri); }
        catch (Exception ex) { status.Text = "Ошибка перехода: " + ex.GetType().Name; }
    }
}

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if (args.SequenceEqual(new[] { "--selftest" })) return AddressPolicy.Test();
        ApplicationConfiguration.Initialize();
        Application.Run(new BrowserWindow());
        return 0;
    }
}
