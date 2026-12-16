using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Net;
using System.Diagnostics;
using System.Net.Http;
using System.Text.Json;
using System.Text;
using System.Text.RegularExpressions;

namespace Seyveo.Browser;

// V199: conservative live EN -> RU keyboard correction, only in the native address/search field.
internal static class SearchKeyboardPolicy
{
    private const string En = "qwertyuiop[]asdfghjkl;'zxcvbnm,";
    private const string Ru = "йцукенгшщзхъфывапролджэячсмитьб";
    private static readonly HashSet<string> Words = new((
        "привет здравствуйте давай спасибо пожалуйста брат братуль родной как что где когда почему зачем сколько " +
        "найти поиск искать купить цена цены стоимость недорого дешево дешево лучший лучшие новый новая новые " +
        "машина машины автомобиль автомобили запчасти аксессуары магазин магазины краснодар москва россия погода " +
        "сегодня завтра вчера новости музыка музыки музыку песня песни слушать радио фильм фильмы кино сериал скачать " +
        "видео смотреть фото картинки картинки рецепт рецепты доставка заказать ремонт настройка настройки акустика " +
        "акустики звук звука колонки наушники усилитель эквалайзер компьютер телефон айфон браузер интернет " +
        "сайт сайты работа вакансии квартира квартиры дом дома гостиница билеты поезд самолет расписание " +
        "открыть закрыть включить выключить помоги покажи расскажи адрес карта рядом ближайший инструкция " +
        "отзывы характеристики сравнение обзор обучение школа университет документы паспорт армения перевод " +
        "детали двигатель масло шины диски каталог официальный оригинал футбол хоккей здоровье температура").Split(' ', StringSplitOptions.RemoveEmptyEntries),
        StringComparer.Ordinal);
    private static readonly HashSet<string> Protected = new((
        "bmw apple google youtube windows microsoft edge chrome safari firefox seyveo sayvi " +
        "hello world search music radio video audio sound online internet browser login password " +
        "test testing review news shop store price buy sale download car cars auto home map " +
        "software hardware computer phone iphone android samsung mercedes audi toyota honda " +
        "ford bmw porsche tesla lexus kia hyundai volvo spotify github openai chatgpt " +
        "email mail web http https www com net org pdf json html css javascript " +
        "data app apps help support settings cookie cookies accept reject privacy " +
        "yes no and the for you are how why what where when with from this that").Split(' ', StringSplitOptions.RemoveEmptyEntries),
        StringComparer.OrdinalIgnoreCase);
    internal static string? Correction(string value)
    {
        if (value.Length == 0 || value.Length > 400 ||
            value.Any(c => c is '.' or '/' or '\\' or ':' or '@' or '=' or '#' or '&' or '_' || char.IsControl(c)))
            return null;
        var match = Regex.Match(value, @"(?:^|\s)([A-Za-z\[\];',]+)( ?)$", RegexOptions.CultureInvariant);
        if (!match.Success) return null;
        var token = match.Groups[1];
        // Short words only at a boundary; longer recognized words can switch while typing.
        if (token.Length < 3 || (token.Length < 5 && match.Groups[2].Length == 0) || Protected.Contains(token.Value)) return null;
        var corrected = new StringBuilder(token.Length);
        foreach (char ch in token.Value)
        {
            int index = En.IndexOf(char.ToLowerInvariant(ch));
            if (index < 0) return null;
            char next = Ru[index];
            corrected.Append(char.IsUpper(ch) ? char.ToUpperInvariant(next) : next);
        }
        string word = corrected.ToString();
        if (!Words.Contains(word.ToLowerInvariant())) return null;
        return value[..token.Index] + word + value[(token.Index + token.Length)..];
    }
    internal static int Test()
    {
        var cases = new (string Input, string? Expected)[] {
            ("ghbdtn","привет"), ("lfdfq","давай"), ("GHBDTN","ПРИВЕТ"),
            ("Ghbdtn","Привет"), ("rfr",null), ("rfr ","как "), ("xnj ","что "),
            ("gj;fkeqcnf","пожалуйста"), ("gjbc rfr ","gjbc как "),
            ("BMW regbnm","BMW купить"), ("найти vepsre","найти музыку"),
            ("rfr yfcnjbnm",null), ("bmw",null), ("apple",null), ("hello",null),
            ("https://example.com/ghbdtn",null), ("ghbdtn.com",null), ("name@ghbdtn",null),
            ("x5",null), ("Россия",null), ("randomtext",null), ("ghbd",null),
            ("ghbdtn!",null), ("",null), ("hello world",null), ("ghbdtn_abc",null)
        };
        return En.Length == Ru.Length && cases.All(x => Correction(x.Input) == x.Expected) ? 0 : 1;
    }
}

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
    internal static string Classify(string value, out Uri? address, out string query)
    {
        address = null;
        query = "";
        string input = value.Trim();
        if (input.Length == 0) return "invalid";
        bool forceSearch = input.StartsWith('?');
        if (!forceSearch && Parse(input, out var uri)) { address = uri; return "address"; }
        if (!forceSearch && (Regex.IsMatch(input, @"^[a-zA-Z][a-zA-Z0-9+.-]*:") || input.StartsWith("//") || input.Contains("://")))
            return "blocked";
        query = forceSearch ? input[1..].Trim() : input;
        if (query.Length == 0 || query.Length > 400 || query.Any(char.IsControl)) return "invalid";
        return "search";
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
        var queries = new (string, string, string)[] {
            ("seyveo.com", "address", ""), ("Россия", "search", "Россия"),
            ("настройка акустики", "search", "настройка акустики"),
            ("?seyveo.com", "search", "seyveo.com"), ("http://example.org", "blocked", ""),
            ("javascript:alert(1)", "blocked", ""), ("", "invalid", ""),
            ("?", "invalid", "")
        };
        return cases.All(c => Parse(c.Item1, out _) == c.Item2) &&
            queries.All(c => Classify(c.Item1, out _, out var q) == c.Item2 && q == c.Item3) ? 0 : 1;
    }
}

// V187 SEYVEO Shield: independently authored, categorized domain rules.
internal static class TrackerPolicy
{
    private static readonly (string Domain, string Kind)[] Rules = {
        ("google-analytics.com","tracker"), ("analytics.google.com","tracker"),
        ("mc.yandex.ru","tracker"), ("mc.yandex.com","tracker"),
        ("doubleclick.net","ad"), ("googlesyndication.com","ad"),
        ("googleadservices.com","ad"), ("syndicatedsearch.goog","ad"),
        ("an.yandex.ru","ad"), ("ads.adfox.ru","ad")
    };
    internal static IEnumerable<string> Domains => Rules.Select(r => r.Domain);
    internal static bool Matches(string host, string domain) =>
        host.Equals(domain, StringComparison.OrdinalIgnoreCase) ||
        host.EndsWith("." + domain, StringComparison.OrdinalIgnoreCase);
    internal static string? MatchKind(string? pageHost, string request, bool document)
    {
        if (document || string.IsNullOrEmpty(pageHost) ||
            !Uri.TryCreate(request, UriKind.Absolute, out var u) ||
            (u.Scheme != "https" && u.Scheme != "http")) return null;
        string host = u.IdnHost.TrimEnd('.');
        foreach (var rule in Rules)
            if (Matches(host, rule.Domain) && !Matches(pageHost.TrimEnd('.'), rule.Domain))
                return rule.Kind;
        return null;
    }
    internal static bool ShouldBlock(string? pageHost, string request, bool document) =>
        MatchKind(pageHost, request, document) != null;
    internal static int Test()
    {
        var cases = new (string?,string,bool,bool)[] {
            ("example.org","https://www.google-analytics.com/g/collect",false,true),
            ("example.org","https://analytics.google.com/g/collect",false,true),
            ("example.org","https://ad.doubleclick.net/a",false,true),
            ("example.org","http://doubleclick.net/a",false,true),
            ("example.org","https://doubleclick.net.evil.org/a",false,false),
            ("example.org","https://notdoubleclick.net/a",false,false),
            ("example.org","https://example.org/doubleclick.net",false,false),
            ("example.org","https://doubleclick.net/a",true,false),
            ("doubleclick.net","https://ad.doubleclick.net/a",false,false),
            (null,"https://doubleclick.net/a",false,false),
            ("example.org","https://www.youtube.com/a",false,false),
            ("example.org","file:///tmp/test",false,false)
        };
        var kinds = new (string,string,string?)[] {
            ("example.org","https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js","ad"),
            ("example.org","https://www.googleadservices.com/pagead/a","ad"),
            ("example.org","https://syndicatedsearch.goog/a","ad"),
            ("example.org","https://an.yandex.ru/a","ad"),
            ("example.org","https://ads.adfox.ru/a","ad"),
            ("example.org","https://mc.yandex.ru/watch/1","tracker"),
            ("example.org","https://mc.yandex.com/watch/1","tracker"),
            ("example.org","https://www.google-analytics.com/a","tracker"),
            ("example.org","https://accounts.google.com/a",null),
            ("example.org","https://yastatic.net/a",null),
            ("example.org","https://www.bmw.ru/a",null),
            ("example.org","https://mc.yandex.ru.example.org/a",null),
            ("mc.yandex.ru","https://mc.yandex.ru/a",null),
            ("example.org","https://googleadservices.com./a","ad")
        };
        return cases.All(c => ShouldBlock(c.Item1,c.Item2,c.Item3)==c.Item4) &&
            kinds.All(c => MatchKind(c.Item1,c.Item2,false)==c.Item3) ? 0 : 1;
    }
}

// V188: conservative, user-initiated consent adapter. No cookie writes or banner hiding.
// Eight detection selectors adapted from Consent-O-Matic Rules.json blob 0b90a875245c4b3bd5bd8df55fcb16b5e7bf8f1a.
// Upstream license is reproduced in native-browser/CONSENT-O-MATIC-LICENSE.txt.
internal static class ConsentPolicy
{
    private const string Script = """
        ((expected, action) => {
          if (window.top !== window || location.href !== expected ||
              location.protocol !== "https:") return "changed";
          const adapters = [
            ["onetrust", "#onetrust-banner-sdk", "button#onetrust-reject-all-handler"],
            ["cookiebot", "#CybotCookiebotDialog", "button#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll"],
            ["autodesk","#adsk-eprivacy-body",null],
            ["evidon","#_evidon_banner",null],
            ["cookielab","#cookieLab",null],
            ["cookiebar","#cookie-law-info-bar",null],
            ["ezcookie","#ez-cookie-dialog",null],
            ["oil",".as-oil-content-overlay",null],
            ["quantcast",".qc-cmp-ui-container.qc-cmp-showing",null],
            ["wordpressgdpr",".wpgdprc-consent-bar",null]
          ];
          const visible = el => {
            if (!el || !el.isConnected || !el.getClientRects().length) return false;
            const style = getComputedStyle(el);
            return style.visibility === "visible" && style.display !== "none" &&
              style.opacity !== "0" && !el.closest('[hidden],[inert],[aria-hidden="true"]');
          };
          const found = adapters.flatMap(a => Array.from(document.querySelectorAll(a[1]), banner => ({a,banner})));
          const matches = found.filter(x => visible(x.banner));
          if (matches.length > 1) return "unknown";
          const norm = s => (s || "").trim().replace(/\s+/g," ").toLowerCase();
          const allowed = ["reject all", "reject all cookies", "reject optional cookies",
            "decline all", "only necessary cookies", "necessary cookies only",
            "отклонить все", "отклонить всё", "отклонить все файлы cookie",
            "только необходимые", "только необходимые cookie",
            "alle ablehnen", "nur notwendige cookies"];
          // V197: bounded local heuristic, never consults an AI service or reads form values.
          if (!matches.length) {
            const candidates = document.querySelectorAll('dialog,[role="dialog"],[aria-modal="true"],[id*="cookie" i],[class*="cookie" i]');
            if (candidates.length > 120) return "unknown";
            const eligible = new Set();
            const acceptLabels = ["accept all", "accept all cookies", "allow all", "allow all cookies",
              "принять все", "принять всё", "принять все cookie", "принять все файлы cookie",
              "alle akzeptieren", "alle cookies akzeptieren"];
            for (const candidate of candidates) {
              if (candidate === document.body || candidate === document.documentElement ||
                  !visible(candidate) || candidate.closest("form")) continue;
              const style = getComputedStyle(candidate);
              if (!["fixed","sticky"].includes(style.position) &&
                  !candidate.matches('dialog,[role="dialog"],[aria-modal="true"]')) continue;
              const text = norm(candidate.innerText);
              if (text.length < 45 || text.length > 1600 ||
                  !/\bcookies?\b|куки|куки-файл/.test(text) ||
                  !/privacy|consent|tracking|optional|necessary|конфиденциальност|согласие|согласия|необязательн|необходим|datenschutz|einwilligung|notwendig/.test(text)) continue;
              if (candidate.querySelector('input,textarea,select,form,[contenteditable="true"]')) continue;
              const controls = Array.from(candidate.querySelectorAll('button'));
              if (controls.length < 2 || controls.length > 12) continue;
              const safe = controls.filter(b => visible(b) && !b.disabled && !b.form &&
                b.getAttribute("type")?.toLowerCase() === "button" &&
                b.getAttribute("aria-disabled") !== "true");
              const reject = safe.filter(b => allowed.includes(norm(b.innerText)));
              const accept = safe.filter(b => acceptLabels.includes(norm(b.innerText)));
              if (reject.length === 1 && accept.length === 1) eligible.add(reject[0]);
              if (eligible.size > 1) return "unknown";
            }
            if (eligible.size !== 1) return found.length ? "hidden" : "unknown";
            if (action === "probe") return "supported-localheuristic";
            if (action !== "reject-localheuristic") return "unknown";
            eligible.values().next().value.click();
            return "clicked";
          }
          const {a,banner} = matches[0];
          if (!a[2] && !/cookie|куки|файлы cookie|datenschutz|tracking|consent/i.test(banner.innerText || "")) return "unknown";
          const buttons = Array.from(banner.querySelectorAll(a[2] || 'button,[role="button"],input[type="button"]'));
          if (buttons.length > 100 || (a[2] && buttons.length !== 1)) return "unknown";
          const rejects = buttons.filter(button => visible(button) && !button.disabled &&
              button.getAttribute("aria-disabled") !== "true" &&
              allowed.includes(norm(button.innerText || button.value)));
          if (rejects.length !== 1) return "unknown";
          const button = rejects[0];
          if (action === "probe") return "supported-" + a[0];
          if (action !== "reject-" + a[0]) return "unknown";
          button.click();
          return "clicked";
        })
        """;
    private static readonly string[] AdapterIds = { "onetrust", "cookiebot", "autodesk", "evidon", "cookielab", "cookiebar", "ezcookie", "oil", "quantcast", "wordpressgdpr", "localheuristic" };
    internal static bool IsSupported(string? result) =>
        result != null && AdapterIds.Any(id => result == "supported-" + id);
    internal static string RejectAction(string result) => IsSupported(result)
        ? "reject-" + result["supported-".Length..] : "invalid";
    internal static string Build(string expected, string action) =>
        Script + "(" + JsonSerializer.Serialize(expected) + "," + JsonSerializer.Serialize(action) + ")";
}

// V191: narrow, reversible cosmetic rule for the BMW RU accept-only notice.
// Hiding a notice is not rejecting cookies and does not change consent state.
internal static class CleanPolicy
{
    private const string CleanScript = """
        ((expected, action) => {
          if (window.top !== window || location.href !== expected) return "unsupported";
          const rules = {
            "https://www.bmw.ru": { button: "принять", phrases: ["мы используем файлы cookie", "оставаясь на этом сайте", "третьим лицам", "читать полностью"] },
            "https://shop.bmw.ru": { button: "продолжить", phrases: ["мы используем cookie", "на сайте shop.bmw.ru используются cookie-файлы", "вы не возражаете против", "подробнее о cookie-файлах"] }
          };
          const rutube = location.origin === "https://rutube.ru";
          const rule = rutube ? { button: "ок", phrases: ["собираем cookie", "оставаясь на rutube", "соглашаетесь на их обработку", "отключить можно в настройках браузера"] } : rules[location.origin];
          if (!rule) return "unsupported";
          const id = rutube ? "seyveo-clean-rutube-v209" : "seyveo-clean-bmw-v191";
          const marker = "data-" + id;
          const marked = document.querySelectorAll("[" + marker + "]");
          let sheet = document.getElementById(id);
          const cssText = "[" + marker + '="1"]{display:none!important}';
          const ownSheet = () => sheet && sheet.tagName === "STYLE" && sheet.textContent === cssText;
          if (action === "restore") {
            if (!ownSheet()) return "not-hidden";
            if (marked.length > 1) return "ambiguous";
            if (marked.length === 1) marked[0].removeAttribute(marker);
            sheet.remove();
            return "restored";
          }
          if (action !== "hide") return "unknown";
          if (marked.length === 1 && ownSheet() &&
              getComputedStyle(marked[0]).display === "none") return "hidden";
          // A single-page application may remove the banner but leave our style behind.
          if (!marked.length && ownSheet()) { sheet.remove(); sheet = null; }
          if (marked.length || sheet) return "ambiguous";
          const norm = s => (s || "").replace(/\u00ad/g,"").replace(/[\u2010-\u2015\u2212]/g,"-").trim().replace(/\s+/g," ").toLowerCase();
          const shop = location.origin === "https://shop.bmw.ru";
          const buttons = Array.from(document.querySelectorAll(shop ? 'button,[role="button"],input[type="button"],a' : 'button,[role="button"],input[type="button"]'));
          if (buttons.length > 2000) return "unknown";
          const visible = el => el.isConnected && el.getClientRects().length > 0 &&
              getComputedStyle(el).visibility === "visible" &&
              getComputedStyle(el).display !== "none";
          let accepts = buttons.filter(b => visible(b) &&
              (norm(b.innerText || b.value) === rule.button || (rutube && norm(b.innerText || b.value) === "ok")));
          if (rutube) accepts = accepts.filter(b => !accepts.some(other => other !== b && other.contains(b)));
          if (!accepts.length) return "no-button";
          if (!rutube && accepts.length !== 1) return "ambiguous";
          if (rutube && accepts.length > 30) return "ambiguous";
          let candidate = null;
          let rutubeStage = 0;
          for (const accept of accepts) {
          let el = accept.parentElement;
          for (let depth = 0; el && depth < 10 && el !== document.body && el !== document.documentElement; depth++, el = el.parentElement) {
            const t = norm(el.innerText);
            if (t.length < (rutube ? 75 : 160) || t.length > (rutube ? 450 : 1500) ||
                !rule.phrases.every(p => t.includes(p))) continue;
            if (rutube) rutubeStage = Math.max(rutubeStage, 1);
            const controls = el.querySelectorAll('button,[role="button"],input,select,textarea');
            if (!rutube && Array.from(controls).some(control => control !== accept)) continue;
            if (rutube) {
              // Match the exact notice text, independent of DOM ordering of its OK button.
              const compact = v => norm(v).replace(/[\s.,—:;!?\-\u200b\u200c\u200d\u2060\uFEFF]/g,"");
              const body = "собираемcookieоставаясьнаrutubeвысоглашаетесьнаихобработкуотключитьможновнастройкахбраузера";
              const plain = compact(t);
              const label = compact(accept.innerText || accept.value);
              if (!["ок","ok"].includes(label)) continue;
              let exact = plain === body && accept.matches('input[type="button"]');
              for (let at = plain.indexOf(label); at >= 0; at = plain.indexOf(label, at+1)) {
                if (plain.slice(0,at) + plain.slice(at+label.length) === body) { exact = true; break; }
              }
              if (!exact) continue;
              rutubeStage = Math.max(rutubeStage, 2);
              if (el.querySelector("video,audio,iframe,form,[contenteditable],object,embed")) continue;
              const privacy = a => compact(a.innerText) === "соглашаетесьнаихобработку";
              const links = Array.from(el.querySelectorAll("a[href]"));
              // V213: live RUTUBE card contains two copies of the same privacy link.
              if (links.length > 2 || links.some(a => !privacy(a))) continue;
              if (Array.from(controls).some(control => control !== accept &&
                  !(accept.contains(control) && !control.matches("input,select,textarea")) &&
                  !(control.matches('[role="button"]') && control.closest("a[href]") && privacy(control.closest("a[href]"))))) continue;
              rutubeStage = Math.max(rutubeStage, 3);
            }
            if (shop && Array.from(el.querySelectorAll("a")).some(link =>
                link !== accept && norm(link.innerText) !== "подробнее о cookie-файлах")) continue;
            const r = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            if (!visible(el) || r.width < 220 || r.height < (rutube ? 32 : 130) ||
                r.width > window.innerWidth * (rutube ? 1.01 : 0.96) || r.height > window.innerHeight * 0.96) continue;
            if (!rutube && !["fixed","absolute","sticky"].includes(style.position)) continue;
            if (rutube) {
              if (r.height > Math.min(220, window.innerHeight * 0.4) || r.bottom < window.innerHeight * 0.65 ||
                  r.top < window.innerHeight * 0.5 || r.bottom > window.innerHeight + 8) continue;
              rutubeStage = Math.max(rutubeStage, 4);
              // The visible card may be static inside a positioned overlay.
              // Never hide the positioning ancestor; hide only the exact card.
              let wrapper = el, positioned = false;
              for (let i = 0; wrapper && i < 6 && wrapper !== document.body && wrapper !== document.documentElement; i++, wrapper = wrapper.parentElement) {
                if (["fixed","absolute","sticky"].includes(getComputedStyle(wrapper).position)) { positioned = true; break; }
              }
              if (!positioned) continue;
            }
            if (candidate && candidate !== el) return "ambiguous";
            candidate = el;
            break;
          }
          }
          if (!candidate) return rutube ? ["rutube-text","rutube-order","rutube-controls","rutube-size","rutube-position"][rutubeStage] : "structure";
          const css = document.createElement("style");
          css.id = id;
          css.textContent = cssText;
          candidate.setAttribute(marker,"1");
          try {
            (document.head || document.documentElement).appendChild(css);
            if (getComputedStyle(candidate).display === "none") return "hidden";
          } catch {}
          css.remove();
          candidate.removeAttribute(marker);
          return "css-blocked";
        })
        """;
    internal static bool IsRutube(Uri uri) => uri.GetLeftPart(UriPartial.Authority) == "https://rutube.ru";
    internal static bool Supports(Uri uri) =>
        IsRutube(uri) || uri.GetLeftPart(UriPartial.Authority) is "https://www.bmw.ru" or "https://shop.bmw.ru";
    internal static string Build(string expected, bool restore) =>
        CleanScript + "(" + JsonSerializer.Serialize(expected) + "," +
        JsonSerializer.Serialize(restore ? "restore" : "hide") + ")";
}

// V198: native, non-activating feedback. Only observed operations are described.
internal static class ShieldNoticePolicy
{
    internal static string? Body(long ads, long trackers, bool rejected, bool collapsed)
    {
        var lines = new List<string>();
        if (ads > 0) lines.Add($"Рекламных запросов заблокировано: {ads}");
        if (trackers > 0) lines.Add($"Запросов трекеров заблокировано: {trackers}");
        if (rejected) lines.Add("Отправлен отказ от необязательных cookie.");
        if (collapsed) lines.Add("Cookie-баннер свёрнут визуально.");
        return lines.Count == 0 ? null : string.Join("\n", lines);
    }
    internal static int Test()
    {
        return Body(0,0,false,false) == null &&
            Body(2,0,false,false) == "Рекламных запросов заблокировано: 2" &&
            Body(0,3,false,false) == "Запросов трекеров заблокировано: 3" &&
            Body(0,0,true,false) == "Отправлен отказ от необязательных cookie." &&
            Body(0,0,false,true) == "Cookie-баннер свёрнут визуально." &&
            Body(1,2,true,true)!.Split('\n').Length == 4 &&
            Body(-1,-1,false,false) == null ? 0 : 1;
    }
}

internal sealed class ShieldNoticeForm : Form
{
    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= 0x08000000 | 0x00000080; // NOACTIVATE | TOOLWINDOW
            return cp;
        }
    }
    internal ShieldNoticeForm(string message, int dpi)
    {
        int S(int value) => (int)Math.Round(value * Math.Max(96, dpi) / 96.0);
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.White;
        AccessibleName = "Сэйви — Shield";
        ClientSize = new Size(S(356), S(55 + 21 * message.Split('\n').Length));
        var heading = new Label { Text = "Сэйви · Shield", Location = new Point(S(49), S(10)),
            Size = new Size(S(290), S(23)), Font = new Font("Segoe UI Semibold", 11), ForeColor = Color.FromArgb(33,109,104) };
        var body = new Label { Text = message, Location = new Point(S(49), S(35)),
            Size = new Size(S(296), ClientSize.Height - S(40)), Font = new Font("Segoe UI", 9),
            ForeColor = Color.FromArgb(35,45,46), AutoEllipsis = false };
        var icon = new Panel { Location = new Point(S(12), S(13)), Size = new Size(S(28), S(28)) };
        icon.Paint += (_, e) =>
        {
            e.Graphics.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            using var brush = new SolidBrush(Color.FromArgb(33,109,104));
            e.Graphics.FillEllipse(brush, 1, 1, icon.Width - 2, icon.Height - 2);
            using var pen = new Pen(Color.White, S(2)) { StartCap = System.Drawing.Drawing2D.LineCap.Round, EndCap = System.Drawing.Drawing2D.LineCap.Round };
            e.Graphics.DrawLines(pen, new[] { new Point(S(7),S(14)), new Point(S(12),S(19)), new Point(S(21),S(10)) });
        };
        Controls.Add(heading); Controls.Add(body); Controls.Add(icon);
        using var shape = new System.Drawing.Drawing2D.GraphicsPath();
        int d = S(20), w = ClientSize.Width, h = ClientSize.Height;
        shape.AddArc(0,0,d,d,180,90); shape.AddArc(w-d-1,0,d,d,270,90);
        shape.AddArc(w-d-1,h-d-1,d,d,0,90); shape.AddArc(0,h-d-1,d,d,90,90); shape.CloseFigure();
        Region = new Region(shape);
        Paint += (_, e) => { e.Graphics.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            using var pen = new Pen(Color.FromArgb(219,226,225));
            if (Region != null) { using var border = new System.Drawing.Drawing2D.GraphicsPath();
                border.AddArc(0,0,d,d,180,90); border.AddArc(w-d-1,0,d,d,270,90);
                border.AddArc(w-d-1,h-d-1,d,d,0,90); border.AddArc(0,h-d-1,d,d,90,90);
                border.CloseFigure(); e.Graphics.DrawPath(pen,border); } };
    }
}

internal sealed class BrowserPane : UserControl
{
    private readonly SignatureHome home = new();
    private readonly WebView2 view = new() { Dock = DockStyle.Fill, Visible = false };
    private readonly TextBox address = new() { Dock = DockStyle.Fill, PlaceholderText = "Поиск или адрес" };
    private static bool smartKeyboard = true;
    private static string KeyboardPreferencePath => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SEYVEO", "NativeBrowserV178", "smart-keyboard.txt");
    private string? keyboardOriginal;
    private string? keyboardCorrected;
    private InputLanguage? keyboardBefore;
    private readonly ToolStripMenuItem keyboardItem = new("Умная раскладка (EN → RU)");
    private readonly ContextMenuStrip addressMenu = new();
    private void InitSmartKeyboard()
    {
        try { var file = new FileInfo(KeyboardPreferencePath); smartKeyboard = !(file.Exists && file.Length <= 16 && File.ReadAllText(file.FullName) == "off"); }
        catch { }
        addressMenu.Items.Add("Вырезать", null, (_, _) => address.Cut());
        addressMenu.Items.Add("Копировать", null, (_, _) => address.Copy());
        addressMenu.Items.Add("Вставить", null, (_, _) => address.Paste());
        addressMenu.Items.Add("Выделить всё", null, (_, _) => address.SelectAll());
        addressMenu.Items.Add(new ToolStripSeparator());
        addressMenu.Items.Add(keyboardItem);
        addressMenu.Opening += (_, _) => keyboardItem.Checked = smartKeyboard;
        keyboardItem.Click += (_, _) =>
        {
            smartKeyboard = !smartKeyboard;
            keyboardItem.Checked = smartKeyboard;
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(KeyboardPreferencePath)!);
                File.WriteAllText(KeyboardPreferencePath, smartKeyboard ? "on" : "off");
            }
            catch { status.Text = "Настройка действует в текущем сеансе; сохранить её не удалось."; }
        };
        address.ContextMenuStrip = addressMenu;
    }
    private void CorrectSearchKeyboard(Keys key)
    {
        if (!smartKeyboard || !address.Focused || address.SelectionLength != 0 ||
            address.SelectionStart != address.TextLength || ModifierKeys != Keys.None || closing) return;
        // Only ordinary key release after typing; no clipboard or global keyboard hook.
        if (!((int)key >= (int)Keys.A && (int)key <= (int)Keys.Z) && key != Keys.Space) return;
        string original = address.Text;
        if (original.Length == 0) return;
        if (key == Keys.Space ? original[^1] != ' ' : char.ToUpperInvariant(original[^1]) != (char)(int)key) return;
        try
        {
            var current = InputLanguage.CurrentInputLanguage;
            if (current.Culture.TwoLetterISOLanguageName != "en") return;
            string? corrected = SearchKeyboardPolicy.Correction(original);
            if (corrected == null) return;
            var russian = InputLanguage.InstalledInputLanguages.Cast<InputLanguage>()
                .FirstOrDefault(l => l.Culture.TwoLetterISOLanguageName == "ru");
            // If RU is absent, do not change text mid-typing without switching the keyboard.
            if (russian == null) return;
            InputLanguage.CurrentInputLanguage = russian;
            if (InputLanguage.CurrentInputLanguage.Culture.TwoLetterISOLanguageName != "ru") return;
            keyboardBefore = current;
            keyboardOriginal = original;
            keyboardCorrected = corrected;
            address.Text = corrected;
            address.SelectionStart = address.TextLength;
            status.Text = "Сэйви исправила раскладку · Ctrl+Z — отменить";
        }
        catch { /* Leave typing available on any OS/IME failure. */ }
    }
    private bool UndoSmartKeyboard()
    {
        if (keyboardOriginal == null || address.Text != keyboardCorrected) return false;
        string original = keyboardOriginal;
        keyboardOriginal = keyboardCorrected = null;
        try { if (keyboardBefore != null) InputLanguage.CurrentInputLanguage = keyboardBefore; } catch { }
        keyboardBefore = null;
        address.Text = original;
        address.SelectionStart = address.TextLength;
        status.Text = "Исправление раскладки отменено.";
        return true;
    }
    private readonly Label status = new() { Dock = DockStyle.Fill, Text = "", AutoEllipsis = true };
    private readonly Button back = MakeButton("←", "Назад");
    private readonly Button forward = MakeButton("→", "Вперёд");
    private readonly Button reload = MakeButton("↻", "Обновить");
    private readonly Button go = MakeButton("↵", "Открыть сайт или выполнить поиск");
    private bool ready;
    private bool consentBusy;
    private long consentGeneration;
    private bool rememberBmwClean;
    private bool rememberRutubeClean;
    private bool cleanWasHidden;
    private bool WantsClean(string expected) => Uri.TryCreate(expected, UriKind.Absolute, out var u) &&
        CleanPolicy.Supports(u) && (CleanPolicy.IsRutube(u) ? rememberRutubeClean : rememberBmwClean);
    internal event Action<bool>? RutubeCleanPreferenceChanged;
    internal void SetRutubeCleanPreference(bool enabled)
    {
        if (rememberRutubeClean == enabled) return;
        rememberRutubeClean = enabled;
        CancelCleanSchedule();
        ScheduleClean();
    }
    private CancellationTokenSource? cleanSchedule;
    internal event Action<bool>? BmwCleanPreferenceChanged;
    internal void SetBmwCleanPreference(bool enabled)
    {
        if (rememberBmwClean == enabled) return;
        rememberBmwClean = enabled;
        CancelCleanSchedule();
        ScheduleClean();
    }
    private void CancelCleanSchedule()
    {
        var old = cleanSchedule;
        cleanSchedule = null;
        old?.Cancel();
    }
    private void ScheduleClean()
    {
        if ((!rememberBmwClean && !rememberRutubeClean && !cleanWasHidden) || closing || !ready || !foreground ||
            !Visible || navigating || showingResults || cleanSchedule != null) return;
        string expected;
        try { expected = view.CoreWebView2.Source; }
        catch { return; }
        if (!AddressPolicy.Allowed(expected, out var u) || !CleanPolicy.Supports(u) || (!WantsClean(expected) && !cleanWasHidden)) return;
        long generation = consentGeneration;
        var owner = new CancellationTokenSource();
        cleanSchedule = owner;
        _ = RunRememberedClean(expected, generation, owner);
    }
    private async Task RunRememberedClean(string expected, long generation, CancellationTokenSource owner)
    {
        bool restoreAfterCancel = false;
        string? lastResult = null;
        try
        {
            foreach (int delay in new[] { 350, 1000, 2000, 4000 })
            {
                await Task.Delay(delay, owner.Token);
                if (cleanSchedule != owner || owner.IsCancellationRequested || !ConsentCurrent(expected, generation)) return;
                if (consentBusy) continue;
                bool restore = !WantsClean(expected);
                consentBusy = true;
                try
                {
                    string raw = await view.CoreWebView2.ExecuteScriptAsync(CleanPolicy.Build(expected, restore));
                    if (!ConsentCurrent(expected, generation)) return;
                    string? result = raw.Length <= 100 ? JsonSerializer.Deserialize<string>(raw) : null;
                    if (result == "hidden") { cleanWasHidden = true; restoreAfterCancel = !WantsClean(expected); }
                    if (result is "restored" or "not-hidden") cleanWasHidden = false;
                    if (cleanSchedule != owner || owner.IsCancellationRequested) return;
                    lastResult = result;
                    if (result == "hidden")
                    {
                        status.Text = "Shield Clean: cookie-баннер свёрнут визуально (не отказ).";
                        noticeCollapsed = true;
                        QueueShieldNotice();
                    }
                    if (restore) return;
                }
                finally { consentBusy = false; }
            }
        }
        catch (OperationCanceledException) { }
        catch { /* Leave unrecognized pages intact. */ }
        finally
        {
            if (cleanSchedule == owner && !owner.IsCancellationRequested &&
                ConsentCurrent(expected, generation) && WantsClean(expected) &&
                lastResult is "structure" or "ambiguous" or "css-blocked" or "rutube-text" or "rutube-order" or "rutube-controls" or "rutube-size" or "rutube-position")
                status.Text = "Shield Clean: " + CleanDiagnostic(lastResult);
            if (cleanSchedule == owner) cleanSchedule = null;
            owner.Dispose();
            if (restoreAfterCancel && !WantsClean(expected) && !closing) ScheduleClean();
        }
    }
    private bool autoConsentEnabled;
    private long autoConsentHandled = -1;
    private CancellationTokenSource? consentSchedule;
    internal void SetAutoConsent(bool enabled)
    {
        if (autoConsentEnabled == enabled) return;
        autoConsentEnabled = enabled;
        CancelAutoConsent();
        if (enabled)
        {
            autoConsentHandled = -1;
            ScheduleAutoConsent();
        }
    }
    private void CancelAutoConsent()
    {
        var old = consentSchedule;
        consentSchedule = null;
        old?.Cancel();
    }
    private void ScheduleAutoConsent()
    {
        if (!autoConsentEnabled || closing || !ready || !foreground || !Visible ||
            navigating || showingResults || consentBusy || consentSchedule != null ||
            autoConsentHandled == consentGeneration) return;
        string expected;
        try { expected = view.CoreWebView2.Source; }
        catch { return; }
        long generation = consentGeneration;
        if (!ConsentCurrent(expected, generation)) return;
        var owner = new CancellationTokenSource();
        consentSchedule = owner;
        _ = RunAutoConsentAsync(expected, generation, owner);
    }
    private bool AutoConsentCurrent(string expected, long generation, CancellationTokenSource owner) =>
        autoConsentEnabled && consentSchedule == owner && !owner.IsCancellationRequested &&
        ConsentCurrent(expected, generation);
    private async Task RunAutoConsentAsync(string expected, long generation, CancellationTokenSource owner)
    {
        try
        {
            // Bounded probes only on the active page, no background polling or observers.
            foreach (int delay in new[] { 600, 1500, 3000 })
            {
                await Task.Delay(delay, owner.Token);
                if (!AutoConsentCurrent(expected, generation, owner)) return;
                if (consentBusy) continue;
                consentBusy = true;
                try
                {
                    string result = await ProbeConsent(expected, generation);
                    if (!AutoConsentCurrent(expected, generation, owner)) return;
                    if (!ConsentPolicy.IsSupported(result)) continue;
                    string action = ConsentPolicy.RejectAction(result);
                    // Once dispatched, do not click again on this navigation.
                    autoConsentHandled = generation;
                    result = await ProbeConsent(expected, generation, action);
                    if (!AutoConsentCurrent(expected, generation, owner)) return;
                    if (result == "clicked")
                    {
                        noticeRejected = true;
                        QueueShieldNotice();
                        await Task.Delay(500, owner.Token);
                        if (!AutoConsentCurrent(expected, generation, owner)) return;
                        result = await ProbeConsent(expected, generation);
                        if (AutoConsentCurrent(expected, generation, owner))
                            status.Text = result == "hidden"
                                ? "Авто cookie: отказ отправлен, баннер скрыт сайтом. Состав cookie не проверен."
                                : "Авто cookie: отказ отправлен; результат не подтверждён.";
                    }
                    return;
                }
                finally { consentBusy = false; }
            }
            if (AutoConsentCurrent(expected, generation, owner)) autoConsentHandled = generation;
        }
        catch (OperationCanceledException) { }
        catch { /* Unknown or unavailable consent: leave the original page unchanged. */ }
        finally
        {
            if (consentSchedule == owner) consentSchedule = null;
            owner.Dispose();
        }
    }
    private bool ConsentCurrent(string expected, long generation)
    {
        try
        {
            return !closing && !IsDisposed && ready && foreground && Visible &&
                !navigating && !showingResults && !Sleeping && consentGeneration == generation &&
                AddressPolicy.Allowed(view.CoreWebView2.Source, out _) &&
                string.Equals(view.CoreWebView2.Source, expected, StringComparison.Ordinal);
        }
        catch { return false; }
    }
    private async Task<string> ProbeConsent(string expected, long generation, string action = "probe")
    {
        if (!ConsentCurrent(expected, generation)) return "changed";
        string raw = await view.CoreWebView2.ExecuteScriptAsync(ConsentPolicy.Build(expected, action));
        if (!ConsentCurrent(expected, generation)) return "changed";
        if (raw.Length > 100) return "unknown";
        string? value = JsonSerializer.Deserialize<string>(raw);
        return ConsentPolicy.IsSupported(value) || value is "hidden" or "unknown" or "changed" or "clicked" ? value! : "unknown";
    }
    internal async Task ResetSiteCookiesAsync()
    {
        CancelAutoConsent();
        if (consentBusy || !ready || closing || !foreground || navigating || showingResults) return;
        consentBusy = true;
        int deleted = 0;
        try
        {
            string expected = view.CoreWebView2.Source;
            long generation = consentGeneration;
            if (!ConsentCurrent(expected, generation)) return;
            var uri = new Uri(expected);
            string host = uri.IdnHost.TrimEnd('.');
            if (MessageBox.Show(this,
                $"Сбросить cookie и локальное хранилище сайта {host}?\n\nВозможен выход из аккаунта и сброс настроек. Общие cookie родительского домена могут затронуть его поддомены в других вкладках. Весь профиль не очищается.\n\nДля проверки баннера сначала выключите Авто cookie, затем после сброса обновите страницу вручную.",
                "SEYVEO — Сброс cookie", MessageBoxButtons.OKCancel, MessageBoxIcon.Warning) != DialogResult.OK) return;
            if (!ConsentCurrent(expected, generation)) return;
            autoConsentHandled = generation;
            var manager = view.CoreWebView2.CookieManager;
            var cookies = await manager.GetCookiesAsync(expected);
            if (!ConsentCurrent(expected, generation)) return;
            foreach (var cookie in cookies)
            {
                string domain = cookie.Domain.TrimStart('.').TrimEnd('.');
                if (domain.Length == 0) continue;
                if (!host.Equals(domain, StringComparison.OrdinalIgnoreCase) &&
                    !(cookie.Domain.StartsWith('.') && host.EndsWith("." + domain, StringComparison.OrdinalIgnoreCase))) continue;
                manager.DeleteCookie(cookie);
                deleted++;
            }
            if (!ConsentCurrent(expected, generation)) return;
            const string script = """
                ((expected) => {
                  if (window.top !== window || location.href !== expected ||
                      location.protocol !== "https:") return "changed";
                  let cleared = 0;
                  try { localStorage.clear(); cleared++; } catch {}
                  try { sessionStorage.clear(); cleared++; } catch {}
                  return cleared;
                })
                """;
            string result = await view.CoreWebView2.ExecuteScriptAsync(script + "(" + JsonSerializer.Serialize(expected) + ")");
            if (!ConsentCurrent(expected, generation)) return;
            status.Text = $"Сброс сайта: запросов удаления cookie — {deleted}; очищено хранилищ — {(result is "0" or "1" or "2" ? result : "?")}/2. Обновите страницу.";
            MessageBox.Show(this, status.Text + "\n\nIndexedDB и кэш не очищались. Сайт может создать cookie заново.",
                "SEYVEO — Сброс cookie", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
        catch (Exception ex)
        {
            if (!closing && !IsDisposed) status.Text = $"Сброс не завершён: {ex.GetType().Name}. Запросов удаления cookie: {deleted}.";
        }
        finally { consentBusy = false; }
    }
    private static string CleanDiagnostic(string? result) => result switch
    {
        "no-button" => "Кнопка уведомления не найдена.",
        "ambiguous" => "Неоднозначная структура; ничего не скрыто.",
        "structure" => "Кнопка найдена, но контейнер не распознан.",
        "rutube-text" => "RUTUBE: не совпал текст уведомления.",
        "rutube-order" => "RUTUBE: полный текст карточки отличается от ожидаемого.",
        "rutube-controls" => "RUTUBE: внутри карточки найдены дополнительные элементы.",
        "rutube-size" => "RUTUBE: не совпали размеры или положение карточки.",
        "rutube-position" => "RUTUBE: не найден позиционированный контейнер.",
        "css-blocked" => "Сайт не позволил применить визуальное скрытие.",
        _ => "Структура баннера не распознана."
    };
    internal async Task CleanBannerAsync(bool restore)
    {
        CancelCleanSchedule();
        CancelAutoConsent();
        if (consentBusy || !ready || closing || !foreground || navigating || showingResults) return;
        consentBusy = true;
        try
        {
            string expected = view.CoreWebView2.Source;
            long generation = consentGeneration;
            if (!ConsentCurrent(expected, generation)) return;
            if (!CleanPolicy.Supports(new Uri(expected)))
            {
                MessageBox.Show(this, "Сворачивание пока доступно на BMW и rutube.ru.", "SEYVEO Shield Clean");
                return;
            }
            if (!restore && MessageBox.Show(this,
                "Свернуть уведомление текущего поддерживаемого сайта и запомнить выбор? Это только визуальное скрытие, не отказ от cookie. Сайт считает дальнейшее использование согласием. Отменить можно в меню Cookie.",
                "SEYVEO Shield Clean", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return;
            if (!ConsentCurrent(expected, generation)) return;
            autoConsentHandled = generation;
            string raw = await view.CoreWebView2.ExecuteScriptAsync(CleanPolicy.Build(expected, restore));
            if (!ConsentCurrent(expected, generation)) return;
            string? result = raw.Length <= 100 ? JsonSerializer.Deserialize<string>(raw) : null;
            bool rutube = CleanPolicy.IsRutube(new Uri(expected));
            if (result == "hidden") { cleanWasHidden = true; if (rutube) RutubeCleanPreferenceChanged?.Invoke(true); else BmwCleanPreferenceChanged?.Invoke(true); }
            if (restore) { if (result is "restored" or "not-hidden") cleanWasHidden = false; if (rutube) RutubeCleanPreferenceChanged?.Invoke(false); else BmwCleanPreferenceChanged?.Invoke(false); }
            status.Text = result switch {
                "hidden" => "Shield Clean: баннер скрыт визуально. Согласие не отправлено. Вернуть: меню Cookie.",
                "restored" => "Shield Clean: оригинальный баннер возвращён.",
                "not-hidden" => "Shield Clean: скрытого баннера нет.",
                _ => "Shield Clean: " + CleanDiagnostic(result)
            };
        }
        catch (Exception ex) { if (!closing && !IsDisposed) status.Text = "Shield Clean недоступен: " + ex.GetType().Name; }
        finally { consentBusy = false; }
    }
    internal async Task ShowConsentAsync()
    {
        CancelAutoConsent();
        if (consentBusy || !ready || closing || !foreground || navigating || showingResults) return;
        consentBusy = true;
        try
        {
            string expected = view.CoreWebView2.Source;
            long generation = consentGeneration;
            if (!ConsentCurrent(expected, generation)) return;
            autoConsentHandled = generation;
            string result = await ProbeConsent(expected, generation);
            if (!ConsentCurrent(expected, generation)) return;
            if (!ConsentPolicy.IsSupported(result))
            {
                MessageBox.Show(this, "Поддерживаемая кнопка отказа не найдена. Оригинальный баннер оставлен без изменений. Shield продолжает фильтровать известные рекламные запросы. Если сайт предлагает только принятие, отказ не имитируется.",
                    "SEYVEO Shield Consent", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            string adapter = result == "supported-localheuristic" ? "локального анализатора Сэйви" : result["supported-".Length..];
            string rejectAction = ConsentPolicy.RejectAction(result);
            string host = new Uri(expected).IdnHost;
            using var dialog = new Form {
                Text = "SEYVEO Shield Consent", StartPosition = FormStartPosition.CenterParent,
                FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false,
                ShowInTaskbar = false, ClientSize = new Size(410, 148), Font = new Font("Segoe UI", 10)
            };
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(12), ColumnCount = 1, RowCount = 2 };
            layout.RowStyles.Add(new RowStyle(SizeType.Percent,100));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,42));
            layout.Controls.Add(new Label { Text = $"Cookie на {host}\nОбнаружена кнопка отказа {adapter}. Использовать её?", Dock = DockStyle.Fill, AutoEllipsis = true },0,0);
            var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft, WrapContents = false };
            var original = new Button { Text = "Оригинал", DialogResult = DialogResult.Cancel, Width = 96, Height = 34 };
            var reject = new Button { Text = "Только необходимые", DialogResult = DialogResult.OK, Width = 205, Height = 34 };
            actions.Controls.Add(original);
            actions.Controls.Add(reject);
            layout.Controls.Add(actions,0,1);
            dialog.Controls.Add(layout);
            dialog.CancelButton = original;
            if (dialog.ShowDialog(this) != DialogResult.OK || !ConsentCurrent(expected, generation)) return;
            result = await ProbeConsent(expected, generation, rejectAction);
            if (!ConsentCurrent(expected, generation)) return;
            if (result != "clicked")
            {
                status.Text = "Consent: кнопка отказа изменилась. Действие отменено.";
                return;
            }
            await Task.Delay(500);
            if (!ConsentCurrent(expected, generation)) return;
            result = await ProbeConsent(expected, generation);
            if (ConsentCurrent(expected, generation))
                status.Text = result == "hidden"
                    ? "Consent: баннер скрыт самим сайтом после отказа. Состав cookie не проверен."
                    : "Consent: отказ отправлен; результат не подтверждён. Проверьте настройки сайта.";
        }
        catch (Exception ex) { if (!closing && !IsDisposed) status.Text = "Consent недоступен: " + ex.GetType().Name; }
        finally { consentBusy = false; }
    }
    private readonly HashSet<string> exemptHosts = new(StringComparer.OrdinalIgnoreCase);
    private string? pageHost;
    private long blockedAds;
    private long noticeAds;
    private long noticeTrackers;
    private bool noticeRejected;
    private bool noticeCollapsed;
    private bool noticeShown;
    private bool noticePageReady;
    private static long lastNotice;
    private readonly System.Windows.Forms.Timer noticeTimer = new();
    private ShieldNoticeForm? noticeForm;
    private Form? noticeOwner;
    private void HideNotice()
    {
        noticeTimer.Stop();
        if (noticeOwner != null)
        {
            noticeOwner.Deactivate -= NoticeOwnerChanged;
            noticeOwner.LocationChanged -= NoticeOwnerChanged;
            noticeOwner.SizeChanged -= NoticeOwnerChanged;
            noticeOwner = null;
        }
        var old = noticeForm;
        noticeForm = null;
        if (old != null) old.Dispose();
    }
    private void NoticeOwnerChanged(object? sender, EventArgs e) => HideNotice();
    private void ResetNotice()
    {
        HideNotice();
        noticeAds = noticeTrackers = 0;
        noticeRejected = noticeCollapsed = noticeShown = noticePageReady = false;
    }
    private void QueueShieldNotice()
    {
        if (closing || !ready || !foreground || !Visible || showingResults ||
            navigating || !noticePageReady || noticeShown || noticeTimer.Enabled) return;
        if (ShieldNoticePolicy.Body(noticeAds, noticeTrackers, noticeRejected, noticeCollapsed) == null) return;
        noticeTimer.Interval = 900;
        noticeTimer.Start();
    }
    private void NoticeTick()
    {
        noticeTimer.Stop();
        if (noticeForm != null) { HideNotice(); return; }
        if (closing || !ready || !foreground || !Visible || showingResults || navigating || !noticePageReady || noticeShown) return;
        var owner = FindForm();
        if (owner == null || owner.IsDisposed || owner.WindowState == FormWindowState.Minimized || Form.ActiveForm != owner) return;
        if (lastNotice != 0 && Stopwatch.GetElapsedTime(lastNotice) < TimeSpan.FromSeconds(15))
        { noticeShown = true; return; }
        var message = ShieldNoticePolicy.Body(noticeAds, noticeTrackers, noticeRejected, noticeCollapsed);
        if (message == null) return;
        try
        {
            var popup = new ShieldNoticeForm(message, DeviceDpi);
            noticeForm = popup;
            var corner = view.PointToScreen(new Point(view.ClientSize.Width, 0));
            int margin = Math.Max(12, DeviceDpi * 16 / 96);
            var work = Screen.FromControl(owner).WorkingArea;
            popup.Location = new Point(Math.Max(work.Left, Math.Min(corner.X - popup.Width - margin, work.Right - popup.Width)),
                Math.Max(work.Top, Math.Min(corner.Y + margin, work.Bottom - popup.Height)));
            noticeOwner = owner;
            owner.Deactivate += NoticeOwnerChanged;
            owner.LocationChanged += NoticeOwnerChanged;
            owner.SizeChanged += NoticeOwnerChanged;
            popup.Show(owner);
            noticeShown = true;
            lastNotice = Stopwatch.GetTimestamp();
            noticeTimer.Interval = 4200;
            noticeTimer.Start();
        }
        catch { HideNotice(); }
    }
    private long blockedTrackers;
    private long filterErrors;
    private bool protectionAvailable;
    internal void ShowProtection()
    {
        if (closing || IsDisposed) return;
        if (!ready || !protectionAvailable || navigating || showingResults ||
            !AddressPolicy.Allowed(view.CoreWebView2.Source, out var uri))
        {
            MessageBox.Show(this, "Откройте сайт и дождитесь окончания загрузки. Если фильтрация недоступна, она не применяется.", "SEYVEO — Защита");
            return;
        }
        string host = uri.IdnHost.TrimEnd('.');
        bool enabled = !exemptHosts.Contains(host);
        string message = $"Сайт: {host}\nSEYVEO Shield: {(enabled ? "включён" : "выключен")}\nРекламных запросов заблокировано: {blockedAds}\nЗапросов трекеров заблокировано: {blockedTrackers}\nОшибок фильтра: {filterErrors}\n\nСчётчики за жизнь вкладки. 10 групп доменов, без записи URL. Фильтр экспериментальный, исключения действуют до закрытия вкладки.\n\n{(enabled ? "Отключить фильтр для этого сайта?" : "Включить фильтр для этого сайта?")}";
        if (MessageBox.Show(this, message, "SEYVEO — Защита", MessageBoxButtons.YesNo, MessageBoxIcon.Information) != DialogResult.Yes) return;
        if (closing || !ready || navigating || showingResults || !AddressPolicy.Allowed(view.CoreWebView2.Source, out var current) ||
            !host.Equals(current.IdnHost.TrimEnd('.'),StringComparison.OrdinalIgnoreCase)) return;
        if (!enabled) exemptHosts.Remove(host);
        else if (exemptHosts.Count < 100) exemptHosts.Add(host);
        else { status.Text = "Лимит настроек сайтов в этой вкладке."; return; }
        status.Text = "Настройка изменена. Для проверки обновите страницу вручную.";
    }
    private void InstallProtection(CoreWebView2 core, CoreWebView2Environment environment)
    {
        try
        {
            // Narrow filters avoid dispatching every ordinary resource into the UI thread.
            foreach (string domain in TrackerPolicy.Domains)
                foreach (string scheme in new[] { "https", "http" })
                    foreach (string host in new[] { domain, "*." + domain })
                        core.AddWebResourceRequestedFilter(scheme + "://" + host + "/*",
                            CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.Document);
            core.WebResourceRequested += (_, e) =>
            {
                if (closing || !protectionAvailable || pageHost == null || exemptHosts.Contains(pageHost)) return;
                try
                {
                    string? kind = TrackerPolicy.MatchKind(pageHost, e.Request.Uri, e.ResourceContext == CoreWebView2WebResourceContext.Document);
                    if (kind == null) return;
                    e.Response = environment.CreateWebResourceResponse(null, 403, "Blocked", "Cache-Control: no-store\r\nContent-Type: text/plain\r\n");
                    if (kind == "ad") { blockedAds++; noticeAds++; } else { blockedTrackers++; noticeTrackers++; }
                }
                catch { filterErrors++; /* Fail open; do not interrupt normal browsing on filter errors. */ }
                try { QueueShieldNotice(); } catch { /* Feedback must never affect filtering. */ }
            };
            protectionAvailable = true;
        }
        catch { protectionAvailable = false; }
    }
    private bool navigating;
    private bool foreground = true;
    private bool suspending;
    private bool autoEco;
    private bool autoAttempted;
    private long backgroundSince;
    private long foregroundEpoch;
    internal event Action? EcoChanged;
    internal bool AutoEcoEnabled => autoEco;
    internal bool AutoEcoPending => autoEco && !autoAttempted && !foreground && !closing && ready;
    internal string? AutoEcoPage
    {
        get
        {
            try { return ready && !closing && !navigating && !showingResults && AddressPolicy.Allowed(view.CoreWebView2.Source, out var u) ? u.AbsoluteUri : null; }
            catch { return null; }
        }
    }
    internal bool CanEnableAutoEco => AutoEcoPage != null;
    internal void SetAutoEco(bool enabled)
    {
        autoEco = enabled && CanEnableAutoEco;
        autoAttempted = false;
        backgroundSince = Stopwatch.GetTimestamp();
        EcoChanged?.Invoke();
    }
    internal async Task CheckAutoEcoAsync()
    {
        if (!AutoEcoPending || navigating || activeSearch != null || suspending || Visible) return;
        try
        {
            if (Sleeping) { autoAttempted = true; return; }
            if (view.CoreWebView2.IsDocumentPlayingAudio)
            {
                backgroundSince = Stopwatch.GetTimestamp();
                return;
            }
            if (Stopwatch.GetElapsedTime(backgroundSince) < TimeSpan.FromMinutes(5)) return;
            autoAttempted = true;
            string result = await SleepIfSafeAsync(automatic: true);
            // Do not repeatedly probe unknown players. Active media gets a new grace period.
            if (!closing && autoEco && !foreground && (result is "Аудио" or "Видео / медиа"))
            {
                autoAttempted = false;
                backgroundSince = Stopwatch.GetTimestamp();
            }
        }
        catch { autoAttempted = true; }
        finally { EcoChanged?.Invoke(); }
    }
    internal bool Sleeping
    {
        get { try { return ready && !closing && view.CoreWebView2.IsSuspended; } catch { return false; } }
    }
    internal void SetForeground(bool active)
    {
        bool changed = foreground != active;
        foreground = active;
        if (closing || IsDisposed) return;
        home.SetOriginalForeground(active);
        if (changed)
        {
            foregroundEpoch++;
            backgroundSince = Stopwatch.GetTimestamp();
            autoAttempted = false;
        }
        if (!active)
        {
            HideNotice();
            CancelCleanSchedule();
            CancelAutoConsent();
            // Explicitly hide the control before its parent TabPage is hidden.
            view.Visible = false;
            return;
        }
        if (ready)
        {
            try
            {
                if (view.CoreWebView2.IsSuspended) view.CoreWebView2.Resume();
                view.Visible = !showingResults;
            }
            catch (Exception ex) { status.Text = $"Не удалось возобновить вкладку: {ex.GetType().Name} (0x{ex.HResult:X8})"; }
        }
    }
    // V208: read-only, on-demand probe. No polling, page listeners, or media commands.
    // Embedded frames and custom players can hide media from the top document.
    private const string MediaProbe = """
        (() => {
          try {
            if (document.readyState !== 'complete') return 'unknown';
            const media = document.querySelectorAll('video,audio');
            if (media.length > 100) return 'unknown';
            for (const m of media) {
              if ((!m.paused && !m.ended) || m.seeking || (m.autoplay && !m.ended && m.readyState < 3))
                return 'playing';
            }
            if (document.querySelector('iframe,frame,embed,object')) return 'unknown';
            return 'idle';
          } catch { return 'unknown'; }
        })()
        """;
    private async Task<string> CheckMediaAsync(CoreWebView2 core)
    {
        try
        {
            if (core.IsDocumentPlayingAudio) return "Аудио";
            string raw = await core.ExecuteScriptAsync(MediaProbe).WaitAsync(TimeSpan.FromSeconds(2));
            if (closing || IsDisposed) return "Закрыта";
            if (core.IsDocumentPlayingAudio) return "Аудио";
            return raw switch
            {
                "\"playing\"" => "Видео / медиа",
                "\"idle\"" => "",
                _ => "Медиа не проверено"
            };
        }
        catch { return "Медиа не проверено"; }
    }
    internal async Task<string> SleepIfSafeAsync(bool automatic = false)
    {
        if (closing || !ready || foreground || Visible || navigating || initializing != null || activeSearch != null || suspending || (automatic && !autoEco))
            return "Пропущена";
        suspending = true;
        string stage = "проверка";
        try
        {
            var core = view.CoreWebView2;
            if (core.IsSuspended) return "Уже спит";
            if (core.IsDocumentPlayingAudio) return "Аудио";
            long epoch = foregroundEpoch;
            stage = "скрытие WebView";
            view.Visible = false;
            // Allow pending visibility notifications to reach the controller.
            await Task.Delay(150);
            if (closing || IsDisposed) return "Закрыта";
            if (foreground || Visible || navigating || activeSearch != null || foregroundEpoch != epoch || (automatic && !autoEco)) return "Пропущена";
            stage = "проверка медиа";
            long generation = consentGeneration;
            string source = core.Source;
            string media = await CheckMediaAsync(core);
            if (closing || IsDisposed) return "Закрыта";
            if (foreground || Visible || navigating || activeSearch != null || foregroundEpoch != epoch || consentGeneration != generation ||
                core.Source != source || (automatic && !autoEco)) return "Пропущена";
            if (media.Length > 0) return media;
            if (core.IsDocumentPlayingAudio) return "Аудио";
            stage = "TrySuspendAsync";
            if (!await core.TrySuspendAsync()) return "Движок отказал";
            if (closing || IsDisposed) return "Закрыта";
            stage = "проверка после сна";
            if (foreground || Visible || navigating || activeSearch != null || foregroundEpoch != epoch || consentGeneration != generation ||
                core.Source != source || (automatic && !autoEco))
            {
                core.Resume();
                view.Visible = foreground && !showingResults;
                return "Возобновлена";
            }
            return core.IsSuspended ? "Сон" : "Сон не подтверждён";
        }
        catch (Exception ex) { return $"Недоступно ({stage}: {ex.GetType().Name}, 0x{ex.HResult:X8})"; }
        finally { suspending = false; }
    }
    private Func<Task<CoreWebView2Environment>>? getEnvironment;
    private Task? initializing;
    private bool started;
    private bool closing;
    internal event Action<string>? CaptionChanged;
    internal event Action? TabMaterialChanged;
    private string? signatureSiteHost;
    private void SetSignatureSite(string? url)
    {
        string? host = AddressPolicy.Allowed(url ?? "", out var u) ? u.IdnHost.TrimEnd('.').ToLowerInvariant() : null;
        if (signatureSiteHost == host) return;
        signatureSiteHost = host;
        TabMaterialChanged?.Invoke();
    }
    // V221: exact site families from the original browser glass palette.
    // The title and page scripts never choose the color.
    internal Color? SignatureSiteTint()
    {
        if (showingResults || signatureSiteHost == null) return null;
        string host=signatureSiteHost;
        bool Is(string domain) => host==domain || host.EndsWith("."+domain,StringComparison.Ordinal);
        if (Is("youtube.com") || Is("youtu.be")) return Color.FromArgb(100,25,35);
        if (Is("wikipedia.org")) return Color.FromArgb(18,22,27);
        if (Is("habr.com")) return Color.FromArgb(19,60,55);
        if (Is("ya.ru") || Is("yandex.ru") || Is("yandex.com") || Is("yandex.kz") || Is("yandex.by"))
            return Color.FromArgb(201,217,220);
        return null;
    }
    internal event Action<string>? OpenInNewTab;
    private void UpdateCaption(string text)
    {
        text = new string(text.Where(c => !char.IsControl(c)).ToArray()).Trim();
        CaptionChanged?.Invoke(text.Length > 42 ? text[..39] + "…" : text.Length == 0 ? "Новая вкладка" : text);
    }
    private readonly CheckBox archive = new() { Text = "Архив", Checked = true, Visible = false, TabStop = false };
    private readonly Button dockMenu = MakeButton("⋯", "Меню браузера");
    internal bool IsArchiveSearchEnabled() => archive.Checked;
    internal void ToggleArchiveSearch() => archive.Checked = !archive.Checked;
    internal event Action<Control>? BrowserMenuRequested;
    internal void RefreshSignatureHome() => home.ReloadOriginalFrame();
    private sealed record SearchResultRow(string Title, string Source, string Address, string Snippet, string? Href)
    {
        public override string ToString() => Title + " — " + Source + " — " + Address;
    }
    // V216: native, single-column results. No WebView or extra process needed.
    private readonly ListBox searchResults = new() { Dock = DockStyle.Fill, DrawMode = DrawMode.OwnerDrawFixed,
        IntegralHeight = false, SelectionMode = SelectionMode.One, HorizontalScrollbar = false,
        BorderStyle = BorderStyle.None, BackColor = Color.White, Visible = false, AccessibleName = "Результаты поиска SEYVEO" };
    private static string CleanResultText(string value) =>
        Regex.Replace(new string(value.Where(c => !char.IsControl(c) || char.IsWhiteSpace(c)).Where(c =>
            char.GetUnicodeCategory(c) != System.Globalization.UnicodeCategory.Format).ToArray()), @"\s+", " ").Trim();
    private static string DisplaySearchAddress(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var u)) return "";
        // Keep the host separate from decoded path text; never use the display string to navigate.
        string host = u.IdnHost;
        if (!u.IsDefaultPort) host += ":" + u.Port;
        string path = Uri.UnescapeDataString(u.AbsolutePath);
        return CleanResultText(host + path + u.Query);
    }
    private void PaintSearchResult(object? sender, DrawItemEventArgs e)
    {
        if (e.Index < 0 || e.Index >= searchResults.Items.Count || searchResults.Items[e.Index] is not SearchResultRow row) return;
        bool selected = (e.State & DrawItemState.Selected) != 0;
        bool contrast = SystemInformation.HighContrast;
        var ink = contrast ? (selected ? SystemColors.HighlightText : SystemColors.WindowText) : Color.FromArgb(32, 38, 40);
        var accent = contrast ? ink : Color.FromArgb(33, 109, 104);
        var muted = contrast ? ink : Color.FromArgb(87, 97, 100);
        int S(int n) => Math.Max(1, (int)Math.Round(n * searchResults.DeviceDpi / 96.0));
        using var fill = new SolidBrush(contrast ? (selected ? SystemColors.Highlight : SystemColors.Window) :
            selected ? Color.FromArgb(237, 247, 245) : Color.White);
        e.Graphics.FillRectangle(fill, e.Bounds);
        int x = e.Bounds.Left + S(18), w = Math.Max(1, e.Bounds.Width - S(36)), y = e.Bounds.Top + S(9);
        var flags = TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix | TextFormatFlags.VerticalCenter;
        using var titleFont = new Font(searchResults.Font, FontStyle.Bold);
        TextRenderer.DrawText(e.Graphics, row.Title, titleFont, new Rectangle(x,y,w,S(22)), row.Href == null ? ink : accent, flags);
        TextRenderer.DrawText(e.Graphics, row.Source, searchResults.Font, new Rectangle(x,y+S(23),w,S(19)), muted, flags);
        TextRenderer.DrawText(e.Graphics, row.Address, searchResults.Font, new Rectangle(x,y+S(43),w,S(19)), muted, flags);
        TextRenderer.DrawText(e.Graphics, row.Snippet, searchResults.Font, new Rectangle(x,y+S(63),w,S(24)), ink, flags);
        using var line = new Pen(contrast ? SystemColors.WindowText : Color.FromArgb(231, 236, 235));
        e.Graphics.DrawLine(line, x, e.Bounds.Bottom-1, x+w, e.Bounds.Bottom-1);
        if ((e.State & DrawItemState.Focus) != 0) e.DrawFocusRectangle();
    }
    private HttpClient? searchClient;
    private HttpClient GetSearchClient() => searchClient ??= new HttpClient(new HttpClientHandler {
        AllowAutoRedirect = false, UseProxy = false, UseCookies = false
    }) { Timeout = TimeSpan.FromSeconds(15), MaxResponseContentBufferSize = 262144 };
    private CancellationTokenSource? activeSearch;
    private bool showingResults;
    private string lastSearch = "";
    private bool lastArchive;
    private void CancelSearch()
    {
        var old = activeSearch;
        activeSearch = null;
        old?.Cancel();
    }
    private void ShowWeb()
    {
        CancelSearch();
        showingResults = false;
        EcoChanged?.Invoke();
        if (ready && !closing) { SetSignatureSite(view.CoreWebView2.Source); UpdateCaption(view.CoreWebView2.DocumentTitle); }
        TabMaterialChanged?.Invoke();
        searchResults.Visible = false;
        home.Visible = !ready;
        view.Visible = ready && foreground;
        SyncButtons();
        ScheduleAutoConsent();
        ScheduleClean();
    }
    private void ShowResults()
    {
        HideNotice();
        CancelCleanSchedule();
        CancelAutoConsent();
        showingResults = true;
        TabMaterialChanged?.Invoke();
        if (autoEco) SetAutoEco(false);
        view.Visible = false;
        home.Visible = false;
        searchResults.Visible = true;
        SyncButtons();
    }
    private static string Field(JsonElement row, string name, int max)
    {
        if (row.ValueKind != JsonValueKind.Object || !row.TryGetProperty(name, out var item) || item.ValueKind != JsonValueKind.String) return "";
        string s = item.GetString() ?? "";
        return s.Length > max ? s[..max] : s;
    }
    private async Task RunSearch(string query, bool archived)
    {
        CancelSearch();
        var owner = new CancellationTokenSource();
        activeSearch = owner;
        lastSearch = query;
        lastArchive = archived;
        UpdateCaption(query);
        ShowResults();
        searchResults.Items.Clear();
        status.Text = "Поиск SEYVEO…";
        try
        {
            string endpoint = archived ? "seyveo-archive-search" : "seyveo-web-index-search";
            using var request = new HttpRequestMessage(HttpMethod.Post, "http://127.0.0.1:8791/api/" + endpoint);
            request.Headers.Add("Origin", "http://127.0.0.1:8791");
            request.Content = new StringContent(JsonSerializer.Serialize(new { message = query }), Encoding.UTF8, "application/json");
            using var response = await GetSearchClient().SendAsync(request, owner.Token);
            if (activeSearch != owner || IsDisposed) return;
            if (response.StatusCode == HttpStatusCode.TooManyRequests) { status.Text = "Поиск занят. Повторите запрос."; return; }
            if (!response.IsSuccessStatusCode) { status.Text = "Поиск недоступен: HTTP " + (int)response.StatusCode + ". Проверьте локальный сервер."; return; }
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(owner.Token));
            if (activeSearch != owner || IsDisposed) return;
            var root = json.RootElement;
            string state = Field(root, "status", 40);
            if (state == "empty") { status.Text = "Ничего не найдено."; return; }
            if (state != "ok" || !root.TryGetProperty("results", out var rows) || rows.ValueKind != JsonValueKind.Array)
            { status.Text = "Поисковая база недоступна: " + state; return; }
            searchResults.BeginUpdate();
            try
            {
                foreach (var row in rows.EnumerateArray().Take(20))
                {
                    if (row.ValueKind != JsonValueKind.Object) continue;
                    string url = Field(row, "url", 8192);
                    string kind = Field(row, "archive_kind", 40);
                    bool canOpen = AddressPolicy.Allowed(url, out var uri);
                    bool registered = archived && kind == "registered";
                    if (archived && kind != "metadata" && kind != "article" && !registered) continue;
                    if (registered && (!canOpen || Field(row, "registration_source", 40) != "curated_directory" ||
                        !row.TryGetProperty("archive", out var archiveFlag) || archiveFlag.ValueKind != JsonValueKind.False)) continue;
                    if (!canOpen && !(archived && kind == "metadata" && Uri.TryCreate(url, UriKind.Absolute, out var oldUri) && oldUri.Scheme == "http" && oldUri.UserInfo.Length == 0)) continue;
                    string label = Field(row, "label", 300);
                    if (label.Length == 0) label = url;
                    string source = registered ? "Зарегистрированный адрес · не архив" :
                        archived ? (kind == "metadata" ? "Архивный адрес · без текста" : "Архивная статья") : "Локальный индекс";
                    if (archived)
                    {
                        if (kind == "article") source += " · 2023-11-01";
                        else if (!registered && row.TryGetProperty("fetched_at", out var stamp) && stamp.ValueKind == JsonValueKind.Number &&
                                 stamp.TryGetInt64(out long seconds) && seconds > 0 && seconds <= DateTimeOffset.UtcNow.ToUnixTimeSeconds())
                            source += " · " + DateTimeOffset.FromUnixTimeSeconds(seconds).ToString("yyyy-MM-dd");
                        source += " · доступность не проверена";
                    }
                    string snippet = archived && kind == "metadata" ? "Содержимое страницы не индексировалось." : Field(row, "snippet", 600);
                    searchResults.Items.Add(new SearchResultRow(CleanResultText(label), CleanResultText(source),
                        DisplaySearchAddress(url), CleanResultText(snippet), canOpen ? uri.AbsoluteUri : null));
                }
            }
            finally { searchResults.EndUpdate(); }
            status.Text = "Найдено: " + searchResults.Items.Count + " · " + (archived ? "Архив" : "Локальный индекс");
        }
        catch (OperationCanceledException) { if (activeSearch == owner && !IsDisposed) status.Text = "Время поиска истекло. Повторите запрос."; }
        catch (Exception ex) { if (activeSearch == owner && !IsDisposed) status.Text = "Поиск недоступен. Запустите START_ARCHIVE_BROWSER.cmd. (" + ex.GetType().Name + ")"; }
        finally { if (activeSearch == owner) activeSearch = null; owner.Dispose(); }
    }
    private async void OpenResult()
    {
        if (closing || searchResults.SelectedItem is not SearchResultRow row) return;
        if (row.Href is not string href || !AddressPolicy.Allowed(href, out var uri))
        { status.Text = "Архивный HTTP-адрес. Открытие в этом прототипе отключено."; return; }
        await NavigateSite(uri);
    }
    private readonly Dictionary<Control,Font> signatureFonts = new();
    private void SetSignatureFont(Control target,float size)
    {
        if (target.IsDisposed) return;
        var font = new Font("Segoe UI",size,FontStyle.Regular);
        target.Font = font;
        if (signatureFonts.Remove(target,out var old)) old.Dispose();
        signatureFonts[target]=font;
    }
    private static Button MakeButton(string caption, string accessible) => new SignatureGlyphButton(caption switch
        { "←"=>"back", "→"=>"forward", "↻"=>"reload", "↵"=>"search", _=>"menu" })
    {
        AccessibleName = accessible, Dock = DockStyle.Fill,
        FlatStyle = FlatStyle.Flat, Margin = new Padding(3), TabStop = true
    };
    public BrowserPane()
    {
        Dock = DockStyle.Fill;
        AutoScaleMode = AutoScaleMode.Dpi;
        Font = new Font("Segoe UI", 10);
        BackColor = Color.White;
        noticeTimer.Tick += (_, _) => NoticeTick();
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.Margin = Padding.Empty;
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 64));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 22));
        var dockHost = new Panel { Dock = DockStyle.Fill, Margin = Padding.Empty, BackColor = SignatureHome.Chrome };
        var bar = new TableLayoutPanel { ColumnCount = 5, RowCount = 1, Padding = new Padding(2), Margin = Padding.Empty, BackColor = SignatureHome.Chrome };
        for (int i = 0; i < 2; i++) bar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 44));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 44));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 44));
        bar.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        bar.Controls.Add(back, 0, 0);
        bar.Controls.Add(forward, 1, 0);
        var capsule = new SignatureAddress { Margin = new Padding(4,3,4,3) };
        address.Dock = DockStyle.None;
        address.BorderStyle = BorderStyle.None;
        address.BackColor = SystemColors.Window;
        address.ForeColor = SystemInformation.HighContrast ? SystemColors.WindowText : SignatureHome.Ink;
        capsule.Controls.Add(address);
        capsule.Controls.Add(reload);
        reload.Dock = DockStyle.None;
        void LayoutAddress()
        {
            int pad = Math.Max(10, (int)Math.Round(16 * capsule.DeviceDpi / 96.0));
            int button = Math.Max(1, Math.Min(capsule.ClientSize.Height-8, (int)Math.Round(36*capsule.DeviceDpi/96f)));
            reload.SetBounds(Math.Max(0,capsule.ClientSize.Width-button-pad/2),Math.Max(0,(capsule.ClientSize.Height-button)/2),button,button);
            address.SetBounds(pad, Math.Max(0, (capsule.ClientSize.Height-address.PreferredHeight)/2),
                Math.Max(1, reload.Left-pad-4), address.PreferredHeight);
        }
        capsule.Resize += (_, _) => LayoutAddress();
        capsule.DpiChangedAfterParent += (_, _) => LayoutAddress();
        LayoutAddress();
        capsule.Click += (_, _) => address.Focus();
        bar.Controls.Add(capsule, 2, 0);
        bar.Controls.Add(go, 3, 0);
        bar.Controls.Add(dockMenu, 4, 0);
        dockHost.Controls.Add(archive);
        dockHost.Controls.Add(bar);
        address.AccessibleName = "Адрес сайта";
        address.Margin = Padding.Empty;
        foreach (var b in new[] {back,forward,reload,go,dockMenu})
        {
            b.FlatAppearance.BorderSize = 0;
            b.BackColor = SignatureHome.Chrome;
            b.ForeColor = SignatureHome.Ink;
            b.Margin = new Padding(1,2,1,2);
        }
        // Compact native dock, with one clipped capsule rather than a full-width white surface.
        float visualScale = 0;
        int previousDpi = 0;
        void LayoutDock()
        {
            float v = SignatureHome.VisualScale(ClientSize.Width, ClientSize.Height, DeviceDpi);
            int S(int n) => Math.Max(1, (int)Math.Round(n * dockHost.DeviceDpi / 96.0 * v));
            if (Math.Abs(v-visualScale)>.025f || previousDpi!=DeviceDpi)
            {
                visualScale = v;
                previousDpi = DeviceDpi;
                layout.RowStyles[1].Height = S(SignatureHome.HomeDockHeight);
                layout.RowStyles[2].Height = string.IsNullOrWhiteSpace(status.Text)?0:S(20);
                foreach (int i in new[]{0,1,3,4}) bar.ColumnStyles[i].Width = S(44);
                // Fonts owned by this control; replace and release only fonts created here.
                SetSignatureFont(address, 12*v);
                SetSignatureFont(status, 9*v);
                foreach (var b in new[]{back,forward,reload,go,dockMenu}) SetSignatureFont(b,15*v);
            }
            int width = Math.Max(1, Math.Min(S(660), dockHost.ClientSize.Width - S(24)));
            int height = Math.Max(1, Math.Min(S(50), dockHost.ClientSize.Height));
            bar.SetBounds((dockHost.ClientSize.Width-width)/2, (dockHost.ClientSize.Height-height)/2, width, height);
            using(var shape=SignatureHome.Capsule(new RectangleF(0,0,width,height)))
            {
                var old=bar.Region;
                bar.Region=new Region(shape);
                old?.Dispose();
            }
            home.SetBackdropGeometry(dockHost.ClientSize.Height);
            dockHost.Invalidate();
            LayoutAddress();
        }
        dockHost.Resize += (_, _) => LayoutDock();
        dockHost.DpiChangedAfterParent += (_, _) => LayoutDock();
        Resize += (_, _) => LayoutDock();
        LayoutDock();
        dockMenu.Click += (_, _) => BrowserMenuRequested?.Invoke(dockMenu);
        status.BackColor = SignatureHome.Chrome;
        status.ForeColor = SignatureHome.Ink;
        status.Padding = new Padding(10,0,6,0);
        // The wallpaper continues behind the native dock only on Home.
        void SyncDockMaterial()
        {
            bool onWallpaper=home.Visible&&home.HasWallpaper();
            Color surface=SystemInformation.HighContrast?SystemColors.Control:onWallpaper?Color.FromArgb(220,241,232):SignatureHome.Chrome;
            Color ink=SystemInformation.HighContrast?SystemColors.ControlText:SignatureHome.Ink;
            dockHost.BackColor=onWallpaper?Color.FromArgb(10,108,93):surface;
            bar.BackColor=status.BackColor=surface;
            capsule.BackColor=surface;
            status.ForeColor=ink;
            foreach(var b in new[]{back,forward,go,dockMenu})
            {
                b.BackColor=surface;
                b.ForeColor=ink;
                b.FlatAppearance.MouseOverBackColor=Color.FromArgb(225,239,235);
                b.FlatAppearance.MouseDownBackColor=Color.FromArgb(205,226,220);
                b.Invalidate();
            }
            reload.BackColor=SystemInformation.HighContrast?SystemColors.Window:Color.White;
            reload.ForeColor=ink;
            reload.FlatAppearance.MouseOverBackColor=Color.FromArgb(239,246,243);
            reload.FlatAppearance.MouseDownBackColor=Color.FromArgb(222,236,231);
            dockHost.Invalidate(true);
        }
        dockHost.Paint+=(_,e)=>{if(home.Visible)home.PaintDockBackdrop(e.Graphics,dockHost.ClientSize,home.ClientSize.Height);};
        home.WallpaperChanged+=SyncDockMaterial;
        home.VisibleChanged += (_,_)=>SyncDockMaterial();
        home.Resize+=(_,_)=>{home.SetBackdropGeometry(dockHost.ClientSize.Height);dockHost.Invalidate();};
        VisibleChanged += (_,_)=>SyncDockMaterial();
        SyncDockMaterial();
        layout.Controls.Add(dockHost, 0, 1);
        var content = new Panel { Dock = DockStyle.Fill, Margin = Padding.Empty };
        void ResizeResultRows() { searchResults.ItemHeight = Math.Min(255, Math.Max(1, (int)Math.Round(104 * searchResults.DeviceDpi / 96.0))); }
        searchResults.HandleCreated += (_, _) => ResizeResultRows();
        searchResults.DpiChangedAfterParent += (_, _) => ResizeResultRows();
        searchResults.DrawItem += PaintSearchResult;
        ResizeResultRows();
        searchResults.MouseClick += (_, e) =>
        {
            if (e.Button != MouseButtons.Left) return;
            int index=searchResults.IndexFromPoint(e.Location);
            if (index >= 0 && searchResults.GetItemRectangle(index).Contains(e.Location))
            {
                searchResults.SelectedIndex=index;
                OpenResult();
            }
        };
        searchResults.MouseMove += (_, e) =>
        {
            int index=searchResults.IndexFromPoint(e.Location);
            searchResults.Cursor = index >= 0 && searchResults.Items[index] is SearchResultRow r && r.Href != null ? Cursors.Hand : Cursors.Default;
        };
        searchResults.KeyDown += (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; OpenResult(); } };
        content.Controls.Add(home);
        content.Controls.Add(view);
        content.Controls.Add(searchResults);
        layout.Controls.Add(content, 0, 0);
        status.Margin = Padding.Empty;
        layout.Controls.Add(status, 0, 2);
        status.TextChanged+=(_,_)=>layout.RowStyles[2].Height=string.IsNullOrWhiteSpace(status.Text)?0:(float)Math.Round(20*DeviceDpi/96f);
        Controls.Add(layout);
        back.Click += (_, _) => { if (showingResults) { ShowWeb(); address.Text = ready && AddressPolicy.Allowed(view.CoreWebView2.Source, out var u) ? u.AbsoluteUri : ""; status.Text = ready ? "Просмотр сайта." : ""; } else if (ready && view.CoreWebView2.CanGoBack) view.CoreWebView2.GoBack(); };
        forward.Click += (_, _) => { if (ready && view.CoreWebView2.CanGoForward) view.CoreWebView2.GoForward(); };
        reload.Click += async (_, _) => { if (showingResults) await RunSearch(lastSearch, lastArchive); else if (ready) view.CoreWebView2.Reload(); };
        go.Click += (_, _) => NavigateInput();
        InitSmartKeyboard();
        address.KeyUp += (_, e) => CorrectSearchKeyboard(e.KeyCode);
        address.KeyDown += (_, e) =>
        {
            if (e.Control && e.KeyCode == Keys.Z && UndoSmartKeyboard()) { e.SuppressKeyPress = true; return; }
            if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; NavigateInput(); }
        };
        SyncButtons();
    }
    internal void OnTabActivated() { ScheduleAutoConsent(); ScheduleClean(); }
    internal void FocusAddress()
    {
        if (closing || IsDisposed) return;
        address.Focus();
        address.SelectAll();
    }
    internal async Task StartAsync(Func<Task<CoreWebView2Environment>> environmentProvider, string? initialAddress)
    {
        if (started || closing || IsDisposed) return;
        started = true;
        getEnvironment = environmentProvider;
        SyncButtons();
        if(initialAddress==null)home.ConfigureOriginal(environmentProvider);
        if (initialAddress != null && AddressPolicy.Allowed(initialAddress, out var uri))
        {
            address.Text = uri.AbsoluteUri;
            await NavigateSite(uri);
        }
    }
    protected override void Dispose(bool disposing)
    {
        if (disposing && !closing)
        {
            // V207: cancel work before releasing the browser controller and native controls.
            closing = true;
            bool hadEngine = ready;
            ready = false;
            consentGeneration++;
            CaptionChanged = null;
            TabMaterialChanged = null;
            OpenInNewTab = null;
            EcoChanged = null;
            BmwCleanPreferenceChanged = null;
            RutubeCleanPreferenceChanged = null;
            CancelCleanSchedule();
            CancelAutoConsent();
            CancelSearch();
            HideNotice();
            noticeTimer.Dispose();
            addressMenu.Dispose();
            searchClient?.Dispose();
            foreach (var entry in signatureFonts) { entry.Key.Font = Font; entry.Value.Dispose(); }
            signatureFonts.Clear();
            searchClient = null;
            getEnvironment = null;
            if (hadEngine)
            {
                try { view.CoreWebView2?.Stop(); }
                catch { /* A stopped or crashed renderer may no longer be reachable. */ }
            }
            // The parent also disposes its children; remove this one first to release
            // the WebView controller explicitly and avoid a second child disposal.
            view.Parent?.Controls.Remove(view);
            view.Dispose();
        }
        base.Dispose(disposing);
    }
    private void SyncButtons()
    {
        go.Enabled = started && !closing && initializing == null;
        reload.Enabled = !closing && (showingResults || ready);
        back.Enabled = !closing && (showingResults || (ready && view.CoreWebView2.CanGoBack));
        forward.Enabled = ready && !showingResults && view.CoreWebView2.CanGoForward;
    }
    private async Task Initialize()
    {
        try
        {
            if (closing || IsDisposed || getEnvironment == null) return;
            var environment = await getEnvironment();
            if (closing || IsDisposed) return;
            await view.EnsureCoreWebView2Async(environment);
            if (closing || IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            InstallProtection(core, environment);
            core.NavigationStarting += (sender, e) =>
            {
                if (closing || IsDisposed) { e.Cancel = true; return; }
                if (!AddressPolicy.Allowed(e.Uri, out _))
                {
                    e.Cancel = true;
                    status.Text = "Переход заблокирован: разрешены HTTPS-адреса сайтов.";
                    return;
                }
                CancelCleanSchedule();
                CancelAutoConsent();
                consentGeneration++;
                ResetNotice();
                navigating = true;
                pageHost = new Uri(e.Uri).IdnHost.TrimEnd('.');
                if (autoEco) SetAutoEco(false);
                EcoChanged?.Invoke();
                if (!showingResults) { address.Text = e.Uri; status.Text = "Загрузка…"; if (AddressPolicy.Allowed(e.Uri, out var uri)) UpdateCaption(uri.IdnHost); }
            };
            core.NavigationCompleted += (_, e) =>
            {
                if (closing || IsDisposed) return;
                navigating = false;
                pageHost = AddressPolicy.Allowed(core.Source, out var loaded) ? loaded.IdnHost.TrimEnd('.') : null;
                SetSignatureSite(core.Source);
                EcoChanged?.Invoke();
                if (!showingResults) status.Text = e.IsSuccess ? "Страница загружена." : "Ошибка загрузки: " + e.WebErrorStatus;
                SyncButtons();
                noticePageReady = e.IsSuccess;
                if (e.IsSuccess) { ScheduleAutoConsent(); ScheduleClean(); QueueShieldNotice(); }
            };
            core.SourceChanged += (_, _) =>
            {
                if (closing || IsDisposed) return;
                CancelCleanSchedule();
                CancelAutoConsent();
                consentGeneration++;
                if (!navigating) { ResetNotice(); noticePageReady = true; }
                if (autoEco) SetAutoEco(false);
                SetSignatureSite(core.Source);
                if (!showingResults && AddressPolicy.Allowed(core.Source, out _)) address.Text = core.Source;
                if (!navigating) { ScheduleAutoConsent(); ScheduleClean(); }
            };
            core.HistoryChanged += (_, _) => { if (!closing) SyncButtons(); };
            core.DocumentTitleChanged += (_, _) => { if (!closing && !showingResults) UpdateCaption(core.DocumentTitle); };
            core.NewWindowRequested += (_, e) =>
            {
                e.Handled = true;
                if (!closing && e.IsUserInitiated && AddressPolicy.Allowed(e.Uri, out var uri))
                {
                    // Defer host UI creation until after the WebView event returns.
                    BeginInvoke(new Action(() => { if (!closing && !IsDisposed) OpenInNewTab?.Invoke(uri.AbsoluteUri); }));
                }
                else if (!closing) status.Text = "Всплывающее окно заблокировано.";
            };
            core.PermissionRequested += (_, e) => { e.State = CoreWebView2PermissionState.Deny; };
            core.DownloadStarting += (_, e) => { e.Cancel = true; if (!closing) status.Text = "Загрузки появятся в следующем этапе."; };
            core.LaunchingExternalUriScheme += (_, e) => { e.Cancel = true; };
            // No host bridge, local privileged pages or TLS bypass. Consent uses only a fixed, user-invoked script.
            // This prototype is not a network sandbox for arbitrary sites.
            ready = true;
            home.Visible = false;
            view.Visible = foreground && !showingResults;
            SyncButtons();
            EcoChanged?.Invoke();
        }
        catch (Exception ex)
        {
            if (closing || IsDisposed) return;
            status.Text = "WebView2 недоступен. " + ex.GetType().Name;
            MessageBox.Show(this, "Не удалось запустить WebView2. Проверьте установленный Microsoft Edge WebView2 Runtime.\n\n" + ex.Message,
                "SEYVEO Browser", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }
    internal bool EngineStarted => ready;
    internal bool EngineStarting => !closing && initializing != null;
    internal bool SearchPending => !closing && activeSearch != null;
    private async Task NavigateSite(Uri uri)
    {
        if (closing || getEnvironment == null || initializing != null) return;
        home.SetOriginalForeground(false);
        ShowWeb();
        if (!ready)
        {
            status.Text = "Запуск движка…";
            initializing = Initialize();
            SyncButtons();
            try { await initializing; }
            finally { initializing = null; if (!closing) SyncButtons(); }
        }
        if (!ready || closing || IsDisposed || showingResults) return;
        try { view.CoreWebView2.Navigate(uri.AbsoluteUri); }
        catch (Exception ex) { status.Text = "Ошибка перехода: " + ex.GetType().Name; }
    }
    private async void NavigateInput()
    {
        if (!started || closing || initializing != null) return;
        string kind = AddressPolicy.Classify(address.Text, out var uri, out var query);
        if (kind == "address" && uri != null)
        {
            await NavigateSite(uri);
            return;
        }
        if (kind == "blocked") { status.Text = "Неподдерживаемый адрес. Разрешены HTTPS-сайты."; return; }
        if (kind != "search") { status.Text = "Введите поисковый запрос длиной до 400 символов."; return; }
        await RunSearch(query, archive.Checked);
    }
}

// V182: each tab owns its WebView, results, address, navigation and cancellation.
// All tabs use one environment/profile; this is not private-profile isolation.
internal sealed class BrowserWindow : Form
{
    internal const int MaxTabs = 8;
    private readonly SignatureGlyphButton windowMin = new("min") { AccessibleName="Свернуть окно" };
    private readonly SignatureGlyphButton windowMax = new("max") { AccessibleName="Развернуть или восстановить окно" };
    private readonly SignatureGlyphButton windowClose = new("close") { AccessibleName="Закрыть окно браузера" };
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern bool ReleaseCapture();
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hwnd,int message,IntPtr wParam,IntPtr lParam);
    // Keep native resizable border, system menu and taskbar behavior, but no caption.
    protected override CreateParams CreateParams
    {
        get
        {
            var cp=base.CreateParams;
            cp.Style=(cp.Style & ~0x00C00000) | 0x00040000 | 0x00080000 | 0x00020000 | 0x00010000;
            return cp;
        }
    }
    // Child windows (including WebView2) cover the client area. Keep the
    // resize targets above them without reserving or painting a border.
    private sealed class ResizeSurface : Control
    {
        private readonly BrowserWindow owner;
        internal ResizeSurface(BrowserWindow window)
        {
            owner=window;
            TabStop=false;
            SetStyle(ControlStyles.Selectable,false);
            SetStyle(ControlStyles.Opaque,true);
        }
        protected override CreateParams CreateParams
        {
            get { var cp=base.CreateParams; cp.ExStyle|=0x20; return cp; } // WS_EX_TRANSPARENT
        }
        protected override void OnPaintBackground(PaintEventArgs e) {}
        protected override void OnPaint(PaintEventArgs e) {}
        internal void Sync()
        {
            var size=owner.ClientSize;
            int edge=Math.Max(4,(int)Math.Round(6*owner.DeviceDpi/96f));
            if(owner.WindowState!=FormWindowState.Normal || size.Width<=2*edge || size.Height<=2*edge)
            { Visible=false; return; }
            Bounds=owner.ClientRectangle;
            var ring=new System.Drawing.Region(ClientRectangle);
            ring.Exclude(Rectangle.Inflate(ClientRectangle,-edge,-edge));
            Region=ring;
            Visible=true;
        }
        private int Hit(Point point)
        {
            int edge=Math.Max(4,(int)Math.Round(6*owner.DeviceDpi/96f));
            bool l=point.X<edge,r=point.X>=Width-edge,t=point.Y<edge,b=point.Y>=Height-edge;
            return t?(l?13:r?14:12):b?(l?16:r?17:15):l?10:r?11:1;
        }
        protected override void OnMouseMove(MouseEventArgs e)
        {
            Cursor=Hit(e.Location) switch {
                13 or 17 => Cursors.SizeNWSE, 14 or 16 => Cursors.SizeNESW,
                10 or 11 => Cursors.SizeWE, _ => Cursors.SizeNS };
        }
        protected override void OnMouseDown(MouseEventArgs e)
        {
            if(e.Button!=MouseButtons.Left || owner.WindowState!=FormWindowState.Normal)return;
            int hit=Hit(e.Location);
            if(hit==1)return;
            var point=PointToScreen(e.Location);
            ReleaseCapture();
            SendMessage(owner.Handle,0x00A1,(IntPtr)hit,(IntPtr)((point.Y<<16)|(point.X&0xffff)));
        }
    }
    private void ToggleWindowSize()
    {
        if(WindowState==FormWindowState.Maximized) WindowState=FormWindowState.Normal;
        else WindowState=FormWindowState.Maximized;
    }
    [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)]
    private struct NativePoint { public int X,Y; }
    [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)]
    private struct NativeMinMax { public NativePoint Reserved,MaxSize,MaxPosition,MinTrack,MaxTrack; }
    [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd,int attribute,ref uint value,int size);
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        // Windows 11: suppress the system's visible perimeter; older Windows ignores it.
        try
        {
            uint border=0xfffffffe,corner=1,nonClient=1;
            DwmSetWindowAttribute(Handle,2,ref nonClient,4);
            DwmSetWindowAttribute(Handle,34,ref border,4);
            DwmSetWindowAttribute(Handle,33,ref corner,4);
        }
        catch(DllNotFoundException){} catch(EntryPointNotFoundException){}
    }
    protected override void WndProc(ref Message m)
    {
        if(m.Msg==0x0083) { m.Result=IntPtr.Zero; return; } // WM_NCCALCSIZE: no nonclient frame
        if(m.Msg==0x0085) { m.Result=IntPtr.Zero; return; } // no painted perimeter
        if(m.Msg==0x0024 && m.LParam!=IntPtr.Zero) // WM_GETMINMAXINFO
        {
            base.WndProc(ref m);
            var info=System.Runtime.InteropServices.Marshal.PtrToStructure<NativeMinMax>(m.LParam);
            var screen=Screen.FromHandle(m.HWnd);
            var work=screen.WorkingArea; var monitor=screen.Bounds;
            info.MaxPosition.X=work.Left-monitor.Left;info.MaxPosition.Y=work.Top-monitor.Top;
            info.MaxSize.X=work.Width;info.MaxSize.Y=work.Height;
            System.Runtime.InteropServices.Marshal.StructureToPtr(info,m.LParam,false);
            m.Result=IntPtr.Zero;return;
        }
        base.WndProc(ref m);
    }
    private readonly Panel tabRail = new() { BackColor=Color.FromArgb(192,225,219), AccessibleName="Вкладки браузера" };
    private Rectangle TabBounds(int index)
    {
        int gap=Math.Max(4,DeviceDpi/24);
        int width=Math.Max(28,Math.Min(tabs.ItemSize.Width,(tabRail.Width-add.Width-windowMin.Width-windowMax.Width-windowClose.Width-gap*4)/Math.Max(1,tabs.TabCount)-gap));
        return new Rectangle(gap+index*(width+gap),gap,width,Math.Max(8,tabRail.Height-gap));
    }
    private Rectangle TabCloseBounds(Rectangle r)
    {
        int size=Math.Min(r.Height,Math.Max(18,DeviceDpi/4));
        return new Rectangle(r.Right-size-3,r.Top+(r.Height-size)/2,size,size);
    }
    private readonly TabControl tabs = new() { Dock = DockStyle.Fill, Multiline = false, Margin = Padding.Empty, Appearance = TabAppearance.FlatButtons, DrawMode = TabDrawMode.OwnerDrawFixed, SizeMode = TabSizeMode.Fixed, ItemSize = new Size(164,30) };
    private readonly Button add = new SignatureGlyphButton("plus") { Width = 48, Height = 34, AccessibleName = "Новая вкладка" };
    private readonly Button close = new() { Text = "×", Width = 48, Height = 34, AccessibleName = "Закрыть активную вкладку" };
    private readonly Label info = new() { AutoSize = true, Padding = new Padding(6, 8, 0, 0) };
    private readonly Button diagnostics = new() { Text = "Ресурсы", Width = 88, Height = 34, AccessibleName = "Диагностика ресурсов" };
    private readonly Button eco = new() { Text = "Эко", Width = 65, Height = 34, AccessibleName = "Приостановить фоновые вкладки" };
    private CoreWebView2Environment? environment;
    private Task<CoreWebView2Environment>? environmentTask;
    private bool closing;
    private bool ecoBusy;
    private bool autoBusy;
    private int closedTabs;
    private int peakTabs;
    private readonly Button consent = new() { Text = "Cookie", Width = 78, Height = 34, AccessibleName = "Настройки cookie" };
    private readonly ContextMenuStrip cookieMenu = new();
    // V201: one compact menu with independent display switches; security is not disabled.
    private readonly Button more = new() { Text = "⋯", Width = 48, Height = 34, AccessibleName = "Настроить панель браузера" };
    private readonly ContextMenuStrip adaptiveMenu = new() { ShowCheckMargin = false, ShowImageMargin = true };
    private readonly ToolStripLabel adaptiveError = new("Не удалось сохранить выбор") { Visible = false, ForeColor = Color.DimGray };
    private readonly List<(ToolStripMenuItem Item, Button Button, int Bit, string Name)> adaptiveItems = new();
    private Bitmap? switchOn;
    private Bitmap? switchOff;
    private int adaptiveMask;
    private Action? signatureToolbarChanged;
    private const int AdaptiveAll = 31;
    // V204: ordinary web browsing and media stay in the core; only advanced tools are optional.
    private const int ModuleLimit = 65536;
    private sealed class BrowserModule(string name, string title, string file, string revision, string hash)
    {
        internal readonly string Name = name, Title = title, FileName = file, Hash = hash;
        internal readonly string Url = "https://raw.githubusercontent.com/evacuatorkrasnodar-ux/digital-manager-signature./" + revision + "/native-browser/modules/" + file;
        internal string Path => System.IO.Path.Combine(AdaptiveFolder, "modules", FileName);
        internal readonly ToolStripMenuItem Item = new(name);
        internal readonly ToolStripLabel Status = new("") { Visible = false, ForeColor = Color.DimGray };
        internal readonly Button Button = new() { Text = title, Width = 70, Height = 34, AccessibleName = name, Visible = false };
        internal bool Installed, Busy;
        internal Form? Window;
    }
    private readonly BrowserModule[] modules =
    [
        new("Для разработчиков", "Dev", "dev-tools-v2.html", "fddd2b895f8e405eed248c010107a270b90b690a", "3566f1f8b6fd74008b84a8e3859f13368489df22730373b470030784b8491d64")
    ];
    private readonly CancellationTokenSource moduleLifetime = new();
    private static bool ValidModule(BrowserModule module, byte[] bytes) => bytes.Length > 0 && bytes.Length <= ModuleLimit &&
        string.Equals(Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(bytes)), module.Hash, StringComparison.OrdinalIgnoreCase);
    private static byte[]? ReadModule(BrowserModule module)
    {
        try
        {
            var f = new FileInfo(module.Path);
            if (!f.Exists || f.Length > ModuleLimit) return null;
            var bytes = File.ReadAllBytes(f.FullName);
            return ValidModule(module, bytes) ? bytes : null;
        }
        catch { return null; }
    }
    private void ModuleStatus(BrowserModule module, string message)
    {
        module.Status.Text = message;
        module.Status.Visible = message.Length > 0;
        module.Item.ToolTipText = message;
    }
    private void SyncModule(BrowserModule module)
    {
        module.Item.Image = module.Installed ? switchOn : switchOff;
        module.Item.AccessibleName = module.Name + " — " + (module.Installed ? "подключён" : "отключён");
        module.Item.Enabled = !module.Busy && !closing;
        module.Button.Visible = module.Installed;
        module.Button.Enabled = !module.Busy && !closing;
        signatureToolbarChanged?.Invoke();
    }
    private async Task ToggleModule(BrowserModule module)
    {
        if (closing || module.Busy) return;
        module.Busy = true;
        SyncModule(module);
        try
        {
            if (module.Installed)
            {
                module.Window?.Close();
                File.Delete(module.Path);
                module.Installed = false;
                ModuleStatus(module, "");
                return;
            }
            ModuleStatus(module, "Загрузка…");
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(moduleLifetime.Token);
            timeout.CancelAfter(TimeSpan.FromSeconds(25));
            using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false });
            using var response = await client.GetAsync(module.Url, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            response.EnsureSuccessStatusCode();
            if (response.Content.Headers.ContentLength > ModuleLimit) throw new InvalidDataException("Size");
            using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var output = new MemoryStream();
            var buffer = new byte[4096];
            int count;
            while ((count = await stream.ReadAsync(buffer.AsMemory(), timeout.Token)) > 0)
            {
                if (output.Length + count > ModuleLimit) throw new InvalidDataException("Size");
                output.Write(buffer, 0, count);
            }
            byte[] bytes = output.ToArray();
            if (!ValidModule(module, bytes)) throw new InvalidDataException("Hash");
            if (closing || IsDisposed) return;
            Directory.CreateDirectory(Path.GetDirectoryName(module.Path)!);
            string temp = module.Path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { File.WriteAllBytes(temp, bytes); File.Move(temp, module.Path, true); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
            module.Installed = true;
            ModuleStatus(module, "");
        }
        catch
        {
            if (!closing && !IsDisposed)
                ModuleStatus(module, module.Installed ? "Не удалось удалить модуль" : "Не удалось загрузить или проверить модуль");
        }
        finally
        {
            module.Busy = false;
            if (!closing && !IsDisposed) SyncModule(module);
        }
    }
    private async Task OpenModule(BrowserModule module)
    {
        if (closing || module.Busy || !module.Installed) return;
        if (module.Window is { IsDisposed: false }) { module.Window.Activate(); return; }
        byte[]? bytes = ReadModule(module);
        if (bytes == null)
        {
            module.Installed = false;
            SyncModule(module);
            ModuleStatus(module, "Модуль повреждён. Включите снова.");
            return;
        }
        var window = new Form { Text = "SEYVEO · " + module.Title, Size = new Size(760, 600), MinimumSize = new Size(360, 300),
            StartPosition = FormStartPosition.CenterParent, AutoScaleMode = AutoScaleMode.Dpi, ShowInTaskbar = false };
        var view = new WebView2 { Dock = DockStyle.Fill };
        window.Controls.Add(view);
        module.Window = window;
        window.FormClosed += (_, _) => { if (module.Window == window) module.Window = null; window.Dispose(); };
        try
        {
            window.Show(this);
            var env = await GetEnvironmentAsync();
            if (closing || window.IsDisposed || !module.Installed) return;
            await view.EnsureCoreWebView2Async(env);
            if (closing || window.IsDisposed || !module.Installed) return;
            var core = view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.NavigationStarting += (_, e) => { if (e.Uri != "about:blank") e.Cancel = true; };
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.DownloadStarting += (_, e) => e.Cancel = true;
            core.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
            core.NavigateToString(Encoding.UTF8.GetString(bytes));
        }
        catch
        {
            if (!window.IsDisposed) window.Close();
            if (!closing) ModuleStatus(module, "Не удалось открыть модуль");
        }
    }
    private static string AdaptiveFolder => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SEYVEO", "NativeBrowserV178");
    private static string AdaptivePath => Path.Combine(AdaptiveFolder, "adaptive-panel-v218.txt");
    private static int LoadAdaptive()
    {
        try
        {
            var f = new FileInfo(AdaptivePath);
            if (f.Exists)
                return f.Length <= 16 && int.TryParse(File.ReadAllText(f.FullName), out int n) && n >= 0 && n <= AdaptiveAll ? n : 0;
            return 0; // V218: compact toolbar default; previous display preferences retained on disk.
        }
        catch { return 0; }
    }
    private static Bitmap DrawAdaptiveSwitch(bool enabled)
    {
        var bitmap = new Bitmap(38, 22);
        using var g = Graphics.FromImage(bitmap);
        g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
        using var track = new SolidBrush(enabled ? Color.FromArgb(33, 109, 104) : Color.FromArgb(174, 178, 181));
        g.FillEllipse(track, 1, 1, 20, 20);
        g.FillRectangle(track, 11, 1, 16, 20);
        g.FillEllipse(track, 17, 1, 20, 20);
        using var thumb = new SolidBrush(Color.White);
        g.FillEllipse(thumb, enabled ? 20 : 4, 4, 14, 14);
        return bitmap;
    }
    private void ApplyAdaptive(int mask, bool save)
    {
        adaptiveMask = mask & AdaptiveAll;
        foreach (var entry in adaptiveItems)
        {
            bool enabled = (adaptiveMask & entry.Bit) != 0;
            entry.Button.Visible = enabled;
            entry.Item.Image = enabled ? switchOn : switchOff;
            entry.Item.AccessibleName = entry.Name + (enabled ? " — показано" : " — скрыто");
        }
        signatureToolbarChanged?.Invoke();
        if (!save) return;
        try
        {
            var path = AdaptivePath;
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { File.WriteAllText(temp, adaptiveMask.ToString(System.Globalization.CultureInfo.InvariantCulture)); File.Move(temp, path, true); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
            adaptiveError.Visible = false;
        }
        catch { adaptiveError.Visible = true; }
    }
    private static void RetireLegacyModule(string file, int length, string hash)
    {
        // Remove only the exact old downloaded package, never user photos or unknown files.
        try
        {
            string path = Path.Combine(AdaptiveFolder, "modules", file);
            var f = new FileInfo(path);
            if (!f.Exists || f.Length != length || (f.Attributes & FileAttributes.ReparsePoint) != 0) return;
            var bytes = File.ReadAllBytes(path);
            if (string.Equals(Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(bytes)),
                hash, StringComparison.OrdinalIgnoreCase))
                File.Delete(path);
        }
        catch { /* Optional legacy package is not loaded even if cleanup fails. */ }
    }
    private Control? signatureMenuAnchor;
    private void ShowSignatureMenu(Control anchor)
    {
        if (closing || anchor.IsDisposed) return;
        signatureMenuAnchor = anchor;
        adaptiveMenu.Show(anchor, new Point(0,0), ToolStripDropDownDirection.AboveRight);
    }
    private void ImportSignatureFrame()
    {
        using var picker=new OpenFileDialog { Title="Выберите оригинальный PNG из SEYVEO Signature R162",
            Filter="PNG (*.png)|*.png", CheckFileExists=true, Multiselect=false, RestoreDirectory=true };
        if (picker.ShowDialog(this)!=DialogResult.OK) return;
        try
        {
            SignatureHome.ImportOriginal(picker.FileName);
            foreach (var pane in AllPanes()) pane.RefreshSignatureHome();
        }
        catch (Exception ex) { MessageBox.Show(this,"Не удалось импортировать PNG. "+ex.Message,"SEYVEO"); }
    }
    private void InitializeAdaptiveMenu()
    {
        var originalOrb = new ToolStripMenuItem("Оригинальная Сэйви · импорт PNG");
        originalOrb.Click += (_,_) => { adaptiveMenu.Close(); ImportSignatureFrame(); };
        var archiveMode = new ToolStripMenuItem("Поиск по архиву");
        var resourceAction = new ToolStripMenuItem("Ресурсы");
        var ecoAction = new ToolStripMenuItem("Эко");
        var autoAction = new ToolStripMenuItem("Автосон вкладки");
        var shieldAction = new ToolStripMenuItem("Защита сайта");
        var cookieAction = new ToolStripMenuItem("Настройки cookie");
        adaptiveMenu.Items.AddRange(new ToolStripItem[] {archiveMode, resourceAction, ecoAction, autoAction, shieldAction, cookieAction, originalOrb, new ToolStripSeparator()});
        adaptiveMenu.Opening += (_, _) =>
        {
            archiveMode.Enabled = SelectedPane != null;
            archiveMode.Checked = SelectedPane?.IsArchiveSearchEnabled() == true;
            resourceAction.Enabled = diagnostics.Enabled;
            ecoAction.Enabled = eco.Enabled;
            autoAction.Enabled = autoEcoButton.Enabled;
            autoAction.Checked = SelectedPane?.AutoEcoEnabled == true;
            shieldAction.Enabled = SelectedPane != null;
            cookieAction.Checked = cookieAuto;
        };
        archiveMode.Click += (_, _) => { if (SelectedPane is BrowserPane p) p.ToggleArchiveSearch(); adaptiveMenu.Close(); };
        resourceAction.Click += async (_, _) => { adaptiveMenu.Close(); await ShowDiagnostics(); };
        ecoAction.Click += async (_, _) => { adaptiveMenu.Close(); await SleepBackground(); };
        autoAction.Click += (_, _) => { adaptiveMenu.Close(); ToggleAutoEco(); };
        shieldAction.Click += (_, _) => { adaptiveMenu.Close(); SelectedPane?.ShowProtection(); };
        cookieAction.Click += (_, _) =>
        {
            adaptiveMenu.Close();
            var anchor = signatureMenuAnchor;
            if (anchor != null && !anchor.IsDisposed)
                BeginInvoke(new Action(() => { if (!closing && !anchor.IsDisposed) cookieMenu.Show(anchor,new Point(0,0),ToolStripDropDownDirection.AboveRight); }));
        };
        RetireLegacyModule("photos-v1.html", 4054, "58a1fad06d32a2b77f4690429a888a8d4d4b083307fe0d3351ca3aa672268df2");
        RetireLegacyModule("dev-json-v1.html", 1967, "d2058facacc734ba8d2850d70f1b2e2695d6a675e6530c3484531a178095a2d5");
        switchOn = DrawAdaptiveSwitch(true);
        switchOff = DrawAdaptiveSwitch(false);
        adaptiveMenu.ImageScalingSize = new Size(38, 22);
        var panelMenu = new ToolStripMenuItem("Настройка панели");
        panelMenu.DropDown.ImageScalingSize = new Size(38, 22);
        void AddSwitch(string name, Button button, int bit)
        {
            var item = new ToolStripMenuItem(name) { AutoSize = true, ImageScaling = ToolStripItemImageScaling.None, Padding = new Padding(6, 5, 12, 5) };
            item.Click += (_, _) => ApplyAdaptive(adaptiveMask ^ bit, true);
            adaptiveItems.Add((item, button, bit, name));
            panelMenu.DropDownItems.Add(item);
        }
        AddSwitch("Диагностика ресурсов", diagnostics, 1);
        AddSwitch("Эко", eco, 2);
        AddSwitch("Автосон", autoEcoButton, 4);
        AddSwitch("Управление Shield", protection, 8);
        AddSwitch("Настройки cookie", consent, 16);
        panelMenu.DropDownItems.Add(adaptiveError);
        foreach (var module in modules)
        {
            module.Item.ImageScaling = ToolStripItemImageScaling.None;
            module.Item.Click += async (_, _) => await ToggleModule(module);
            adaptiveMenu.Items.Add(module.Item);
            adaptiveMenu.Items.Add(module.Status);
            module.Installed = ReadModule(module) != null;
            SyncModule(module);
            module.Button.Click += async (_, _) => await OpenModule(module);
        }
        adaptiveMenu.Items.Add(new ToolStripSeparator());
        adaptiveMenu.Items.Add(panelMenu);
        adaptiveMenu.Closing += (_, e) =>
        {
            if (e.CloseReason == ToolStripDropDownCloseReason.ItemClicked) e.Cancel = true;
        };
        more.Click += (_, _) => { signatureMenuAnchor = more; adaptiveMenu.Show(more, new Point(0, more.Height)); };
        ApplyAdaptive(LoadAdaptive(), false);
    }
    private readonly ToolStripMenuItem cookieAutoItem = new("Авто cookie — отклонять необязательные") { CheckOnClick = false };
    private bool cookieAuto;
    private bool bmwClean;
    private bool rutubeClean;
    private readonly ToolStripMenuItem rutubeCleanItem = new("RUTUBE — скрывать cookie-баннер (не отказ)") { ToolTipText = "Только внешний вид. Сайт может считать дальнейшее использование согласием." };
    private static string RutubeCleanPath => Path.Combine(AdaptiveFolder, "rutube-clean-v209-preference.txt");
    private static bool LoadRutubeClean()
    {
        try { var f = new FileInfo(RutubeCleanPath); return f.Exists && f.Length <= 16 && File.ReadAllText(f.FullName) == "hide"; }
        catch { return false; }
    }
    private void SetRutubeClean(bool enabled)
    {
        rutubeClean = enabled;
        rutubeCleanItem.Checked = enabled;
        foreach (var pane in AllPanes()) pane.SetRutubeCleanPreference(enabled);
        try
        {
            string path = RutubeCleanPath;
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { File.WriteAllText(temp, enabled ? "hide" : "off"); File.Move(temp, path, true); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        catch { rutubeCleanItem.ToolTipText = "Выбор действует в сеансе; сохранение не удалось."; }
    }
    private readonly ToolStripMenuItem bmwCleanItem = new("Автосворачивание BMW (визуально)");
    private static string BmwCleanPath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SEYVEO", "NativeBrowserV178", "bmw-clean-v194-preference.txt");
    private static bool LoadBmwClean()
    {
        try
        {
            var f = new FileInfo(BmwCleanPath);
            return f.Exists && f.Length <= 16 && File.ReadAllText(f.FullName) == "hide";
        }
        catch { return false; }
    }
    private void SetBmwClean(bool enabled)
    {
        bmwClean = enabled;
        bmwCleanItem.Checked = enabled;
        foreach (var pane in AllPanes()) pane.SetBmwCleanPreference(enabled);
        try
        {
            string path = BmwCleanPath;
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { File.WriteAllText(temp, enabled ? "hide" : "off"); File.Move(temp, path, true); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        catch { MessageBox.Show(this, "Выбор действует в этой сессии, но сохранить его не удалось. При следующем запуске проверьте настройку."); }
    }
    private void ToggleBmwClean()
    {
        if (bmwClean) { SetBmwClean(false); return; }
        if (MessageBox.Show(this, "Сворачивать баннеры www.bmw.ru и shop.bmw.ru при переходах? Это только внешний вид, не отказ от cookie. Сайт считает дальнейшее использование согласием.",
            "SEYVEO Shield Clean", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK)
            SetBmwClean(true);
    }
    private static string CookieSettingsPath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SEYVEO", "NativeBrowserV178", "cookie-preference.txt");
    private static bool LoadCookiePreference()
    {
        try
        {
            var file = new FileInfo(CookieSettingsPath);
            return file.Exists && file.Length <= 16 && File.ReadAllText(file.FullName) == "reject";
        }
        catch { return false; }
    }
    private void ToggleCookieAuto()
    {
        bool next = !cookieAuto;
        if (!next)
        {
            cookieAuto = false;
            cookieAutoItem.Checked = false;
            consent.Text = "Cookie";
            foreach (var pane in AllPanes()) pane.SetAutoConsent(false);
        }
        try
        {
            string path = CookieSettingsPath;
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { File.WriteAllText(temp, next ? "reject" : "off"); File.Move(temp, path, true); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        catch
        {
            // Always allow disabling in this session even if persistence fails.
            if (next) { MessageBox.Show(this, "Не удалось сохранить настройку. Авто cookie не включён."); return; }
            MessageBox.Show(this, "Авто cookie отключён в этой сессии, но сохранить настройку не удалось. При следующем запуске проверьте её.");
        }
        cookieAuto = next;
        cookieAutoItem.Checked = cookieAuto;
        consent.Text = cookieAuto ? "Cookie ✓" : "Cookie";
        foreach (var pane in AllPanes()) pane.SetAutoConsent(cookieAuto);
    }
    private readonly Button protection = new() { Text = "Shield", Width = 76, Height = 34, AccessibleName = "Настройка защиты выбранного сайта" };
    private readonly Button autoEcoButton = new() { Text = "Авто: выкл.", Width = 112, Height = 34, AccessibleName = "Автосон выбранной вкладки" };
    private readonly System.Windows.Forms.Timer autoTimer = new() { Interval = 15000 };
    private BrowserPane[] AllPanes() => tabs.TabPages.Cast<TabPage>().SelectMany(p => p.Controls.OfType<BrowserPane>()).ToArray();
    private void SyncAutoEco()
    {
        if (closing || IsDisposed) return;
        var pane = SelectedPane;
        autoEcoButton.Enabled = pane != null && (pane.AutoEcoEnabled || pane.CanEnableAutoEco);
        autoEcoButton.Text = pane?.AutoEcoEnabled == true ? "Авто: вкл." : "Авто: выкл.";
        bool needed = AllPanes().Any(p => p.AutoEcoPending);
        if (needed && !autoTimer.Enabled) autoTimer.Start();
        else if (!needed && autoTimer.Enabled) autoTimer.Stop();
    }
    private void ToggleAutoEco()
    {
        var pane = SelectedPane;
        if (pane == null) return;
        if (pane.AutoEcoEnabled) { pane.SetAutoEco(false); return; }
        string? approvedPage = pane.AutoEcoPage;
        if (approvedPage == null) return;
        if (MessageBox.Show(this, "Разрешить автосон только этой страницы через 5 минут в фоне? Сохраните данные. Браузер пропускает обнаруженное активное медиа и неопределённые плееры. Скрытые плееры и фоновые задачи всё же могут приостановиться. При переходе на другую страницу разрешение сбрасывается.",
            "SEYVEO — Авто Эко", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK &&
            !closing && !pane.IsDisposed && pane == SelectedPane && pane.AutoEcoPage == approvedPage)
            pane.SetAutoEco(true);
    }
    private async Task AutoEcoTick()
    {
        if (closing || ecoBusy || autoBusy) return;
        autoBusy = true;
        try
        {
            foreach (var pane in AllPanes())
            {
                if (closing || IsDisposed || ecoBusy) break;
                if (!pane.IsDisposed && pane.AutoEcoPending) await pane.CheckAutoEcoAsync();
            }
        }
        finally { autoBusy = false; if (!closing) SyncAutoEco(); }
    }
    private void SyncForeground()
    {
        foreach (TabPage page in tabs.TabPages)
            foreach (var pane in page.Controls.OfType<BrowserPane>())
                pane.SetForeground(page == tabs.SelectedTab);
    }
    private async Task SleepBackground()
    {
        if (closing || ecoBusy) return;
        var panes = tabs.TabPages.Cast<TabPage>().Where(p => p != tabs.SelectedTab)
            .SelectMany(p => p.Controls.OfType<BrowserPane>()).ToArray();
        if (panes.Length == 0) { MessageBox.Show(this, "Нет фоновых вкладок."); return; }
        if (MessageBox.Show(this, "Приостановить фоновые вкладки? Сначала сохраните введённые данные. Браузер пропускает обнаруженное активное медиа и неопределённые плееры. Скрытые плееры и фоновые задачи всё же могут приостановиться. Активная вкладка останется рабочей.",
            "SEYVEO — Эко", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return;
        ecoBusy = true;
        eco.Enabled = false;
        try
        {
            var results = new Dictionary<string, int>();
            foreach (var pane in panes)
            {
                if (closing || IsDisposed) return;
                string result = pane.IsDisposed ? "Закрыта" : await pane.SleepIfSafeAsync();
                results[result] = results.GetValueOrDefault(result) + 1;
            }
            if (!closing && !IsDisposed)
                MessageBox.Show(this, string.Join("\n", results.Select(r => r.Key + ": " + r.Value)) +
                    "\n\nПри выборе вкладки движок возобновляется без принудительной перезагрузки.", "SEYVEO — Эко");
        }
        finally { ecoBusy = false; if (!closing && !IsDisposed) SyncControls(); }
    }
    private async Task ShowDiagnostics()
    {
        if (closing) return;
        diagnostics.Enabled = false;
        try
        {
            var panes = tabs.TabPages.Cast<TabPage>().SelectMany(p => p.Controls.OfType<BrowserPane>()).ToArray();
            int engines = panes.Count(p => p.EngineStarted);
            int sleeping = panes.Count(p => p.Sleeping);
            int autoEnabled = panes.Count(p => p.AutoEcoEnabled);
            int starting = panes.Count(p => p.EngineStarting);
            int searching = panes.Count(p => p.SearchPending);
            int closed = closedTabs, peak = peakTabs;
            var ids = environment == null ? Array.Empty<int>() : environment.GetProcessInfos().Select(p => p.ProcessId).Distinct().ToArray();
            using var self = Process.GetCurrentProcess();
            var samples = new Dictionary<int, (long bytes, TimeSpan cpu)>();
            foreach (int id in ids.Append(self.Id).Distinct())
            {
                try { using var p = Process.GetProcessById(id); samples[id] = (p.WorkingSet64, p.TotalProcessorTime); }
                catch (Exception) { }
            }
            var watch = Stopwatch.StartNew();
            await Task.Delay(1000);
            if (closing || IsDisposed) return;
            long total = 0;
            long privateBytes = 0;
            double cpuMs = 0;
            int measured = 0;
            foreach (var entry in samples)
            {
                try
                {
                    using var p = Process.GetProcessById(entry.Key);
                    total += p.WorkingSet64;
                    privateBytes += p.PrivateMemorySize64;
                    cpuMs += Math.Max(0, (p.TotalProcessorTime - entry.Value.cpu).TotalMilliseconds);
                    measured++;
                }
                catch (Exception) { }
            }
            double cpu = cpuMs / Math.Max(1, watch.Elapsed.TotalMilliseconds) / Environment.ProcessorCount * 100;
            MessageBox.Show(this,
                $"Вкладок: {panes.Length} · максимум за сеанс: {peak}\nЗакрыто вкладок за сеанс: {closed}\nЗапущенных WebView: {engines} · запуск: {starting}\nСпящих WebView: {sleeping}\nРазрешён автосон: {autoEnabled}\nАктивных запросов поиска: {searching}\nПроцессов измерено: {measured}/{samples.Count}\nСумма рабочих наборов RAM: {total / 1048576.0:F1} МиБ\nЧастная выделенная память: {privateBytes / 1048576.0:F1} МиБ\nCPU за интервал ~1 с: {cpu:F1}%\n\nРабочие наборы могут включать общие страницы памяти. Частная выделенная память не равна физической RAM. Поисковый сервер и загрузчик архива не входят в измерение.",
                "SEYVEO — диагностика", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
        catch (Exception ex)
        {
            if (!closing && !IsDisposed) MessageBox.Show(this, "Диагностика недоступна: " + ex.GetType().Name);
        }
        finally { if (!closing && !IsDisposed) diagnostics.Enabled = true; }
    }
    private BrowserPane? SelectedPane => tabs.SelectedTab?.Controls.OfType<BrowserPane>().FirstOrDefault();

    public BrowserWindow()
    {
        Text = "SEYVEO Browser — V240";
        FormBorderStyle=FormBorderStyle.None;
        Size = new Size(1200, 800);
        MinimumSize = new Size(640, 420);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        Font = new Font("Segoe UI", 10);
        BackColor = tabRail.BackColor;
        Padding=Padding.Empty;
        var resizeSurface=new ResizeSurface(this);
        var tools = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false, Padding = new Padding(6,2,2,2), BackColor = SignatureHome.Chrome };
        foreach (var b in new[] {add,close,more,diagnostics,eco,autoEcoButton,protection,consent}.Concat(modules.Select(m => m.Button)))
        {
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderSize = 0;
            b.BackColor = SignatureHome.Chrome;
            b.ForeColor = SignatureHome.Ink;
        }
        info.ForeColor = SignatureHome.Ink;
        add.Font = close.Font = new Font("Segoe UI",16);
        tools.Controls.Add(more);
        more.Visible = false;
        foreach (var module in modules) tools.Controls.Add(module.Button);
        tools.Controls.Add(diagnostics);
        tools.Controls.Add(eco);
        tools.Controls.Add(autoEcoButton);
        tools.Controls.Add(protection);
        tools.Controls.Add(consent);
        tools.Controls.Add(info);
        info.Visible = false;
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin=Padding.Empty, Padding=Padding.Empty };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.Controls.Add(tools, 0, 0);
        var tabHost = new Panel { Dock=DockStyle.Fill, Margin=Padding.Empty, BackColor=SignatureHome.Chrome };
        tabRail.Controls.Add(add);
        foreach(var b in new[]{windowMin,windowMax,windowClose})
        {
            b.FlatStyle=FlatStyle.Flat;
            b.FlatAppearance.BorderSize=0;
            b.BackColor=Color.Transparent;
            b.ForeColor=SignatureHome.Ink;
            b.FlatAppearance.MouseOverBackColor=Color.FromArgb(172,210,201);
            b.Font=new Font("Segoe UI",13);
            b.Margin=Padding.Empty;
            tabRail.Controls.Add(b);
        }
        windowClose.FlatAppearance.MouseOverBackColor=Color.FromArgb(229,173,173);
        windowMin.Click+=(_,_)=>WindowState=FormWindowState.Minimized;
        windowMax.Click+=(_,_)=>ToggleWindowSize();
        windowClose.Click+=(_,_)=>Close();
        Resize+=(_,_)=>{ windowMax.SetGlyph(WindowState==FormWindowState.Maximized?"restore":"max"); resizeSurface.Sync(); };
        add.BackColor=Color.Transparent;
        add.ForeColor=SignatureHome.Ink;
        add.FlatAppearance.MouseOverBackColor=Color.FromArgb(172,210,201);
        add.FlatAppearance.BorderSize=0;
        tabRail.Paint += (_,e) =>
        {
            if(!SystemInformation.HighContrast && tabRail.Width>0 && tabRail.Height>0)
            {
                using var material=new System.Drawing.Drawing2D.LinearGradientBrush(tabRail.ClientRectangle,Color.FromArgb(207,233,229),Color.FromArgb(139,192,181),0f);
                e.Graphics.FillRectangle(material,tabRail.ClientRectangle);
            }
            for(int i=0;i<tabs.TabCount;i++) PaintSignatureTab(e.Graphics,i,TabBounds(i));
        };
        tabRail.MouseDown += (_,e) =>
        {
            if(e.Button!=MouseButtons.Left) return;
            for(int i=0;i<tabs.TabCount;i++)
            {
                var r=TabBounds(i);
                if(!r.Contains(e.Location)) continue;
                if(TabCloseBounds(r).Contains(e.Location)) CloseTab(tabs.TabPages[i]);
                else tabs.SelectedIndex=i;
                return;
            }
            if(e.Clicks>=2) { ToggleWindowSize(); return; }
            ReleaseCapture();
            SendMessage(Handle,0x00A1,(IntPtr)2,IntPtr.Zero); // native title-bar dragging
        };
        // Clip the native tab control's entire header and border out of the visible viewport.
        // Keep its selection/lifetime logic, but only display the actual page rectangle.
        var pageViewport=new Panel { Dock=DockStyle.Fill, Margin=Padding.Empty, Padding=Padding.Empty, BackColor=SignatureHome.Chrome };
        tabs.Dock=DockStyle.None;
        pageViewport.Controls.Add(tabs);
        tabRail.Dock=DockStyle.Top;
        tabHost.Controls.Add(pageViewport);
        tabHost.Controls.Add(tabRail);
        tabRail.BringToFront();
        bool sizingViewport=false;
        void FitPage()
        {
            if(sizingViewport || pageViewport.IsDisposed || pageViewport.ClientSize.Width<1 || pageViewport.ClientSize.Height<1)return;
            sizingViewport=true;
            try
            {
                if(tabs.Width<1||tabs.Height<1)tabs.Size=pageViewport.ClientSize;
                var display=tabs.DisplayRectangle;
                int extraW=Math.Max(0,tabs.ClientSize.Width-display.Width);
                int extraH=Math.Max(0,tabs.ClientSize.Height-display.Height);
                tabs.SetBounds(-display.Left,-display.Top,pageViewport.ClientSize.Width+extraW,pageViewport.ClientSize.Height+extraH);
            }
            finally{sizingViewport=false;}
        }
        pageViewport.Resize+=(_,_)=>FitPage();
        tabs.HandleCreated+=(_,_)=>FitPage();
        layout.Controls.Add(tabHost, 0, 1);
        Controls.Add(layout);
        Controls.Add(resizeSurface);
        resizeSurface.BringToFront();
        resizeSurface.Sync();
        bool scalingChrome=false;
        void ScaleChrome()
        {
            if (scalingChrome || IsDisposed) return;
            scalingChrome=true;
            try
            {
            float v=SignatureHome.VisualScale(ClientSize.Width,ClientSize.Height,DeviceDpi);
            int S(int n)=>Math.Max(1,(int)Math.Round(n*DeviceDpi/96f*v));
            bool optional=adaptiveMask!=0 || modules.Any(m=>m.Installed);
            layout.RowStyles[0].Height=optional?S(46):0;
            int tabHeight=S(38), actionWidth=S(38), windowWidth=S(46);
            int available=Math.Max(1,tabHost.ClientSize.Width-actionWidth-3*windowWidth-S(16));
            int width=Math.Min(S(206),Math.Max(24,available/Math.Max(1,tabs.TabCount)-S(6)));
            tabs.ItemSize=new Size(width,tabHeight);
            int railHeight=tabHeight;
            tabRail.Height=railHeight;
            FitPage();
            windowClose.SetBounds(Math.Max(0,tabRail.Width-windowWidth),0,windowWidth,railHeight);
            windowMax.SetBounds(Math.Max(0,windowClose.Left-windowWidth),0,windowWidth,railHeight);
            windowMin.SetBounds(Math.Max(0,windowMax.Left-windowWidth),0,windowWidth,railHeight);
            int next=tabs.TabCount==0?S(4):TabBounds(tabs.TabCount-1).Right+S(6);
            add.SetBounds(Math.Max(0,Math.Min(next,windowMin.Left-actionWidth)),S(4),actionWidth,Math.Max(1,railHeight-S(4)));
            tabRail.BringToFront();
            tabRail.Invalidate();
            }
            finally { scalingChrome=false; }
        }
        Resize += (_,_)=>ScaleChrome();
        DpiChanged += (_,_)=>{resizeSurface.Sync();ScaleChrome();};
        tabHost.Resize += (_,_)=>ScaleChrome();
        signatureToolbarChanged=ScaleChrome;
        tabs.ControlAdded += (_,_)=>ScaleChrome();
        tabs.ControlRemoved += (_,_)=>ScaleChrome();
        ScaleChrome();
        add.Click += (_, _) => AddTab();
        close.Click += (_, _) => CloseTab();
        diagnostics.Click += async (_, _) => await ShowDiagnostics();
        eco.Click += async (_, _) => await SleepBackground();
        autoEcoButton.Click += (_, _) => ToggleAutoEco();
        protection.Click += (_, _) => SelectedPane?.ShowProtection();
        bmwClean = LoadBmwClean();
        bmwCleanItem.Checked = bmwClean;
        bmwCleanItem.Click += (_, _) => ToggleBmwClean();
        rutubeClean = LoadRutubeClean();
        rutubeCleanItem.Checked = rutubeClean;
        rutubeCleanItem.Click += (_, _) => SetRutubeClean(!rutubeClean);
        cookieAuto = LoadCookiePreference();
        cookieAutoItem.Checked = cookieAuto;
        consent.Text = cookieAuto ? "Cookie ✓" : "Cookie";
        cookieAutoItem.ToolTipText = "Отклонять необязательные cookie на поддерживаемых баннерах. Неизвестные окна остаются.";
        cookieAutoItem.Click += (_, _) => ToggleCookieAuto();
        cookieMenu.Items.Add(cookieAutoItem);
        cookieMenu.Items.Add(new ToolStripMenuItem("Проверить баннер вручную", null,
            async (_, _) => { if (SelectedPane is BrowserPane pane) await pane.ShowConsentAsync(); }));
        cookieMenu.Items.Add(new ToolStripSeparator());
        cookieMenu.Items.Add(bmwCleanItem);
        cookieMenu.Items.Add(rutubeCleanItem);
        cookieMenu.Items.Add(new ToolStripMenuItem("Свернуть баннер текущего сайта", null,
            async (_, _) => { if (SelectedPane is BrowserPane pane) await pane.CleanBannerAsync(false); }));
        cookieMenu.Items.Add(new ToolStripMenuItem("Вернуть оригинальный баннер", null,
            async (_, _) => { if (SelectedPane is BrowserPane pane) await pane.CleanBannerAsync(true); }));
        cookieMenu.Items.Add(new ToolStripSeparator());
        cookieMenu.Items.Add(new ToolStripMenuItem("Сбросить cookie этого сайта", null,
            async (_, _) => { if (SelectedPane is BrowserPane pane) await pane.ResetSiteCookiesAsync(); }));
        consent.Click += (_, _) => cookieMenu.Show(consent, new Point(0, consent.Height));
        InitializeAdaptiveMenu();
        autoTimer.Tick += async (_, _) => await AutoEcoTick();
        tabs.Deselecting += (_, e) =>
        {
            if (e.TabPage != null)
                foreach (var pane in e.TabPage.Controls.OfType<BrowserPane>()) pane.SetForeground(false);
        };
        tabs.SelectedIndexChanged += (_, _) => { tabRail.Invalidate(); SyncForeground(); SyncControls(); SelectedPane?.OnTabActivated(); };
        SyncControls();
        // V206: show the native search shell without waiting for WebView2.
        Shown += (_, _) => AddTab();
    }
    private static Color MixTab(Color a,Color b,float t) => Color.FromArgb(
        (int)Math.Round(a.R+(b.R-a.R)*t),
        (int)Math.Round(a.G+(b.G-a.G)*t),
        (int)Math.Round(a.B+(b.B-a.B)*t));
    private void PaintSignatureTab(Graphics g,int index,Rectangle bounds)
    {
        if(index<0 || index>=tabs.TabCount) return;
        bool selected=index==tabs.SelectedIndex;
        bool hc=SystemInformation.HighContrast;
        var r=new RectangleF(bounds.X,bounds.Y,bounds.Width-1,bounds.Height-1);
        if (r.Width<6 || r.Height<6) return;
        float dpi=DeviceDpi/96f;
        float radius=Math.Min(10*dpi,Math.Min(r.Width,r.Height)/2f);
        g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
        using var shape=new System.Drawing.Drawing2D.GraphicsPath();
        float d=radius*2;
        shape.AddArc(r.Left,r.Top,d,d,180,90);
        shape.AddArc(r.Right-d,r.Top,d,d,270,90);
        shape.AddLine(r.Right,r.Top+radius,r.Right,r.Bottom);
        shape.AddLine(r.Right,r.Bottom,r.Left,r.Bottom);
        shape.AddLine(r.Left,r.Bottom,r.Left,r.Top+radius);
        shape.CloseFigure();
        var tint=tabs.TabPages[index].Controls.OfType<BrowserPane>().FirstOrDefault()?.SignatureSiteTint();
        // V225: flat solid site colors. No glass, gradient, glow or highlight.
        Color baseColor=tint.HasValue
            ? (selected?tint.Value:MixTab(tint.Value,Color.FromArgb(222,235,231),.20f))
            : (selected?Color.FromArgb(232,246,242):Color.FromArgb(185,221,213));
        Color ink=baseColor.GetBrightness()>.57f?Color.FromArgb(16,39,36):Color.FromArgb(243,249,247);
        if(hc)
        {
            baseColor=selected?SystemColors.Highlight:SystemColors.Window;
            ink=selected?SystemColors.HighlightText:SystemColors.WindowText;
        }
        using var fill=new SolidBrush(baseColor);
        g.FillPath(fill,shape);
        if(hc)
        {
            using var edge=new Pen(ink,Math.Max(1f,dpi));
            g.DrawPath(edge,shape);
        }
        var closeRect=TabCloseBounds(bounds);
        float markSize=Math.Min(r.Height*.48f,22*dpi);
        var mark=new RectangleF(r.Left+7*dpi,r.Top+(r.Height-markSize)/2,markSize,markSize);
        string glyph=tint.HasValue?(tint.Value.R==100?"▶":tint.Value.R==18?"W":tint.Value.R==201?"Я":"H"):"";
        if(glyph.Length>0 && r.Width>80*dpi)
        {
            using var badge=new SolidBrush(glyph=="H"?Color.FromArgb(91,151,179):glyph=="▶"?Color.FromArgb(190,44,55):Color.FromArgb(44,63,60));
            g.FillRectangle(badge,mark);
            using var glyphFont=new Font("Segoe UI",10*SignatureHome.VisualScale(ClientSize.Width,ClientSize.Height,DeviceDpi),FontStyle.Bold);
            TextRenderer.DrawText(g,glyph,glyphFont,Rectangle.Round(mark),Color.White,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPadding);
        }
        int left=(int)(glyph.Length>0&&r.Width>80*dpi?mark.Right+7*dpi:r.Left+7*dpi);
        var textBounds=new Rectangle(left,bounds.Top,Math.Max(0,closeRect.Left-left),bounds.Height);
        using var tabFont=new Font("Segoe UI",11.5f);
        TextRenderer.DrawText(g,tabs.TabPages[index].Text,tabFont,textBounds,ink,
            TextFormatFlags.Left|TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix);
        float cx=closeRect.Left+closeRect.Width/2f,cy=closeRect.Top+closeRect.Height/2f,k=Math.Max(3,4*dpi);
        using var cross=new Pen(ink,Math.Max(1,dpi));
        g.DrawLine(cross,cx-k,cy-k,cx+k,cy+k);
        g.DrawLine(cross,cx-k,cy+k,cx+k,cy-k);
    }
    private async Task<CoreWebView2Environment> GetEnvironmentAsync()
    {
        if (closing || IsDisposed) throw new ObjectDisposedException(nameof(BrowserWindow));
        if (environment != null) return environment;
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "SEYVEO", "NativeBrowserV178", "WebView2");
        // UI-thread callers share the same in-flight creation; a failed attempt can be retried.
        var pending = environmentTask ??= CoreWebView2Environment.CreateAsync(userDataFolder: profile);
        try
        {
            var env = await pending;
            if (closing || IsDisposed) throw new ObjectDisposedException(nameof(BrowserWindow));
            environment = env;
            return env;
        }
        finally
        {
            if (ReferenceEquals(environmentTask, pending)) environmentTask = null;
        }
    }
    private void SyncControls()
    {
        add.Enabled = tabs.TabCount < MaxTabs && !closing;
        close.Enabled = tabs.TabCount > 0 && !closing;
        eco.Enabled = tabs.TabCount > 1 && !closing && !ecoBusy;
        info.Text = "Вкладок: " + tabs.TabCount + " / " + MaxTabs;
        SyncAutoEco();
    }
    private async void AddTab(string? initialAddress = null)
    {
        if (closing || IsDisposed) return;
        if (tabs.TabCount >= MaxTabs)
        {
            info.Text = "Лимит 8 вкладок. Закройте одну из них.";
            return;
        }
        var page = new TabPage("Новая вкладка") { Padding = Padding.Empty, Margin = Padding.Empty, BackColor = SignatureHome.Chrome };
        var pane = new BrowserPane();
        pane.SetAutoConsent(cookieAuto);
        pane.SetBmwCleanPreference(bmwClean);
        pane.BmwCleanPreferenceChanged += SetBmwClean;
        pane.SetRutubeCleanPreference(rutubeClean);
        pane.RutubeCleanPreferenceChanged += SetRutubeClean;
        page.Controls.Add(pane);
        pane.CaptionChanged += caption => { if (!page.IsDisposed) { page.Text = caption; tabRail.Invalidate(); } };
        pane.TabMaterialChanged += () => { if (!page.IsDisposed && !tabRail.IsDisposed) tabRail.Invalidate(); };
        pane.BrowserMenuRequested += ShowSignatureMenu;
        pane.OpenInNewTab += href => AddTab(href);
        pane.EcoChanged += SyncAutoEco;
        tabs.TabPages.Add(page);
        peakTabs = Math.Max(peakTabs, tabs.TabCount);
        tabs.SelectedTab = page;
        SyncForeground();
        SyncControls();
        await pane.StartAsync(GetEnvironmentAsync, initialAddress);
        if (!closing && !page.IsDisposed && tabs.SelectedTab == page) pane.FocusAddress();
    }
    private void CloseTab() { if (tabs.SelectedTab is TabPage page) CloseTab(page); }
    private void CloseTab(TabPage page)
    {
        if (closing || !tabs.TabPages.Contains(page)) return;
        var previous=tabs.SelectedTab;
        int selected = tabs.SelectedIndex;
        // Stop foreground work immediately, before tab selection changes.
        foreach (var pane in page.Controls.OfType<BrowserPane>()) pane.SetForeground(false);
        tabs.TabPages.Remove(page);
        page.Dispose();
        closedTabs++;
        if (tabs.TabCount == 0) AddTab();
        else if (previous != page && previous != null && tabs.TabPages.Contains(previous)) tabs.SelectedTab=previous;
        else tabs.SelectedIndex = Math.Min(selected, tabs.TabCount - 1);
        SyncControls();
    }
    protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
    {
        if (keyData == (Keys.Control | Keys.T)) { AddTab(); return true; }
        if (keyData == (Keys.Control | Keys.W)) { CloseTab(); return true; }
        if (keyData == (Keys.Control | Keys.L)) { SelectedPane?.FocusAddress(); return true; }
        if (keyData == (Keys.Control | Keys.Tab) && tabs.TabCount > 1)
        { tabs.SelectedIndex = (tabs.SelectedIndex + 1) % tabs.TabCount; return true; }
        return base.ProcessCmdKey(ref msg, keyData);
    }
    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        base.OnFormClosing(e);
        if (!e.Cancel) { closing = true; moduleLifetime.Cancel(); foreach (var module in modules) module.Window?.Close(); autoTimer.Stop(); autoTimer.Dispose(); cookieMenu.Dispose(); adaptiveMenu.Dispose(); switchOn?.Dispose(); switchOff?.Dispose(); }
    }
}

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if (args.SequenceEqual(new[] { "--selftest" })) return AddressPolicy.Test() == 0 && TrackerPolicy.Test() == 0 && ShieldNoticePolicy.Test() == 0 && SearchKeyboardPolicy.Test() == 0 && PressedSignature.Test() && SilverMint.Test() ? 0 : 1;
        ApplicationConfiguration.Initialize();
        Application.Run(new BrowserWindow());
        return 0;
    }
}
