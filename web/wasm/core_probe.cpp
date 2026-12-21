// WebAssembly smoke tests for real LYNX SHARE core behavior.
#include "core/Song.h"
#include "core/Scheduler.h"
#include "core/MidiGenerateOptions.h"
#include "core/MetronomeVoice.h"

#include <algorithm>
#include <cmath>
#include <cstring>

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
