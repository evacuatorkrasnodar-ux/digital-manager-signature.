using System.Drawing;
using System.Text.Json;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using NAudio.CoreAudioApi;

namespace SEYVEO.SignatureDesktop;

internal static class Entry
{
    [STAThread] static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new Shell());
    }
}

internal sealed class Shell : Form
{
    private const string Host="signature.seyveo.local";
    private readonly WebView2 view=new(){Dock=DockStyle.Fill};
    private readonly ToolStripButton openLab=new("Sound Lab"){Enabled=false};
    private readonly ToolStripButton play=new("Нативный MP3 / WAV"){Enabled=false};
    private readonly ToolStripButton stop=new("Стоп"){Enabled=false};
    private readonly ToolStrip tools=new(){Dock=DockStyle.Top,GripStyle=ToolStripGripStyle.Hidden};
    private NativePlaybackControl? transport;
    private string? track;
    private bool hostBusy,starting,openRequested;
    private readonly ToolStripLabel status=new("Инициализация");
    private readonly System.Windows.Forms.Timer timer=new(){Interval=250};
    private CancellationTokenSource? lifetime;
    private Task? worker;
    private string? pipe,lastProfile;
    private bool busy,closing,allowClose;

    public Shell()
    {
        Text="SEYVEO Sound Lab Signature · Windows Preview";
        ClientSize=new Size(1440,900);
        MinimumSize=new Size(720,520);
        AutoScaleMode=AutoScaleMode.Dpi;
        tools.Items.AddRange(new ToolStripItem[]{openLab,play,stop,new ToolStripSeparator(),status});
        Controls.Add(view);Controls.Add(tools);
        openLab.Click+=async (_,_)=>{try{await view.ExecuteScriptAsync("document.getElementById('svNowSoundLab')?.click()");}catch(Exception ex){status.Text=ex.Message;}};
        play.Click+=async (_,_)=>await Start();
        stop.Click+=(_,_)=>lifetime?.Cancel();
        timer.Tick+=async (_,_)=>await HostTick();
        Shown+=async (_,_)=>await Init();
        FormClosing+=Closing;
    }
    private static bool Local(string uri)=>Uri.TryCreate(uri,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.Host==Host&&u.IsDefaultPort;
    private async Task Init()
    {
        try
        {
            string root=Path.Combine(AppContext.BaseDirectory,"web");
            if(!File.Exists(Path.Combine(root,"index.html")))throw new FileNotFoundException("Missing packaged Signature assets.");
            var env=await CoreWebView2Environment.CreateAsync(userDataFolder:Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SEYVEO","SignaturePreview"));
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.SetVirtualHostNameToFolderMapping(Host,root,CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting+=(_,e)=>{if(!Local(e.Uri))e.Cancel=true;else if(lifetime!=null)lifetime.Cancel();};
            core.NewWindowRequested+=(_,e)=>e.Handled=true;
            core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.DownloadStarting+=(_,e)=>e.Cancel=true;
            core.FrameNavigationStarting+=(_,e)=>{if(!Local(e.Uri)&&e.Uri!="about:blank")e.Cancel=true;};
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(_,e)=>{
                if(!Local(e.Request.Uri)&&!e.Request.Uri.StartsWith("blob:https://"+Host+"/",StringComparison.Ordinal)&&!e.Request.Uri.StartsWith("data:",StringComparison.Ordinal))
                    e.Response=env.CreateWebResourceResponse(null,403,"Offline preview","Content-Type: text/plain");
            };
            // Preview is always muted on the WebView side. Only native audio is audible.
            core.IsMuted=true;
            core.NavigationCompleted+=(_,e)=>{openLab.Enabled=play.Enabled=e.IsSuccess;status.Text=e.IsSuccess?"Офлайн · откройте Sound Lab":"Ошибка загрузки интерфейса";openRequested=false;if(e.IsSuccess)timer.Start();};
            core.ProcessFailed+=(_,_)=>{lifetime?.Cancel();status.Text="Ошибка WebView2";};
            core.Navigate("https://"+Host+"/index.html");
        }
        catch(Exception ex){status.Text="Оболочка не запущена: "+ex.Message;MessageBox.Show(this,status.Text,"SEYVEO",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
    }
    private async Task HostTick()
    {
        if(hostBusy||closing||view.CoreWebView2==null)return;
        hostBusy=true;
        try
        {
            var json=await view.ExecuteScriptAsync("window.seyveoDesktopPoll?.()??null");
            using var poll=JsonDocument.Parse(json);
            if(poll.RootElement.ValueKind!=JsonValueKind.Object)return;
            var p=poll.RootElement;
            bool ready=p.GetProperty("ready").GetBoolean();
            tools.Visible=!ready;
            if(!ready&&!openRequested){openRequested=true;await view.ExecuteScriptAsync("document.getElementById('svNowSoundLab')?.click()");}
            string? action=p.GetProperty("action").GetString();
            if(!ready&&lifetime!=null)lifetime.Cancel();
            if(ready&&action=="open")
            {
                if(lifetime!=null){lifetime.Cancel();var active=worker;if(active!=null)try{await active;}catch{}}
                if(lifetime==null&&!starting)_=Start();
            }
            else if(ready&&action=="toggle")
            {
                if(lifetime==null&&!starting)_=Start();else transport?.Toggle();
            }
            if(ready)await Pump();
        }
        catch(Exception ex){if(!closing){tools.Visible=true;status.Text=ex.Message;lifetime?.Cancel();}}
        finally{hostBusy=false;}
    }
    private async Task Start()
    {
        if(lifetime!=null||starting||closing||view.CoreWebView2==null)return;
        starting=true;play.Enabled=false;
        try
        {
            string check=await view.ExecuteScriptAsync("window.seyveoDesktopReady?.()===true");
            if(check!="true"){status.Text="Сначала откройте Sound Lab";return;}
            using var picker=new OpenFileDialog{Filter="Музыка (*.mp3;*.wav)|*.mp3;*.wav",CheckFileExists=true,Multiselect=false};
            if(picker.ShowDialog(this)!=DialogResult.OK)return;
            using var devices=new MMDeviceEnumerator();
            using var device=devices.GetDefaultAudioEndpoint(DataFlow.Render,Role.Multimedia);
            if(MessageBox.Show(this,"Выход Windows: "+device.FriendlyName+"\nУменьшите громкость колонок. Запустить нативный звук?","SEYVEO",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
            string output=device.ID,path=picker.FileName;
            // Do not feed native playback through the browser's audio graph.
            view.CoreWebView2.IsMuted=true;
            await view.ExecuteScriptAsync("window.seyveoDesktopPauseBrowser?.()");
            var cts=new CancellationTokenSource();lifetime=cts;stop.Enabled=true;lastProfile=null;pipe=null;
            var sessionTransport=new NativePlaybackControl();transport=sessionTransport;track=Path.GetFileName(path);
            string volumeJson=await view.ExecuteScriptAsync("window.seyveoDesktopVolume?.()??55");
            if(int.TryParse(volumeJson,out var level))sessionTransport.Volume=level;
            status.Text="Запуск "+Path.GetFileName(path);
            var ready=new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
            var running=Task.Run(()=>global::DirectPlayback.Run(output,"file",path,name=>ready.TrySetResult(name),cts.Token,sessionTransport));
            worker=running;
            try
            {
                var first=await Task.WhenAny(ready.Task,running,Task.Delay(10000,cts.Token));
                if(first==ready.Task&&!cts.IsCancellationRequested)
                {
                    pipe=await ready.Task;
                    await Pump();

                }
                else if(!running.IsCompleted)cts.Cancel();
                await running;
                if(!closing)status.Text="Нативный звук остановлен";
            }
            finally
            {
                cts.Cancel();pipe=null;worker=null;lifetime=null;lastProfile=null;transport=null;track=null;cts.Dispose();
                stop.Enabled=false;
                if(!closing)await view.ExecuteScriptAsync("window.seyveoDesktopPresent?.(null)");
            }
        }
        catch(OperationCanceledException){if(!closing)status.Text="Остановлено";}
        catch(Exception ex){if(!closing)status.Text="Ошибка: "+ex.Message;}
        finally{starting=false;if(!closing)play.Enabled=true;}
    }
    private static JsonSerializerOptions JsonOptions=new(){PropertyNamingPolicy=JsonNamingPolicy.CamelCase};
    private static string Encode(object value)=>JsonSerializer.Serialize(value,JsonOptions);
    private static void Require(JsonElement e){if(e.GetProperty("protocol").GetInt32()!=1||!e.GetProperty("ok").GetBoolean())throw new InvalidOperationException("DSP rejected request.");}
    private async Task<JsonDocument> Send(string name,object request,CancellationToken token)
    {
        token.ThrowIfCancellationRequested();
        var result=JsonDocument.Parse(await global::AudioControl.Send(name,Encode(request),token));
        try{Require(result.RootElement);return result;}catch{result.Dispose();throw;}
    }
    private async Task Pump()
    {
        if(busy||pipe==null||lifetime==null||closing||lifetime.IsCancellationRequested)return;
        var cts=lifetime;var token=cts.Token;string name=pipe;busy=true;
        try
        {
            using var initial=await Send(name,new{protocol=1,command="status"},token);
            var initialRoot=initial.RootElement;
            if(initialRoot.GetProperty("mode").GetString()!="direct-playback")throw new InvalidOperationException("Unexpected native route.");
            string bands=initialRoot.GetProperty("availableBands").GetRawText();
            string json=await view.ExecuteScriptAsync("window.seyveoDesktopRead?.("+bands+")??null");
            token.ThrowIfCancellationRequested();
            using var snapshot=JsonDocument.Parse(json);
            var p=snapshot.RootElement;
            if(p.ValueKind!=JsonValueKind.Object)throw new InvalidOperationException("Sound Lab закрыт или не готов.");
            if(transport!=null)transport.Volume=p.GetProperty("volume").GetInt32();
            string key=Encode(new{enabled=p.GetProperty("enabled"),gains=p.GetProperty("gains"),effects=p.GetProperty("effects"),stage=p.GetProperty("stage")});
            if(lastProfile!=key)
            {
                // Only these four bounded native commands can be issued. No raw IPC,
                // renderer-chosen path, device, file operations or native host objects.
                var gains=p.GetProperty("gains");
                var fx=p.GetProperty("effects");var stage=p.GetProperty("stage");
                using var a=await Send(name,new{protocol=1,command="setProfile",gains},token);
                using var b=await Send(name,new{protocol=1,command="setEffects",bassDb=fx.GetProperty("bassDb").GetSingle(),compressor=fx.GetProperty("compressor").GetBoolean(),thresholdDb=fx.GetProperty("thresholdDb").GetSingle(),ratio=fx.GetProperty("ratio").GetSingle()},token);
                using var c=await Send(name,new{protocol=1,command="setStage",width=stage.GetProperty("width").GetSingle(),balance=stage.GetProperty("balance").GetSingle(),space=stage.GetProperty("space").GetSingle()},token);
                using var d=await Send(name,new{protocol=1,command="setEnabled",enabled=p.GetProperty("enabled").GetBoolean()},token);
                lastProfile=key;
            }
            using var latest=await Send(name,new{protocol=1,command="status"},token);
            token.ThrowIfCancellationRequested();
            var state=latest.RootElement;
            string message=Encode(new{sampleRate=state.GetProperty("sampleRate").GetInt32(),spectrum=state.GetProperty("spectrum"),warnings=p.GetProperty("warnings"),requested=state.GetProperty("requestedRevision").GetInt64(),applied=state.GetProperty("appliedRevision").GetInt64(),meter=state.GetProperty("meter"),peaks=state.GetProperty("peaks"),reduction=state.GetProperty("effects").GetProperty("reductionDb"),limiter=state.GetProperty("stage").GetProperty("reductionDb"),track,paused=transport?.Paused??false,position=transport?.Position??0,duration=transport?.Duration??0});
            await view.ExecuteScriptAsync("window.seyveoDesktopPresent?.("+message+")");
            if(cts==lifetime&&!token.IsCancellationRequested&&!closing)status.Text="Windows DSP · "+state.GetProperty("sampleRate").GetInt32()+" Гц · нативный файл";
        }
        catch(OperationCanceledException)when(token.IsCancellationRequested){}
        catch(Exception ex){if(cts==lifetime&&!closing){status.Text="DSP: "+ex.Message;cts.Cancel();}}
        finally{busy=false;}
    }
    private async void Closing(object? sender,FormClosingEventArgs e)
    {
        if(allowClose||lifetime==null){timer.Dispose();return;}
        e.Cancel=true;if(closing)return;closing=true;timer.Stop();lifetime.Cancel();
        if(worker!=null)try{await worker;}catch{}
        await Task.Yield();allowClose=true;Close();
    }
}
