# SEYVEO Desktop · Windows

Статус: архитектурный фундамент, без готового приложения и установщика.

## Общая архитектура

Единые контракты продукта (профили звука, состояния DSP, разрешения, навигация, аккаунт, дизайн) и отдельные платформенные клиенты. Windows — самостоятельная настольная оболочка, не обязательная копия PWA. iOS/Android остаются нативными клиентами; macOS возможна отдельным этапом. Не дублировать бизнес-логику и пользовательские данные. Существующий JS-прототип — источник сценариев, но ещё не выделенное общее DSP-ядро.

## Sound Lab Signature

- Сохранить светлую студию, металлические регуляторы, 10/31 полос, анализ звука, Сэйви, автомобили и фирменные капсулы.
- Использовать логические пиксели клиентской области, а не физические пиксели монитора или название ОС. Масштаб Windows 100–200% не должен ломать интерфейс.
- Большой экран: три колонки и фиксированный транспорт; компактное окно: две колонки; узкое: одна. Если высоты недостаточно, допустима единая прокрутка рабочего пространства, а не потеря элементов или независимые скроллы колонок.
- Никакого масштабирования всей страницы через CSS zoom/transform; размер инструментов определяется их контейнером.
- Системное окно: изменение размеров, восстановление положения в видимой области мониторов, полноэкранный режим, клавиатура и мышь. Не менять размеры окна при воспроизведении или переходах 10/31.
- Тестировать отдельно 4K, Full HD, ноутбуки, разделение экрана, DPI 100/125/150/200%, смену монитора, портретный монитор, сенсор и несколько часов работы. На 4K целевой режим — один экран без прокрутки.

## Нативный звуковой слой

Предусмотреть отдельный адаптер звуковых устройств, локальной медиатеки, системных медиа-клавиш, WASAPI shared/exclusive и ASIO. Сначала проверить доступность устройства, драйвера, форматов и возможность безопасного отката на обычное воспроизведение. Эксклюзивный режим — только по выбору пользователя, освобождать устройство при остановке/закрытии. ASIO зависит от совместимого драйвера; bit-perfect не объявлять при включённой обработке или без измерений. Никаких фиктивных Hi-Res/ASIO/bit-perfect статусов. Локальные папки — по явному разрешению; защищённые токены не хранить в обычных файлах.

## Этапы

1. Контракт компоновки и возможностей — desktop/src/desktop-workspace.mjs.
2. Выбор технологии через отдельный Windows-прототип: окно, DPI, 3D, доступ к файлам, безопасное хранилище. Не фиксировать технологию оболочки до сравнения.
3. Выделение общего звукового ядра и профилей, подключение проверенного нативного адаптера.
4. Реальная сборка, измерения производительности, тесты ЦАП и драйверов, подписанный установщик.

Текущая PWA и мобильный клиент не подключены к этому контракту. Пороговые размеры — стартовые инженерные значения, а не подтверждённая визуальная компоновка.

Проверка контракта: из корня репозитория запустить node --test desktop/tests/desktop-workspace.test.mjs.


## Signature / native integration (stage 1)
V5 has a preliminary PC listening test, not final certification. This branch adds a private staging hook for the actual Sound Lab runtime, a desktop-main-process named-pipe transport, a serialized Signature-to-V5 adapter with playback ownership gating, and real native FFT status decoding. Run `node --test desktop/tests/signature-native-session.test.mjs` and `node desktop/src/stage-signature-runtime.mjs` to stage the private runtime. The public PWA is unchanged. No desktop host shell is yet connected; the native pipe must be provided by a trusted host when starting playback, not discovered by a web page. The host must stop the browser player before claiming native playback, serialize updates and surface warnings, and stop playback on loss of ownership. This adapter does not provide complete parameter equivalence: native EQ has fixed Q and ±6 dB, compressor fixed timing, no preamp, crossover, delays, auto tuning, multichannel or system-wide processing. Crossover bass is not silently mapped to a bass shelf. The desktop spectrum is a real 31-band digital output FFT; native waveform/stereo meters not implemented. Next: package the existing design into a trusted local desktop shell, wire file selection / transport and UI controls to this contract, then test on Windows. Do not expose native IPC to remote pages or third-party frames.


## Windows Signature preview (stage 2)
Separate WinForms WebView2 shell packages the existing index and local assets from this branch. WebView2 Runtime and .NET 8 Desktop Runtime required. Offline preview blocks external navigations/network, denies permissions and keeps browser audio muted. External 3D libraries, online content, microphone and cloud functionality may therefore be unavailable. Sound Lab button opens the original dialog; Native MP3/WAV button chooses a local file, confirms current Windows multimedia output, starts V5, reads the staged controls and sends only bounded EQ/effects/stage commands. Closing the studio or window cancels playback. Native FFT is drawn in the existing spectrum canvas; wave/stereo/RTA and original player transport are not wired. No native file path or pipe access is exposed to the page. Unsupported control translations are marked in spectrum note. Native settings reset per file; this is a preview, not production release. The PWA is unchanged; bundled design is the branch snapshot, not an assertion of latest main. CI builds on Linux and cannot test WebView2 rendering, actual Windows audio, 3D, high DPI or long sessions.


## Preview 3 desktop integration
Preview 2 is saved in sound-bridge/signature-preview2-pc-tested. The private desktop snapshot includes the original 3D engine page plus pinned local Three.js and model-viewer packages (licenses included); offline 3D still requires real WebView2/GPU validation and assets requiring other decoders may fail. Native host opens Sound Lab automatically and hides the engineering bar only when the studio is ready. Existing file/play controls select a native local file and pause/resume via the playback worker; volume is digital, smoothed and capped at unity. Track name and decoded position/duration are displayed; seek, queue, next/previous, metadata artwork and full transport remain incomplete. Native EQ faders and gain knobs use ±6 dB, fixed Q/unsupported processing still identified by adapter warnings. Added measured output RMS, sample peaks L/R, correlation and gain reduction, leaving LUFS and true peak unavailable. These are digital metrics after DSP/volume, not acoustic measurements. Existing web assets and main remain untouched. Windows visual/playback testing is necessary; no claim of system-wide processing.

## Optional private preinstalled Garage
Set SEYVEO_PRIVATE_GARAGE_DIR to a local folder containing manifest.json (version:1, entries: three records with slot,name,credit,file,size) and the original GLB files. The staged desktop snapshot seeds IndexedDB once, retains existing slots and honors later deletion. Public CI uses an empty manifest; no private GLB bytes are committed. The BMW files report Ddiaz Design / CC BY 4.0; verify applicable rights before public distribution. Mercedes source rights remain unverified. Keep private model files out of the public repository. Existing public web UI unchanged.

## Desktop garage thumbnails
The existing showroom guard prevented first-run thumbnails from ever being generated while a vehicle was open. Desktop staging now releases the showroom only while missing thumbnail images are generated serially and prevents showroom refresh during that work. After cleanup the current selected vehicle is restored. Cached previews skip all extra rendering. Rotation/FPS diagnostics remain untouched. Visual confirmation on Windows is still required; camera returns to its normal entry view after first thumbnail generation.

## Cold-white popup material
On the desktop integration branch the shared light-menu CSS tokens use the existing Sound Lab volume card face #f7f8fa, edge and exact menu shadow. Desktop staging removes the nested reset-menu surface and groups the existing actions without changing callbacks. Existing dark drawing studio, layout, native DSP, garage assets and FPS counters are untouched. Visual confirmation of individual menus remains necessary; no change to main.

## Compact sheet controls
Sound Lab queue and volume controls use flat icons, 4px active dots, and a centered close grip; actual close handlers and accessibility labels stay intact. Shared music compact panels use the same grip, excluding recognition and navigation controls. No DSP or garage changes. Visual checks still required.
