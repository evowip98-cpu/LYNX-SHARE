// WebAssembly smoke tests for real LYNX SHARE core behavior.
#include "core/Song.h"
#include "core/Scheduler.h"
#include "core/MidiGenerateOptions.h"
#include "core/MetronomeVoice.h"
#include "core/Workspace.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <memory>

static_assert(lynx::ppq == 960);
static_assert(lynx::ticksPerStep == 240);

extern "C" float lynx_web_default_shape_level()
{
    const lynx::midigen::ShapeOptions options;
    return options.levels[lynx::midigen::ShapeOptions::levelCount - 1];
}

// Schedule one real LYNX Pattern note through the production scheduler.
// At 0.04 ticks/sample, a 960-tick note ends at sample 24000.
extern "C" int lynx_web_scheduler_smoke_test()
{
    lynx::Pattern pattern;
    lynx::Note note;
    note.start = 0;
    note.length = lynx::ppq;
    note.key = 60;
    note.velocity = 1.0f;
    note.channel = 0;
    pattern.notes.push_back(note);

    // EventBuffer has a deliberately large fixed capacity for realtime use; keep it off the small WASM stack.
    static lynx::EventBuffer events;
    events.clear();
    lynx::schedulePatternLoop(pattern, lynx::ppq * 4, 0.0, 25000, 0.04, events);

    if (events.size() != 2)
        return 0;
    const auto& on = events[0];
    const auto& off = events[1];
    return on.type == lynx::NoteEvent::Type::on
        && off.type == lynx::NoteEvent::Type::off
        && on.sampleOffset == 0
        && off.sampleOffset == 24000
        && on.key == 60
        && off.key == 60;
}


// Exercise the original LYNX metronome sample generator in WebAssembly.
extern "C" int lynx_web_metronome_tick_frames()
{
    const auto sample = lynx::metronome::fallbackSound(1, 44100.0);
    return sample.frames();
}

extern "C" float lynx_web_metronome_tick_peak()
{
    const auto sample = lynx::metronome::fallbackSound(1, 44100.0);
    float peak = 0.0f;
    for (const auto value : sample.left)
        peak = std::max(peak, std::abs(value));
    return peak;
}


extern "C" float lynx_web_metronome_tick_sample(int index)
{
    static const auto sample = lynx::metronome::fallbackSound(1, 44100.0);
    if (index < 0 || index >= sample.frames())
        return 0.0f;
    return sample.left[static_cast<std::size_t>(index)];
}


// Render a real built-in LYNX 3x Osc voice through its production reference renderer.
#include "core/ThreeOsc.h"
#include "core/FlVoiceProcessor.h"

namespace
{
const std::vector<float>& threeOscProbeAudio()
{
    static const std::vector<float> audio = [] {
        constexpr std::size_t snapshotOffset = 0x60;
        const auto snapshot = lynx::flvp::defaultSnapshot();
        std::vector<std::uint8_t> state(snapshotOffset + snapshot.size(), 0);
        const std::int32_t version = 14;
        std::memcpy(state.data(), &version, sizeof(version));
        std::memcpy(state.data() + snapshotOffset, snapshot.data(), snapshot.size());

        lynx::threeosc::RefNote note;
        note.start = 0;
        note.key = 69;
        note.finalVol = 1.0;
        note.finalPan = 0.0;
        note.release = 1024;

        lynx::threeosc::RefOptions options;
        options.block = 128;
        options.seed = 12345;
        return lynx::threeosc::renderReference(state, { note }, 44100.0, 2048, options);
    }();
    return audio;
}
}

extern "C" int lynx_web_three_osc_frames()
{
    return static_cast<int>(threeOscProbeAudio().size() / 2);
}

extern "C" float lynx_web_three_osc_peak()
{
    float peak = 0.0f;
    for (const auto value : threeOscProbeAudio())
        peak = std::max(peak, std::abs(value));
    return peak;
}

extern "C" float lynx_web_three_osc_sample(int index)
{
    const auto& audio = threeOscProbeAudio();
    return index >= 0 && static_cast<std::size_t>(index) < audio.size()
        ? audio[static_cast<std::size_t>(index)] : 0.0f;
}


// Exercise the production real-time Instrument interface, not only the offline reference renderer.
namespace
{
struct ThreeOscLiveProbe
{
    static constexpr int blockFrames = 128;
    static constexpr int totalFrames = 2048;
    std::unique_ptr<lynx::Instrument> instrument = lynx::makeThreeOscInstrument();
    std::array<float, totalFrames * 2> stereo {};

    ThreeOscLiveProbe()
    {
        instrument->prepare(44100.0);
        instrument->noteOn(69, 1.0f);
        std::array<float, blockFrames> left {};
        std::array<float, blockFrames> right {};
        for (int offset = 0; offset < totalFrames; offset += blockFrames)
        {
            left.fill(0.0f);
            right.fill(0.0f);
            if (offset == 1024)
                instrument->noteOff(69);
            instrument->render(left.data(), right.data(), blockFrames, 1.0f, 1.0f);
            for (int frame = 0; frame < blockFrames; ++frame)
            {
                stereo[static_cast<std::size_t>(2 * (offset + frame))] = left[static_cast<std::size_t>(frame)];
                stereo[static_cast<std::size_t>(2 * (offset + frame) + 1)] = right[static_cast<std::size_t>(frame)];
            }
        }
    }
};
const ThreeOscLiveProbe& threeOscLiveProbe()
{
    static const ThreeOscLiveProbe probe;
    return probe;
}
}

extern "C" int lynx_web_three_osc_live_frames()
{
    return ThreeOscLiveProbe::totalFrames;
}

extern "C" float lynx_web_three_osc_live_peak()
{
    float peak = 0.0f;
    for (const auto value : threeOscLiveProbe().stereo)
        peak = std::max(peak, std::abs(value));
    return peak;
}

extern "C" float lynx_web_three_osc_live_sample(int index)
{
    const auto& samples = threeOscLiveProbe().stereo;
    return index >= 0 && static_cast<std::size_t>(index) < samples.size()
        ? samples[static_cast<std::size_t>(index)] : 0.0f;
}


// Exercise LYNX's production workspace layout model: defaults, panel focus, docking and persistence.
extern "C" int lynx_web_workspace_layout_smoke_test()
{
    using namespace lynx::workspace;
    auto layout = Layout::makeDefault(1920, 1080);
    const auto& browser = layout[Panel::browser];
    const auto& playlist = layout[Panel::playlist];
    if (!browser.visible || !layout.browserDocked() || browser.bounds.x != 0)
        return 0;
    if (playlist.bounds.x != browser.bounds.right() || !playlist.visible)
        return 0;
    if (!layout[Panel::channelRack].visible || layout[Panel::pianoRoll].visible || layout[Panel::mixer].visible)
        return 0;

    if (!layout.toggle(Panel::pianoRoll) || layout.focused != Panel::pianoRoll)
        return 0;
    if (layout.toggle(Panel::pianoRoll) || layout[Panel::pianoRoll].visible)
        return 0;

    layout.dockBrowser(Dock::right);
    if (!layout.browserDocked() || layout[Panel::browser].bounds.right() != layout.width)
        return 0;
    const auto free = layout.freeArea();
    if (free.x != 0 || free.right() != layout[Panel::browser].bounds.x)
        return 0;

    const auto saved = layout.serialise();
    const auto restored = Layout::parse(saved, 1280, 720);
    if (!restored || !(*restored)[Panel::browser].visible || !restored->browserDocked())
        return 0;
    if (restored->browserDock != Dock::right || restored->focused != layout.focused)
        return 0;
    return 1;
}


// Persistent browser runtime: AudioWorklet calls prepare once, then note events and bounded render blocks.
namespace
{
lynx::Song& browserSong();
struct ThreeOscRealtimeRuntime
{
    static constexpr int maxFrames = 512;
    static constexpr int maxChannels = 4;
    std::array<std::unique_ptr<lynx::Instrument>, maxChannels> instruments {};
    std::array<float, maxFrames> left {};
    std::array<float, maxFrames> right {};
    std::array<std::array<float, maxFrames>, maxChannels> channelLeft {};
    std::array<std::array<float, maxFrames>, maxChannels> channelRight {};
    std::array<float, maxFrames * 2> stereo {};
};
ThreeOscRealtimeRuntime& threeOscRealtime()
{
    static ThreeOscRealtimeRuntime runtime;
    return runtime;
}
bool prepareThreeOscChannels(ThreeOscRealtimeRuntime& runtime, double sampleRate)
{
    for (auto& instrument : runtime.instruments)
    {
        if (!instrument) instrument = lynx::makeThreeOscInstrument();
        if (!instrument) return false;
        instrument->prepare(sampleRate);
    }
    return true;
}
void renderThreeOscChannels(ThreeOscRealtimeRuntime& runtime, float* left, float* right, int frames)
{
    std::fill_n(left, frames, 0.0f);
    std::fill_n(right, frames, 0.0f);
    auto& song = browserSong();
    if (song.channels.empty())
    {
        for (auto& instrument : runtime.instruments)
            if (instrument) instrument->render(left, right, frames, 1.0f, 1.0f);
        return;
    }
    bool anySolo = false;
    for (std::size_t i = 1; i < song.mixer.size(); ++i)
        anySolo = anySolo || song.mixer[i].solo;
    const auto* master = song.mixer.empty() ? nullptr : &song.mixer[0];
    if (master && master->muted) return;
    const float masterGain = master ? master->volume / lynx::unityFader : 1.0f;
    const float masterPan = master ? master->pan : 0.0f;
    for (std::size_t i = 0; i < runtime.instruments.size() && i < song.channels.size(); ++i)
    {
        auto& instrument = runtime.instruments[i];
        if (!instrument) continue;
        const auto& channel = song.channels[i];
        if (channel.muted) continue;
        const int mixerIndex = channel.mixerTrack;
        const bool hasInsert = mixerIndex > 0 && mixerIndex < static_cast<int>(song.mixer.size());
        const auto* insert = hasInsert ? &song.mixer[static_cast<std::size_t>(mixerIndex)] : nullptr;
        if (insert && insert->muted) continue;
        if (anySolo && (!insert || !insert->solo)) continue;
        auto* channelL = runtime.channelLeft[i].data();
        auto* channelR = runtime.channelRight[i].data();
        std::fill_n(channelL, frames, 0.0f);
        std::fill_n(channelR, frames, 0.0f);
        instrument->render(channelL, channelR, frames, 1.0f, 1.0f);
        const float insertGain = insert ? insert->volume / lynx::unityFader : 1.0f;
        const float gain = std::clamp(channel.volume, 0.0f, 1.0f) * insertGain * masterGain;
        const float pan = std::clamp(channel.pan + (insert ? insert->pan : 0.0f) + masterPan, -1.0f, 1.0f);
        const float leftPan = pan > 0.0f ? 1.0f - pan : 1.0f;
        const float rightPan = pan < 0.0f ? 1.0f + pan : 1.0f;
        for (int frame = 0; frame < frames; ++frame)
        {
            left[frame] += channelL[frame] * gain * leftPan;
            right[frame] += channelR[frame] * gain * rightPan;
        }
    }
}
}

extern "C" int lynx_web_three_osc_realtime_prepare(float sampleRate)
{
    if (!std::isfinite(sampleRate) || sampleRate < 8000.0f || sampleRate > 192000.0f)
        return 0;
    auto& runtime = threeOscRealtime();
    return prepareThreeOscChannels(runtime, sampleRate) ? 1 : 0;
}

extern "C" int lynx_web_three_osc_realtime_note_on(int key, float velocity)
{
    auto& runtime = threeOscRealtime();
    if (!runtime.instruments[0] || key < 0 || key > 127 || !std::isfinite(velocity))
        return 0;
    runtime.instruments[0]->noteOn(key, std::clamp(velocity, 0.0f, 1.0f));
    return 1;
}

extern "C" int lynx_web_three_osc_realtime_note_off(int key)
{
    auto& runtime = threeOscRealtime();
    if (!runtime.instruments[0] || key < 0 || key > 127)
        return 0;
    runtime.instruments[0]->noteOff(key);
    return 1;
}

extern "C" int lynx_web_three_osc_realtime_render(int frames)
{
    auto& runtime = threeOscRealtime();
    if (!runtime.instruments[0] || frames <= 0 || frames > ThreeOscRealtimeRuntime::maxFrames)
        return 0;
    std::fill_n(runtime.left.begin(), frames, 0.0f);
    std::fill_n(runtime.right.begin(), frames, 0.0f);
    renderThreeOscChannels(runtime, runtime.left.data(), runtime.right.data(), frames);
    for (int i = 0; i < frames; ++i)
    {
        runtime.stereo[static_cast<std::size_t>(2 * i)] = runtime.left[static_cast<std::size_t>(i)];
        runtime.stereo[static_cast<std::size_t>(2 * i + 1)] = runtime.right[static_cast<std::size_t>(i)];
    }
    return 1;
}

extern "C" std::uintptr_t lynx_web_three_osc_realtime_buffer_ptr()
{
    return reinterpret_cast<std::uintptr_t>(threeOscRealtime().stereo.data());
}


namespace
{
lynx::Song& browserSong()
{
    static lynx::Song song;
    return song;
}
lynx::Pattern* browserPattern()
{
    auto& song = browserSong();
    if (song.currentPattern < 0 || song.currentPattern >= static_cast<int>(song.patterns.size()))
        return nullptr;
    return &song.patterns[static_cast<std::size_t>(song.currentPattern)];
}

struct BrowserTransport
{
    double sampleRate = 44100.0;
    double tick = 0.0;
    bool playing = false;
    lynx::EventBuffer events;
};
BrowserTransport& browserTransport()
{
    static BrowserTransport transport;
    return transport;
}
}

extern "C" int lynx_web_transport_clear_notes()
{
    auto* pattern = browserPattern();
    if (!pattern) return 0;
    pattern->notes.edit().clear();
    return 1;
}
extern "C" int lynx_web_transport_clear_clips()
{
    browserSong().playlist.edit().clear();
    return 1;
}
extern "C" int lynx_web_transport_add_clip(int pattern, int track, int start, int length, int muted)
{
    auto& song = browserSong();
    if (pattern < 0 || pattern >= static_cast<int>(song.patterns.size()) ||
        track < 0 || track >= 500 || start < 0 || start > lynx::ppq * 64 ||
        length <= 0 || length > lynx::ppq * 64 || (muted != 0 && muted != 1))
        return 0;
    lynx::Clip clip;
    clip.pattern = pattern;
    clip.track = track;
    clip.start = start;
    clip.length = length;
    clip.kind = lynx::ClipKind::pattern;
    clip.muted = muted != 0;
    song.playlist.edit().push_back(std::move(clip));
    return static_cast<int>(song.playlist.size());
}
extern "C" int lynx_web_song_set_mode(int mode)
{
    if (mode != 0 && mode != 1) return 0;
    browserSong().mode = mode == 1 ? lynx::PlayMode::song : lynx::PlayMode::pattern;
    return 1;
}
extern "C" int lynx_web_transport_add_note(int channel, int key, int start, int length, float velocity)
{
    auto* pattern = browserPattern();
    if (!pattern || channel < 0 || channel >= static_cast<int>(browserSong().channels.size()) ||
        key < 0 || key > 127 || start < 0 || start >= lynx::ppq * 64 ||
        length <= 0 || length > lynx::ppq * 64 || !std::isfinite(velocity))
        return 0;
    lynx::Note note;
    note.channel = channel;
    note.key = key;
    note.start = start;
    note.length = length;
    note.velocity = std::clamp(velocity, 0.0f, 1.0f);
    pattern->notes.edit().push_back(note);
    pattern->sortNotes();
    return 1;
}
extern "C" int lynx_web_transport_prepare(float sampleRate)
{
    if (!std::isfinite(sampleRate) || sampleRate < 8000.0 || sampleRate > 192000.0)
        return 0;
    auto& runtime = threeOscRealtime();
    if (!prepareThreeOscChannels(runtime, sampleRate)) return 0;
    browserTransport().sampleRate = sampleRate;
    return 1;
}
extern "C" int lynx_web_transport_start()
{
    auto& runtime = threeOscRealtime();
    if (!runtime.instruments[0] || !browserPattern()) return 0;
    for (auto& instrument : runtime.instruments) if (instrument) instrument->allNotesOff();
    auto& transport = browserTransport();
    transport.events.clear();
    transport.tick = 0.0;
    transport.playing = true;
    return 1;
}
extern "C" int lynx_web_transport_stop()
{
    auto& transport = browserTransport();
    transport.playing = false;
    transport.tick = 0.0;
    for (auto& instrument : threeOscRealtime().instruments) if (instrument) instrument->transportStopped();
    return 1;
}
extern "C" int lynx_web_transport_playing()
{
    return browserTransport().playing ? 1 : 0;
}
extern "C" int lynx_web_transport_channel_instrument_count()
{
    int count = 0;
    for (const auto& instrument : threeOscRealtime().instruments)
        if (instrument) ++count;
    return count;
}
extern "C" int lynx_web_transport_render(int frames)
{
    auto& runtime = threeOscRealtime();
    auto& transport = browserTransport();
    auto* pattern = browserPattern();
    if (!runtime.instruments[0] || !pattern || frames <= 0 || frames > ThreeOscRealtimeRuntime::maxFrames)
        return 0;
    std::fill_n(runtime.left.begin(), frames, 0.0f);
    std::fill_n(runtime.right.begin(), frames, 0.0f);
    if (transport.playing)
    {
        const auto tps = lynx::ticksPerSample(browserSong().bpm, transport.sampleRate);
        transport.events.clear();
        if (browserSong().mode == lynx::PlayMode::song)
            lynx::scheduleSong(browserSong(), transport.tick, frames, tps, transport.events, false, nullptr, true, false);
        else
            lynx::schedulePatternLoop(*pattern, pattern->effectiveLength(browserSong().meter()), transport.tick,
                                      frames, tps, transport.events, browserSong().swing, &browserSong().channels.vec());
        transport.events.sortByOffset();
        auto renderSegment = [&] (int start, int count) {
            renderThreeOscChannels(runtime, runtime.left.data() + start, runtime.right.data() + start, count);
        };
        int cursor = 0;
        for (const auto& event : transport.events)
        {
            const int offset = std::clamp(event.sampleOffset, cursor, frames);
            if (offset > cursor) renderSegment(cursor, offset - cursor);
            cursor = offset;
            if (event.channel < 0 || event.channel >= ThreeOscRealtimeRuntime::maxChannels) continue;
            auto& instrument = runtime.instruments[static_cast<std::size_t>(event.channel)];
            if (event.type == lynx::NoteEvent::Type::on)
                instrument->noteOn(event.key, event.velocity);
            else if (event.type == lynx::NoteEvent::Type::off)
                instrument->noteOff(event.key);
        }
        if (cursor < frames) renderSegment(cursor, frames - cursor);
        transport.tick += frames * tps;
    }
    else
        renderThreeOscChannels(runtime, runtime.left.data(), runtime.right.data(), frames);
    for (int i = 0; i < frames; ++i)
    {
        runtime.stereo[static_cast<std::size_t>(2 * i)] = runtime.left[static_cast<std::size_t>(i)];
        runtime.stereo[static_cast<std::size_t>(2 * i + 1)] = runtime.right[static_cast<std::size_t>(i)];
    }
    return 1;
}

extern "C" int lynx_web_song_init()
{
    auto& song = browserSong();
    song = lynx::Song {};
    song.bpm = 120.0;
    song.mixer.clear();
    lynx::MixerTrack master;
    master.name = "Master";
    song.mixer.push_back(std::move(master));
    constexpr const char* names[] = { "Kick", "Clap", "Hat", "Snare" };
    for (int index = 0; index < 4; ++index)
    {
        lynx::ChannelDef channel;
        channel.name = names[index];
        channel.instrument = lynx::InstrumentKind::threeosc;
        channel.mixerTrack = index + 1;
        song.channels.push_back(std::move(channel));
        lynx::MixerTrack insert;
        insert.name = std::string("Insert ") + std::to_string(index + 1);
        song.mixer.push_back(std::move(insert));
    }
    lynx::Pattern pattern;
    pattern.name = "Pattern 1";
    pattern.lengthTicks = lynx::ppq * 4;
    song.patterns.push_back(std::move(pattern));
    song.currentPattern = 0;
    return song.channels.size() == 4 && song.patterns.size() == 1 ? 1 : 0;
}
extern "C" int lynx_web_song_set_bpm(double bpm)
{
    if (!std::isfinite(bpm) || bpm < 20.0 || bpm > 300.0) return 0;
    browserSong().bpm = bpm;
    return 1;
}
extern "C" double lynx_web_song_bpm()
{
    return browserSong().bpm;
}
extern "C" int lynx_web_song_channel_count()
{
    return static_cast<int>(browserSong().channels.size());
}
extern "C" int lynx_web_song_mixer_count()
{
    return static_cast<int>(browserSong().mixer.size());
}
extern "C" double lynx_web_song_mixer_value(int index, int field)
{
    const auto& mixer = browserSong().mixer;
    if (index < 0 || index >= static_cast<int>(mixer.size())) return 0.0;
    const auto& track = mixer[static_cast<std::size_t>(index)];
    switch (field)
    {
        case 0: return track.volume / lynx::unityFader;
        case 1: return track.pan;
        case 2: return track.muted ? 1.0 : 0.0;
        case 3: return track.solo ? 1.0 : 0.0;
        default: return 0.0;
    }
}
extern "C" int lynx_web_song_set_mixer_value(int index, int field, double value)
{
    auto& mixer = browserSong().mixer;
    if (index < 0 || index >= static_cast<int>(mixer.size()) || !std::isfinite(value)) return 0;
    auto& track = mixer[static_cast<std::size_t>(index)];
    switch (field)
    {
        case 0:
            if (value < 0.0 || value > 2.0) return 0;
            track.volume = static_cast<float>(value) * lynx::unityFader;
            return 1;
        case 1:
            if (value < -1.0 || value > 1.0) return 0;
            track.pan = static_cast<float>(value);
            return 1;
        case 2:
            if (value != 0.0 && value != 1.0) return 0;
            track.muted = value == 1.0;
            return 1;
        case 3:
            if (index == 0 || (value != 0.0 && value != 1.0)) return 0;
            track.solo = value == 1.0;
            return 1;
        default: return 0;
    }
}
extern "C" int lynx_web_song_toggle_step(int channel, int step)
{
    auto* pattern = browserPattern();
    if (pattern == nullptr || channel < 0 || channel >= static_cast<int>(browserSong().channels.size()) ||
        step < 0 || step >= 64) return 0;
    pattern->toggleStep(channel, step);
    return 1;
}
extern "C" int lynx_web_song_has_step(int channel, int step)
{
    const auto* pattern = browserPattern();
    if (pattern == nullptr || channel < 0 || channel >= static_cast<int>(browserSong().channels.size()) ||
        step < 0 || step >= 64) return 0;
    return pattern->hasStep(channel, step) ? 1 : 0;
}
extern "C" int lynx_web_song_note_count()
{
    const auto* pattern = browserPattern();
    return pattern == nullptr ? 0 : static_cast<int>(pattern->notes.size());
}
extern "C" double lynx_web_song_note_value(int index, int field)
{
    const auto* pattern = browserPattern();
    if (pattern == nullptr || index < 0 || index >= static_cast<int>(pattern->notes.size())) return 0.0;
    const auto& note = pattern->notes[static_cast<std::size_t>(index)];
    switch (field)
    {
        case 0: return static_cast<double>(note.start);
        case 1: return static_cast<double>(note.length);
        case 2: return static_cast<double>(note.key);
        case 3: return static_cast<double>(note.velocity);
        case 4: return static_cast<double>(note.channel);
        case 5: return note.muted ? 1.0 : 0.0;
        default: return 0.0;
    }
}
extern "C" int lynx_web_song_toggle_note(int channel, int key, int start, int length)
{
    auto* pattern = browserPattern();
    if (pattern == nullptr || channel < 0 || channel >= static_cast<int>(browserSong().channels.size()) ||
        key < 0 || key > 127 || start < 0 || start >= lynx::ppq * 16 ||
        length <= 0 || length > lynx::ppq * 16) return 0;
    const auto found = std::find_if(pattern->notes.begin(), pattern->notes.end(), [&] (const lynx::Note& note) {
        return note.channel == channel && note.key == key && note.start == static_cast<std::int64_t>(start);
    });
    if (found != pattern->notes.end())
        pattern->notes.erase(found);
    else
    {
        lynx::Note note;
        note.channel = channel;
        note.key = key;
        note.start = start;
        note.length = length;
        note.velocity = 0.78f;
        pattern->notes.push_back(note);
        pattern->sortNotes();
    }
    return 1;
}


extern "C" int lynx_web_song_clip_count()
{
    return static_cast<int>(browserSong().playlist.size());
}
extern "C" double lynx_web_song_clip_value(int index, int field)
{
    const auto& clips = browserSong().playlist;
    if (index < 0 || index >= static_cast<int>(clips.size())) return 0.0;
    const auto& clip = clips[static_cast<std::size_t>(index)];
    switch (field)
    {
        case 0: return clip.pattern;
        case 1: return clip.track;
        case 2: return static_cast<double>(clip.start);
        case 3: return static_cast<double>(clip.length);
        case 4: return clip.muted ? 1.0 : 0.0;
        default: return 0.0;
    }
}
extern "C" int lynx_web_song_add_pattern_clip(int pattern, int track, int start)
{
    auto& song = browserSong();
    if (pattern < 0 || pattern >= static_cast<int>(song.patterns.size()) ||
        track < 0 || track >= 500 || start < 0 || start > lynx::ppq * 16)
        return 0;
    const auto length = song.patterns[static_cast<std::size_t>(pattern)].lengthTicks;
    if (length <= 0 || length > lynx::ppq * 64) return 0;
    lynx::Clip clip;
    clip.pattern = pattern;
    clip.track = track;
    clip.start = start;
    clip.length = length;
    clip.kind = lynx::ClipKind::pattern;
    song.playlist.edit().push_back(std::move(clip));
    return static_cast<int>(song.playlist.size());
}
extern "C" int lynx_web_song_move_clip(int index, int track, int start)
{
    auto& clips = browserSong().playlist.edit();
    if (index < 0 || index >= static_cast<int>(clips.size()) ||
        track < 0 || track >= 500 || start < 0 || start > lynx::ppq * 64)
        return 0;
    clips[static_cast<std::size_t>(index)].track = track;
    clips[static_cast<std::size_t>(index)].start = start;
    return 1;
}
extern "C" int lynx_web_song_remove_clip(int index)
{
    auto& clips = browserSong().playlist.edit();
    if (index < 0 || index >= static_cast<int>(clips.size())) return 0;
    clips.erase(clips.begin() + index);
    return 1;
}

namespace
{
lynx::workspace::Layout& browserWorkspace()
{
    static auto layout = lynx::workspace::Layout::makeDefault(1280, 800);
    return layout;
}
bool validWorkspacePanel(int panel) { return panel >= 0 && panel < lynx::workspace::panelCount; }
}

extern "C" int lynx_web_workspace_init(int width, int height)
{
    if (width < 320 || height < 240 || width > 10000 || height > 10000)
        return 0;
    browserWorkspace() = lynx::workspace::Layout::makeDefault(width, height);
    return 1;
}
extern "C" int lynx_web_workspace_toggle(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return browserWorkspace().toggle(static_cast<lynx::workspace::Panel>(panel)) ? 1 : 0;
}
extern "C" int lynx_web_workspace_hide(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    browserWorkspace().hide(static_cast<lynx::workspace::Panel>(panel));
    return 1;
}
extern "C" int lynx_web_workspace_visible(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return browserWorkspace()[static_cast<lynx::workspace::Panel>(panel)].visible ? 1 : 0;
}
namespace
{
lynx::workspace::Rect workspacePanelRect(int panel)
{
    auto& layout = browserWorkspace();
    const auto id = static_cast<lynx::workspace::Panel>(panel);
    return layout[id].maximised ? layout.maximisedArea(id) : layout[id].bounds;
}
}

extern "C" int lynx_web_workspace_x(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return workspacePanelRect(panel).x;
}
extern "C" int lynx_web_workspace_y(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return workspacePanelRect(panel).y;
}
extern "C" int lynx_web_workspace_w(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return workspacePanelRect(panel).w;
}
extern "C" int lynx_web_workspace_h(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return workspacePanelRect(panel).h;
}
extern "C" int lynx_web_workspace_maximised(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    return browserWorkspace()[static_cast<lynx::workspace::Panel>(panel)].maximised ? 1 : 0;
}
extern "C" int lynx_web_workspace_toggle_maximised(int panel)
{
    if (!validWorkspacePanel(panel)) return 0;
    browserWorkspace().toggleMaximised(static_cast<lynx::workspace::Panel>(panel));
    return browserWorkspace()[static_cast<lynx::workspace::Panel>(panel)].maximised ? 1 : 0;
}
extern "C" int lynx_web_workspace_move(int panel, int x, int y)
{
    using namespace lynx::workspace;
    if (!validWorkspacePanel(panel) || panel == static_cast<int>(Panel::browser))
        return 0;
    auto& layout = browserWorkspace();
    const auto id = static_cast<Panel>(panel);
    auto& state = layout[id];
    if (!state.visible || state.maximised || state.detached)
        return 0;
    Rect next = state.bounds;
    next.x = x;
    next.y = y;
    std::vector<Rect> others;
    for (int i = 0; i < panelCount; ++i)
    {
        const auto other = static_cast<Panel>(i);
        if (other != id && layout[other].visible && !layout[other].detached)
            others.push_back(layout[other].bounds);
    }
    next = snap(next, others, layout.width, layout.height);
    state.bounds = next;
    layout.bringBackOffscreen();
    layout.bringToFront(id);
    return 1;
}
extern "C" int lynx_web_workspace_resize(int width, int height)
{
    if (width < 320 || height < 240 || width > 10000 || height > 10000) return 0;
    browserWorkspace().resize(width, height);
    return 1;
}
extern "C" int lynx_web_workspace_stack_size()
{
    return static_cast<int>(browserWorkspace().stacking().size());
}
extern "C" int lynx_web_workspace_stack_panel(int index)
{
    const auto stack = browserWorkspace().stacking();
    if (index < 0 || index >= static_cast<int>(stack.size())) return -1;
    return static_cast<int>(stack[static_cast<std::size_t>(index)]);
}
