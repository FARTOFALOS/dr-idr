param(
    [Parameter(Mandatory=$true)][ValidateSet('NQ','ES','YM')][string]$Instrument,
    [ValidateSet('0.5','0.7','1')][string]$StandardDeviation,
    [ValidateSet('70','50')][string]$Percent,
    [ValidateSet('activation','pre','prebreak','broken')][string]$Kind = 'activation',
    [string]$Say,
    [ValidateSet('ADR','ODR','RDR')][string]$Session,
    [string]$WaveFile,
    [switch]$Raw,
    [ValidateSet('contraction','upside','upside_strong','upside_exp','downside','downside_strong','downside_exp','rexp','trumpet','upside_broken','downside_broken')][string]$Profile,
    [switch]$TestAudio
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$drSpeaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $drFemale = @($drSpeaker.GetInstalledVoices() | Where-Object {
        $_.Enabled -and $_.VoiceInfo.Gender -eq 'Female' -and $_.VoiceInfo.Culture.Name -eq 'en-US'
    } | Sort-Object { if ($_.VoiceInfo.Name -eq 'Microsoft Zira Desktop') { 0 } else { 1 } })
    if (-not $drFemale.Count) { throw 'No enabled English female voice installed' }
    $drSpeaker.SelectVoice($drFemale[0].VoiceInfo.Name)
    # -WaveFile: a check without sound — the phrase goes to a file and its words to the output
    if ($WaveFile) { $drSpeaker.SetOutputToWaveFile($WaveFile) } else { $drSpeaker.SetOutputToDefaultAudioDevice() }
    $drSpeaker.Rate = 5
    $drSpeaker.Volume = 100
    $drLetters = ($Instrument.ToCharArray() | ForEach-Object { [string]$_ }) -join ' '
    # operator 29.12: the session by its name, not by letters he cannot tell apart (R D R / O D R / A D R); the same names
    # as SAY_SESSION of lab/dr_voice.py
    $dr = switch ($Session) { 'ADR' { 'Asia D R' } 'ODR' { 'London D R' } 'RDR' { 'Regular D R' } default { 'D R' } }
    # the author's day profile (lab/day_profile.py, operator 25.11): instrument, profile, what the author expects
    $profilePhrase = @{
        'contraction'     = 'contraction. Asia inside yesterday Regular D R. Expect a squeeze, then a move to the other side.'
        'upside'          = 'upside model. Expect longs, the previous high, then one standard deviation.'
        'upside_strong'   = 'strong upside model. Expect longs.'
        'upside_exp'      = 'upside expansion. One standard deviation minimum.'
        'downside'        = 'downside model. Expect shorts, the previous low, then one standard deviation.'
        'downside_strong' = 'strong downside model. Expect shorts.'
        'downside_exp'    = 'downside expansion. One standard deviation minimum.'
        'rexp'            = 'range expansion. Target one standard deviation.'
        'trumpet'         = 'trumpet. Both sides. One standard deviation, then done.'
        'upside_broken'   = 'upside model broken.'
        'downside_broken' = 'downside model broken.'
    }
    # the voice additions of 04.12 (lab/dr_voice.py::more_events) bring their own words after the instrument
    # 1HH (lab/hh1.py, operator 08.12): the phrase in his order, «one H H, Y M, red, start looking»
    $phrase = if ($Say -and $Raw) {
        $Say
    } elseif ($Say) {
        "$drLetters, $Say"
    } elseif ($Profile) {
        "$drLetters, " + $profilePhrase[$Profile]
    } elseif ($StandardDeviation) {
        $level = switch ($StandardDeviation) { '0.5' { 'zero point five' } '0.7' { 'zero point seven' } default { 'one' } }
        "$drLetters, $level standard deviation. Tuk."
    } elseif ($Percent) {
        $pct = if ($Percent -eq '70') { 'seventy' } else { 'fifty' }
        "$drLetters, $pct percent level reached."
    } elseif ($Kind -eq 'pre') {
        # the forming M5 is beyond the DR: the activation is the M5 close (operator 24.11: said on the minute, as not confirmed)
        "$drLetters, beyond $dr. Not confirmed, wait for the close."
    } elseif ($Kind -eq 'prebreak') {
        "$drLetters, beyond the opposite $dr. Break not confirmed, wait for the close."
    } elseif ($Kind -eq 'broken') {
        "$drLetters, $dr broken."
    } else {
        "Activation $dr, $drLetters"
    }
    if ($WaveFile) { $phrase }
    if ($TestAudio) { $phrase = "Audio test. $phrase" }
    $text = [Security.SecurityElement]::Escape($phrase)
    $drSpeaker.SpeakSsml("<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><prosody pitch='+15%'>$text</prosody></speak>")
} finally { $drSpeaker.Dispose() }
