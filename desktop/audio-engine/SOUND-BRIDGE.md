# SEYVEO Sound Bridge — local control V1

This prototype does not connect the deployed PWA. It is an isolated native IPC service and JS transport contract for the future desktop host. No browser listener, HTTP server or network discovery. The native process still requires an explicitly selected virtual source and separate physical output. Start using the Audio Engine README.

The route prints a random pipe name. From another PowerShell terminal in the same Windows account, run (replace PIPE with that name; JSON quoting may depend on shell version):

    dotnet run --project desktop/audio-engine -- --control PIPE '{"protocol":1,"command":"status"}'
    dotnet run --project desktop/audio-engine -- --control PIPE '{"protocol":1,"command":"setEnabled","enabled":false}'
    dotnet run --project desktop/audio-engine -- --control PIPE '{"protocol":1,"command":"setProfile","gains":{"1000":-6}}'

setProfile replaces the entire profile; omitted bands are flat. Revisions report requested vs fully crossfaded DSP settings. Rapid pending updates can be superseded; no assertion that a particular revision reached the physical speakers. EQ bypass status is the requested state. No unsupported capability is advertised. CurrentUserOnly restricts the IPC identity, not individual applications within that user account; the random pipe is not a security boundary. Do not expose this protocol to arbitrary web origins. The future host must bind explicitly to the trusted Sound Lab UI, validate origin, permission and session, and serialize requests. No protected system routes are modified.

Bridge test uses a generated tone and real named-pipe exchange on the CI host; it does not verify Windows audio devices or Windows IPC ACL behavior. Dynamic EQ crossfades filter banks over ~20ms. Route may still stop on overrun; no measured latency or surround. Main PWA remains untouched.
